import { open, readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { isDashboardFile, parseDashboard } from "../shared/dashboard";

/**
 * The app's own look at the files a coworker just made (A9 point 7): is there anything in them,
 * and do they begin as such a file must? It never judges the content, only whether it can open.
 */

const ZIP = [0x50, 0x4b];
/** An Office file with a password is stored in this older form. */
const LOCKED_OFFICE = [0xd0, 0xcf, 0x11, 0xe0];
const STARTS: Record<string, number[][]> = {
  ".xlsx": [ZIP, LOCKED_OFFICE],
  ".docx": [ZIP, LOCKED_OFFICE],
  ".pptx": [ZIP, LOCKED_OFFICE],
  ".zip": [ZIP],
  ".pdf": [[0x25, 0x50, 0x44, 0x46]],
  ".png": [[0x89, 0x50, 0x4e, 0x47]],
  ".jpg": [[0xff, 0xd8, 0xff]],
  ".jpeg": [[0xff, 0xd8, 0xff]],
};
/** A PDF may carry a few bytes before its mark; readers accept it within the first 1,024. */
const PDF_SEARCH = 1_024;

/** Files that are empty or are not what their name says, by name. Unreadable now is not broken. */
export async function brokenFiles(paths: readonly string[]): Promise<string[]> {
  const broken: string[] = [];
  for (const path of paths) {
    if (isDashboardFile(path)) {
      const text = await readFile(path, "utf8").catch(() => null);
      if (text === null) continue;
      try {
        parseDashboard(text);
      } catch {
        broken.push(basename(path));
      }
      continue;
    }
    const starts = STARTS[extname(path).toLowerCase()];
    if (!starts) continue;
    try {
      if ((await stat(path)).size === 0) {
        broken.push(basename(path));
        continue;
      }
      const file = await open(path, "r");
      try {
        const head = Buffer.alloc(PDF_SEARCH);
        const { bytesRead } = await file.read(head, 0, head.length, 0);
        const read = head.subarray(0, bytesRead);
        const fits = starts.some((start) =>
          extname(path).toLowerCase() === ".pdf"
            ? read.includes(Buffer.from(start))
            : read.subarray(0, start.length).equals(Buffer.from(start)),
        );
        if (!fits) broken.push(basename(path));
      } finally {
        await file.close();
      }
    } catch {
      // Open in another program or gone again: nothing certain, so nothing said.
    }
  }
  return broken;
}
