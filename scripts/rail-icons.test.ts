// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* jsdom lays nothing out, so this reads the rules themselves. The icon-only rail buttons are
   grids with their icon centred in the track; a start-aligned justify-content on the shared
   place rule shrank the track to the icon and put it at the left of its tinted box (owner's
   screenshots, 22 Dec). */
const css = readFileSync(
  join(import.meta.dirname, "..", "src", "renderer", "src", "revamp.css"),
  "utf8",
);

function rule(selector: string): string {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf("}", at));
}

describe("icon-only rail buttons", () => {
  it("the shared place rule does not line its content up at the start", () => {
    expect(rule(":is(.column-nav, .column-nav-footer) .simple-rail-place")).not.toMatch(
      /justify-content:\s*(?:flex-)?start/,
    );
  });

  it.each([
    ".app-frame-column-nav .column-nav-footer .simple-rail-place",
    ".app-frame-column-nav .left-rail.rail-places-compact .simple-rail-places .simple-rail-place",
  ])("centre the icon in its box: %s", (selector) => {
    const own = rule(selector);
    expect(own).toMatch(/display:\s*grid;/);
    expect(own).toMatch(/place-items:\s*center;/);
    expect(own).not.toMatch(/justify-content:\s*(?:flex-)?start/);
  });
});
