import type { Plugin } from "vite";
import { PluginConfig } from "./config/PluginConfig.js";
import type { iBuildConfig, iCompilerMode, iPluginContext } from "./interface.js";
import { AppsScriptDocsEntryGenerator } from "./services/jsdoc/index.js";
import { FileSystem } from "./core/FileSystem.js";
import { AppsScriptBuildPlugin } from "./services/html/index.js";
import { extname } from "node:path";
import { TsService } from "./services/ts/TsService.js";
import { TestGateService } from "./services/tests/TestGateService.js";

interface iGasMode {
  mode: "gas";
  typescript: boolean;
  compiler: iCompilerMode;
}

const getMode = (whole = ""): iGasMode | undefined => {
  const [mode, firstOption, secondOption] = whole.split(":");
  if (mode !== "gas") return undefined;

  const typescript = firstOption === "ts";
  const compiler = (typescript ? secondOption : firstOption) || "multi";
  if (!["single", "page", "multi", "docs"].includes(compiler)) {
    throw new Error(`Unsupported Apps Script compiler mode: ${whole}`);
  }

  return { mode: "gas", typescript, compiler: compiler as iCompilerMode };
};

export function appsScriptPluginContainer(overrides: any): Plugin[] {
  const pluginConfig = FileSystem.readJson(FileSystem.resolve(process.cwd(), "build.config.json")) as iBuildConfig;

  const app = getMode(overrides.mode);
  const config = PluginConfig.get(pluginConfig, overrides);

  // Keep existing build.config.json entries working when a source is migrated from JS to TS.
  // Vite compiles the resolved TS entry; this only resolves the configured source path.
  config.files = (config.files || []).map((file: any) => {
    const source = typeof file === "string" ? file : file?.src;
    if (!source || FileSystem.exists(FileSystem.resolve(process.cwd(), source))) return file;

    const extension = extname(source);
    if (extension && ![".js", ".jsx", ".ts", ".tsx"].includes(extension.toLowerCase())) return file;
    const stem = extension ? source.slice(0, -extension.length) : source;
    const candidates = extension
      ? [".ts", ".tsx", ".js", ".jsx"].filter((candidate) => candidate !== extension).map((candidate) => `${stem}${candidate}`)
      : [".ts", ".tsx", ".js", ".jsx"].map((candidate) => `${source}${candidate}`);
    const resolved = candidates.find((candidate) => FileSystem.exists(FileSystem.resolve(process.cwd(), candidate)));

    if (!resolved) return file;
    return typeof file === "string" ? resolved : { ...file, src: resolved };
  });

  const context: iPluginContext = {
    root: process.cwd(),
    ...config,
    vite: { ...config.vite, mode: app?.mode, compiler: app?.compiler },
    paths: pluginConfig.paths || {},
    cdn: pluginConfig.cdn || {},
    tests: pluginConfig.tests || {},
    groups: {
      library: config.libraries || {},
      client: config.html || {}
    },
    cache: new Map()
  };

  const plugin: Plugin[] = [];

  // `clasp push` ships whatever the ignore rules allow, so the gate runs on every build.
  const testGate = new TestGateService(context);
  plugin.push({
    name: "apps-script-test-gate",
    enforce: "pre",
    apply: "build",
    buildStart() {
      testGate.apply();
    },
  });

  if (app?.typescript) {
    const tsService = new TsService(context);
    plugin.push({
      name: "apps-script-typescript-prebuild",
      enforce: "pre",
      apply: "build",
      config() {
        // Emit JS into the existing source trees before the HTML plugin resolves build.config entries.
        const compiledClientFiles = tsService.compile();
        const configuredSources = new Set((context.files || []).map((file: any) =>
          FileSystem.normalize(typeof file === "string" ? file : file.src)
        ));

        for (const src of compiledClientFiles) {
          const normalizedSource = FileSystem.normalize(FileSystem.relative(context.root, src));
          if (!configuredSources.has(normalizedSource)) {
            context.files?.push({ src: normalizedSource });
          }
        }
      },
    });
  }

  if (app?.compiler === "docs") plugin.push(AppsScriptDocsEntryGenerator(context));
  else plugin.push(AppsScriptBuildPlugin(context));

  return plugin
}


