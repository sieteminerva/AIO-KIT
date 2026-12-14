# AIO-KIT

> **AIO = Automating Input Output.** One CLI for scaffolding, converting, generating, and processing.

[![Node](https://img.shields.io/badge/node-%3E%3D16-brightgreen)](package.json)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](package.json)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**AIO-KIT** is an interactive command-line toolkit (`aio`) that bundles project scaffolding, mock data generation, file/image conversion, SVG and OCR utilities, a multi-provider AI text processor, and a build/publish pipeline into a single workflow.

## Features

- **Project scaffolding** — AIO-UI (Vite + TypeScript), design, website, WARNA workspace, Google Apps Script, and hybrid mobile structures.
- **Mock data generator** — JSON datasets from ready-made or custom schemas.
- **File conversion** — html ↔ json ↔ markdown ↔ csv ↔ yaml, plus more.
- **Image tools** — format conversion, production optimization, and SVG processing.
- **OCR** — extract text from images (Tesseract.js).
- **Text processor** — summarize, translate, purify, replace, split, merge, compare, analyze, and find matches.
- **Multi-provider AI** — Google Gemini as primary with Groq and OpenRouter fallbacks (free tier).
- **Free translation** — through a Google Apps Script REST endpoint, no billing required.
- **Build & publish** — Vite build targets and declaration index generation.

## Requirements

- **Node.js >= 16** (18+ recommended; `npx` from GitHub works best on 18+).
- Optional API keys for AI/translation features (see [Configuration](#configuration)).

> **OCR note:** OCR needs `src/lib/data/*.traineddata`, which is git-ignored. A `npx`/git install does not include it, so OCR requires the data files to be present locally.

## Installation

### Run instantly with npx (no npm publish needed)

`npx` can install straight from the GitHub repository, so you do **not** need to publish to npm:

```bash
# Run a command directly
npx github:sieteminerva/AIO-KIT start

# Pin a branch or tag
npx github:sieteminerva/AIO-KIT#main textminator -e summarized

# Or install globally from GitHub
npm install -g github:sieteminerva/AIO-KIT
aio start
```

> On first run, npm executes the `prepare` script (`tsc` + asset copy) to build `dest/`, so the initial launch is slower. Node >= 18 is recommended for `npx`.

### From a local clone

```bash
git clone https://github.com/sieteminerva/AIO-KIT.git
cd AIO-KIT
npm install
npm run build   # tsc + copy assets + npm link -> `aio` available
```

### From npm (once published)

```bash
npm install -g aio-kit
```

## Usage

```bash
aio            # interactive help / command list
aio start      # main interactive menu
aio --help
```

## Commands

| Command           | Aliases          | Description                                             |
| ----------------- | ---------------- | ------------------------------------------------------- |
| `aio start`       | `S`, `s`         | Main interactive menu.                                  |
| `aio new`         | `n`, `N`         | Scaffold a new project (`-n <name>`, `-t <type>`).      |
| `aio gas sub`     | —                | Generate one GAS sub-project `src-<name>` (`-t`, `-l`). |
| `aio generator`   | `g`, `G`         | Generate mockup JSON data (`-p <path>`, `-s <schema>`). |
| `aio utility`     | `u`, `U`, `util` | File utility tasks (`-p`, `-n`, `-o`).                  |
| `aio textminator` | `t`, `T`, `text` | Text processing (`-e <engine>`).                        |
| `aio build`       | `b`, `B`         | Project build (`-e vite`).                              |
| `aio file`        | `f`, `F`         | Convert files (`-n`, `-p`, `-o`).                       |
| `aio image`       | `I`, `img`       | Convert/process images (`-n`, `-p`).                    |
| `aio optimizer`   | `o`, `Opt`       | Optimize images for production (`-p`, `-n`).            |
| `aio publish`     | `P`, `compile`   | Generate `index.js` / `index.d.ts` (`-p`, `-n`).        |

### 1. Start

```bash
aio start          # opens the main menu
aio S              # alias
```

### 2. Project scaffolding

```bash
aio new                     # pick a project type from the menu
aio new -n my-app           # pre-fill the folder name
aio new -n my-app -t gas    # skip the type menu (`-t <type>`)
```

Project types: **AIO-UI**, design, website, Google Apps Script, WARNA workspace, hybrid mobile.

#### AIO-UI app (`--type=aio-ui`)

Scaffolds a fully wired **Vite + TypeScript** `@aio-ui` app. The component/module catalogue
is fetched live from the AIO-UI `releases` branch on GitHub (no local AIO-UI checkout
needed), and the colour presets ship with AIO-KIT. Interactive prompts mirror the flags.

```bash
# interactive
aio new -n my-app --type=aio-ui

# non-interactive (all flags)
aio new -n my-app --type=aio-ui --pages="home, about" \
  --components=badge,table --modules=animations --preset=gum --yes

# single-page app (no router, no menu)
aio new -n app --type=aio-ui --single --components=form --preset=random --yes
```

| Flag                   | Default       | Meaning                                                                     |
| ---------------------- | ------------- | --------------------------------------------------------------------------- |
| `-t, --type <type>`    | — (menu)      | Skip the type menu; e.g. `aio-ui`.                                          |
| `--single`             | off           | Single-page app (no `@aio-ui/router`, no menu).                             |
| `--pages <a,b>`        | `home, about` | Multi-page route labels.                                                    |
| `--components <list>`  | none          | Component names, `all`/`none`, or 1-based indexes.                          |
| `--modules <list>`     | none          | Module names, `all`/`none` (e.g. `animations`, `event-emitter`, `http-service`). |
| `--preset <n\|label>`  | random        | Colour preset index/label, or `random`.                                     |
| `--variant <variant>`  | `aio`         | Project variant.                                                            |
| `-y, --yes`            | off           | Accept defaults for anything not passed as a flag.                          |

Generation aborts if the target folder already exists. Then:

```bash
cd my-app
npm install
npm run dev
```

#### Google Apps Script sub-project

`aio new` scaffolds a **full** project (build pipeline + optional AIO-WARNA). To add a
separate Apps Script sub-project inside an existing codebase — pushed manually with
`clasp` and kept outside the root build pipeline — use `aio gas sub`:

```bash
aio gas sub addon --type consumer --library-id <id>   # AIO-GAS-CMS consumer shell
aio gas sub tool  --type server                        # plain server stub
aio gas sub core  -p ./my-codebase --force             # overwrite existing
```

- Output: `src-<name>/` with its own `appsscript.json`, `.clasp.json`, and `.claspignore`.
- `--type server|consumer` (default `server`).
- `--library-id` sets the CRM library id (consumer only; defaults to AIO-GAS-CMS).
- `--force` overwrites an existing `src-<name>` folder.
- The root build only handles `src-client` + `src-server` / `src-ts`.
- Next step: `cd src-<name> && clasp push`.

### 3. Mock data generator

```bash
aio generator -p ./data -s user
aio generator -p ./data
```

### 4. Utility tasks

```bash
aio utility -p ./my/path -n myFile.txt
aio U
```

### 5. Text processing

```bash
aio textminator
aio text -e summarized
aio T -e translate
aio textminator -e split
```

#### Text engines

| Engine       | Description                                             |
| ------------ | ------------------------------------------------------- |
| `summarized` | Summarize a document using the multi-provider AI chain. |
| `translate`  | Translate a document via the free Apps Script endpoint. |
| `purify`     | Collapse extra whitespace.                              |
| `replace`    | Replace tagged placeholders.                            |
| `split`      | Split into fixed-size chunks.                           |
| `merge`      | Concatenate multiple files.                             |
| `compare`    | Line-by-line diff of two files (interactive).           |
| `analyze`    | Character/word/line/unique-word statistics.             |
| `findMatch`  | Find matching lines by string or regex.                 |
| `ocr`        | Extract text from images (interactive).                 |

> `-e` accepts `summarized`, `translate`, `split`, `findMatch`, `purify`, `analyze`, `replace`, and `merge`. The interactive menu additionally offers `compare` and `ocr`.

### 6. Build

```bash
aio build
aio build -e vite
```

Builds Vite targets for Google Apps Script, website development, or documentation.

### 7. File conversion

Converts documents between structured formats. It scans the current directory, lets you multi-select files, converts them, and writes the result beside the source with the new extension.

```bash
aio file                              # interactive: pick a task, then select files
aio file --name data.json -p . --options true
aio F
```

Options:

| Flag                   | Description                                           |
| ---------------------- | ----------------------------------------------------- |
| `-n, --name <file>`    | Seed a file name.                                     |
| `-p, --path <dir>`     | Source/target directory.                              |
| `-o, --options <true>` | Extra options forwarded to the HTML parser/converter. |

Implemented conversion tasks (also reachable from `aio utility`):

| Task             | From → To         |
| ---------------- | ----------------- |
| html to json     | `.html` → `.json` |
| html to markdown | `.html` → `.md`   |
| markdown to html | `.md` → `.html`   |
| json to csv      | `.json` → `.csv`  |
| csv to json      | `.csv` → `.json`  |
| json to yaml     | `.json` → `.yaml` |
| yaml to json     | `.yaml` → `.json` |
| csv to yaml      | `.csv` → `.yaml`  |
| yaml to csv      | `.yaml` → `.csv`  |

Example: convert selected YAML files to CSV —

```bash
aio file        # choose "yaml to csv", then select files
```

Output keeps the base name and swaps the extension (`posts.yaml` → `posts.csv`).

### 8. Image processing

Converts images between formats and applies resize, watermark, and encoder options.

```bash
aio image                             # interactive
aio image --name picture.png --path ./output
aio img -n logo.webp -p ./assets
aio image
```

Options:

| Flag                | Description              |
| ------------------- | ------------------------ |
| `-n, --name <file>` | Image file or subfolder. |
| `-p, --path <dir>`  | Source/target directory. |

Flow: select image(s) → choose output format → configure options → confirm output name. Output uses the `converted` suffix.

- **Input formats:** `jpg`, `jpeg`, `png`, `webp`, `gif`, `tiff`, `avif`, `svg`.
- **Output formats (Sharp):** `jpg`/`jpeg`, `png`, `webp`, `gif`, `tiff`, `avif`.

Advanced options:

| Option           | Details                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Resize           | enable resize, `maxWidth` (default `1000`), optional 1:1 crop (`squared`).                                                      |
| Watermark        | enable + position: center, north, northeast, east, southeast, south, southwest, west, northwest.                                |
| Quality          | `1–100` (default `80`).                                                                                                         |
| JPEG             | progressive, chroma subsampling, trellis quantisation, overshoot deringing, optimize scans/coding, quantization table, mozjpeg. |
| AVIF             | quality (1–100), effort (0–9), chroma subsampling (`4:2:0`/`4:4:4`), lossless, bit depth (8/10/12).                             |
| PNG / WebP / GIF | format-specific encoder options (compression/effort/lossless, etc.).                                                            |

```bash
aio image       # select files, choose webp, set resize + quality
```

### 9. Image optimizer

Produces production-ready assets: smaller files, optional resize/watermark, and SVGO-based SVG optimization.

```bash
aio optimizer
aio optimizer -p ./images -n myImage.png
aio Opt -p . -n picture.jpg
```

Options:

| Flag                | Description             |
| ------------------- | ----------------------- |
| `-p, --path <dir>`  | Source directory.       |
| `-n, --name <file>` | File or subfolder name. |

Output format choice: **webp**, **avif**, **png**, or **svg**.

- **Raster (webp/png):** resize + watermark prompts, quality (default `70`), and automatic tuning — JPEG gets `mozjpeg` + `progressive`; PNG gets `compressionLevel 8` + `progressive`. Output uses the `optimized` suffix.
- **SVG:** optimized with SVGO. Pick a preset (`default`, `svgo-preset-lite`, `svgo-preset-default`, `css-icon`) and plugins (`cleanupIDs`, `removeComments`, `convertShapeToPath`, `mergePaths`, `cssStyle`, `removeRasterImages`).

```bash
aio optimizer   # choose svg → select .svg files → configure SVGO presets
```

### 10. Publish / compile declarations

```bash
aio publish -p ./src
aio publish -p ./lib -n main
```

## AI providers (summarize)

`summarized` uses `AiServiceProviders`, an ordered chain with automatic fallback. Providers without a key are skipped.

| Priority     | Provider      | Env key                    | Default model                    |
| ------------ | ------------- | -------------------------- | -------------------------------- |
| 1 (primary)  | Google Gemini | `GOOGLE_AI_STUDIO_API_KEY` | `gemini-flash-lite-latest`       |
| 2 (fallback) | Groq          | `GROQ_API_KEY`             | `qwen/qwen3.8-27b`               |
| 3 (fallback) | OpenRouter    | `OPEN_ROUTER_API_KEY`      | `google/gemma-4-26b-a4b-it:free` |

Optional overrides:

- `AI_PROVIDER_ORDER` — reorder or restrict the chain, e.g. `groq,google`.
- `AI_MODEL_<NAME>` — override a model, e.g. `AI_MODEL_GOOGLE`.

```typescript
import { AiServiceProviders } from "./class/AiServiceProviders.js";

const ai = AiServiceProviders.fromEnv();
const summary = await ai.chat([{ role: "user", content: "Summarize: ..." }]);
```

## Translation (free, no billing)

`translate` calls a Google Apps Script web app that wraps `LanguageApp.translate` — no Cloud Translation billing required.

### 1. Copy the translate app template

> 👉 [**Click here to copy the template**](https://script.google.com/d/1E_VymhHNzXZjJK5-Rz6k7NmUztodkkkWS7k-TPxuTRZh_GI4e2Bugu2u/edit?usp=sharing/copy)

This copies the Apps Script project into your Google Drive.

### 2. Deploy it as a web app

1. Open the copied project in the Apps Script editor.
2. **Project Settings → Script Properties → Add property**: `API_KEY` = your shared secret (e.g. `AIO-KIT-123`).
3. **Deploy → New deployment → Web app**.
4. Set **Execute as: Me** and **Who has access: Anyone**.
5. Click **Deploy** and authorize when prompted.
6. Copy the **Web app URL** (ends with `/exec`).
7. Add it to `.env`:

```env
TRANSLATE_APP_URL="https://script.google.com/macros/s/xxxx/exec"
TRANSLATE_APP_KEY="AIO-KIT-123"
```

> After editing the script, use **Deploy → Manage deployments → Edit → Version: New version → Deploy** so the URL stays the same.

### 3. Verify

```bash
curl -sL "$TRANSLATE_APP_URL?text=Hello%20world&target=id&key=AIO-KIT-123"
# {"translatedText":"Halo dunia","cached":false}
```

Then run:

```bash
aio textminator -e translate
```

Large documents are chunked automatically, and transient failures (throttling, 5xx, timeouts) are retried with exponential backoff + jitter.

## Configuration

Create a `.env` in the project root (loaded from the current directory, then the package root):

> When running via `npx` from GitHub, the package lives in a cache with no `.env` — export these variables in your shell, or place a `.env` in the directory you run the command from.

```env
# AI providers (free tier)
GOOGLE_AI_STUDIO_API_KEY="your-gemini-key"
GROQ_API_KEY="your-groq-key"
OPEN_ROUTER_API_KEY="your-openrouter-key"

# Optional
# AI_PROVIDER_ORDER="google,groq,openrouter"

# Free translation endpoint (Google Apps Script)
TRANSLATE_APP_URL="https://script.google.com/macros/s/.../exec"
TRANSLATE_APP_KEY="your-shared-secret"
```

## Project structure

```
src/
  class/      # core classes (TextProcessor, AiServiceProviders, FileOperation, ...)
  class/aio-ui/  # AIO-UI scaffolder engine (catalogue, theme, templates)
  modules/    # public barrels used by typedoc
  prompts/    # interactive CLI prompts
  lib/        # templates, data, scripts
dest/         # build output (generated, git-ignored)
tsdoc/        # generated API docs (TypeDoc, read-only)
```

## Development

| Script               | Description                                |
| -------------------- | ------------------------------------------ |
| `npm run dev`        | Run the CLI from source with `tsx`.        |
| `npm run build:dist` | `tsc` + copy assets (no global link).      |
| `npm run build`      | `build:dist` + `npm link`.                 |
| `npm start`          | Run the built CLI (`dest/index.js`).       |
| `npm run tsdoc`      | Generate API docs (TypeDoc) into `tsdoc/`. |

## Contributing

1. Fork the repository.
2. Create a branch for your feature or fix.
3. Commit your changes.
4. Push and open a pull request.

## License

This project is licensed under the MIT License.

## Support

Open an issue on the GitHub repository for bugs or questions.

## Changelog

See `CHANGELOG.md` for version history.

## Roadmap

- [ ] Add automated tests (jest / vitest).
- [ ] Expand file conversion options.
- [ ] Add more AI providers and model presets.
- [ ] Add support for additional project templates.
