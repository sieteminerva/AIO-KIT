import { input, select } from "@inquirer/prompts";
import { green, cyan } from 'yoctocolors';
import { join } from "path";
import { PROJECT_TYPES } from "../options.js";
import { AioProjectScaffolder } from "../../class/ProjectScaffolder.class.js";
import { AioWarna } from "../../class/CreateWarna.class.js";
import { GasProjectPrompt } from "./GasProject.prompt.js";
import { UiProjectPrompt } from "./UiProject.prompt.js";
import type { UiProjectFlags } from "./UiProject.prompt.js";
import { handlePromptError } from "../ErrorHandler.prompt.js";
import { MainDialogPrompt } from "../main.prompt.js";

/** Flags the `aio new` command forwards to the selected scaffolder. */
export interface CreateNewFlags extends UiProjectFlags {
  /** Skip the project-type menu by naming the type explicitly (e.g. `aio-ui`). */
  type?: string;
}

/**
 * Prompts the user to create a new project, guiding them through the process of
 * specifying the project name and type. It then uses the `AioProjectScaffolder`
 * to set up the project based on the user's choices.
 *
 * @param name - An optional pre-defined project name. If provided, the prompt
 *   for the project name will be skipped.
 * @param flags - Optional non-interactive flags forwarded to the chosen scaffolder.
 *
 * @example
 * // Example usage without a pre-defined name:
 * await CreateProjectPrompt();
 *
 * @example
 * // Example usage with a pre-defined name:
 * await CreateProjectPrompt("my-awesome-project");
 */
export async function CreateProjectPrompt(name: string, flags: CreateNewFlags = {}) {
  const ROOT_DIR = process.cwd();
  const scaffolder = new AioProjectScaffolder();
  try {
    const projectName = name ? name : await input({ message: 'What is your project name?' });
    if (projectName) {
      const DEST_DIR = join(ROOT_DIR, projectName);

      const typeChoices = PROJECT_TYPES.map((menu: any) => ({ name: menu.name, value: menu.value }));
      const requestedType = flags.type;
      const projectType = requestedType
        ? PROJECT_TYPES.some((menu: any) => menu.value === requestedType)
          ? requestedType
          : undefined
        : await select({ message: 'Choose your project type below.', choices: typeChoices });

      if (requestedType && !projectType) {
        console.error(`Unknown project type "${requestedType}". Available: ${PROJECT_TYPES.map((m: any) => m.value).join(", ")}`);
        return;
      }

      if (projectType) {
        switch (projectType) {
          case 'aio-ui':
            await UiProjectPrompt(projectName, flags);
            break;
          case 'warna':
            // WARNA scaffolds the current folder directly; no extra project subfolder
            AioWarna.init({ cwd: ROOT_DIR, name: projectName });
            break;
          case 'design':
            scaffolder.DesignProject(DEST_DIR);
            break;
          case 'website':
            scaffolder.WebProject(DEST_DIR);
            break;
          case 'gas':
            await GasProjectPrompt(projectName, DEST_DIR);
            break;
          case 'mobile':
            console.log('Not yet implemented!');
            break;
          case 'back':
            await MainDialogPrompt(ROOT_DIR);
            break;
          case 'quit':
            process.exit(0);
        }
        console.log('Project name  : %s', green(projectName));
        console.log('Project type  : %s', green(projectType));
      }
      console.log(cyan('Creating New Project Complete!'));
    }

  } catch (error) {
    handlePromptError(error);
  } finally {
    // await CreateProjectPrompt(name);
    process.exit(0);
  }
}
