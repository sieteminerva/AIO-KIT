import { confirm, select } from "@inquirer/prompts";
import { green, cyan } from "yoctocolors";
import { AioGas } from "../../class/GasScaffolder.class.js";
import { GAS_LANGUAGES, GAS_TOPOLOGIES } from "../options.js";
import { handlePromptError } from "../ErrorHandler.prompt.js";

/**
 * Guides the user through the Google Apps Script scaffold options and runs
 * {@link AioGas.init} against the target folder.
 *
 * @param name - The project name (already collected by the `new` command).
 * @param destDir - Absolute destination folder for the new project.
 *
 * @example
 * ```typescript
 *
 *    await GasProjectPrompt("my-gas-app", "/abs/path/my-gas-app");
 *
 * ```
 */
export async function GasProjectPrompt(name: string, destDir: string) {
  try {
    const language = await select({
      message: "Which source language?",
      choices: GAS_LANGUAGES,
      default: "ts",
    });

    const useCms = await confirm({
      message: "Use the AIO-GAS-CMS library?",
      default: false,
    });

    const useWarna = await confirm({
      message: "Integrate with AIO-WARNA (governance + session rituals)?",
      default: true,
    });

    const withClient = await select({
      message: "Which project topology?",
      choices: GAS_TOPOLOGIES,
      default: true,
    });

    const useAioUi = withClient
      ? await confirm({ message: "Use @aio-ui for the client?", default: true })
      : false;

    AioGas.init({
      cwd: destDir,
      name,
      language: language as "ts" | "js",
      useCms,
      useWarna,
      withClient: Boolean(withClient),
      useAioUi,
      install: true,
    });

    console.log(cyan("\nNew Google Apps Script project is ready."));
    console.log("Language  : %s", green(String(language)));
    console.log("Topology  : %s", green(withClient ? "server + client" : "server only"));
    console.log("AIO-CMS   : %s", green(useCms ? "yes" : "no"));
    console.log("AIO-UI    : %s", green(useAioUi ? "yes" : "no"));
    console.log("AIO-WARNA : %s", green(useWarna ? "yes" : "no"));
  } catch (error) {
    handlePromptError(error);
  }
}
