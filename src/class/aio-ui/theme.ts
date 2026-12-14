/**
 * Colour-theme generation for the AIO-UI scaffolder.
 *
 * Ported from `AIO-UI/scripts/generator/theme.mjs`. The presets (`presets.ts`) and the
 * engine (`engine.ts`) are copied into AIO-KIT so the scaffolder is self-contained; only
 * the one canvas-dependent method (`ColorThemeEngine.toRgba`) is swapped for the
 * pure-JS evaluator in `color.ts`.
 */

// Must evaluate before the engine module (its static initialiser touches `document`).
import "./dom-stub.js";
import { ColorThemeEngine } from "./engine.js";
import { toRgba } from "./color.js";
import { ColorThemePresets } from "./presets.js";
import type { iColorThemePreset } from "./presets.js";

export { ColorThemePresets };
export type { iColorThemePreset };

let patched = false;

/** Replace the browser-only canvas colour reader with the pure-JS parser once. */
function patchEngine() {
  if (patched) return;
  patched = true;
  ColorThemeEngine.toRgba = (css: string) => toRgba(css);
}

/**
 * Build the `:root` token sheet for one preset (`light-dark()` pairs, the
 * `variables.css` format). Mirrors `ColorTheme.ts`'s own export path.
 */
export function buildThemeCss(preset: iColorThemePreset): string {
  patchEngine();
  const bases = { primary: preset.primary, accent: preset.accent };
  const light = ColorThemeEngine.colorSchema(bases, "light", preset.overrides, preset.mixer);
  const dark = ColorThemeEngine.colorSchema(bases, "dark", preset.overrides, preset.mixer);
  return ColorThemeEngine.toCssText(light.tokens, dark.tokens, bases);
}

/** Preset lookup by 1-based index or label; `''`/`0`/`random` → `null` (caller picks). */
export function resolvePreset(value: string | number | null | undefined): iColorThemePreset | null {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "0" || raw.toLowerCase() === "random") return null;

  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= ColorThemePresets.length) return ColorThemePresets[n - 1];

  const byLabel = ColorThemePresets.find((p) => p.label.toLowerCase() === raw.toLowerCase());
  return byLabel ?? null;
}

/** Pick a random preset. */
export function randomPreset(): iColorThemePreset {
  return ColorThemePresets[Math.floor(Math.random() * ColorThemePresets.length)];
}
