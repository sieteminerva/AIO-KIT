import { cyan, green } from "yoctocolors";
import { AioGas } from "../../class/GasScaffolder.class.js";
import { handlePromptError } from "../ErrorHandler.prompt.js";

export interface GasSubCommandOptions {
  path?: string;
  type?: string;
  libraryId?: string;
  force?: boolean;
}

/**
 * Generates one standalone Apps Script sub-project via {@link AioGas.sub}.
 *
 * The sub-project is meant for manual `clasp push`; it is not part of the root
 * build pipeline (which only handles `src-client` + `src-server` / `src-ts`).
 *
 * @example
 * ```bash
 *
 *    aio gas sub addon --type consumer --library-id <id>
 *
 * ```
 */
export async function GasSubPrompt(name: string, options: GasSubCommandOptions) {
  try {
    const dest = AioGas.sub({
      cwd: options.path ?? process.cwd(),
      name,
      type: options.type as "server" | "consumer",
      libraryId: options.libraryId,
      force: Boolean(options.force),
    });

    console.log(cyan("\nGoogle Apps Script sub-project generated."));
    console.log("Path : %s", green(dest));
    console.log("Type : %s", green(options.type ?? "server"));
    console.log("Push : %s", green(`cd ${dest} && clasp push`));
  } catch (error) {
    handlePromptError(error);
  }
}
