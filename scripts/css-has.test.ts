// @vitest-environment node
/**
 * The window must not lag while many coworkers write (A7). A `:has(...)` on something that wraps
 * the whole window (the page, #root, the frame, the side list) or the message box makes the browser look at every
 * element again at each written word: with 12 coworkers that took two thirds of the window's time
 * (23 Dec). Put a class or a data mark on the wrapper instead.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..", "src", "renderer", "src");
const WRAPPER =
  /(#root|:root|\bhtml|\bbody|\.app-frame|\.app-shell|\.left-rail|\.composer|\.composer-wrap)[\w.\-[\]="]*:has\(/;
/** Open Dive's own small window: nothing else is in that page. */
const ALLOWED = /\.handson-panel/;

function sheets(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sheets(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

describe("style rules that make the window slow", () => {
  it("no :has() on an element that wraps the whole window", () => {
    const found = sheets(ROOT).flatMap((path) =>
      readFileSync(path, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split(/[{}]/)
        .filter((selector) => WRAPPER.test(selector) && !ALLOWED.test(selector))
        .map((selector) => `${path.slice(ROOT.length + 1)}: ${selector.trim()}`),
    );
    expect(found).toEqual([]);
  });
});
