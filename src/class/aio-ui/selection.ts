/**
 * Pure selection helpers for the AIO-UI scaffolder flags.
 *
 * Ported from `AIO-UI/scripts/generator/CreateAIO.mjs` (`splitList`,
 * `resolveSelection`, `buildPages`) so the flag surface stays identical.
 */

import { pageId } from "./catalog.js";
import type { UiPage } from "./catalog.js";

/** `"a, b ,c"` → `["a", "b", "c"]`. */
export const splitList = (value: string | number | null | undefined): string[] =>
  String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/**
 * Resolve `1,3` / `badge,table` / `all` / `none` against a catalogue.
 * Returns the matched entries (unknown tokens are warned and skipped).
 */
export function resolveSelection<T extends { name: string; }>(
  value: string | null | undefined,
  catalog: T[],
  label: string,
): T[] {
  const tokens = splitList(value);
  if (!tokens.length || tokens.some((t) => t.toLowerCase() === "none")) return [];

  if (tokens.some((t) => t.toLowerCase() === "all")) return [...catalog];

  const picked: T[] = [];
  for (const token of tokens) {
    const n = Number(token);
    const entry =
      Number.isInteger(n) && n >= 1 && n <= catalog.length
        ? catalog[n - 1]
        : catalog.find((c) => c.name.toLowerCase() === token.toLowerCase());
    if (!entry) {
      console.warn(`${label} "${token}" tidak dikenal — dilewati.`);
      continue;
    }
    if (!picked.some((p) => p.name === entry.name)) picked.push(entry);
  }
  return picked;
}

/** `["About us", "home", "Home"]` → deduped `[{ id, label }]`. */
export function buildPages(labels: string[]): UiPage[] {
  const seen = new Set<string>();
  const pages: UiPage[] = [];
  for (const label of labels) {
    const id = pageId(label);
    if (seen.has(id)) continue;
    seen.add(id);
    pages.push({ id, label });
  }
  return pages;
}
