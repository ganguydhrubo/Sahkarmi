import { readdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";

const same = (text: string) => text.normalize("NFC").toLowerCase();

/**
 * "invoices.csv" may be only the end of "Sales invoices.csv" or "বিল-2.pdf": plain text does not
 * show where a name with spaces, or in another script, begins. This finds the real file: one
 * that exists in these folders, ends with the words found, and is named in full in the text.
 */
export async function spacedFile(
  found: string,
  text: string,
  roots: readonly string[],
): Promise<string | null> {
  const end = same(found.split(/[\\/]/).pop() ?? "");
  const said = same(text);
  if (!end) return null;
  const folders = new Set(roots.map((root) => resolve(root)));
  // "Shared/reports/Sales invoices.csv": the folder stands before the name on the same line.
  for (const line of text.split(/\r?\n/)) {
    if (!same(line).includes(end)) continue;
    for (const [, way = ""] of line.matchAll(/((?:[A-Za-z]:[\\/])?(?:[^\\/:*?"<>|`]+[\\/])+)/g)) {
      const words = way.split(" ");
      // The way may begin after any word of the sentence.
      for (let from = 0; from < words.length && from < 30; from += 1) {
        const part = words
          .slice(from)
          .join(" ")
          .replace(/^[("'“]+/, "");
        if (isAbsolute(part)) folders.add(resolve(part));
        else {
          for (const root of roots) {
            folders.add(resolve(join(root, part)));
            folders.add(resolve(join(root, part.replace(/^shared[\\/]/i, ""))));
          }
        }
      }
    }
  }
  for (const folder of folders) {
    const allowed = roots.some((root) => {
      const step = relative(resolve(root), folder);
      return !step.startsWith("..") && !isAbsolute(step);
    });
    if (!allowed) continue;
    const names = await readdir(folder).catch(() => [] as string[]);
    const name = names.find(
      (item) => same(item) !== end && same(item).endsWith(end) && said.includes(same(item)),
    );
    if (name) return join(folder, name);
  }
  return null;
}
