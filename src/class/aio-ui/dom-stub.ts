/**
 * Minimal DOM stubs for the copied `ColorThemeEngine`.
 *
 * The engine was written for a browser: it touches `document.createElement("canvas")`
 * at module load and reads `CSS.supports` during colour normalisation. The generator
 * replaces the one canvas-dependent method (`toRgba`) with `color.ts`'s pure-JS parser,
 * so a no-op canvas is enough. Ported from `AIO-UI/scripts/generator/theme.mjs`.
 */

const g = globalThis as unknown as Record<string, unknown>;

if (typeof g.document === "undefined") {
  g.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  };
}
if (typeof g.CSS === "undefined") {
  g.CSS = { supports: () => true };
}
