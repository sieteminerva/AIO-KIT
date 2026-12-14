/**
 * Component + module catalogue for the AIO-UI scaffolder.
 *
 * Ported from `AIO-UI/scripts/generator/components.mjs`. Discovery is driven by the
 * newest release's metadata (`registry.json` + `layout.json`, fetched by `release.ts`):
 * every package under `packages/components/` is a selectable component and every package
 * under `packages/modules/` that has a wiring block is a selectable app module.
 *
 * Two things metadata cannot express live here:
 *
 * 1. `SAMPLES` — a payload/config so a generated page can render the component.
 * 2. `WIRING` — the conditional block for a stack whose modules live in other packages or
 *    are declared via a manifest array/function (form, input, product).
 */

import { DEMO } from "./manifest.js";
import { loadRelease, packageSpecifiers, tarballFor } from "./release.js";
import type { Release, ReleasePackage } from "./release.js";

/** Packages the generated app imports directly regardless of the selection. */
export const BASE_PACKAGES = [
  "@aio-ui/core",
  "@aio-ui/icons",
  "@aio-ui/skeleton",
  "@aio-ui/styles",
  "@aio-ui/theme",
  "@aio-ui/theme-default",
];

/** Tool versions for the generated `package.json` (mirrors the AIO-UI demo). */
export const TOOL_VERSIONS = { vite: "^8.2.2", typescript: "~6.0.2" };

export interface ComponentEntry {
  name: string;
  path: string;
  stylesheet?: string;
  export: string;
  category: string;
  payload: any;
  config?: any;
  packages: string[];
  moduleImport?: { names: string[]; from: string; };
  moduleCall?: { name: string; from: string; };
  extraModules?: { id: string; path: string; export: string; }[];
  assets: { modules: string[]; styles: string[]; };
}

export interface ModuleEntry {
  name: string;
  path: string;
  export: string;
  label: string;
  cssImports: string[];
  category: string;
}

export interface Catalogue {
  version: string;
  repository: string;
  selectable: ComponentEntry[];
  menu: ComponentEntry | null;
  modules: ModuleEntry[];
  dependencyMap(names: string[]): Record<string, string>;
  tarballFor(name: string): string;
}

interface Sample {
  category?: string;
  payload?: any;
  config?: any;
}

/** `@aio-ui/code-block` → `code-block`; `code-block` → `CodeBlock`. */
const shortName = (pkgName: string) => pkgName.replace(/^@aio-ui\//, "");

const pascal = (word: string) =>
  word
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");

/** Builder export convention (`Word` → `WordBuilder`); override only if a package deviates. */
const EXPORT_OVERRIDES: Record<string, string> = {};

/**
 * Components intentionally not offered: `menu` is auto-wired for multi-page, `modal`
 * returns control handles instead of an element root, `id-address` is an adapter engine
 * wired with the form stack.
 */
const SKIP = new Set(["menu", "modal", "id-address"]);

/** Sample payload/config per component — content, not wiring. */
const SAMPLES: Record<string, Sample> = {
  form: {
    category: "page",
    payload: [
      {
        id: "contact",
        title: "Contact",
        column: 2,
        row: [
          { content: { type: "text", id: "name", label: "Name" }, config: { wide: 50, required: true } },
          { content: { type: "email", id: "email", label: "Email" }, config: { wide: 50, required: true } },
          {
            content: { type: "select", id: "topic", label: "Topic", options: ["Sales", "Support", "Other"] },
            config: { wide: 50 },
          },
          { content: { type: "textarea", id: "message", label: "Message" }, config: { wide: "auto" } },
        ],
      },
    ],
    config: { id: "aio-form", title: "Contact", buttonText: "Send" },
  },
  input: {
    category: "content",
    payload: { type: "text", id: "email", label: "Email address", placeholder: "you@example.com" },
    config: { required: true, maxlength: 40 },
  },
  article: {
    category: "page",
    payload: {
      data: [
        {
          slug: "welcome",
          title: "Welcome",
          thumbnail: "",
          date: "2026-12-15",
          body: "# Welcome\\n\\nFirst article from CreateAIO.",
        },
        {
          slug: "second",
          title: "Second article",
          thumbnail: "",
          date: "2026-12-15",
          body: "# Second\\n\\nAnother article from the same payload.",
        },
      ],
    },
    config: { view: "card", items: 2 },
  },
  product: {
    category: "page",
    payload: [
      {
        uid: "p1",
        title: "T-shirt",
        description: "Cotton combed 30s",
        price: 120000,
        currency: "Rp",
        colors: [
          { name: "white", value: "#ffffff" },
          { name: "black", value: "#212121" },
        ],
        imageUrl: "",
      },
      {
        uid: "p2",
        title: "Long sleeve",
        description: "Premium cotton",
        price: 165000,
        currency: "Rp",
        colors: [{ name: "navy", value: "#22384f" }],
        imageUrl: "",
      },
    ],
    config: { view: "grid" },
  },
  skeleton: {
    category: "content",
    payload: {
      shape: "stack",
      gap: "0.5rem",
      children: [
        { shape: "line", width: "60%" },
        { shape: "line", width: "40%" },
        { shape: "bone", width: "100%", height: "6rem" },
      ],
    },
    config: { duration: 4000 },
  },
};

/**
 * Conditional wiring blocks for stacks the metadata cannot express on its own.
 * Sub-path assets (form adapters, input sub-modules) are already derived from the
 * release `subpaths`; these blocks add the manifest references and cross-package
 * assets/dependencies those manifests point at.
 */
const WIRING: Record<string, Partial<Pick<ComponentEntry, "moduleImport" | "moduleCall" | "extraModules" | "packages">> & { extraAssetsFrom?: string[]; extraPackages?: string[]; }> = {
  form: {
    moduleImport: { names: ["FORM_ADAPTER_MANIFEST"], from: "@aio-ui/form" },
    extraModules: [
      { id: "idAddress", path: "@aio-ui/id-address", export: "idAddressFormAdapter" },
      { id: "table", path: "@aio-ui/table", export: "tableFormAdapter" },
      { id: "message", path: "@aio-ui/message", export: "messageFormAdapter" },
    ],
    extraAssetsFrom: ["@aio-ui/input", "@aio-ui/id-address", "@aio-ui/table", "@aio-ui/message"],
    extraPackages: ["@aio-ui/input", "@aio-ui/id-address", "@aio-ui/table", "@aio-ui/message"],
  },
  input: {
    moduleImport: { names: ["INPUT_MODULE_MANIFEST"], from: "@aio-ui/input" },
  },
  product: {
    moduleCall: { name: "productModules", from: "@aio-ui/product" },
  },
};

/** Optional app modules (slot classes) the user can tick. */
const MODULE_WIRING: Record<string, { export: string; label: string; cssImports?: string[]; }> = {
  animations: {
    export: "AnimationsService",
    label: "animation slot",
    cssImports: ["@aio-ui/animations/Animations.css"],
  },
  "event-emitter": { export: "EventEmitter", label: "events slot" },
  "http-service": { export: "HttpService", label: "http slot" },
};

/**
 * Build the catalogue from the release metadata + the demo manifest (samples).
 */
export async function loadCatalogue(): Promise<Catalogue> {
  const release: Release = await loadRelease();

  const assetsOf = (pkgName: string) => {
    const pkg = release.packages.get(pkgName);
    if (!pkg) throw new Error(`Unknown released package "${pkgName}"`);
    return packageSpecifiers(pkg);
  };

  const componentEntry = (word: string, pkg: ReleasePackage, category: string, sample: Sample): ComponentEntry => {
    const cssKeys = Object.keys(pkg.subpaths).filter((key) => key.endsWith(".css"));
    const primaryCss =
      cssKeys.find((key) => key === `./${pascal(word)}.css`) ??
      cssKeys.find((key) => key === "./index.css") ??
      cssKeys[0];

    const wiring = WIRING[word] ?? {};
    const assetModules = new Set(assetsOf(pkg.name).modules);
    const assetStyles = new Set(assetsOf(pkg.name).styles);
    for (const extra of wiring.extraAssetsFrom ?? []) {
      const derived = assetsOf(extra);
      derived.modules.forEach((specifier) => assetModules.add(specifier));
      derived.styles.forEach((specifier) => assetStyles.add(specifier));
    }

    return {
      name: word,
      path: pkg.name,
      stylesheet: primaryCss ? `${pkg.name}/${primaryCss.replace(/^\.\//, "")}` : undefined,
      export: EXPORT_OVERRIDES[word] ?? `${pascal(word)}Builder`,
      category,
      payload: sample.payload,
      config: sample.config,
      packages: [pkg.name, ...(wiring.extraPackages ?? [])],
      moduleImport: wiring.moduleImport,
      moduleCall: wiring.moduleCall,
      extraModules: wiring.extraModules,
      assets: { modules: [...assetModules].sort(), styles: [...assetStyles].sort() },
    };
  };

  const demoByWord = new Map(DEMO.map((entry) => [entry.name, entry]));

  const componentsByWord = new Map<string, ReleasePackage>();
  for (const pkg of release.packages.values()) {
    if (pkg.kind === "component") componentsByWord.set(shortName(pkg.name), pkg);
  }

  const selectable: ComponentEntry[] = [];
  const seen = new Set<string>();

  const add = (word: string) => {
    if (seen.has(word) || SKIP.has(word)) return;
    const pkg = componentsByWord.get(word);
    if (!pkg) return;

    const demo = demoByWord.get(word);
    const sample: Sample | null = SAMPLES[word]
      ? SAMPLES[word]
      : demo
        ? { category: demo.category, payload: demo.payload, config: demo.config }
        : null;
    if (!sample || sample.payload === undefined) return;

    seen.add(word);
    selectable.push(componentEntry(word, pkg, sample.category ?? demo?.category ?? "content", sample));
  };

  // Demo order first, then sample-only stacks (form, input, article, product, skeleton).
  for (const entry of DEMO) add(entry.name);
  for (const word of Object.keys(SAMPLES)) add(word);

  const menuPkg = componentsByWord.get("menu");
  const menuDemo = demoByWord.get("menu");
  const menu = menuPkg
    ? componentEntry("menu", menuPkg, "navigation", {
      payload: menuDemo?.payload,
      config: menuDemo?.config,
    })
    : null;

  const modules: ModuleEntry[] = [];
  for (const pkg of release.packages.values()) {
    if (pkg.kind !== "module") continue;
    const word = shortName(pkg.name);
    const wiring = MODULE_WIRING[word];
    if (!wiring) continue;
    modules.push({
      name: word,
      path: pkg.name,
      export: wiring.export,
      label: wiring.label,
      cssImports: wiring.cssImports ?? [],
      category: "module",
    });
  }
  modules.sort((a, b) => a.name.localeCompare(b.name));

  return {
    version: release.version,
    repository: release.repository,
    selectable,
    menu,
    modules,
    dependencyMap: (names: string[]) => {
      const map: Record<string, string> = {};
      for (const name of [...new Set(names)].sort()) map[name] = tarballFor(release, name);
      return map;
    },
    tarballFor: (name: string) => tarballFor(release, name),
  };
}
