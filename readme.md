# AIO-KIT

> **AIO = Automating Input Output.** One CLI for scaffolding, converting, generating, and processing.

[![Node](https://img.shields.io/badge/node-%3E%3D16-brightgreen)](package.json)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](package.json)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**AIO-KIT** is an interactive command-line toolkit (`aio`) that bundles project scaffolding, mock data generation, file/image conversion, SVG and OCR utilities, a multi-provider AI text processor, and a build/publish pipeline into a single workflow.

## Features

- **Project scaffolding** — design, website, WARNA workspace, and hybrid mobile structures.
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
| `aio new`         | `n`, `N`         | Scaffold a new project (`-n <name>`).                   |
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
aio new
aio new -n my-app
```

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

```bash
aio file --name myFile.txt --path ./output
aio file --name html.json --path . --options true
aio file
```

### 8. Image processing

```bash
aio image --name myImage.png --path ./output
aio image --name picture.jpg --path .
aio image
```

### 9. Image optimizer

```bash
aio optimizer -p ./images -n myImage.png
aio optimizer -p . -n picture.jpg
aio optimizer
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

`translate` sends chunks to a Google Apps Script web app that wraps `LanguageApp.translate`:

- `TRANSLATE_APP_URL` — the `/exec` deployment URL.
- `TRANSLATE_APP_KEY` — shared secret sent as the `key` parameter.

Large documents are chunked automatically, and transient failures are retried with exponential backoff + jitter.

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
  modules/    # public barrels used by typedoc
  prompts/    # interactive CLI prompts
  lib/        # templates, data, scripts
dest/         # build output (generated, git-ignored)
```

## Development

| Script               | Description                              |
| -------------------- | ---------------------------------------- |
| `npm run dev`        | Run the CLI from source with `tsx`.      |
| `npm run build:dist` | `tsc` + copy assets (no global link).    |
| `npm run build`      | `build:dist` + `npm link`.               |
| `npm start`          | Run the built CLI (`dest/index.js`).     |
| `npm run docs`       | Generate API documentation with typedoc. |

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
