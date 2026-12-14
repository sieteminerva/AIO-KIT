import test from "node:test";
import assert from "node:assert/strict";

import { splitList, resolveSelection, buildPages } from "../src/class/aio-ui/selection.js";
import { buildThemeCss, ColorThemePresets, resolvePreset } from "../src/class/aio-ui/theme.js";
import { toRgba } from "../src/class/aio-ui/color.js";

test("splitList trims, drops empties", () => {
  assert.deepEqual(splitList(" home , about ,, "), ["home", "about"]);
  assert.deepEqual(splitList(undefined), []);
});

test("buildPages dedupes by id and preserves label", () => {
  const pages = buildPages(["Home", "About us", "home"]);
  assert.deepEqual(pages, [
    { id: "home", label: "Home" },
    { id: "about-us", label: "About us" },
  ]);
});

test("resolveSelection accepts names, 1-based indexes, all and none", () => {
  const catalog = [{ name: "badge" }, { name: "table" }, { name: "grid" }];
  assert.deepEqual(resolveSelection("1,table", catalog, "Komponen").map((c) => c.name), ["badge", "table"]);
  assert.deepEqual(resolveSelection("all", catalog, "Komponen").map((c) => c.name), ["badge", "table", "grid"]);
  assert.deepEqual(resolveSelection("none", catalog, "Komponen"), []);
  assert.deepEqual(resolveSelection("nope", catalog, "Komponen"), []);
});

test("resolvePreset resolves index, label and random", () => {
  assert.equal(resolvePreset("0"), null);
  assert.equal(resolvePreset("random"), null);
  assert.equal(resolvePreset("1")?.label, ColorThemePresets[0].label);
  assert.equal(resolvePreset("gum")?.label, "gum");
  assert.equal(resolvePreset("unknown-label"), null);
});

test("toRgba parses a hex colour to 0-255 channels", () => {
  assert.deepEqual(toRgba("#ffffff"), [255, 255, 255, 1]);
  assert.deepEqual(toRgba("transparent"), [0, 0, 0, 0]);
});

test("buildThemeCss emits base tokens for a preset", () => {
  const preset = ColorThemePresets[0];
  const css = buildThemeCss(preset);
  assert.match(css, /--app-primary-color:/);
  assert.ok(css.includes(preset.primary));
});
