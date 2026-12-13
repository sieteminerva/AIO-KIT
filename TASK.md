# TASK — Command modular migration (Batch 1)

## Goal

Move AIO-KIT to per-command modules under `src/commands/`:
`<module>/commands.ts` (AioCommand manifest), `prompts/entry.ts`,
`engine/<name>.class.ts`, `README.md`, `index.ts` (typedoc entry).
Submodules (e.g. `textminator/ocr/`) mirror the same shape; shared code
inside a module goes to `shared/`, cross-module code to `src/core/`.

## Decisions

- Root: `src/commands/`; manifest in `commands.ts`, `index.ts` is typedoc-only.
- `SvgProcessor` stays in `image/` (`image/shared/svg/` if reused inside).
- Tests: `src/commands/**/__test__/` + root `__test__/`; `tsconfig` must
  exclude `**/__test__/**` so tests are not emitted to `dest/`.
- `optimizer` and `utility` are router/alias modules; redesign later.

## Commands

`start`, `new`, `generator`, `file`, `image`, `textminator` (+`ocr`),
`publish`, `build`, `gas`. Deferred: `optimizer`, `utility`.

## Batch 1 (next)

- [ ] `src/lib/command.ts` — `AioCommand` type:
      `name`, `aliases`, `order`, `description`, `options`, `configure?`, `run`.
- [ ] Loader in `src/index.ts` scanning `src/commands/*/commands.ts`;
      keep manual blocks until the pilot passes.
- [ ] Pilot `file`: `prompts/File` → `src/commands/file/prompts/entry.ts`;
      `FileConverter` → `engine/file.class.ts`.
- [ ] Gate: `aio --help` and `aio file -h` identical to pre-refactor;
      `npm run test`, `session lint`, `catalogue --check`.

## Batch 2

`textminator` (+`ocr`), `publish`, `build`, `new`, `gas`, `generator`.

## Batch 3 (needs redesign)

`image` (+`shared/svg`), `optimizer`, `utility`, `start`.

## Reference

Audit + proposal summary: this file. Legacy concept: `.archieves/TASKS.md`.
