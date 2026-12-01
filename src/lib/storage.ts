import "server-only";

import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Files the app keeps: uploaded audio and rendered videos.
 * They live under STORAGE_DIR (default ./storage), never in the public folder,
 * and are served only through signed links or to signed-in people.
 */
export function storageRoot() {
  // Runtime data, not part of the build: tell the bundler not to trace it.
  return path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || path.join(process.cwd(), "storage"));
}

/** Absolute path for a relative storage path. Refuses anything that escapes the root. */
export function storagePath(relative: string) {
  const root = storageRoot();
  const full = path.resolve(root, relative);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error("Path outside storage.");
  }
  return full;
}

export async function saveFile(relative: string, data: Uint8Array) {
  const full = storagePath(relative);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, data);
  return full;
}

export async function ensureDir(relative: string) {
  const full = storagePath(relative);
  await mkdir(/*turbopackIgnore: true*/ full, { recursive: true });
  return full;
}

export async function removeFile(relative: string) {
  await rm(/*turbopackIgnore: true*/ storagePath(relative), { force: true, recursive: true });
}

export async function fileSize(relative: string) {
  return (await stat(/*turbopackIgnore: true*/ storagePath(relative))).size;
}

export function readStream(relative: string, range?: { start: number; end: number }) {
  return createReadStream(/*turbopackIgnore: true*/ storagePath(relative), range);
}
