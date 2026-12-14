/**
 * Project templates for the AIO-UI scaffolder.
 *
 * Ported from `AIO-UI/scripts/generator/catalog.mjs`. The generated project is a
 * Vite + TypeScript app. Every `@aio-ui/*` dependency is pinned to the release tarball on
 * GitHub (see `components.ts`), so the project installs without an npm registry publication.
 */

import fs from "node:fs";
import path from "node:path";

import type { ComponentEntry, ModuleEntry } from "./components.js";

export const VARIANTS = ["aio"];

export interface UiPage {
  id: string;
  label: string;
}

export interface UiPreset {
  label: string;
  mode: string;
  primary: string;
  accent: string;
}

/** Context consumed by `projectFiles` / `writeProject`. */
export interface UiProjectContext {
  name: string;
  variant: string;
  version: string;
  preset: UiPreset;
  themeCss: string;
  singlePage: boolean;
  pages: UiPage[];
  components: ComponentEntry[];
  menu: ComponentEntry | null;
  modules: ModuleEntry[];
  extraCssImports: string[];
  dependencies: Record<string, string>;
  tools: { vite: string; typescript: string; };
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "aio-app";

/** Normalise a page label to a hash route id (`About us` → `about-us`). */
export const pageId = (label: string) =>
  String(label)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "home";

const escapeHtml = (value: string) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Components that must be registered + asset-mapped (menu joins for multi-page). */
const registeredComponents = (ctx: UiProjectContext): ComponentEntry[] => [
  ...ctx.components,
  ...(ctx.menu ? [ctx.menu] : []),
];

function indexHtml({ name }: { name: string; }) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(name)}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;
}

function mainTs(ctx: UiProjectContext) {
  const routerImport = ctx.singlePage
    ? `import { SinglePageRouter } from "./router";`
    : `import { HashRouter } from "@aio-ui/router";`;
  const routerModule = ctx.singlePage ? "SinglePageRouter" : "HashRouter";

  const selectedModules = ctx.modules ?? [];
  const moduleImports = selectedModules.map((mod) => `import { ${mod.export} } from "${mod.path}";`).join("\n");
  const moduleRegisters = selectedModules.map((mod) => `  .registerModule(${mod.export})`).join("\n");
  const extraCss = (ctx.extraCssImports ?? []).map((specifier) => `import "${specifier}";`).join("\n");

  return `import { AioApp, AppStorage, DOMRenderer } from "@aio-ui/core";
import { ThemeRenderer } from "@aio-ui/theme";
import { DefaultTheme } from "@aio-ui/theme-default";
${routerImport}
${moduleImports ? `${moduleImports}\n` : ""}
import { components } from "./registry";
import { pages } from "./pages";

// Base sheets the host links itself — package JS never imports its own CSS.
import "@aio-ui/styles/index.css";
import "@aio-ui/icons/Icons.css";
import "@aio-ui/icons/Flags.css";
import "@aio-ui/skeleton/Skeleton.css";
${extraCss ? `${extraCss}\n` : ""}import "./theme.css";
import "./style.css";

const app = new AioApp({
  container: "#app",
  defaultRoute: "${ctx.pages[0].id}",
  theme: "default",
  source: { pages },
})
  .registerModule(components)
  .registerModule(${routerModule})
  .registerModule(DOMRenderer)
  .registerModule(AppStorage, { driver: globalThis.localStorage })
${moduleRegisters ? `${moduleRegisters}\n` : ""}  .registerModule(ThemeRenderer, { themes: [new DefaultTheme()] });

await app.render();
`;
}

function singleRouterTs(routeId: string) {
  return `import type { iAppRouteState } from "@aio-ui/core";

/**
 * Single-page router.
 *
 * \`AioApp\` requires a router slot even for a one-page app, so this filler answers
 * that contract without pulling \`@aio-ui/router\`.
 */
export class SinglePageRouter {
  static readonly slot = "router" as const;

  parseUrlHash(): iAppRouteState {
    return { route: "${routeId}", theme: null, fragment: "" };
  }

  navigate(): void {}
  updateValidRoutes(): void {}
  destroy(): void {}
}
`;
}

function assetsTs(ctx: UiProjectContext) {
  const registered = registeredComponents(ctx);
  const moduleSpecifiers = new Set<string>();
  const styleSpecifiers = new Set<string>();

  for (const component of registered) {
    moduleSpecifiers.add(component.path);
    if (component.stylesheet) styleSpecifiers.add(component.stylesheet);
    for (const spec of component.assets?.modules ?? []) moduleSpecifiers.add(spec);
    for (const spec of component.assets?.styles ?? []) styleSpecifiers.add(spec);
  }

  const modules = [...moduleSpecifiers].sort().map((spec) => `    "${spec}": () => import("${spec}"),`);
  const styles = [...styleSpecifiers].sort().map((spec) => `    "${spec}": () => import("${spec}?inline"),`);

  return `import type { iComponentAssetMaps } from "@aio-ui/core";

/**
 * Loader map for the component registry.
 *
 * Written as explicit entries because Vite needs static specifiers to create chunks —
 * a computed \`import(c.path)\` would silently produce nothing. Sub-module specifiers
 * (form adapters, input sub-modules) are listed beside the roots they belong to.
 */
export const componentAssets: iComponentAssetMaps = {
  modules: {
${modules.join("\n")}
  },
  styles: {
${styles.join("\n")}
  },
};
`;
}

function registryTs(ctx: UiProjectContext) {
  const registered = registeredComponents(ctx);

  // One import per package that supplies a module-manifest array or factory.
  const manifestImports = new Map<string, Set<string>>();
  const addImport = (from: string, name: string) => {
    if (!manifestImports.has(from)) manifestImports.set(from, new Set());
    manifestImports.get(from)!.add(name);
  };
  for (const component of registered) {
    if (component.moduleImport) {
      for (const name of component.moduleImport.names) addImport(component.moduleImport.from, name);
    }
    if (component.moduleCall) addImport(component.moduleCall.from, component.moduleCall.name);
  }
  const importLines = [...manifestImports.entries()].map(
    ([from, names]) => `import { ${[...names].join(", ")} } from "${from}";`,
  );

  const registrations = registered.map((component) => {
    const refs: string[] = [];
    if (component.moduleImport) {
      for (const name of component.moduleImport.names) refs.push(`    ...${name},`);
    }
    if (component.moduleCall) refs.push(`    ...${component.moduleCall.name}(),`);
    for (const ref of component.extraModules ?? []) {
      refs.push(`    { id: "${ref.id}", path: "${ref.path}", export: "${ref.export}" },`);
    }
    const modulesLine = refs.length ? `\n  modules: [\n${refs.join("\n")}\n  ],` : "";

    return `components.register("${component.name}" as any, (): iComponentManifest => ({
  path: "${component.path}",${component.stylesheet ? `\n  stylesheet: "${component.stylesheet}",` : ""}${component.export ? `\n  export: "${component.export}",` : ""}${modulesLine}
}));`;
  });

  const importsBlock = importLines.length ? `\n${importLines.join("\n")}\n` : "";

  return `import { ComponentRegistry, type iComponentManifest } from "@aio-ui/core";
${importsBlock}
import { componentAssets } from "./assets";

export const components = new ComponentRegistry(componentAssets);

${registrations.join("\n\n") || "// (No components selected.)"}
${ctx.menu ? `\n// Menu clicks follow the hash so the router navigates ("onNavigate: false").\ncomponents.setConfig("menu", { onNavigate: () => false });\n` : ""}`;
}

function pagesTs(ctx: UiProjectContext) {
  const data: Record<string, any> = {};

  for (const [index, page] of ctx.pages.entries()) {
    const body: Record<string, any> = {
      "header.hero": {
        content: {
          h1: { content: page.label },
          "p.lead": { content: `Generated by aio new · @aio-ui ${ctx.version}` },
        },
      },
    };

    if (index === 0) {
      for (const component of ctx.components) {
        body[`div.component-${component.name}`] = {
          builder: component.name,
          isRoot: true,
          content: component.payload,
          ...(component.config ? { config: component.config } : {}),
        };
      }
    }

    const tree: Record<string, any> = { "main.page": { content: body } };
    if (ctx.menu) {
      tree["header.site-menu"] = {
        builder: "menu",
        isRoot: true,
        content: {
          brand: { label: ctx.name, href: `#${ctx.pages[0].id}` },
          navigations: ctx.pages.map((p) => ({ label: p.label, href: `#${p.id}` })),
        },
        config: { position: "top" },
      };
    }
    data[page.id] = tree;
  }

  return `/**
 * Route trees consumed by \`AioApp.source.pages\`.
 *
 * A node with \`builder\` + \`isRoot\` is that component; its \`content\` is the payload.
 */
export const pages: Record<string, any> = ${JSON.stringify(data, null, 2)};
`;
}

function styleCss() {
  return `/* Starter layout — the framework tokens come from ./theme.css. */
body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  background: var(--app-page-background);
  color: var(--app-text-color);
}

main.page {
  max-width: 44rem;
  margin: 0 auto;
  padding: 2rem 1.5rem;
}

header.hero h1 {
  color: var(--app-text-heading-color);
}

p.lead {
  color: var(--app-text-accent-color);
}

main.page > div {
  margin-top: 2rem;
}
`;
}

function viteConfigTs() {
  return `import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
});
`;
}

function tsconfigJson() {
  return `${JSON.stringify(
    {
      compilerOptions: {
        target: "ES2022",
        useDefineForClassFields: true,
        module: "ESNext",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        skipLibCheck: true,
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        resolveJsonModule: true,
        isolatedModules: true,
        moduleDetection: "force",
        noEmit: true,
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
      },
      include: ["src"],
    },
    null,
    2,
  )}\n`;
}

const viteEnvDts = `/// <reference types="vite/client" />\n`;

function packageJson(ctx: UiProjectContext) {
  return `${JSON.stringify(
    {
      name: slugify(ctx.name),
      private: true,
      version: "0.1.0",
      type: "module",
      scripts: {
        dev: "vite",
        build: "tsc --noEmit && vite build",
        preview: "vite preview",
      },
      dependencies: ctx.dependencies,
      devDependencies: {
        typescript: ctx.tools.typescript,
        vite: ctx.tools.vite,
      },
    },
    null,
    2,
  )}\n`;
}

function readme(ctx: UiProjectContext) {
  const registered = registeredComponents(ctx);
  return `# ${ctx.name}

Scaffolded by \`aio new\` (AIO-KIT) — Vite + TypeScript, @aio-ui ${ctx.version}.

- Mode: ${ctx.singlePage ? "single page" : `multi-page (${ctx.pages.map((p) => p.id).join(", ")})`}
- Theme preset: ${ctx.preset.label} (${ctx.preset.mode})
- Components: ${registered.length ? registered.map((c) => c.name).join(", ") : "none"}

## Run

\`\`\`sh
npm install
npm run dev
\`\`\`

Build: \`npm run build\` (type-checks with \`tsc --noEmit\` then \`vite build\`).

## Wiring

| File             | Role                                                          |
| ---------------- | ------------------------------------------------------------- |
| \`src/main.ts\`    | \`AioApp\` wiring: registry, router, renderer, storage, theme   |
| \`src/registry.ts\`| component registrations (\`ComponentRegistry.register\`)        |
| \`src/assets.ts\`  | Vite loader map for the registered components                 |
| \`src/pages.ts\`   | \`source.pages\` — route → content tree                        |
| \`src/theme.css\`  | \`--app-*\` tokens generated from the preset                   |
| \`src/style.css\`  | starter layout rules                                          |
${ctx.singlePage ? "| `src/router.ts`   | single-page router filler (`@aio-ui/router` is not installed) |\n" : ""}
Every \`@aio-ui/*\` dependency in \`package.json\` points at the release tarball for
\`v${ctx.version}\` on GitHub.
`;
}

/** Build every file for a variant as `{ relativePath: content }`. */
export function projectFiles(ctx: UiProjectContext): Record<string, string> {
  if (!VARIANTS.includes(ctx.variant ?? "aio")) {
    throw new Error(`Unknown variant "${ctx.variant}" (expected: ${VARIANTS.join(", ")})`);
  }

  const files: Record<string, string> = {
    "index.html": indexHtml(ctx),
    "package.json": packageJson(ctx),
    "tsconfig.json": tsconfigJson(),
    "vite.config.ts": viteConfigTs(),
    "src/main.ts": mainTs(ctx),
    "src/pages.ts": pagesTs(ctx),
    "src/registry.ts": registryTs(ctx),
    "src/assets.ts": assetsTs(ctx),
    "src/theme.css": ctx.themeCss,
    "src/style.css": styleCss(),
    "src/vite-env.d.ts": viteEnvDts,
    "README.md": readme(ctx),
  };

  if (ctx.singlePage) files["src/router.ts"] = singleRouterTs(ctx.pages[0].id);
  return files;
}

/** Write the project to `targetDir`. Returns the list of files written. */
export function writeProject(targetDir: string, ctx: UiProjectContext): string[] {
  const files = projectFiles(ctx);
  for (const [relative, content] of Object.entries(files)) {
    const absolute = path.join(targetDir, relative);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, content, "utf8");
  }
  return Object.keys(files);
}
