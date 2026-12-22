// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const { dropSecondChromiumLicence } = createRequire(import.meta.url)("./after-pack.cjs") as {
  dropSecondChromiumLicence: (dir: string) => boolean;
};

let dir = "";
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("after pack: the Chromium licence ships once (A7b)", () => {
  it("removes the copy beside the program when resources/licenses has it", () => {
    dir = mkdtempSync(join(tmpdir(), "sahkarmi-pack-"));
    mkdirSync(join(dir, "resources", "licenses"), { recursive: true });
    writeFileSync(join(dir, "LICENSES.chromium.html"), "x");
    writeFileSync(join(dir, "resources", "licenses", "LICENSES.chromium.html"), "x");
    expect(dropSecondChromiumLicence(dir)).toBe(true);
    expect(existsSync(join(dir, "LICENSES.chromium.html"))).toBe(false);
    expect(existsSync(join(dir, "resources", "licenses", "LICENSES.chromium.html"))).toBe(true);
  });

  it("never removes the only copy", () => {
    dir = mkdtempSync(join(tmpdir(), "sahkarmi-pack-"));
    writeFileSync(join(dir, "LICENSES.chromium.html"), "x");
    expect(dropSecondChromiumLicence(dir)).toBe(false);
    expect(existsSync(join(dir, "LICENSES.chromium.html"))).toBe(true);
  });
});
