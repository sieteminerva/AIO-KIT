import ts from "typescript";
import { dirname, join, relative, resolve } from "path";
import { FileSystem } from "../../core/FileSystem.js";
import { iPluginContext } from "../../interface.js";

interface TsBuildOptions {
  sourceRoot?: string;
  clientSourceDir?: string;
  serverSourceDir?: string;
  generatedManifest?: string;
  target?: string;
}

/** Compiles TS sources into the existing client and server trees. */
export class TsService {
  private readonly root: string;
  private readonly sourceRoot: string;
  private readonly clientSourceDir: string;
  private readonly serverSourceDir: string;
  private readonly generatedManifest: string;
  private readonly target: ts.ScriptTarget;
  private generatedOutputs: string[] = [];
  private previousOutputs = new Set<string>();

  constructor(private readonly context: iPluginContext, options: TsBuildOptions = {}) {
    this.root = context.root;
    this.sourceRoot = resolve(this.root, options.sourceRoot || context.paths?.typescriptRoot || "src-ts");
    this.clientSourceDir = resolve(this.sourceRoot, options.clientSourceDir || "client");
    this.serverSourceDir = resolve(this.sourceRoot, options.serverSourceDir || "server");
    this.generatedManifest = resolve(this.root, options.generatedManifest || ".ts-build-manifest.json");
    this.target = this._getTarget(options.target || context.paths?.typescriptTarget || "ES2020");
  }

  /** Compile TS sources into paths.sourceRoot and paths.outputRoot before Vite resolves entries. */
  compile(): string[] {
    if (!FileSystem.exists(this.sourceRoot)) {
      throw new Error(`[Apps Script TS] Source directory not found: ${this.sourceRoot}`);
    }

    this._loadPreviousOutputs();
    const clientFiles = FileSystem.exists(this.clientSourceDir) ? this._listTypeScript(this.clientSourceDir) : [];
    const serverFiles = FileSystem.exists(this.serverSourceDir) ? this._listTypeScript(this.serverSourceDir) : [];
    if (clientFiles.length + serverFiles.length === 0) {
      this._removePreviousOutputs();
      FileSystem.ensureDirectory(dirname(this.generatedManifest));
      FileSystem.write(this.generatedManifest, "[]");
      console.log(`[Apps Script TS] No TypeScript sources found under ${this.sourceRoot}; continuing with configured JavaScript sources.`);
      return [];
    }

    const clientOutputRoot = resolve(this.root, this.context.paths?.sourceRoot || "src-client");
    const serverOutputRoot = resolve(this.root, this.context.paths?.outputRoot || "src-server");
    const compiledOutputs = new Map<string, string>();
    const compiledClientFiles: string[] = [];

    for (const sourceFile of clientFiles) {
      const outputFile = this._getOutputPath(sourceFile, this.clientSourceDir, clientOutputRoot);
      this._addCompiledOutput(compiledOutputs, sourceFile, outputFile, true);
      compiledClientFiles.push(outputFile);
    }

    for (const sourceFile of serverFiles) {
      const outputFile = this._getOutputPath(sourceFile, this.serverSourceDir, serverOutputRoot);
      this._addCompiledOutput(compiledOutputs, sourceFile, outputFile, false);
    }

    const outputPaths = [...compiledOutputs.keys()];
    if (new Set(outputPaths).size !== outputPaths.length) {
      throw new Error("[Apps Script TS] Multiple TS source files map to the same JavaScript output path.");
    }

    this._removePreviousOutputs();
    for (const [outputFile, javascript] of compiledOutputs) {
      FileSystem.ensureDirectory(dirname(outputFile));
      FileSystem.write(outputFile, javascript);
      this.generatedOutputs.push(outputFile);
    }

    FileSystem.ensureDirectory(dirname(this.generatedManifest));
    FileSystem.write(
      this.generatedManifest,
      JSON.stringify(this.generatedOutputs.map((path) => relative(this.root, path)), null, 2)
    );
    console.log(`[Apps Script TS] Compiled ${clientFiles.length} client and ${serverFiles.length} server file(s).`);
    return compiledClientFiles;
  }

  /** Remove only the generated JS files listed in this service's ownership manifest. */
  clean(): void {
    this._loadPreviousOutputs();
    this._removePreviousOutputs();
  }

  private _getOutputPath(sourceFile: string, inputRoot: string, outputRoot: string): string {
    const relativeOutput = relative(inputRoot, sourceFile).replace(/\.tsx?$/i, ".js");
    const outputFile = resolve(outputRoot, relativeOutput);
    if (inputRoot === this.serverSourceDir) {
      const normalizedOutput = relative(outputRoot, outputFile).replace(/\\/g, "/");
      const manifest = this.context.paths?.manifestFile || ".build-manifest.json";
      const include = this.context.paths?.includeFile || "include.js";

      if (normalizedOutput === include || normalizedOutput === manifest ||
        normalizedOutput.startsWith("client/") || normalizedOutput.startsWith("library/")) {
        throw new Error(`[Apps Script TS] Refusing to overwrite a build-generated server path: ${normalizedOutput}`);
      }
    }
    return outputFile;
  }

  private _removePreviousOutputs(): void {
    this.generatedOutputs = [];
    for (const output of this.previousOutputs) {
      if (FileSystem.exists(output)) FileSystem.remove(output);
    }
    this.previousOutputs.clear();
    if (FileSystem.exists(this.generatedManifest)) FileSystem.remove(this.generatedManifest);
  }

  private _loadPreviousOutputs(): void {
    this.previousOutputs.clear();
    if (!FileSystem.exists(this.generatedManifest)) return;

    let previous: string[];
    try {
      previous = JSON.parse(FileSystem.read(this.generatedManifest)) as string[];
    } catch (error) {
      throw new Error(`[Apps Script TS] Invalid generated-output manifest: ${this.generatedManifest}`, { cause: error });
    }
    if (!Array.isArray(previous) || previous.some((entry) => typeof entry !== "string")) {
      throw new Error(`[Apps Script TS] Invalid generated-output manifest format: ${this.generatedManifest}`);
    }
    for (const relativePath of previous) {
      const output = resolve(this.root, relativePath);
      const relativeOutput = relative(this.root, output);
      if (relativeOutput.startsWith("..") || relativeOutput.startsWith("/")) continue;
      this.previousOutputs.add(output);
    }
  }

  private _addCompiledOutput(
    outputs: Map<string, string>,
    sourceFile: string,
    outputFile: string,
    allowModules: boolean
  ): void {
    if (outputs.has(outputFile)) {
      throw new Error(`[Apps Script TS] Multiple TS sources map to ${relative(this.root, outputFile)}`);
    }
    outputs.set(outputFile, this._transpile(sourceFile, allowModules));
  }

  private _transpile(sourceFile: string, allowModules: boolean): string {
    const source = FileSystem.read(sourceFile);
    if (!allowModules) this._assertServerScript(source, sourceFile);
    const compilerOptions: ts.CompilerOptions = {
      target: this.target,
      module: allowModules ? ts.ModuleKind.ESNext : ts.ModuleKind.None,
      jsx: ts.JsxEmit.ReactJSX,
      sourceMap: false,
      inlineSourceMap: false,
      removeComments: false,
      rewriteRelativeImportExtensions: true,
    };

    const result = ts.transpileModule(source, {
      fileName: sourceFile,
      reportDiagnostics: true,
      compilerOptions,
    });

    const errors = (result.diagnostics || []).filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error);
    if (errors.length) {
      const details = errors.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")).join("\n");
      throw new Error(`[Apps Script TS] Could not compile ${relative(this.root, sourceFile)}:\n${details}`);
    }

    return result.outputText;
  }

  private _assertServerScript(source: string, sourceFile: string): void {
    const ast = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const hasRuntimeModuleSyntax = ast.statements.some((statement) => {
      if (ts.isImportDeclaration(statement)) {
        const clause = statement.importClause;
        if (!clause || clause.isTypeOnly) return false;
        if (clause.name || (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings))) return true;
        return !!clause.namedBindings && ts.isNamedImports(clause.namedBindings) &&
          clause.namedBindings.elements.some((item) => !item.isTypeOnly);
      }
      if (ts.isExportDeclaration(statement)) {
        if (statement.isTypeOnly) return false;
        return !statement.exportClause || !ts.isNamedExports(statement.exportClause) ||
          statement.exportClause.elements.some((item) => !item.isTypeOnly);
      }
      if (ts.isExportAssignment(statement)) return true;
      if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) return false;
      return ts.canHaveModifiers(statement) &&
        !!ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    });

    if (hasRuntimeModuleSyntax) {
      throw new Error(
        `[Apps Script TS] Server source ${relative(this.root, sourceFile)} uses runtime import/export syntax. ` +
        "Server files must use Apps Script global-script style; type-only imports are allowed."
      );
    }
  }

  private _listTypeScript(directory: string): string[] {
    return FileSystem.listRecursive(directory, (path) =>
      /\.tsx?$/i.test(path) && !/\.d\.ts$/i.test(path)
    );
  }

  private _getTarget(target: string): ts.ScriptTarget {
    const enumName = target.toUpperCase();
    const value = (ts.ScriptTarget as unknown as Record<string, ts.ScriptTarget>)[enumName];
    if (value === undefined) throw new Error(`[Apps Script TS] Unsupported TypeScript target: ${target}`);
    return value;
  }
}
