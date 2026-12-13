export type iCompilerMode = "single" | "page" | "multi" | "docs";

export interface iGeneratedFileData {
  filepath: string;
  content: string;
}

export interface iDocsMeta {
  path: string;
  module?: string;
  namespace?: string;
  exports?: string[];
}

export interface iDocsModuleIndex {
  [moduleName: string]: string[];
}



export interface iBuildRegistry {
  dependencies: Record<string, string[]>;

  index: {
    client: Record<string, string>;
    library: Record<string, string>;
    unified: Record<string, string>;
  };

  includes?: {
    client: string[];
    library: string[];
    unified: string[];
  };

  server?: string[];
}

export interface iPluginConfig {
  docs?: iDocsConfig;
  html?: iHtmlConfig;
  /** Opt-in standalone client build (`clients.standalone` in build.config.json). */
  clients?: iHtmlConfig;
  libraries?: iLibraryConfig;
  deploy?: Partial<iDeployConfig>;
  files?: iBuildFileConfig[];
  vite?: iViteConfig;
  auth?: Record<string, any>;
}

export interface iViteConfig {
  singleOutputName?: string;
  namespace?: string;
  outDir?: string;
  compiler?: iCompilerMode | "docs";
  singleFileOutput?: boolean;
  tempDir?: string,
  command?: string;
  mode?: string;
  isWatch?: boolean;
  minify?: boolean;
  format?: string;
  comments?: boolean;
  preserveModules?: boolean;
}

/**
 * PluginContext is composed of:
 *
 * 1. Normalized plugin configuration spread at the top level.
 * 2. Runtime state populated during execution.
 *
 * Reserved runtime properties:
 * - root
 * - vite
 * - manifest
 * - cache
 */
export interface iPluginContext extends iPluginConfig {
  root: string;
  paths?: iBuildPathsConfig;
  cdn?: iCdnConfig;
  groups?: { client: iHtmlConfig, library: iLibraryConfig; };
  vite?: iViteConfig;
  manifest?: string | Record<string, unknown>;
  tests?: iTestsConfig;

  /**
   * Ephemeral runtime cache shared between features
   * during a single build execution.
   *
   * Do not assume values survive across watch rebuilds.
   */
  cache?: Map<string, unknown>;
  bundle?: any;
}

export interface iLibraryConfig {
  sourceMatch?: string[];
  dist?: string;
  [key: string]: any;
}

export interface iHtmlConfig {
  enabled?: boolean;
  tempDir?: string;
  sourceMatch?: string[];
  dist?: string;
  singleFileOutput?: boolean;
  /**
   * When true the client bundle is emitted as a deployable static app instead of
   * being wrapped into `outputRoot/dist` for the Apps Script HTML service.
   */
  standalone?: boolean;
  /** Standalone output root, relative to the project root. Defaults to `dist/client`. */
  outDir?: string;
  [key: string]: any;
}

export interface iDocsEntryConfig {
  src: string;
  description?: string;
  moduleName?: string;
  includes?: string[];
  [key: string]: any;
}

export interface iDocsTemplateConfig {
  generated?: boolean;
  author?: boolean;
  includeDate?: boolean;
  blockComment?: string;
}

export interface iDocsConfig {
  enabled?: boolean;
  tempDir?: string;
  outDir?: string;
  debugDir?: string;
  template?: iDocsTemplateConfig;
  includePattern?: RegExp;
  excludePattern?: RegExp;
  entries?: iDocsEntryConfig[];
  jsDocEnabled?: boolean;
}

export interface iDeployConfig {
  enabled?: boolean;
  scriptId?: string;
  rootDir?: string;
}

/**
 * Test shipping policy.
 *
 * `clasp push` copies whatever the ignore rules allow, so the build — not the
 * developer — owns that answer. With `enabled: false` every clasp root gets a
 * generated block in `.claspignore` that re-ignores the test paths (last match wins).
 */
export interface iTestsConfig {
  enabled?: boolean;
  /** clasp roots whose `.claspignore` is kept in sync. */
  claspRoots?: string[];
  /** Paths re-ignored when tests are disabled. */
  patterns?: string[];
}

export interface iBuildPathsConfig {
  sourceRoot?: string;
  outputRoot?: string;
  tempDir?: string;
  manifestFile?: string;
  includeFile?: string;
  typescriptRoot?: string;
  typescriptTarget?: string;
}

export interface iBuildFileConfig {
  src: string;
  dist?: string;
}

/**
 * One CDN-delivered library shipped as global-script tags.
 *
 * The `gas` build never bundles these: `scripts`/`styles` become literal tags in
 * the page shell, and every specifier in `modules` is aliased to `bridge`, which
 * re-exports the runtime global installed by `scripts`.
 */
export interface iCdnEntry {
  /** Baked into `base` wherever the `{version}` token appears. */
  version?: string;
  /** Absolute URL prefix; `{version}` is substituted before the file name. */
  base?: string;
  /** Stylesheet files appended to every page, in order. */
  styles?: string[];
  /** Script files prepended to every page, in order. */
  scripts?: string[];
  /** Bare specifiers aliased to `bridge` during the `gas` build. */
  modules?: string[];
  /** Module that re-exports the global installed by `scripts`. */
  bridge?: string;
}

export type iCdnConfig = Record<string, iCdnEntry>;

export interface iBuildConfig {
  mode?: iCompilerMode;
  name?: string;
  minify?: boolean;
  comments?: boolean;
  preserveModules?: boolean;
  format?: string;
  htmlOutput?: boolean;
  singleFileOutput?: boolean;
  tempDir?: string;
  paths?: iBuildPathsConfig;
  docs?: iDocsConfig;
  libraries?: iLibraryConfig;
  clients?: iHtmlConfig;
  deploy?: iDeployConfig;
  cdn?: iCdnConfig;
  tests?: iTestsConfig;
  files?: iBuildFileConfig[];
}
