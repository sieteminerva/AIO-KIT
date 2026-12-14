#!/usr/bin/env node --no-warnings

import * as dotenv from 'dotenv';
import { Option, program as aio } from 'commander';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueBright, greenBright } from 'yoctocolors';
import type { AioTextProcessorMethods } from './class/TextProcessor.class.js';

// Resolve `.env` from the current directory first, then fall back to the package
// root (`dest/..`) so the linked `aio` binary still finds it when run elsewhere.
const DEST_ROOT = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = dirname(DEST_ROOT);
dotenv.config();
dotenv.config({ path: join(PACKAGE_ROOT, '.env') });

// Command modules are imported lazily inside each action, so `aio --version`
// and `aio --help` never pay for the heavy dependency graph.

/**
 * Early warning for an incomplete build.
 *
 * `dest/` is generated: `tsc` writes the JS, but `compileAssets.mjs` is what copies
 * `lib/templates` and `lib/data`. Run `tsc` alone and the CLI starts happily while
 * every command that needs a template or an asset fails later, deep inside a prompt.
 * One check at the root command turns that into a single actionable line.
 */
const REQUIRED_ASSETS: Array<{ path: string; hint: string; }> = [
  {
    path: join(DEST_ROOT, 'lib', 'templates', 'WARNA', 'warna.manifest.json'),
    hint: 'WARNA template (aio new / aio warna)',
  },
  { path: join(DEST_ROOT, 'lib', 'data'), hint: 'OCR + model data (aio text, aio image)' },
];

const missingAssets = REQUIRED_ASSETS.filter((asset) => !existsSync(asset.path));
if (missingAssets.length > 0) {
  console.warn('\n[WARN] Incomplete build — missing generated assets in dest/:');
  for (const asset of missingAssets) {
    console.warn(`  - ${asset.hint}: ${asset.path.replace(DEST_ROOT, 'dest')}`);
  }
  console.warn('  Fix: npm run build   (or: npx tsc && node compileAssets.mjs)\n');
}

/**
 * Defines the 'aio' command for the CLI.
 * This command serves as the entry point to display the list of all available CLI commands.
 * It allows users to know available commands of the application.
 *
 * @example
 * ```bash
 * 
 *    // To start the prompt:
 *    aio 
 * 
 * ```
 */
aio
  .version('1.0.0')
  .description(blueBright(`Welcome, use it with care!`));


/**
 * Defines the 'start' command for the CLI.
 * This command serves as the entry point to display the main list of available CLI commands.
 * It allows users to navigate through different features of the application.
 *
 * @param {string} [options.name] - An optional file name.
 * @param {string} [options.path] - An optional destination path location.
 *
 * @example
 * ```bash
 * 
 *    // To start the main dialog prompt:
 *    aio start
 *    aio start --name myFile --path /my/path
 * 
 * ```
 */
aio
  .command('start')
  .aliases(['S', 's'])
  .option('--name [filename]', 'file name')
  .option('--path [path]', 'destination path location')
  .description(`${greenBright(`[Usage] >>`)} Main List of the CLI Commands!`)
  .addHelpText('after', `\n'Aio Start' only starter page that contain a list of every available features.`)
  .action(async (options) => {
    const { MainDialogPrompt } = await import('./prompts/main.prompt.js');
    await MainDialogPrompt(options.name, options.path);
  });

/**
 * Defines the 'new' command for the CLI.
 * This command is used to scaffold a new project structure.
 * It takes an optional project name as input.
 *
 * @param {object} options - The options object.
 * @param {string} [options.name] - The name of the project to be created.
 *
 * @example
 * ```bash
 * 
 *     // To create a new project named 'my-new-project':
 *     aio new -n my-new-project
 * 
 * ```
 */
aio
  .command('new')
  .aliases(['n', 'N'])
  .option('-n, --name [name]', 'project name')
  .option('-t, --type <type>', 'project type (e.g. aio-ui, gas, website)')
  .option('--single', 'AIO-UI: single-page app (no router, no menu)')
  .option('--pages <list>', 'AIO-UI: comma-separated page labels (multi-page)')
  .option('--components <list>', 'AIO-UI: component names, or all/none (also 1-based indexes)')
  .option('--modules <list>', 'AIO-UI: module names, or all/none')
  .option('--preset <preset>', 'AIO-UI: colour preset index/label, or random')
  .option('--variant <variant>', 'AIO-UI: project variant (default aio)')
  .option('-y, --yes', 'accept defaults for anything not passed as a flag')
  .description(`${greenBright('[Usage] >>')} Scaffolding Project Structures.`)
  .action(async (options) => {
    const { CreateProjectPrompt } = await import('./prompts/New/CreateProject.prompt.js');
    await CreateProjectPrompt(options.name, options);
  });


/**
 * Defines the 'generator' command for the CLI.
 * This command is used to generate mockup data based on a specified schema.
 * It allows users to define the destination path and the data schema.
 *
 * @param {object} options - The options object.
 * @param {string} [options.path] - The destination path where the generated data will be saved.
 * @param {string} [options.schema] - The schema to use for generating the data.
 *
 * @example
 * ```bash
 * 
 *    // To generate mockup data with a specific schema and save it to a specific path:
 *    aio generator -p ./data -s userSchema
 *    // To generate mockup data with default schema and save it to a specific path:
 *    aio generator -p ./data
 * 
 * ```
 */
aio
  .command('generator')
  .aliases(['g', 'G'])
  .option('-p, --path [path]', 'destination path location')
  .option('-s, --schema [schema]', 'data schema', undefined)
  .description(`${greenBright('[Usage] >>')} Generating Mockup Data.`)
  .action(async (options) => {
    const { DataGeneratorPrompt } = await import('./prompts/Generator/DataGenerator.prompt.js');
    await DataGeneratorPrompt(options.path, options.schema);
  });

/**
 * Defines the 'utility' command for the CLI.
 * This command serves as an entry point for various utility functions that can be applied to files.
 * It allows users to specify a source path and an optional file name to perform operations on.
 *
 * The command supports the following options:
 * - `-p, --path [path]`: Specifies the source path location where the file is located.
 * - `-n, --name [filename]`: Specifies the name of the file to be processed.
 *
 * After receiving the path and file name, it calls the `SelectUtilityPrompt` function to display a list of available utility operations.
 *
 * @param {object} options - The options object.
 * @param {string} [options.path] - The source path location.
 * @param {string} [options.name] - The name of the file.
 *
 * @example
 * ```bash
 * 
 *    // To start the utility prompt with a specific path and file name: 
 *    aio utility -p ./my/path -n myFile.txt
 * 
 * ```
 */
aio
  .command('utility')
  .aliases(['u', 'U', 'util'])
  .option('-p, --path [path]', 'source path location')
  .option('-n, --name [filename]', 'file name')
  .option('-o, --options [options]', 'file conversion options')
  .description(`${greenBright('[Usage] >>')} Processing File Input`)
  .action(async (options) => {
    const { SelectUtilityPrompt } = await import('./prompts/Utility/SelectUtility.prompt.js');
    await SelectUtilityPrompt(options.path, options.name, options.options);
  });

/**
 * Defines the 'textminator' command for the CLI.
 * This command is used to process text data using various methods.
 * It allows users to specify the processing engine to use, such as 'summarized', 'translate', 'split', etc.
 *
 * @param {object} options - The options object.
 * @param {string} options.engine - The text processing method to use.
 *                                   Available choices: 'summarized', 'translate', 'split', 'findMatch', 'purify', 'analyze', 'replace', 'merge'.
 *
 * @example
 * ```bash
 * 
 *    // To summarize a text:
 *    aio textminator -e summarized
 *    // To translate a text:
 *    aio textminator -e translate
 *    // To split a text:
 *    aio textminator -e split
 * 
 * ```
 */
aio
  .command('textminator')
  .aliases(['t', 'T', 'text'])
  .addOption(new Option('-e, --engine <method>', 'text processor method to use.')
    .choices(['summarized', 'translate', 'split', 'findMatch', 'purify', 'analyze', 'replace', 'merge']))
  .description(`${greenBright('[Usage] >>')} Processing Text Data Input`)
  .action(async (options: { engine: AioTextProcessorMethods; }) => {
    const { TextProcessorPrompt } = await import('./prompts/Text/prompt.js');
    await TextProcessorPrompt(options.engine);
  });



aio
  .command('build')
  .aliases(['b', 'B'])
  .option('--path [path]', 'destination path location')
  .addOption(new Option('-e, --engine <method>', 'build processor to use.')
    .choices(['vite',]))
  .description(`${greenBright('[Usage] >>')} Project Build System.`)
  .action(async (options) => {
    const { SelectBuildPrompt } = await import('./prompts/Build/prompts.js');
    await SelectBuildPrompt(options.path, options);
  });

/**
 * Defines the 'file' command for the CLI.
 * This command is used to convert files from one format to another.
 * It allows users to specify the file name and the destination path.
 *
 * @param {object} options - The options object.
 * @param {string} [options.name] - The name of the file to be converted.
 * @param {string} [options.path] - The destination path where the converted file will be saved.
 * @param {string} [options.options] - The file converter options.
 * 
 * @example
 * ```bash
 * 
 *    // To convert a file named 'myFile.txt' and save it to the './output' directory:
 *    aio file --name myFile.txt --path ./output
 *    // To convert a file named 'data.json' and save it to the current directory:
 *    aio file --name data.json --path .
 *    // To convert a file named 'template.html' with defined options and save it to the current directory:
 *    aio file --name html.json --path . --options true
 *    // To start the file converter prompt without specifying a file name or path:
 *    aio file
 * 
 * ```
 */
aio
  .command('file')
  .aliases(['f', 'F'])
  .option('-n, --name [filename]', 'file name')
  .option('-p', '--path [path]', 'destination path location')
  .option('-o', '--options [options]', 'file conversion options')
  .description(`${greenBright('[Usage] >>')} Converting File Input to different format.`)
  .action(async (options) => {
    const { SelectFileConverterPrompt } = await import('./prompts/File/prompt.js');
    await SelectFileConverterPrompt(options.path, options.name, options.options);
  });


/**
 * Defines the 'publish' command for the CLI.
 * This command is used to generate `index.d.ts` and `index.js` files, typically for publishing a library or module.
 * It allows users to specify the source path and an optional file name.
 * If no file name is provided, it defaults to 'index'.
 *
 * @param {object} options - The options object.
 * @param {string} [options.path] - The source path location.
 * @param {string} [options.name] - The name of the file (defaults to 'index' if not provided).
 *
 * @example
 * ```bash
 * 
 *    // To generate index files in the './src' directory:
 *    aio publish -p ./src
 *    // To generate index files with the name 'main' in the './lib' directory:
 *    aio publish -p ./lib -n main
 * 
 * ```
 */
aio
  .command('publish')
  .aliases(['P', 'compile'])
  .option('-p, --path [path]', 'source path location')
  .option('-n, --name [filename]', 'file name')
  .description(`${greenBright('[Usage] >>')} Generate index.d.ts & index.js files`)
  .action(async (options) => {
    const { CompileDeclarationsFilesPrompt } = await import('./prompts/Utility/CompileDeclarationsFiles.prompt.js');
    await CompileDeclarationsFilesPrompt(options.path, options.name ? options.name : 'index');
  });

/**
 * Defines the 'image' command for the CLI.
 * This command is used to process image files, such as converting them to different formats.
 * It allows users to specify the file name and the destination path.
 *
 * @param {object} options - The options object.
 * @param {string} [options.name] - The name of the image file to be processed.
 * @param {string} [options.path] - The destination path where the processed image will be saved.
 *
 * @example
 * ```bash
 * 
 *    // To process an image file named 'myImage.png' and save it to the './output' directory:
 *    aio image --name myImage.png --path ./output
 *    // To process an image file named 'picture.jpg' and save it to the current directory:
 *    aio image --name picture.jpg --path .
 *    // To start the image processor prompt without specifying a file name or path:
 *    aio image
 * 
 * ```
 *
 */
aio
  .command('image')
  .aliases(['I', 'img'])
  .option('--name [filename]', 'file name')
  .option('--path [path]', 'destination path location')
  .description(`${greenBright('[Usage] >>')} Processing Image Input.`)
  .action(async (options) => {
    const { ImageConverterPrompt } = await import('./prompts/Image/ImageConverter.prompt.js');
    await ImageConverterPrompt(options.path, options.name);
  });

/**
 * Defines the 'optimizer' command for the CLI.
 * This command is used to optimize image files for production, reducing their file size while maintaining quality.
 * It allows users to specify the source path and the file name of the image to be optimized.
 *
 * @param {object} options - The options object.
 * @param {string} [options.path] - The source path location where the image file is located.
 * @param {string} [options.name] - The name of the image file to be optimized.
 *
 * @example
 * ```bash
 * 
 *    // To optimize an image file named 'myImage.png' located in the './images' directory:
 *    aio optimizer -p ./images -n myImage.png
 *    // To optimize an image file named 'picture.jpg' located in the current directory:
 *    aio optimizer -p . -n picture.jpg
 *    // To start the image optimizer prompt without specifying a file name or path:
 *    aio optimizer
 * 
 * ```
 *
 */
aio
  .command('optimizer')
  .aliases(['o', 'Opt'])
  .option('-p, --path [path]', 'source path location')
  .option('-n, --name [filename]', 'file name')
  .description(`${greenBright('[Usage] >>')} Optimized image files for production.`)
  .action(async (options) => {
    const { ImageOptimizerPrompt } = await import('./prompts/Image/ImageOptimizer.prompt.js');
    await ImageOptimizerPrompt(options.path, options.name);
  });

/**
 * Defines the 'gas' command group for Google Apps Script sub-projects.
 *
 * `aio gas sub <name>` renders one standalone sub-project into `src-<name>` from the
 * reusable template blocks. Sub-projects are pushed manually with `clasp push`; the root
 * build pipeline remains single-project (`src-client` + `src-server` / `src-ts`).
 *
 * @example
 * ```bash
 *
 *    aio gas sub addon --type consumer --library-id <id>
 *
 * ```
 */
const gasCommand = aio
  .command('gas')
  .description(`${greenBright('[Usage] >>')} Google Apps Script sub-project utilities.`);

gasCommand
  .command('sub <name>')
  .option('-p, --path [path]', 'destination path location')
  .option('-t, --type <type>', 'project type: server | consumer', 'server')
  .option('-l, --library-id <id>', 'AIO-GAS-CMS library id (consumer)')
  .option('-f, --force', 'overwrite an existing src-<name> folder')
  .description('Generate a standalone Apps Script sub-project (src-<name>) for manual clasp push.')
  .action(async (name, options) => {
    const { GasSubPrompt } = await import('./prompts/New/GasSub.prompt.js');
    await GasSubPrompt(name, options);
  });


aio.parse(process.argv);

const NO_COMMAND_SPECIFIED = aio.args.length === 0;

if (NO_COMMAND_SPECIFIED) aio.help();
