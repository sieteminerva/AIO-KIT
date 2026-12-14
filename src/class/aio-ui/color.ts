/**
 * Pure-JS CSS colour evaluator for the AIO-UI scaffolder.
 *
 * Ported from `AIO-UI/scripts/generator/color.mjs` so the same engine logic runs inside
 * the AIO-KIT CLI. `ColorThemeEngine` reads colours back through a 2D canvas when it
 * measures WCAG contrast; Node has no canvas, so `theme.ts` swaps
 * `ColorThemeEngine.toRgba` for this parser.
 *
 * Supported input: `#hex`, `rgb()`/`rgba()`, `hsl()`/`hsla()`, `white`/`black`/
 * `transparent`, `color-mix(in <space> [longer hue], <color> <p>%, <color> <p>%)`
 * (nested), and relative `hsl(from <color> calc(h ± N) s l / alpha)`.
 *
 * Contract: `toRgba(css)` returns `[r, g, b, a]` with channels 0–255 and alpha 0–1,
 * the same shape the canvas implementation returned.
 */

import type { RGBA } from "./engine.js";

interface Colour {
  r: number;
  g: number;
  b: number;
  a: number;
}

type Vec3 = [number, number, number];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const norm360 = (h: number) => ((h % 360) + 360) % 360;

// ---- sRGB <-> linear -------------------------------------------------------

function srgbToLinear(c: number) {
  c = clamp(c);
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(c: number) {
  c = clamp(c);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

// ---- oklab / oklch (Björn Ottosson) ---------------------------------------

function srgbToOklab([r, g, b]: Vec3): Vec3 {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  const l = 0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl;
  const m = 0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl;
  const s = 0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

function oklabToSrgb([L, a, b]: Vec3): Vec3 {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function oklabToOklch([L, a, b]: Vec3): Vec3 {
  const C = Math.hypot(a, b);
  return [L, C, norm360((Math.atan2(b, a) * 180) / Math.PI)];
}

function oklchToOklab([L, C, h]: Vec3): Vec3 {
  const rad = (h * Math.PI) / 180;
  return [L, C * Math.cos(rad), C * Math.sin(rad)];
}

// ---- rgb <-> hsl (all channels 0–1, hue 0–360) ----------------------------

function rgbToHsl([r, g, b]: Vec3): Vec3 {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;

  if (d) {
    s = l < 0.5 ? d / (max + min) : d / (2 - max - min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb([h, s, l]: Vec3): Vec3 {
  h = norm360(h) / 360;
  if (!s) return [l, l, l];

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2 = (t: number) => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue2(h + 1 / 3), hue2(h), hue2(h - 1 / 3)];
}

// ---- top-level splitting ---------------------------------------------------

/** Split on `sep` at paren depth 0. */
function splitTopLevel(str: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of str) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/** Split on whitespace at paren depth 0. */
function splitTopLevelWhitespace(str: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of str) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}

// ---- parsing ---------------------------------------------------------------

const NAMED: Record<string, [number, number, number, number]> = {
  white: [1, 1, 1, 1],
  black: [0, 0, 0, 1],
  transparent: [0, 0, 0, 0],
};

function parseAlpha(token: string) {
  const t = token.trim();
  return clamp(t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t));
}

function parseChannel(token: string, percentBase = 1) {
  const t = token.trim();
  return t.endsWith("%") ? (parseFloat(t) / 100) * percentBase : parseFloat(t) / 255;
}

/**
 * Parse one colour into `{ r, g, b, a }` with channels 0–1.
 * Returns `null` when the syntax is not recognised.
 */
function parseColour(input: string): Colour | null {
  const css = String(input).trim();
  const lower = css.toLowerCase();

  if (/^color-mix\(/i.test(lower)) return parseColourMix(css);

  // Relative colour: hsl(from <color> calc(h ± N) s l / alpha)
  const rel = css.match(
    /^hsl\(\s*from\s+(.+?)\s+calc\(\s*h\s*([+-])\s*([\d.]+)\s*\)\s+s\s+l\s*\/\s*alpha\s*\)$/i,
  );
  if (rel) {
    const base = parseColour(rel[1]);
    if (!base) return null;
    const [h, s, l] = rgbToHsl([base.r, base.g, base.b]);
    const shifted = norm360(h + (rel[2] === "-" ? -1 : 1) * Number(rel[3]));
    const [r, g, b] = hslToRgb([shifted, s, l]);
    return { r, g, b, a: base.a };
  }

  if (lower.startsWith("#")) {
    let hex = lower.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
    if (hex.length === 6 || hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16) / 255,
        g: parseInt(hex.slice(2, 4), 16) / 255,
        b: parseInt(hex.slice(4, 6), 16) / 255,
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }

  if (NAMED[lower]) {
    const [r, g, b, a] = NAMED[lower];
    return { r, g, b, a };
  }

  const fn = lower.match(/^(rgba?|hsla?)\(([\s\S]+)\)$/);
  if (fn) {
    let body = fn[2].trim();
    let alpha = 1;

    const slash = splitTopLevel(body, "/");
    if (slash.length === 2) {
      alpha = parseAlpha(slash[1]);
      body = slash[0].trim();
    }

    const args = body.includes(",") ? body.split(",").map((s) => s.trim()) : splitTopLevelWhitespace(body);

    if (args.length === 4) alpha = parseAlpha(args[3]);

    if (fn[1].startsWith("rgb")) {
      if (args.length < 3) return null;
      return {
        r: clamp(parseChannel(args[0])),
        g: clamp(parseChannel(args[1])),
        b: clamp(parseChannel(args[2])),
        a: clamp(alpha),
      };
    }

    if (args.length < 3) return null;
    const h = parseFloat(args[0]);
    const s = args[1].endsWith("%") ? parseFloat(args[1]) / 100 : parseFloat(args[1]);
    const l = args[2].endsWith("%") ? parseFloat(args[2]) / 100 : parseFloat(args[2]);
    const [r, g, b] = hslToRgb([h, s, l]);
    return { r, g, b, a: clamp(alpha) };
  }

  return null;
}

function parseMixOperand(str: string): { colour: Colour | null; pct: number | null; } {
  const trimmed = str.trim();
  const m = trimmed.match(/^(.*\S)\s+([\d.]+)%$/);
  if (m) return { colour: parseColour(m[1]), pct: parseFloat(m[2]) };
  return { colour: parseColour(trimmed), pct: null };
}

function interpolateHue(h1: number, h2: number, t: number, method: string) {
  h1 = norm360(h1);
  h2 = norm360(h2);
  let diff = h2 - h1;

  switch (method) {
    case "longer":
      if (diff > 0 && diff < 180) diff -= 360;
      else if (diff > -180 && diff <= 0) diff += 360;
      break;
    case "increasing":
      if (diff < 0) diff += 360;
      break;
    case "decreasing":
      if (diff > 0) diff -= 360;
      break;
    default:
      if (diff > 180) diff -= 360;
      else if (diff < -180) diff += 360;
  }
  return norm360(h1 + diff * t);
}

const toSpace = (c: Colour, space: string): { comps: number[]; a: number; } => {
  const rgb: Vec3 = [c.r, c.g, c.b];
  if (space === "hsl") return { comps: rgbToHsl(rgb), a: c.a };
  if (space === "oklab") return { comps: srgbToOklab(rgb), a: c.a };
  if (space === "oklch") return { comps: oklabToOklch(srgbToOklab(rgb)), a: c.a };
  return { comps: rgb, a: c.a };
};

/** Index of the hue channel in each polar space, or -1 for rectangular ones. */
const hueIndex = (space: string) => (space === "oklch" ? 2 : space === "hsl" ? 0 : -1);

/** True when a polar colour has no meaningful hue (chroma/saturation ~ 0). */
const hueMissing = (comps: number[], space: string) =>
  space === "oklch" ? comps[1] < 1e-4 : space === "hsl" ? comps[1] < 1e-4 : false;

function mixInSpace(
  c1: Colour,
  c2: Colour,
  space: string,
  w1: number,
  w2: number,
  hueMethod: string,
  alphaMult: number,
): Colour {
  const a = toSpace(c1, space);
  const b = toSpace(c2, space);
  const hi = hueIndex(space);

  // CSS color-mix interpolates in premultiplied alpha; hue is never premultiplied.
  const alpha = w1 * a.a + w2 * b.a;
  const comps: number[] = [0, 0, 0];

  for (let i = 0; i < 3; i++) {
    if (i === hi) continue;
    const x1 = a.comps[i] * a.a;
    const x2 = b.comps[i] * b.a;
    comps[i] = alpha > 0 ? (w1 * x1 + w2 * x2) / alpha : 0;
  }

  if (hi >= 0) {
    const h1 = hueMissing(a.comps, space) ? null : a.comps[hi];
    const h2 = hueMissing(b.comps, space) ? null : b.comps[hi];
    if (h1 === null && h2 === null) comps[hi] = 0;
    else if (h1 === null) comps[hi] = h2 as number;
    else if (h2 === null) comps[hi] = h1;
    else comps[hi] = interpolateHue(h1, h2, w2, hueMethod);
  }

  let rgb: number[];
  if (space === "oklab") rgb = oklabToSrgb(comps as Vec3);
  else if (space === "oklch") rgb = oklabToSrgb(oklchToOklab(comps as Vec3));
  else if (space === "hsl") rgb = hslToRgb(comps as Vec3);
  else rgb = comps;

  return {
    r: clamp(rgb[0]),
    g: clamp(rgb[1]),
    b: clamp(rgb[2]),
    a: clamp(alpha * alphaMult),
  };
}

function parseColourMix(css: string): Colour | null {
  const open = css.indexOf("(");
  const close = css.lastIndexOf(")");
  if (open < 0 || close < 0) return null;

  const parts = splitTopLevel(css.slice(open + 1, close), ",").map((s) => s.trim());
  if (parts.length < 3) return null;

  const head = parts[0].toLowerCase().split(/\s+/);
  const space = head[1];
  if (!["oklch", "oklab", "srgb", "hsl"].includes(space)) return null;

  const hueMethod = head.includes("longer")
    ? "longer"
    : head.includes("increasing")
      ? "increasing"
      : head.includes("decreasing")
        ? "decreasing"
        : "shorter";

  const o1 = parseMixOperand(parts[1]);
  const o2 = parseMixOperand(parts[2]);
  if (!o1.colour || !o2.colour) return null;

  let p1 = o1.pct;
  let p2 = o2.pct;
  if (p1 === null && p2 === null) {
    p1 = 50;
    p2 = 50;
  } else if (p1 === null) {
    p1 = 100 - (p2 as number);
  } else if (p2 === null) {
    p2 = 100 - p1;
  }

  let sum = (p1 as number) + (p2 as number);
  if (sum <= 0) {
    p1 = 50;
    p2 = 50;
    sum = 100;
  }

  const alphaMult = Math.min(sum, 100) / 100;
  return mixInSpace(o1.colour, o2.colour, space, (p1 as number) / sum, (p2 as number) / sum, hueMethod, alphaMult);
}

const warned = new Set<string>();

/**
 * `[r, g, b, a]` — channels 0–255, alpha 0–1. Unparseable input degrades to the
 * black sentinel, matching the canvas implementation, and warns once.
 */
export function toRgba(css: string): RGBA {
  const parsed = parseColour(css);
  if (!parsed) {
    if (!warned.has(css)) {
      warned.add(css);
      console.warn("[aio-ui/color] unparseable colour, treated as black:", css);
    }
    return [0, 0, 0, 1];
  }
  return [parsed.r * 255, parsed.g * 255, parsed.b * 255, parsed.a];
}
