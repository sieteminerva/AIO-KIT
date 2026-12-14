import { checkbox, confirm, input, select } from "@inquirer/prompts";
import { green, cyan } from "yoctocolors";

import { handlePromptError } from "../ErrorHandler.prompt.js";
import { AioUiScaffolder } from "../../class/AioUiScaffolder.class.js";
import { loadCatalogue } from "../../class/aio-ui/components.js";
import type { ComponentEntry, ModuleEntry } from "../../class/aio-ui/components.js";
import { ColorThemePresets, randomPreset, resolvePreset } from "../../class/aio-ui/theme.js";
import type { iColorThemePreset } from "../../class/aio-ui/theme.js";
import { resolveSelection, splitList } from "../../class/aio-ui/selection.js";

/**
 * Flags accepted by `aio new` for the AIO-UI scaffolder. Mirrors the flag surface of
 * `AIO-UI/scripts/generator/CreateAIO.mjs` so the command can run non-interactively too.
 */
export interface UiProjectFlags {
  /** Single-page app (no `@aio-ui/router`, no menu). */
  single?: boolean;
  /** Comma-separated route labels (multi-page only). */
  pages?: string;
  /** Comma-separated component names, or `all` / `none` (also 1-based indexes). */
  components?: string;
  /** Comma-separated module names, or `all` / `none`. */
  modules?: string;
  /** Preset index or label, or `random`. */
  preset?: string;
  /** Project variant (default `aio`). */
  variant?: string;
  /** Accept defaults for anything not passed as a flag. */
  yes?: boolean;
}

/**
 * Interactive dialog version of the AIO-UI generator.
 *
 * Prompts for the same choices as `CreateAIO.mjs` (single page, pages, components,
 * modules, colour preset), honouring any flags passed on the command line. The catalogue
 * is fetched from the AIO-UI `releases` branch, so no local checkout is needed.
 *
 * @param name - Project folder name (already collected by `aio new`).
 * @param flags - Non-interactive flags from the `aio new` command.
 */
export async function UiProjectPrompt(name: string, flags: UiProjectFlags = {}) {
  try {
    const catalogue = await loadCatalogue();

    const yes = Boolean(flags.yes);
    let singlePage = Boolean(flags.single);
    let pageLabels: string[] | null = flags.pages !== undefined ? splitList(flags.pages) : null;
    let chosenComponents: ComponentEntry[] | null = null;
    let chosenModules: ModuleEntry[] | null = null;
    let preset: iColorThemePreset | null = null;

    // 1. Single page or multi-page
    if (!yes && !singlePage && pageLabels === null) {
      singlePage = await confirm({ message: "Single page app?", default: false });
    }

    // 2. Page names (multi-page only)
    if (!singlePage && pageLabels === null) {
      if (yes) {
        pageLabels = ["home", "about"];
      } else {
        const answer = await input({
          message: "Page names (comma separated, default: home, about):",
          default: "home, about",
        });
        pageLabels = splitList(answer);
      }
    }

    // 3. Components
    if (flags.components !== undefined) {
      chosenComponents = resolveSelection(flags.components, catalogue.selectable, "Komponen");
    } else if (!yes) {
      chosenComponents = await checkbox<ComponentEntry>({
        message: "Select components (none = no components):",
        choices: catalogue.selectable.map((c) => ({ name: `${c.name} — ${c.category}`, value: c })),
      });
    } else {
      chosenComponents = [];
    }

    // 4. App modules
    if (flags.modules !== undefined) {
      chosenModules = resolveSelection(flags.modules, catalogue.modules, "Module");
    } else if (!yes && catalogue.modules.length) {
      chosenModules = await checkbox<ModuleEntry>({
        message: "Select modules (none = no modules):",
        choices: catalogue.modules.map((m) => ({ name: `${m.name} — ${m.label}`, value: m })),
      });
    } else {
      chosenModules = [];
    }

    // 5. Colour preset
    if (flags.preset !== undefined) {
      preset = resolvePreset(flags.preset);
      const rawPreset = flags.preset.trim();
      if (!preset && rawPreset && rawPreset !== "0" && rawPreset.toLowerCase() !== "random") {
        console.warn(`Preset "${flags.preset}" tidak dikenal — memakai random.`);
      }
    } else if (!yes) {
      const choice = await select({
        message: "Colour preset:",
        default: "random",
        choices: [
          { name: "0. random (default)", value: "random" },
          ...ColorThemePresets.map((p, i) => ({ name: `${i + 1}. ${p.label} — ${p.mode}`, value: String(i + 1) })),
        ],
      });
      preset = resolvePreset(choice);
    }
    if (!preset) preset = randomPreset();

    const result = AioUiScaffolder.init({
      name,
      variant: flags.variant,
      singlePage,
      pages: pageLabels ?? [],
      components: chosenComponents ?? [],
      modules: chosenModules ?? [],
      preset,
      catalogue,
    });

    console.log(`\n⚡ ${result.name} (${result.variant}) dibuat di ${result.targetDir}`);
    console.log(
      `   mode         : ${result.singlePage ? "single page (no router)" : `multi-page: ${result.pages.map((p) => p.id).join(", ")}`}`,
    );
    const registeredNames = [...result.components, ...(result.menu ? [result.menu] : [])].map((c) => c.name);
    console.log(`   komponen     : ${registeredNames.join(", ") || "(none)"}`);
    console.log(`   module       : ${result.modules.map((m) => m.name).join(", ") || "(none)"}`);
    console.log(
      `   preset warna : ${result.preset.label} (${result.preset.mode}) — ${result.preset.primary} / ${result.preset.accent}`,
    );
    console.log(`   @aio-ui      : v${result.version} (${Object.keys(result.dependencies).length} direct tarball deps)`);
    console.log("   files        :");
    for (const file of result.files) console.log(`     - ${file}`);
    console.log("\n   jalankan:");
    console.log(`     cd ${result.name}`);
    console.log("     npm install");
    console.log("     npm run dev\n");
    console.log(cyan("AIO-UI project scaffold complete!"));
  } catch (error) {
    handlePromptError(error);
  }
}

/**
 * Convenience for logging the chosen scaffold in callers that want the result.
 * @internal
 */
export const UI_PROJECT_TYPE = "aio-ui";
