import { basename, extname } from "path";
import { iGeneratedFileData, iHtmlConfig, iPluginContext } from "../../interface.js";
import { FileSystem } from "../../core/FileSystem.js";
import { TransformUtils } from "../../core/TransformUtils.js";
import { OutputBundle } from "rolldown";

/**
 * Transforms Vite bundle output into Apps Script friendly HTML payloads.
 *
 * @summary
 * This service merges JavaScript chunks into HTML wrappers and consolidates CSS
 * into one or more emitted stylesheet artifacts depending on the compiler mode.
 * It works by scanning the in-memory bundle once, collecting JS and CSS entries,
 * and producing normalized `.html` wrappers for downstream Apps Script output.
 */
export class HtmlTransformer {
  /**
   * Active HTML compiler configuration resolved from the plugin context.
   *
   * @type {iHtmlConfig}
   */
  readonly config: iHtmlConfig;
  /**
   * Full plugin execution context used for path resolution and feature toggles.
   *
   * @type {iPluginContext}
   */
  readonly context: iPluginContext;
  /**
   * Absolute output root used for all generated HTML artifacts.
   *
   * @type {string}
   */
  readonly outDir: string;
  /**
   * Base stylesheet filename used when emitting consolidated CSS artifacts.
   *
   * @type {string}
   */
  globalStyleFile: string = "style.css";

  /**
   * Creates a new transformer bound to a plugin execution context.
   *
   * @param context - Plugin context containing Vite, HTML, and path settings.
   * @returns A configured transformer instance.
   * @throws {TypeError} Throws if the provided context cannot be used to resolve output paths.
   * @example
   * const transformer = new HtmlTransformer(context);
   * const outputs = transformer.single(bundle, true);
   * @summary
   * The constructor stores the context, resolves the output directory, and prepares the
   * transformer for mode-specific bundle conversion.
   */
  constructor (context: iPluginContext) {
    this.context = context;
    this.config = context.html as iHtmlConfig;
    this.outDir = FileSystem.resolve(process.cwd(), context.paths?.outputRoot || "dist");
  }
  // --------------------------------------------------------------------------
  // SINGLE FILE COMPILER
  // --------------------------------------------------------------------------
  /**
   * Converts a bundle into a single HTML script payload and optional merged stylesheet artifact.
   *
   * @param bundle - Vite bundle keyed by emitted file name.
   * @param streamCss - When true, collect CSS assets into one stylesheet output.
   * @returns - Ordered output files for the single-file compiler mode.
   * @throws {Error} Throws if a generated file path cannot be resolved by the file helper.
   * @example
   * const outputs = transformer.single(bundle, true);
   * @summary
   * The method collects every JS chunk into one script body, merges CSS assets into one
   * stylesheet when requested, and emits the script and style artifacts under the client root.
   */
  single(bundle: OutputBundle, streamCss?: boolean): iGeneratedFileData[] {
    try {
      // Step 1: Prepare aggregation buffers for the emitted script and optional stylesheet.
      let finalJS = "";
      let cssSource = "";
      const outputs: iGeneratedFileData[] = [];

      // Step 2: Walk the entire bundle once and collect each asset by type.
      for (const fileName in bundle) {
        const item = bundle[fileName];

        if (item.type === "chunk") {
          finalJS += TransformUtils.removeImportExport(item.code) + "\n";
        }

        if (streamCss && extname(fileName) === ".css" && item.type === "asset") {
          cssSource += item.source + "\n";
        }
      }

      const clientDir = this.config.dist || "client";
      const getOutDir = (fname: string) => FileSystem.join(this.outDir, clientDir, `${fname}.html`);
      // Step 3: Resolve the configurable single-entry output file name.
      const jsFilename = this.context.vite?.singleOutputName || "script.js";

      // Step 4: Emit one consolidated stylesheet only when CSS collection is enabled.
      if (streamCss && cssSource.trim()) {
        outputs.push({
          filepath: FileSystem.join(this.outDir, clientDir, `${this.globalStyleFile}.html`),
          content: TransformUtils.wrapInTag(TransformUtils.mergeCssRootToTop(cssSource), "style")
        });
      }

      // Step 5: Emit the unified script artifact last so the caller gets a stable output order.
      outputs.push({
        filepath: getOutDir(jsFilename),
        content: TransformUtils.wrapInTag(finalJS, "script")
      });

      return outputs;
    } catch (error) {
      console.error("[HtmlTransformer] Error in single compiler:", error);
      throw error;
    }
  }

  // --------------------------------------------------------------------------
  // PER PAGE COMPILER 
  // --------------------------------------------------------------------------
  /**
   * Converts a bundle into one HTML file per JS chunk and an optional consolidated stylesheet.
   *
   * @param bundle - Vite bundle keyed by emitted file name.
   * @param streamCss - When true, collect CSS assets into one stylesheet output.
   * @returns Generated HTML wrapper files for each page chunk.
   * @throws {Error} Throws if a generated file path cannot be resolved by the file helper.
   * @example
   * const outputs = transformer.page(bundle, true);
   * @summary
   * The method keeps JS chunks separate, merges CSS once across the bundle, and places the
   * consolidated stylesheet alongside the page outputs in the client directory.
   */
  page(bundle: OutputBundle, streamCss?: boolean): iGeneratedFileData[] {
    try {
      const outputs: iGeneratedFileData[] = [];
      let cssSource = "";
      const clientDir = this.config.dist || "client";

      // Step 1: Scan every bundle item and separate CSS assets from JS chunks.
      for (const fileName in bundle) {
        const ext = extname(fileName);
        const item = bundle[fileName];
        const fileBase = basename(fileName);

        if (streamCss && ext === ".css" && item.type === "asset") {
          cssSource += item.source + "\n";
        }

        // Extract the compiled JS views
        if (ext === ".js" && item.type === "chunk") {
          outputs.push({
            filepath: FileSystem.join(this.outDir, clientDir, `${fileBase}.html`),
            content: TransformUtils.wrapInTag(TransformUtils.removeImportExport(item.code), "script")
          });
          // HACK fix to proper generate and inject style.css as dependency
          item.imports.push(this.globalStyleFile);
        }
      }

      // Step 2: Emit the consolidated stylesheet before the page scripts for deterministic ordering.
      if (streamCss && cssSource.trim()) {
        outputs.unshift({
          filepath: FileSystem.join(this.outDir, clientDir, `${this.globalStyleFile}.html`),
          content: TransformUtils.wrapInTag(TransformUtils.mergeCssRootToTop(cssSource), "style")
        });
      }

      return outputs;
    } catch (error) {
      console.error("[HtmlTransformer] Error in page compiler:", error);
      throw error;
    }
  }

  // --------------------------------------------------------------------------
  // MULTI FILE COMPILER
  // --------------------------------------------------------------------------
  /**
   * Converts a bundle into one HTML wrapper per JS chunk and one stylesheet wrapper per CSS asset.
   *
   * @param bundle - Vite bundle keyed by emitted file name.
   * @param streamCss - When true, emit CSS wrapper files for asset entries.
   * @returns Generated HTML and CSS wrapper files for multi-file output.
   * @throws {Error} Throws if a generated file path cannot be resolved by the file helper.
   * @example
   * const outputs = transformer.multi(bundle, true);
   * @summary
   * The method preserves per-file routing, maps client versus library destinations, and emits
   * one wrapper artifact for each CSS asset plus the matching JS HTML wrapper for chunks.
   */
  multi(bundle: OutputBundle, streamCss: boolean = false, options: { onlyLibrary?: boolean; } = {}): iGeneratedFileData[] {
    try {
      const outputs: iGeneratedFileData[] = [];
      const clientDir = this.config.dist || "client";
      const libraryDir = this.context.libraries?.dist || "library";
      const librarySourceMatch = this.context.libraries?.sourceMatch?.[0] ?? "";
      const normalizedLibMatch = librarySourceMatch ? FileSystem.normalize(librarySourceMatch) : "";

      // Step 1: Inspect each bundle member and route it to the correct output bucket.
      for (const fileName in bundle) {
        const item = bundle[fileName];
        const fileBase = basename(fileName);
        const ext = extname(fileName);
        const originalSrcPath = FileSystem.normalize((item as any).facadeModuleId ?? (item as any).originalFileName ?? "");

        const customFileConfig = this.context.files?.find((f: any) =>
          typeof f !== "string" && originalSrcPath.endsWith(FileSystem.normalize(f.src))
        );

        let destinationSubFolder = clientDir;
        if (customFileConfig?.dist) {
          destinationSubFolder = customFileConfig.dist.replace(this.context.paths?.outputRoot + "/", "");
        } else if (normalizedLibMatch && originalSrcPath.includes(normalizedLibMatch)) {
          destinationSubFolder = libraryDir;
        }

        // Standalone client builds keep the server output only.
        const isLibraryTarget = destinationSubFolder === libraryDir || destinationSubFolder.startsWith(`${libraryDir}/`);
        if (options.onlyLibrary && !isLibraryTarget) continue;

        const targetPath = FileSystem.join(this.outDir, destinationSubFolder, `${fileBase}.html`);

        // Step 2: Emit CSS wrappers only for CSS assets when CSS collection is enabled.
        if (streamCss && ext === ".css" && item.type === "asset") {
          outputs.push({
            filepath: targetPath,
            content: TransformUtils.wrapInTag((item as any).source, "style")
          });
        }

        // Step 3: Emit the JS wrapper for chunk assets that should become HTML entry files.
        if (ext === ".js" && item.type === "chunk" && !fileName.includes("style")) {
          outputs.push({
            filepath: targetPath,
            content: TransformUtils.wrapInTag(TransformUtils.removeImportExport(item.code), "script")
          });
          if (item.fileName.includes("page-")) {
            // HACK fix to proper generate and inject style.css as dependency
            item.imports.splice(0, item.imports.length, ...item.imports.filter((f: string) => !f.includes("style")), this.globalStyleFile);
          }
        }

      }
      return outputs;
    } catch (error) {
      console.error("[HtmlTransformer] Error in multi compiler:", error);
      throw error;
    }
  }

  // --------------------------------------------------------------------------
  // STANDALONE CLIENT COMPILER
  // --------------------------------------------------------------------------
  /**
   * Emits the client bundle as a static site under `clients.outDir`.
   *
   * Every chunk and stylesheet is written verbatim (not wrapped into a GAS `.html` partial),
   * and an `index.html` shell references the entry chunks so the folder can be hosted on any
   * static host. Server-side library artifacts stay in the normal `outputRoot` pipeline.
   *
   * @param bundle - Vite bundle keyed by emitted file name.
   * @returns Generated static-app files (`*.js`, `*.css`, `index.html`).
   */
  standalone(bundle: OutputBundle): iGeneratedFileData[] {
    try {
      const outDir = FileSystem.resolve(process.cwd(), this.context.clients?.outDir || "dist/client");
      const outputs: iGeneratedFileData[] = [];
      const entries: string[] = [];
      const styles: string[] = [];

      for (const fileName in bundle) {
        const item = bundle[fileName];
        const fileBase = basename(fileName);
        const ext = extname(fileName);

        if (ext === ".js" && item.type === "chunk") {
          // Raw ES module: cross-chunk imports stay resolvable because every chunk is written.
          outputs.push({ filepath: FileSystem.join(outDir, fileBase), content: item.code });
          if ((item as any).isEntry) entries.push(fileBase);
        } else if (ext === ".css" && item.type === "asset") {
          outputs.push({ filepath: FileSystem.join(outDir, fileBase), content: String(item.source) });
          styles.push(fileBase);
        }
      }

      outputs.push({ filepath: FileSystem.join(outDir, "index.html"), content: this._shell(entries, styles) });
      return outputs;
    } catch (error) {
      console.error("[HtmlTransformer] Error in standalone compiler:", error);
      throw error;
    }
  }

  /** Builds the standalone `index.html` shell, including any configured CDN tags. */
  private _shell(entries: string[], styles: string[]): string {
    const cdnStyles: string[] = [];
    const cdnScripts: string[] = [];

    for (const key in this.context.cdn || {}) {
      const entry = this.context.cdn?.[key];
      if (!entry?.base) continue;
      const base = entry.base.replace("{version}", entry.version || "");
      for (const file of entry.styles || []) cdnStyles.push(`<link rel="stylesheet" href="${base}${file}" />`);
      for (const file of entry.scripts || []) cdnScripts.push(`<script src="${base}${file}"></script>`);
    }

    const links = [...cdnStyles, ...styles.map((file) => `<link rel="stylesheet" href="./${file}" />`)];
    const scripts = [...cdnScripts, ...entries.map((file) => `<script type="module" src="./${file}"></script>`)];

    return [
      "<!doctype html>",
      '<html lang="en">',
      "  <head>",
      '    <meta charset="UTF-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      "    <title>Client</title>",
      ...links.map((tag) => `    ${tag}`),
      "  </head>",
      "  <body>",
      '    <div id="app"></div>',
      ...scripts.map((tag) => `    ${tag}`),
      "  </body>",
      "</html>",
      "",
    ].join("\n");
  }

}
