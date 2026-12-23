// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import baseline from "./css-tokens.baseline.json";

/**
 * A18 point 2: only the app's own tokens (styles.css). A new style file has no raw colour, font
 * size, corner, shadow or spacing at all; an older file may not get more of them than it had on
 * 23 December 2026. When one is cleaned, lower its number here.
 */
const ROOT = "src/renderer/src";
const RAW = [
  /#[0-9a-f]{3,8}\b/gi,
  /\b(?:rgb|hsl)a?\(\s*[0-9]/gi,
  /\bfont-size:\s*[0-9.]+(?:px|rem|em)/gi,
  /\bborder(?:-[a-z]+)*-radius:\s*[0-9.]*[1-9][0-9.]*(?:px|rem)/gi,
  /\bbox-shadow:\s*-?[0-9]/gi,
  /\b(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)*:[^;]*[0-9]px/gi,
];

function rawValues(css: string): number {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return RAW.reduce((sum, pattern) => sum + (plain.match(pattern)?.length ?? 0), 0);
}

describe("A18: one look, from the app's own tokens", () => {
  it("adds no raw colour or size to any style file", () => {
    const files = readdirSync(ROOT, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".css"))
      .map((file) => join(ROOT, file));
    const allowed = baseline as Record<string, number>;
    const over = files
      .map((file) => {
        const name = relative(ROOT, file).replace(/\\/g, "/");
        return { name, raw: rawValues(readFileSync(file, "utf8")), allowed: allowed[name] ?? 0 };
      })
      .filter((row) => row.raw > row.allowed);
    expect(over).toEqual([]);
  });

  it("sees a raw value", () => {
    expect(rawValues("a { color: #fff; padding: 3px 0; font-size: 13px }")).toBe(3);
    expect(rawValues("a { color: var(--ink); padding: var(--space-1) 0; margin: 0 }")).toBe(0);
  });
});
