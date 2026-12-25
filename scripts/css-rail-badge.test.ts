// @vitest-environment node
/**
 * The count on the rail was cut at its top because nine rules fought over where it stands (owner,
 * 25 Dec). One rule for the rail with words, one for the rail with icons, and neither above its box.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(
  join(import.meta.dirname, "..", "src", "renderer", "src", "revamp.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

it("one rule for each width of the rail places its count, never above the box", () => {
  const rules = [...css.matchAll(/([^{}]*[^(])\.rail-badge\s*\{([^}]*)\}/g)];
  expect(rules.map((rule) => rule[1].trim())).toEqual([
    ".simple-rail-place",
    ":is(.simple-rail, .rail-places-compact .simple-rail-places) .simple-rail-place",
  ]);
  for (const rule of rules) expect(rule[2]).not.toMatch(/\btop:\s*-/);
});
