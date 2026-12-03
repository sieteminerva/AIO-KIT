import { execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { AioFileOperation } from "./FileOperation.class.js";

/** Packaged fallback: copied next to the compiled class (`dest/lib/templates/WARNA`). */
const PACKAGED_DIR = AioFileOperation.fromMeta(import.meta.url, "..", "lib", "templates", "WARNA");
/** Canonical template repository, used only when no local copy exists. */
const REPO_URL = "https://github.com/sieteminerva/AIO-WARNA.git";
/** Remote fallback cache (a shallow clone, reused across runs). */
const REMOTE_CACHE = join(tmpdir(), "aio-warna-template");
/** Backups live inside the guidance folder, so every overwrite stays reversible. */
const BACKUP_DIR = ".guidance/.backup";

/**
 * Only these template-relative paths are distributed. A repo checkout also carries tooling
 * (`README.md`, `package.json`, `bin/`, `dev/`); the allowlist keeps it out of consumers.
 */
const ALLOW = [/^AGENTS\.md$/, /^warna\.md$/, /^warna\.manifest\.json$/, /^\.guidance\//, /^scripts\//];

/** A directory is a template root when it carries the seed manifest. */
const isTemplate = (dir: string) => AioFileOperation.exists(join(dir, "warna.manifest.json"));

/**
 * Template top-level folder → manifest `governance` key holding its destination.
 * A folder unlisted here keeps its template-relative path.
 */
const DIR_ROUTES: Record<string, string> = {
  scripts: "scriptsDir",
  docs: "docsDir",
  ".guidance": "guidanceDir",
};

/** Template file → manifest `governance` key holding its exact destination. */
const FILE_ROUTES: Record<string, string> = {
  "warna.md": "warnaDoc",
  "warna.manifest.json": "manifestFile",
};

export interface WarnaOptions {
  /** Target workspace root. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Project name written into the manifest. Defaults to `basename(cwd)`. */
  name?: string;
  /** Overwrite existing files, including stateful ones. */
  force?: boolean;
  /** Only sync guidance rules; skip stateful project files. */
  syncRulesOnly?: boolean;
}

interface Manifest {
  name: string;
  governance: Record<string, any> & { limits?: Record<string, any> };
  dimensions?: { name: string; paths: string[]; router: string }[];
  overrideConditions?: {
    existingWins?: boolean;
    warnOnMisplacedExisting?: boolean;
    alternativePaths?: Record<string, string[]>;
  };
  stitching?: Record<string, any>;
  rituals?: Record<string, any>;
  [key: string]: any;
}

/**
 * ## AioWarna
 *
 * Generates a WARNA workspace from the external templates in
 * `src/lib/templates/WARNA`, driven by `warna.manifest.json`.
 * Placeholders such as `{{PROJECT_NAME}}` are injected, and existing files win
 * unless `force` is passed. Template folders are routed through the manifest
 * (`scripts/` → `scriptsDir`, `.guidance/` → `guidanceDir`, ...) so the consumer
 * layout always matches what the manifest declares.
 *
 * @example
 * ```typescript
 *
 *    AioWarna.init({ cwd: './my-workspace' });
 *    AioWarna.init({ cwd: './my-workspace', force: true });
 *
 * ```
 */
export class AioWarna {

  static readonly templateDir = PACKAGED_DIR;

  static init({ cwd = process.cwd(), name, force = false, syncRulesOnly = false }: WarnaOptions = {}): void {
    const template = this._template();
    if (!AioFileOperation.exists(template.dir)) {
      throw new Error(`[WARNA] Templates directory not found at: ${template.dir}`);
    }

    // Files are generated straight into `cwd`; no zone folders are pre-created
    AioFileOperation.ensureDirectory(cwd);
    const stamp = this._stamp();

    const manifest = this._manifest(cwd, name, template.dir);
    const gov = manifest.governance;
    console.log(`[WARNA] Template: ${template.dir} (${template.source})`);
    const tokens = this._tokens(manifest);
    const override = manifest.overrideConditions ?? {};
    const existingWins = override.existingWins !== false;
    const stateful = this._stateful(gov);

    for (const relPath of this._collect(template.dir)) {
      const outRel = this._route(relPath, gov);
      const isStateful = stateful.has(outRel);

      if (syncRulesOnly && isStateful) {
        console.log(`[SKIP] ${outRel} (--sync-rules mode)`);
        continue;
      }

      const conflict = this._conflict(cwd, outRel, override);
      if (conflict && !force) {
        if (conflict.type === "misplaced") {
          if (override.warnOnMisplacedExisting !== false) {
            console.warn(
              `[WARN: CONFLICT] Skipped ${outRel} — existing file found at "${conflict.foundAt}". Existing wins; pass --force to write ${outRel} anyway.`,
            );
          }
          continue;
        }
        if (isStateful || existingWins) {
          console.log(`[KEEP] ${outRel} (existing file wins; pass --force to overwrite)`);
          continue;
        }
      }

      const raw = AioFileOperation.read(join(template.dir, relPath));
      const rendered = this._inject(raw, tokens);
      const dest = join(cwd, outRel);

      // Soft overwrite: copy whatever is about to be replaced into the backup folder
      const overwriting = AioFileOperation.exists(dest);
      if (overwriting) {
        this._backup(cwd, outRel, stamp);
      }

      AioFileOperation.ensureDirectory(dirname(dest));
      AioFileOperation.write(dest, rendered);
      console.log(
        `${overwriting ? "[OVERWRITE]" : "[WRITE]"} ${outRel}` +
        (overwriting ? ` (backup: ${BACKUP_DIR}/${stamp}/${outRel})` : ""),
      );
    }

    console.log(`\n[WARNA] Done. Run: node ${gov.scriptsDir ?? "scripts"}/session.mjs start`);
  }

  /** Maps a template-relative path to the destination declared by the manifest. */
  private static _route(relPath: string, gov: Record<string, any>): string {
    const exactKey = FILE_ROUTES[relPath];
    if (exactKey && gov[exactKey]) {
      return gov[exactKey];
    }

    const [head, ...rest] = relPath.split("/");
    const dirKey = DIR_ROUTES[head];
    if (!dirKey || !gov[dirKey] || rest.length === 0) {
      return relPath;
    }

    return [gov[dirKey], ...rest].join("/");
  }

  /** Stateful project files (board, status, plan, readme) that `force` alone may replace. */
  private static _stateful(gov: Record<string, any>): Set<string> {
    const project = gov.projectDir ?? ".guidance/project";
    return new Set(
      [gov.boardFile, gov.readmeDoc, `${project}/STATUS.md`, `${project}/PLAN.md`]
        .filter(Boolean),
    );
  }

  /** Lists distributable template files, relative to the template root (manifest excluded). */
  private static _collect(dir: string): string[] {
    return AioFileOperation
      .listRecursive(dir, (file) => basename(file) !== "warna.manifest.json")
      .map((file) => AioFileOperation.relative(dir, file))
      .filter((rel) => ALLOW.some((pattern) => pattern.test(rel.replace(/\\/g, "/"))));
  }

  /**
   * Resolves the template root once per process.
   *
   * Order: `WARNA_TEMPLATE_DIR` → a local AIO-WARNA checkout near the caller → the packaged
   * copy under `lib/templates/WARNA` → a shallow clone of the canonical repository. Offline
   * work stays possible as long as any local source exists.
   */
  private static _template(): { dir: string; source: string } {
    if (this._resolved) return this._resolved;

    const local = [
      join(process.cwd(), "AIO-WARNA"),
      join(process.cwd(), "..", "AIO-WARNA"),
      join(process.cwd(), "..", "..", "AIO-WARNA"),
    ];
    const candidates: Array<[string | undefined, string]> = [
      [process.env.WARNA_TEMPLATE_DIR, "WARNA_TEMPLATE_DIR"],
      ...local.map((dir) => [dir, "local clone"] as [string, string]),
      [PACKAGED_DIR, "packaged"],
    ];

    for (const [dir, source] of candidates) {
      if (dir && isTemplate(dir)) {
        this._resolved = { dir: resolve(dir), source };
        return this._resolved;
      }
    }

    if (!isTemplate(REMOTE_CACHE)) {
      console.log(`[WARNA] No local template found — cloning ${REPO_URL} (depth 1)`);
      execSync(`git clone --depth 1 ${REPO_URL} "${REMOTE_CACHE}"`, { stdio: "inherit" });
    }
    if (isTemplate(REMOTE_CACHE)) {
      this._resolved = { dir: REMOTE_CACHE, source: "remote clone" };
      return this._resolved;
    }

    throw new Error(
      `[WARNA] No template found. Set WARNA_TEMPLATE_DIR, keep an AIO-WARNA checkout nearby, ` +
      `or ensure git can reach ${REPO_URL}.`,
    );
  }

  private static _resolved: { dir: string; source: string } | null = null;

  /** The consumer's `package.json` name, when present and non-empty. */
  private static _packageName(cwd: string): string | null {
    const file = join(cwd, "package.json");
    if (!AioFileOperation.exists(file)) return null;
    try {
      const pkg = AioFileOperation.readJson<{ name?: string }>(file);
      return typeof pkg.name === "string" && pkg.name.trim() ? pkg.name.trim() : null;
    } catch {
      return null;
    }
  }

  /** Timestamp folder name, e.g. `2026-11-28T10-12-33-123Z`. */
  private static _stamp(): string {
    return new Date().toISOString().replace(/[:.]/g, "-");
  }

  /** Copies an existing target into `${BACKUP_DIR}/${stamp}` before it is replaced. */
  private static _backup(cwd: string, outRel: string, stamp: string): void {
    AioFileOperation.copy(join(cwd, outRel), join(cwd, BACKUP_DIR, stamp, outRel));
  }

  /** Loads the target manifest if present, otherwise seeds it from the default one. */
  private static _manifest(cwd: string, name: string | undefined, dir: string): Manifest {
    const defaults = AioFileOperation.readJson<Manifest>(join(dir, "warna.manifest.json"));
    const manifestRel = defaults.governance.manifestFile ?? ".guidance/manifest.json";
    const target = join(cwd, manifestRel);
    const legacy = join(cwd, "warna.manifest.json");
    const pkgName = this._packageName(cwd);

    if (!AioFileOperation.exists(target)) {
      // No manifest yet: adopt a legacy root manifest when present, else seed a fresh one
      if (AioFileOperation.exists(legacy)) {
        const migrated = AioFileOperation.readJson<Manifest>(legacy);
        const merged = this._merge(defaults, migrated);
        merged.name = name ?? migrated.name ?? pkgName ?? basename(cwd);
        merged.setup = migrated.setup ?? this._pending(merged.name, pkgName ? "package.json" : "folder");
        AioFileOperation.ensureDirectory(dirname(target));
        AioFileOperation.write(target, JSON.stringify(merged, null, 2) + "\n");
        console.log(`[WARNA] Migrated warna.manifest.json → ${manifestRel} (original left untouched)`);
        return merged;
      }

      const project = name ?? pkgName ?? basename(cwd);
      const created: Manifest = {
        ...defaults,
        name: project,
        setup: this._pending(project, name ? "flag" : pkgName ? "package.json" : "folder"),
      };
      AioFileOperation.ensureDirectory(dirname(target));
      AioFileOperation.write(target, JSON.stringify(created, null, 2) + "\n");
      console.log(`[WARNA] Created ${manifestRel} (project: ${project})`);
      return created;
    }

    const user = AioFileOperation.readJson<Partial<Manifest>>(target);
    const merged = this._merge(defaults, user);
    merged.name = name ?? user.name ?? pkgName ?? basename(cwd);
    if (!merged.setup) {
      merged.setup = this._pending(merged.name, "upgrade");
      AioFileOperation.write(target, JSON.stringify(merged, null, 2) + "\n");
      console.log(`[WARNA] setup.status = "pending" added to ${manifestRel}`);
    }
    return merged;
  }

  /** A fresh setup marker: the workspace is scaffolded but not aligned to the codebase yet. */
  private static _pending(project: string, source: string): Record<string, string> {
    return { status: "pending", project, source, since: new Date().toISOString().slice(0, 10) };
  }

  /** Deep-merges a user manifest over the defaults (governance/limits/mappings). */
  private static _merge(defaults: Manifest, user: Partial<Manifest>): Manifest {
    return {
      ...defaults,
      ...user,
      governance: {
        ...defaults.governance,
        ...(user.governance ?? {}),
        limits: {
          ...defaults.governance.limits,
          ...(user.governance?.limits ?? {}),
        },
      },
      overrideConditions: {
        ...defaults.overrideConditions,
        ...(user.overrideConditions ?? {}),
        alternativePaths: {
          ...defaults.overrideConditions?.alternativePaths,
          ...(user.overrideConditions?.alternativePaths ?? {}),
        },
      },
      stitching: { ...defaults.stitching, ...(user.stitching ?? {}) },
      rituals: { ...defaults.rituals, ...(user.rituals ?? {}) },
      gates: { ...(defaults.gates ?? {}), ...(user.gates ?? {}) },
      review: { ...(defaults.review ?? {}), ...(user.review ?? {}) },
    };
  }

  /** Builds the placeholder → value map from the manifest. */
  private static _tokens(manifest: Manifest): Record<string, string> {
    const L = manifest.governance.limits ?? {};
    const rows = (manifest.dimensions ?? [])
      .map(d => `| ${d.name} | \`${d.paths.join("`, `")}\` | \`${d.router}\` |`)
      .join("\n");

    return {
      "{{PROJECT_NAME}}": manifest.name,
      "{{BOARD_TTL}}": String(manifest.governance.boardTtl ?? "24h"),
      "{{STATUS_MAX_LINES}}": String(L.statusMaxLines ?? 45),
      "{{STATUS_MAX_CARDS}}": String(L.statusMaxCards ?? 3),
      "{{STATUS_MAX_CARD_LINES}}": String(L.statusMaxCardLines ?? 4),
      "{{PLAN_MAX_LINES}}": String(L.planMaxLines ?? 60),
      "{{PLAN_MAX_ACTIVE}}": String(L.planMaxActiveItems ?? 3),
      "{{PLAN_MAX_ITEM_LINES}}": String(L.planMaxItemLines ?? 2),
      "{{TASK_MAX_LINES}}": String(L.taskMaxLines ?? 50),
      "{{MEMORY_MAX_LINES}}": String(L.memoryMaxLines ?? 12),
      "{{CHECKPOINT_LINES}}": String(L.checkpointLines ?? 3),
      "{{DIMENSION_ROWS}}": rows,
    };
  }

  private static _inject(raw: string, tokens: Record<string, string>): string {
    let output = raw;
    for (const [placeholder, value] of Object.entries(tokens)) {
      output = output.split(placeholder).join(value);
    }
    return output;
  }

  /** Detects an exact or misplaced existing file for the given template path. */
  private static _conflict(
    cwd: string,
    relPath: string,
    override: Manifest["overrideConditions"],
  ): { type: "exact" | "misplaced"; foundAt: string } | null {
    if (AioFileOperation.exists(join(cwd, relPath))) {
      return { type: "exact", foundAt: relPath };
    }
    for (const altRel of override?.alternativePaths?.[relPath] ?? []) {
      if (AioFileOperation.exists(join(cwd, altRel))) {
        return { type: "misplaced", foundAt: altRel };
      }
    }
    return null;
  }
}
