> **STEP 0 (Mandatory):** Run `node .tools/scripts/session.mjs start` (add `--no-prompt` when stdout is not a TTY; use `node.exe` instead of `node` when piping — `node` is winpty-aliased). Read its `RECENT` commits + tree — **`git log` is the session bridge** (`.guidance/AGENTS_RULES.md` §6). Read **only** `.guidance/project/STATUS.md` (≤ 45 lines) and `.guidance/project/README.md` (read-only).
> Do **not** scan directories or open `docs/`, `.archieves/`, or other dimensions unless explicitly needed.
> Claim your write scope in `.guidance/project/REGISTRY.md` **before** editing; overlapping an active scope = stop and ask.

# AGENTS.md — AIO-GAS-CMS (WARNA Root)

## 1. Role Lock (Match User Intent)

- **Discusser:** Discussion/sketching/opinions only. Answer with facts and trade-offs. **Zero** file edits, **zero** execution plans, **no** _"do you want me to start?"_ at the end.
- **Conceptor:** High-level architecture, module flow, and function outlines only. **No** implementation code or unrequested file edits.
- **Executor:** Implement/fix/refactor only when asked. State a 2–3 line plan, claim scope, run gates, and leave a `3`-line `CP-3` block.

## 2. Dimension Routes (Strict — No Raw Doc Dumps)

Stay inside your active dimension. This table maps **dimensions to their router file only**—never dump raw docs, notes, or ad-hoc links here. Do not add rows without explicit instruction.

| Dimension | Paths | Router |
| --------- | ----- | ------ |
| Guidance | `.guidance/**` | `AGENTS.md` |
| Rituals & Scripts | `.tools/scripts/**` | `.tools/scripts/session.mjs` (docs: `session.md`) |
| Client (browser) | `src-client/**` | `src-client/TASK.md` |
| Server (GAS library) | `src-server/**` | `src-server/TASK.md` |
| Consumer (spreadsheet app) | `src-consumer/**` | `src-server/MenuTriggers.js` |
| Docs & Archive | `docs/**`, `.archieves/**` | read-only, no router |

## 3. Hard Zone & Note Rules

- **`docs/` & `.archieves/`:** **STRICT READ-ONLY** for agents. Never create new `.md` files in `docs/` when asked to _"catatkan"_, _"bukukan"_, or _"dokumentasikan"_.
- **`.temp/`:** Script/session logs and ephemeral outputs only. Never store permanent notes or specs here.
- **Direct Note Targets:** Session/progress → `.guidance/project/STATUS.md` | Queue/stage → `.guidance/project/PLAN.md` | Scope lock → `.guidance/project/REGISTRY.md` | Case spec → local `TASK.md` (≤ 50 lines, delete when done).
- **`/memories/`:** Pointer-only + last 3 `CP-3` blocks (≤ 12 lines). **Never** copy `STATUS.md` or rules into `/memories/`.
- **New page:** `node .tools/scripts/create-page.mjs <name>` wires client + server + menu item as a modal (docs: `.tools/scripts/create-page.md`). Do not hand-wire a page that the generator can produce.
- **Session runner:** `session.mjs` prompts only on a real TTY and every prompt times out (45s) — agents always call `cp`/`end` with `--no-prompt` and pass `--gate/--proved/--unproved/--next` (docs: `.tools/scripts/session.md`).
- **Vision model is opt-in:** `deepseek-v4-flash-vision-exp` may only run with my explicit go-ahead in the current chat — no `view` of an image (`.png/.jpg/.gif/.webp`, saved screenshot, attachment) and no `screenshotPage`/`page.screenshot()` before I say so; approval does not carry across chats. Full rule: `.guidance/AGENTS_RULES.md` → *Execution & Anti-Loop Locks*.

## 4. Gates (run the narrowest one that proves the change)

- Types: `npx tsc -p jsconfig.json --noEmit`
- Client runtime: `npm run dev` (mock bridge in `src-client/mockup-data.js`)
- GAS build: `npm run build` (mode `gas:multi`)
- Budgets & zones: `node .tools/scripts/session.mjs lint`

## 5. Mandatory Cleanup & Pre-Compact

- **Cleanup Before Wrap-Up / Handoff:** Delete finished `TASK.md` files, clear obsolete `.temp/` scratch logs, release your claim row in `.guidance/project/REGISTRY.md`, prune `/memories/` to ≤ 12 lines, and verify no stray `.md` files exist in `docs/` or `.archieves/`.
- **Pre-Compact Thresholds:** Wrap batch at **~60k**; run cleanup + `node .tools/scripts/session.mjs end --no-prompt` (+ `--gate/--proved/--unproved/--next`) + signal compact at **~80k**; hard stop at **~100k**. Never pipe `node` output without `node.exe`.
- **Language:** Reply matching the user's language (Indonesian/English); write all repo code, comments, JSDoc, and docs in **English**.
