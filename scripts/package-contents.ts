import { closeSync, openSync, readSync } from "node:fs";

/** What may stand at the top of app.asar; anything else is a part of the project, not of the app. */
const APP_PARTS = ["LICENSE", "NOTICE", "node_modules", "out", "package.json"];

/** The names at the top of an app.asar, read from its own list of files. */
export function asarTopNames(path: string): string[] {
  const file = openSync(path, "r");
  try {
    const sizes = Buffer.alloc(16);
    readSync(file, sizes, 0, 16, 0);
    const list = Buffer.alloc(sizes.readUInt32LE(12));
    readSync(file, list, 0, list.length, 16);
    return Object.keys((JSON.parse(list.toString("utf8")) as { files: object }).files).sort();
  } finally {
    closeSync(file);
  }
}

/** The names that do not belong in the app. */
export function strangeNames(names: string[]): string[] {
  return names.filter((name) => !APP_PARTS.includes(name));
}

export function checkAsarContents(path: string): void {
  const strange = strangeNames(asarTopNames(path));
  if (strange.length > 0) {
    throw new Error(`app.asar holds parts of the project: ${strange.join(", ")}`);
  }
}
