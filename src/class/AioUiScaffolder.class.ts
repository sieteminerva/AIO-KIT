/**
 * @module AioUiScaffolder
 *
 * Dedicated AIO-KIT port of the AIO-UI project generator (`AIO-UI/scripts/generator`).
 * Given a resolved choice set (pages, components, modules, preset) it builds and writes a
 * fully wired Vite + TypeScript `@aio-ui` app. The interactive dialog lives in
 * `src/prompts/New/UiProject.prompt.ts`; this class only does the deterministic work.
 */

import { existsSync } from "node:fs";
import path from "node:path";

import { pageId, VARIANTS, writeProject } from "./aio-ui/catalog.js";
import type { UiPage, UiProjectContext } from "./aio-ui/catalog.js";
import { BASE_PACKAGES, TOOL_VERSIONS } from "./aio-ui/components.js";
import type { Catalogue, ComponentEntry, ModuleEntry } from "./aio-ui/components.js";
import { buildThemeCss } from "./aio-ui/theme.js";
import type { iColorThemePreset } from "./aio-ui/theme.js";
import { buildPages } from "./aio-ui/selection.js";

export interface UiScaffoldOptions {
  /** Base directory the project folder is resolved against. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Project folder name (also the generated app title). */
  name: string;
  variant?: string;
  singlePage: boolean;
  /** Page route labels for multi-page projects. Ignored when `singlePage` is true. */
  pages: string[];
  components: ComponentEntry[];
  modules: ModuleEntry[];
  preset: iColorThemePreset;
  catalogue: Catalogue;
}

export interface UiScaffoldResult {
  targetDir: string;
  files: string[];
  name: string;
  variant: string;
  version: string;
  singlePage: boolean;
  pages: UiPage[];
  components: ComponentEntry[];
  menu: ComponentEntry | null;
  modules: ModuleEntry[];
  preset: iColorThemePreset;
  dependencies: Record<string, string>;
}

/**
 * Build and write an `@aio-ui` project to `<cwd>/<name>`.
 *
 * Throws when the variant is unknown or the target folder already exists.
 */
export class AioUiScaffolder {
  static init(options: UiScaffoldOptions): UiScaffoldResult {
    const cwd = options.cwd ?? process.cwd();
    const variant = options.variant ?? "aio";

    if (!VARIANTS.includes(variant)) {
      throw new Error(`Unknown variant "${variant}" (available: ${VARIANTS.join(", ")})`);
    }

    const targetDir = path.resolve(cwd, options.name);
    if (existsSync(targetDir)) {
      throw new Error(`Folder "${options.name}" already exists at ${targetDir}. Use another name.`);
    }

    const pages: UiPage[] = options.singlePage
      ? [{ id: "home", label: "Home" }]
      : buildPages(options.pages.length ? options.pages : ["home", "about"]);

    const menu = !options.singlePage && options.catalogue.menu ? options.catalogue.menu : null;
    const registered = [...options.components, ...(menu ? [menu] : [])];

    // Direct dependencies only: release tarballs carry their own dependency URLs.
    const direct = [...BASE_PACKAGES];
    if (!options.singlePage) direct.push("@aio-ui/router");
    for (const component of registered) {
      for (const pkg of component.packages ?? [component.path]) direct.push(pkg);
    }
    for (const mod of options.modules) direct.push(mod.path);

    const dependencies = options.catalogue.dependencyMap(direct);
    const extraCssImports = options.modules.flatMap((mod) => mod.cssImports ?? []);
    const themeCss = buildThemeCss(options.preset);

    const ctx: UiProjectContext = {
      name: options.name,
      variant,
      version: options.catalogue.version,
      preset: {
        label: options.preset.label,
        mode: options.preset.mode,
        primary: options.preset.primary,
        accent: options.preset.accent,
      },
      themeCss,
      singlePage: options.singlePage,
      pages,
      components: options.components,
      menu,
      modules: options.modules,
      extraCssImports,
      dependencies,
      tools: TOOL_VERSIONS,
    };

    const files = writeProject(targetDir, ctx);

    return {
      targetDir,
      files,
      name: options.name,
      variant,
      version: options.catalogue.version,
      singlePage: options.singlePage,
      pages,
      components: options.components,
      menu,
      modules: options.modules,
      preset: options.preset,
      dependencies,
    };
  }
}

export { pageId };
