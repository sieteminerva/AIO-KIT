# TypeScript Target (`ts`)

<!-- general:begin -->

The deferred migration target. `src-ts/` mirrors the client, server, and consumer trees so sources
can move file-by-file to TypeScript without a rewrite; it is typecheck-only today and not wired
into the Apps Script build.

<!-- general:end -->

## Purpose

Prove a file is type-safe before it moves. The build plugin transpiles per file (no bundler
type-check), so this project is the one place a real `tsc` run happens. The pure-JS pipeline stays
the shipping path until every tree is migrated.

## Architecture

| Path            | Mirrors                                                        |
| --------------- | -------------------------------------------------------------- |
| `client/`       | `src-client/`                                                  |
| `server/`       | `src-server/`                                                  |
| `consumer/`     | `src-consumer/`                                                |
| `tsconfig.json` | Typecheck-only project (`strict`, `isolatedModules`, `noEmit`) |

## Entry & Contract

- `tsconfig.json` deliberately has **no** `moduleDetection: "force"`: server files are Apps Script
  globals, and TypeScript must keep treating them as globals so they see each other.
- `isolatedModules` mirrors the per-file transpile used by `TsService`; anything that only works
  in a whole-program build is invalid here.
- Gate: `npm run typecheck:ts`. A file may move only when this project is clean.
- Do not add runtime imports/exports to server files: they execute as global scripts in GAS.
- The `gas:ts` build modes exist but are **not** the default; `gas:multi` stays authoritative.

## Related

- `../src-client/README.md`, `../src-server/README.md`, `../src-consumer/README.md` — the trees
  being mirrored.
- `.tools/apps-script-build-plugin/services/ts/` — the transpile step.
