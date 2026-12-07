#!/usr/bin/env node

import { existsSync, statSync } from "fs";
import { copyFile, mkdir, readdir } from "fs/promises";
import { join, resolve } from "path";

/**
 * Compile assets from the given path and copy them to the destination directory.
 *
 * Given a path relative to the "src" directory, this function will recursively
 * copy all assets (files and directories) from the source directory to the
 * destination directory while preserving the directory structure.
 *
 * @param {string} pathToCompile The path relative to the "src" directory to
 * compile. This path is also used to create the destination directory.
 */
async function compileAssets(pathToCompile) {
  const srcRoot = join("src", pathToCompile);
  const destRoot = resolve("dest");

  if (!existsSync(srcRoot)) {
    console.warn(`[assets] skip ${pathToCompile} (not present)`);
    return;
  }

  // Use a queue to store directories to be processed
  const dirQueue = [srcRoot];

  while (dirQueue.length > 0) {
    const currentDir = dirQueue.shift(); // Get the next directory to process
    const relativeDir = currentDir.replace(srcRoot, ""); // remove the root path

    try {
      const entries = await readdir(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const srcPath = join(currentDir, entry.name);
        const destPath = join(destRoot, pathToCompile, relativeDir, entry.name);

        if (entry.isDirectory()) {
          // If it's a directory, add it to the queue to be processed later
          dirQueue.push(srcPath);
          // Create the directory in the destination
          if (!existsSync(destPath)) {
            await mkdir(destPath, { recursive: true });
          }
        } else {
          // If it's a file, create the destination directory if needed and then copy
          const destDir = join(destRoot, pathToCompile, relativeDir);
          if (!existsSync(destDir)) {
            await mkdir(destDir, { recursive: true });
          }
          // Skip identical files so heavy assets (traineddata ~31MB) are not rewritten on every build
          const unchanged =
            existsSync(destPath) &&
            statSync(srcPath).size === statSync(destPath).size;
          if (!unchanged) {
            await copyFile(srcPath, destPath);
          }
        }
      }
    } catch (error) {
      console.error(`Error processing directory ${currentDir}:`, error);
    }
  }
}

await compileAssets("lib/templates");
// tessdata for OCRProcessor (runtime path: dest/lib/data)
await compileAssets("lib/data");
console.log("Assets compiled successfully!");
