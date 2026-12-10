// @vitest-environment node
/**
 * Fonts in the built renderer (out/renderer). Run after `bun run build`. Chromium reads WOFF2,
 * so no WOFF or TTF copy should be built, and the Latin Inter face is preloaded for first paint.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const OUT = join(__dirname, "..", "out", "renderer");
const built = existsSync(join(OUT, "index.html"));

describe.skipIf(!built)("fonts in the build", () => {
  it("ships WOFF2 only", () => {
    const fonts = readdirSync(join(OUT, "assets")).filter((name) =>
      /\.(woff2?|ttf|otf)$/.test(name),
    );
    expect(fonts.filter((name) => !name.endsWith(".woff2"))).toEqual([]);
    expect(fonts.length).toBeLessThanOrEqual(50);
  });

  it("preloads the Latin Inter face", () => {
    const html = readFileSync(join(OUT, "index.html"), "utf8");
    expect(html).toMatch(
      /<link rel="preload" href="\.\/assets\/inter-latin-wght-normal-[^"]+\.woff2"/,
    );
  });
});
