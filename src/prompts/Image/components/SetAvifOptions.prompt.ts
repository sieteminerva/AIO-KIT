import { select, Separator, number, confirm } from "@inquirer/prompts";
import { yellowBright } from "yoctocolors";
import { ImageOptions } from "../../../class/ImageProcessor.class";

/**
 * Prompts the user to configure AVIF encoding options (Sharp `AvifOptions`).
 *
 * Supported options:
 * - `quality` — lossy quality (1-100).
 * - `effort` — CPU effort (0-9, higher = slower but smaller).
 * - `chromaSubsampling` — `4:2:0` (smaller) or `4:4:4` (higher quality).
 * - `lossless` — lossless encoding.
 * - `bitdepth` — 8, 10, or 12 bits per channel.
 *
 * @returns {Promise<ImageOptions>} A promise that resolves to the selected AVIF options.
 * @example
 * ```typescript
 * const avifOptions = await SetAvifOptionsPrompt();
 * // { quality: 50, effort: 4, chromaSubsampling: '4:2:0', bitdepth: 8 }
 * ```
 */
export async function SetAvifOptionsPrompt(): Promise<ImageOptions> {
  const options: ImageOptions = {};
  let addMore = true;

  while (addMore) {
    const choice = await select({
      message: "Select an option to configure for AVIF",
      choices: [
        { name: "quality", value: "quality" },
        { name: "effort", value: "effort" },
        { name: "chromaSubsampling", value: "chromaSubsampling" },
        { name: "lossless", value: "lossless" },
        { name: "bitdepth", value: "bitdepth" },
        new Separator(),
        { name: yellowBright("Skip >>"), value: "skip" },
      ],
    });

    switch (choice) {
      case "quality":
        options.quality = await number({ message: "AVIF quality (1-100):", default: 50 });
        break;
      case "effort":
        options.effort = await number({ message: "CPU effort (0-9, higher = slower/smaller):", default: 4 });
        break;
      case "chromaSubsampling":
        options.chromaSubsampling = await select({
          message: "Chroma subsampling:",
          choices: [
            { name: "4:2:0 (smaller)", value: "4:2:0" },
            { name: "4:4:4 (higher quality)", value: "4:4:4" },
          ],
          default: "4:2:0",
        }) as "4:2:0" | "4:4:4";
        break;
      case "lossless":
        options.lossless = await confirm({ message: "Use lossless AVIF?", default: false });
        break;
      case "bitdepth":
        options.avifBitdepth = await select({
          message: "Bit depth:",
          choices: [
            { name: "8-bit", value: 8 },
            { name: "10-bit", value: 10 },
            { name: "12-bit", value: 12 },
          ],
          default: 8,
        }) as 8 | 10 | 12;
        break;
      case "skip":
        addMore = false;
        break;
      default:
        break;
    }

    if (choice !== "skip") {
      addMore = await confirm({ message: "Do you want to add more options?", default: false });
    }
  }

  return options;
}
