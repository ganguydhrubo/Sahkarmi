// @vitest-environment node
/**
 * Size budgets for the built renderer (out/renderer/assets). Run after `bun run build`.
 * Each number is the gzip size the app shipped with when the budget was set, minus a margin,
 * so a change that makes the first screen heavier fails here instead of in the user's hands.
 * Ratchet the numbers DOWN when a ticket lands that lowers a size; never raise them without a note.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const KB = 1024;

/**
 * Budgets in gzipped bytes. Ratcheted 10 Dec 2026 after Phase 1 (P0-1..P0-13) to the measured
 * size plus 10 %: entry JS 206.6 KB, entry CSS 62.2 KB, largest lazy chunk 88.1 KB (Settings).
 */
export const BUDGETS = {
  /** The script index.html loads first: everything a user downloads before Home can paint. */
  entryJsGzip: 228 * KB,
  /**
   * The stylesheet index.html loads first. 63.6 KB after P2-14 removed rules no screen uses;
   * ratcheted so it cannot creep back.
   */
  entryCssGzip: 64 * KB,
  /** Any lazily loaded chunk (a view, a dialog, a language pack). */
  lazyChunkGzip: 100 * KB,
};

/**
 * Chunks allowed above the lazy budget: third-party engines that load only when their feature
 * is opened (diagrams, maths, the 3D crew) and Rollup's shared vendor chunk.
 */
const LAZY_ALLOW_LIST = [
  /^elk-/,
  /^mermaid/,
  /^cytoscape/,
  /^cynefin-/,
  /^katex-/,
  /^crew-scene-/,
  /^index-/, // the second eager chunk: shared vendor code (solid, markdown, zod...)
];

const RENDERER_OUT = join(import.meta.dirname, "..", "out", "renderer");
const ASSETS = join(RENDERER_OUT, "assets");
const INDEX_HTML = join(RENDERER_OUT, "index.html");

const built = existsSync(INDEX_HTML) && existsSync(ASSETS);

function gzipSize(file: string): number {
  return gzipSync(readFileSync(join(ASSETS, file)), { level: 9 }).length;
}

function kb(bytes: number): string {
  return `${(bytes / KB).toFixed(1)} KB`;
}

/** The entry script and stylesheet are the ones index.html references directly. */
function entryAssets(): { js: string; css: string } {
  const html = readFileSync(INDEX_HTML, "utf8");
  const js = html.match(/src="\.\/assets\/(index-[^"]+\.js)"/)?.[1];
  const css = html.match(/href="\.\/assets\/(index-[^"]+\.css)"/)?.[1];
  if (!js || !css) throw new Error(`index.html names no entry script/stylesheet:\n${html}`);
  return { js, css };
}

describe.skipIf(!built)("renderer size budgets (run `bun run build` first)", () => {
  const entry = built ? entryAssets() : { js: "", css: "" };

  it("entry script stays under budget", () => {
    const size = gzipSize(entry.js);
    expect(
      size,
      `${entry.js} is ${kb(size)} gzip, budget ${kb(BUDGETS.entryJsGzip)}`,
    ).toBeLessThanOrEqual(BUDGETS.entryJsGzip);
  });

  it("entry stylesheet stays under budget", () => {
    const size = gzipSize(entry.css);
    expect(
      size,
      `${entry.css} is ${kb(size)} gzip, budget ${kb(BUDGETS.entryCssGzip)}`,
    ).toBeLessThanOrEqual(BUDGETS.entryCssGzip);
  });

  it("every lazy chunk stays under budget unless it is an allow-listed engine", () => {
    const over: string[] = [];
    for (const file of readdirSync(ASSETS)) {
      if (!file.endsWith(".js") || file === entry.js) continue;
      if (LAZY_ALLOW_LIST.some((rule) => rule.test(file))) continue;
      const size = gzipSize(file);
      if (size > BUDGETS.lazyChunkGzip) over.push(`${file}: ${kb(size)}`);
    }
    expect(over, `chunks over ${kb(BUDGETS.lazyChunkGzip)} gzip:\n${over.join("\n")}`).toEqual([]);
  });
  it("the 14 world languages are not in the entry script", () => {
    // headsHide in Arabic lives only in a *-world pack. If it is in the entry, a module that
    // holds world translations is imported statically somewhere (the i18n double-import bug).
    const entrySource = readFileSync(join(ASSETS, entry.js), "utf8");
    expect(entrySource.includes("إخفاء اليوم")).toBe(false);
  });
});
