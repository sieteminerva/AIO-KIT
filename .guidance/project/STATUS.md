# Session Logbook (Max 45 Lines)

> **Rule:** Max 3 cards, ≤ 4 lines/card + 1 pointer. Report cards first; open linked `TASK.md` only after user picks.

### 1. Command modular migration — next

Batch 1 = `src/lib/command.ts` + loader + pilot `file`; target `src/commands/<mod>/` (`commands.ts`, `prompts/entry.ts`, `engine/`, `index.ts`). Gate: `aio --help`/`aio file -h` identical, tests, lint, catalogue.
→ `TASK.md`

### 2. WARNA integration & gates — done

`.guidance` configured (`docsDir` tsdoc, dimensions, review ignore/patterns); `session`, `catalogue`, `review` all green.
→ `.guidance/manifest.json`

### 3. Docs & test hygiene — done

`docs/`→`tsdoc/`; `test/` split into `__test__/` (real) and `.temp/test/` (scratch); `npm run test` 2/2.
→ `package.json`

## Map

| Need                   | File                            |
| ---------------------- | ------------------------------- |
| Project outline & flow | `.guidance/project/README.md`   |
| Plan & queue           | `.guidance/project/PLAN.md`     |
| Claims & edit rules    | `.guidance/project/REGISTRY.md` |
| Agent rules            | `.guidance/AGENTS_RULES.md`     |
