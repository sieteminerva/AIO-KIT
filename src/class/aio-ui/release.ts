/**
 * Remote release metadata reader for the AIO-UI scaffolder.
 *
 * Ported from `AIO-UI/scripts/generator/release.mjs`, but instead of reading a local
 * `releases/` worktree it fetches the newest release's `registry.json` + `layout.json`
 * from the `releases` branch on GitHub — so `aio new` works anywhere, no AIO-UI
 * checkout required.
 *
 * The scaffolder hardcodes no package: every package's kind (`component` / `module` /
 * `theme` / `kit` / `core`), its subpaths (JS + CSS), its tarball URL and its direct
 * dependencies are derived from that metadata.
 */

import fetch from "node-fetch";

/** Repository + branch that carry the release artefacts. */
export const RELEASE_REPO = "sieteminerva/AIO-UI";
export const RELEASE_BRANCH = "releases";
const RAW_BASE = `https://raw.githubusercontent.com/${RELEASE_REPO}/${RELEASE_BRANCH}`;

export type ReleaseKind = "component" | "module" | "theme" | "kit" | "core";

export interface ReleasePackage {
  name: string;
  dir: string;
  kind: ReleaseKind;
  version: string;
  tarball: string;
  deps: Record<string, string>;
  subpaths: Record<string, string>;
}

export interface Release {
  version: string;
  repository: string;
  packages: Map<string, ReleasePackage>;
}

interface RegistryEntry {
  dir?: string;
  version?: string;
  tarball?: string;
  deps?: Record<string, string>;
  subpaths?: Record<string, string>;
}

interface Registry {
  version: string;
  repository?: string;
  packages?: Record<string, RegistryEntry>;
}

interface LayoutEntry {
  subpaths?: Record<string, string>;
}

const kindOf = (dir: string): ReleaseKind =>
  dir.startsWith("packages/components/")
    ? "component"
    : dir.startsWith("packages/modules/")
      ? "module"
      : dir.startsWith("packages/themes/")
        ? "theme"
        : dir.startsWith("packages/kits/")
          ? "kit"
          : "core";

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url} (${res.status} ${res.statusText})`);
  return (await res.json()) as T;
}

let cached: Release | null = null;

/**
 * Fetch the newest release as `{ version, repository, packages: Map<name, package> }`.
 * `package.subpaths` maps a subpath key (`"."`, `"./X.css"`, `"./dropdown"`) to its file.
 */
export async function loadRelease(): Promise<Release> {
  if (cached) return cached;

  const [reg, lay] = await Promise.all([
    fetchJson<Registry>(`${RAW_BASE}/registry.json`),
    fetchJson<Record<string, LayoutEntry>>(`${RAW_BASE}/layout.json`).catch(() => ({}) as Record<string, LayoutEntry>),
  ]);

  const packages = new Map<string, ReleasePackage>();
  for (const [name, entry] of Object.entries(reg.packages ?? {})) {
    const dir = entry.dir ?? "";
    packages.set(name, {
      name,
      dir,
      kind: kindOf(dir),
      version: entry.version ?? reg.version,
      tarball: entry.tarball ?? "",
      deps: entry.deps ?? {},
      subpaths: lay[name]?.subpaths ?? entry.subpaths ?? {},
    });
  }

  cached = { version: reg.version, repository: reg.repository ?? RELEASE_REPO, packages };
  return cached;
}

/**
 * Asset-map specifiers for one package derived from its subpaths:
 * `modules` = the package root plus every non-CSS JS subpath;
 * `styles` = every CSS subpath.
 */
export function packageSpecifiers(pkg: ReleasePackage): { modules: string[]; styles: string[]; } {
  const modules = [pkg.name];
  const styles: string[] = [];

  for (const [key, file] of Object.entries(pkg.subpaths)) {
    if (key === ".") continue;
    const specifier = `${pkg.name}/${key.replace(/^\.\//, "")}`;
    if (key.endsWith(".css")) styles.push(specifier);
    else if (String(file).endsWith(".js")) modules.push(specifier);
  }

  return { modules, styles };
}

/** Release tarball URL for one package in the given release. */
export function tarballFor(release: Release, name: string): string {
  const pkg = release.packages.get(name);
  if (!pkg) throw new Error(`Unknown released package "${name}"`);
  return pkg.tarball;
}
