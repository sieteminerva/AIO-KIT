import { execSync } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { AioFileOperation } from "./FileOperation.class.js";
import { AioWarna } from "./CreateWarna.class.js";

/**
 * Packaged template root. `compileAssets.mjs` copies `src/lib/templates` into
 * `dest/lib/templates`, so the same relative path resolves from both `src/` (tsx) and `dest/`.
 */
const TEMPLATE_DIR = AioFileOperation.fromMeta(import.meta.url, "..", "lib", "templates", "GAS");

/** Folders the scaffold never copies (build output, VCS, editor state, docs, template storage). */
const SKIP_DIRS = new Set([
  "node_modules", ".git", ".temp", ".vite-temp", ".docs", ".docs-temp", ".docs-debug",
  "docs", "wiki", "draft", "public", ".vscode", ".guidance", "blocks",
]);

/** Files the scaffold regenerates or must not inherit from the template project. */
const SKIP_FILES = new Set([
  ".env", ".ts-build-manifest.json", "package-lock.json", "TASK.md", "handoff.md",
]);

/**
 * Template configs that ship extensionless so editors do not treat them as live TS
 * projects (the template has no `google-apps-script` types until `npm install`).
 * The scaffold restores the `.json` extension when the project is generated.
 */
const JSON_CONFIGS = new Set(["jsconfig", "tsconfig"]);

/** Default AIO-GAS-CMS library id used by a `consumer` sub-project. */
const DEFAULT_LIBRARY_ID = "1xrm2B2lZ6rl4ip-CzT2cHn8S71EEavDEuUekeLGiPl3s-wM4mNafekFQ";

/** Minimal stylesheet paired with the scaffolded client. */
const MINIMAL_STYLE = `body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
`;

/** Placeholder `.env`; the real deployment IDs are filled after `clasp push`. */
const ENV_TEMPLATE = `VITE_DEPLOYMENT_ID=
VITE_SPREADSHEET_ID=
VITE_SCRIPT_ID=
`;

export interface GasOptions {
  /** Target workspace root. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Project name written into `package.json`, the add-on title, and the page title. */
  name?: string;
  /** Source language shipped by the scaffold. */
  language?: "ts" | "js";
  /** Inject the AIO-GAS-CMS library and ship the consumer bootstrap. */
  useCms?: boolean;
  /** Run `AioWarna.init` against the new project for governance + session rituals. */
  useWarna?: boolean;
  /** Keep the browser client (`false` = server-only project). */
  withClient?: boolean;
  /** Ship the `@aio-ui` client; `false` replaces it with a minimal entry. */
  useAioUi?: boolean;
  /** Run `npm install` after scaffolding. */
  install?: boolean;
}

export interface GasSubOptions {
  /** Destination root (the folder that will contain `src-<name>`). */
  cwd?: string;
  /** Sub-project name; the output folder is `src-<slug>`. */
  name: string;
  /** Starter variant: plain server stub or AIO-GAS-CMS consumer shell. */
  type?: "server" | "consumer";
  /** AIO-GAS-CMS library id for a `consumer` sub-project. */
  libraryId?: string;
  /** Overwrite an existing `src-<slug>` folder. */
  force?: boolean;
}

/**
 * ## AioGas
 *
 * Scaffolds a Google Apps Script project from the packaged template in
 * `src/lib/templates/GAS`, then applies the dialog answers: language, CMS library,
 * client topology, `@aio-ui`, and optional AIO-WARNA governance.
 *
 * @example
 * ```typescript
 *
 *    AioGas.init({ cwd: "./my-app", language: "ts", useCms: true });
 *
 * ```
 */
export class AioGas {

  static readonly templateDir = TEMPLATE_DIR;

  static init(options: GasOptions = {}): void {
    const {
      cwd = process.cwd(),
      language = "ts",
      useCms = false,
      useWarna = true,
      withClient = true,
      useAioUi = true,
      install = true,
    } = options;

    const dir = AioFileOperation.resolve(cwd);
    const name = options.name?.trim() || basename(dir);
    const tpl = this._template();

    console.log(`[GAS] Template: ${tpl}`);
    AioFileOperation.ensureDirectory(dir);
    this._copy(tpl, dir);

    this._language(dir, language);
    this._cms(dir, useCms);
    this._client(dir, withClient, useAioUi);
    this._identity(dir, name);
    AioFileOperation.write(join(dir, ".env"), ENV_TEMPLATE);

    console.log(`[GAS] Scaffolded ${name} at ${dir}`);

    if (useWarna) {
      try {
        // WARNA owns the root AGENTS.md router; drop the template's copy so it applies cleanly.
        AioFileOperation.remove(join(dir, "AGENTS.md"));
        AioWarna.init({ cwd: dir, name });
        console.log("[GAS] AIO-WARNA integrated.");
      } catch (error) {
        console.warn(`[GAS] WARNA integration failed: ${(error as Error).message}`);
      }
    }

    if (install) this._install(dir);
  }

  /**
   * Generates one standalone Apps Script sub-project from a reusable template block.
   *
   * The sub-project lands in `src-<slug>` with its own `.clasp.json` so it can be pushed
   * with `cd src-<slug> && clasp push`. It is intentionally outside the root build pipeline.
   *
   * @returns The absolute path of the generated sub-project.
   */
  static sub(options: GasSubOptions): string {
    const {
      cwd = process.cwd(),
      name,
      type = "server",
      libraryId = DEFAULT_LIBRARY_ID,
      force = false,
    } = options;

    if (type !== "server" && type !== "consumer") {
      throw new Error(`[GAS] Unknown sub-project type: ${type} (expected server | consumer)`);
    }

    const slug = this._slug(name);
    const dest = AioFileOperation.join(AioFileOperation.resolve(cwd), `src-${slug}`);
    const blockDir = join(this._template(), "blocks", type);

    if (!AioFileOperation.exists(blockDir)) {
      throw new Error(`[GAS] Template block not found: ${blockDir}. Run: npm run build`);
    }
    if (AioFileOperation.exists(dest) && !force) {
      throw new Error(`[GAS] ${dest} already exists. Pass --force to overwrite.`);
    }
    if (force) AioFileOperation.removeRecursive(dest);

    const tokens = { PROJECT_NAME: name, SLUG: slug, LIBRARY_ID: libraryId };
    for (const file of AioFileOperation.listRecursive(blockDir)) {
      const rel = AioFileOperation.relative(blockDir, file);
      const target = AioFileOperation.join(dest, rel);
      AioFileOperation.ensureDirectory(dirname(target));
      AioFileOperation.write(target, this._render(AioFileOperation.read(file), tokens));
    }

    console.log(`[GAS] Sub-project (${type}) created at ${dest}`);
    console.log(`[GAS] Next: cd src-${slug} && clasp push`);
    return dest;
  }

  /** Replaces `{{TOKEN}}` placeholders in a template file. */
  private static _render(text: string, tokens: Record<string, string>): string {
    let output = text;
    for (const [key, value] of Object.entries(tokens)) {
      output = output.split(`{{${key}}}`).join(value);
    }
    return output;
  }

  /** Normalizes a project name into a filesystem/package-safe slug. */
  private static _slug(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "aio-gas-project";
  }
  /**
   * Resolves the template root: `GAS_TEMPLATE_DIR` override first, packaged copy second.
   */
  private static _template(): string {
    const override = process.env.GAS_TEMPLATE_DIR;
    if (override && AioFileOperation.exists(join(override, "build.config.json"))) {
      return AioFileOperation.resolve(override);
    }
    if (!AioFileOperation.exists(join(TEMPLATE_DIR, "build.config.json"))) {
      throw new Error(`[GAS] Template not found at: ${TEMPLATE_DIR}. Run: npm run build`);
    }
    return TEMPLATE_DIR;
  }

  /** Copies every distributable file from the template, preserving structure. */
  private static _copy(tpl: string, dir: string): void {
    for (const file of AioFileOperation.listRecursive(tpl)) {
      const rel = AioFileOperation.relative(tpl, file);
      const parts = rel.split("/");
      const fileName = parts[parts.length - 1];
      if (parts.some((part) => SKIP_DIRS.has(part)) || SKIP_FILES.has(fileName)) continue;
      const destRel = JSON_CONFIGS.has(fileName) ? `${rel}.json` : rel;
      AioFileOperation.copy(file, AioFileOperation.join(dir, destRel));
    }
  }

  /** Applies the language choice: `js` drops `src-ts` and the TS build scripts. */
  private static _language(dir: string, language: "ts" | "js"): void {
    if (language !== "js") return;

    AioFileOperation.removeRecursive(join(dir, "src-ts"));

    const pkgPath = join(dir, "package.json");
    const pkg = AioFileOperation.readJson<any>(pkgPath);
    pkg.scripts ??= {};
    pkg.scripts.build = "vite build --mode gas:multi";
    pkg.scripts["build:gas"] = "vite build --mode gas:multi";
    for (const key of Object.keys(pkg.scripts)) {
      if (key.includes(":ts")) delete pkg.scripts[key];
    }
    pkg.scripts.typecheck = "npm run typecheck:client && npm run typecheck:server";
    AioFileOperation.writeJson(pkgPath, pkg);

    const cfgPath = join(dir, "build.config.json");
    const cfg = AioFileOperation.readJson<any>(cfgPath);
    if (cfg.paths) {
      delete cfg.paths.typescriptRoot;
      delete cfg.paths.typescriptTarget;
    }
    AioFileOperation.writeJson(cfgPath, cfg);
  }

  /**
   * Applies the CMS option: a project that uses AIO-GAS-CMS becomes a consumer.
   * Its bootstrap (`src-consumer/Code.js`) and manifest replace the empty server stub.
   */
  private static _cms(dir: string, useCms: boolean): void {
    if (!useCms) return;

    const serverDir = join(dir, "src-server");
    const consumerDir = join(this._template(), "blocks", "consumer");

    for (const file of ["Code.js", "appsscript.json"]) {
      const source = join(consumerDir, file);
      if (!AioFileOperation.exists(source)) continue;
      const content = this._render(AioFileOperation.read(source), { LIBRARY_ID: DEFAULT_LIBRARY_ID });
      AioFileOperation.write(join(serverDir, file), content);
    }
  };

  /**
   * Applies the client topology:
   * - `withClient = false` keeps a stub entry so the build pipeline stays valid.
   * - `useAioUi = false` drops the `@aio-ui` CDN tags and dependencies.
   */
  private static _client(dir: string, withClient: boolean, useAioUi: boolean): void {
    const clientDir = join(dir, "src-client");
    const cfgPath = join(dir, "build.config.json");
    const cfg = AioFileOperation.readJson<any>(cfgPath);

    if (!withClient) {
      AioFileOperation.removeRecursive(clientDir);
      this._writeStubClient(dir);
      cfg.files = [{ src: "src-client/main.js" }];
      cfg.htmlOutput = false;
      delete cfg.clients;
      delete cfg.cdn;
    } else if (!useAioUi) {
      cfg.cdn = {};
    }

    // Drop build entries whose source no longer exists after the transforms above.
    cfg.files = (cfg.files ?? []).filter((file: any) => {
      const src = typeof file === "string" ? file : file?.src;
      return src ? AioFileOperation.exists(AioFileOperation.join(dir, src)) : false;
    });
    AioFileOperation.writeJson(cfgPath, cfg);

    if (!useAioUi) this._stripAioUiDeps(dir);
  };

  /** Writes a dependency-free client stub (used for server-only projects). */
  private static _writeStubClient(dir: string): void {
    const clientDir = join(dir, "src-client");
    AioFileOperation.ensureDirectory(clientDir);
    AioFileOperation.write(join(clientDir, "main.js"), "/* Server-only project — no client UI. */\nexport {};\n");
    AioFileOperation.write(join(clientDir, "style.css"), MINIMAL_STYLE);
  };

  /** Removes every `@aio-ui/*` dependency from the scaffolded `package.json`. */
  private static _stripAioUiDeps(dir: string): void {
    const pkgPath = join(dir, "package.json");
    const pkg = AioFileOperation.readJson<any>(pkgPath);
    if (pkg.dependencies) {
      for (const key of Object.keys(pkg.dependencies)) {
        if (key.startsWith("@aio-ui/")) delete pkg.dependencies[key];
      }
    }
    pkg.name = pkg.name ?? "aio-gas-project";
    AioFileOperation.writeJson(pkgPath, pkg);
  }

  /** Rewrites identity fields so the project name is reflected across the scaffold. */
  private static _identity(dir: string, name: string): void {
    const slug = this._slug(name);

    const pkgPath = join(dir, "package.json");
    const pkg = AioFileOperation.readJson<any>(pkgPath);
    pkg.name = slug;
    pkg.description = `${name} — Google Apps Script project scaffolded with AIO-KIT.`;
    AioFileOperation.writeJson(pkgPath, pkg);

    const cfgPath = join(dir, "build.config.json");
    const cfg = AioFileOperation.readJson<any>(cfgPath);
    cfg.name = slug;
    AioFileOperation.writeJson(cfgPath, cfg);

    for (const rel of [".clasp.json"]) {
      const claspPath = join(dir, rel);
      if (!AioFileOperation.exists(claspPath)) continue;
      const clasp = AioFileOperation.readJson<any>(claspPath);
      clasp.scriptId = "";
      AioFileOperation.writeJson(claspPath, clasp);
    }

    const appPath = join(dir, "src-server", "appsscript.json");
    const app = AioFileOperation.readJson<any>(appPath);
    if (app.addOns?.common) app.addOns.common.name = name;
    AioFileOperation.writeJson(appPath, app);

    this._replaceHeading(join(dir, "README.md"), name);
    this._replaceTitle(join(dir, "index.html"), name);
  }

  /** Rewrites the first Markdown heading of a file to `# <name>`. */
  private static _replaceHeading(path: string, name: string): void {
    if (!AioFileOperation.exists(path)) return;
    const text = AioFileOperation.read(path);
    const updated = text.replace(/^#\s+.*$/m, `# ${name}`);
    if (updated !== text) AioFileOperation.write(path, updated);
  }

  /** Rewrites the `<title>` of an HTML file. */
  private static _replaceTitle(path: string, name: string): void {
    if (!AioFileOperation.exists(path)) return;
    const text = AioFileOperation.read(path);
    AioFileOperation.write(path, text.replace(/<title>.*?<\/title>/s, `<title>${name}</title>`));
  };

  /** Installs dependencies; a failure warns instead of aborting the scaffold. */
  private static _install(dir: string): void {
    console.log("[GAS] Installing dependencies (npm install)...");
    try {
      execSync("npm install", { cwd: dir, stdio: "inherit" });
    } catch (error) {
      console.warn(`[GAS] npm install failed: ${(error as Error).message}`);
      console.warn(`[GAS] Run it manually: cd ${dir} && npm install`);
    }
  }
}
