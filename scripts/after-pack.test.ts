// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const { dropSecondChromiumLicence, dropClaudeProgram } = createRequire(import.meta.url)(
  "./after-pack.cjs",
) as {
  dropSecondChromiumLicence: (dir: string) => boolean;
  dropClaudeProgram: (dir: string, targets: string[], env: Record<string, string>) => string[];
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

describe("after pack: Claude's program stays in, unless the build asks (A7b stage 2)", () => {
  it("is off by default, removes only that program when asked, and refuses a Store package", () => {
    dir = mkdtempSync(join(tmpdir(), "sahkarmi-pack-"));
    const scope = join(dir, "app.asar.unpacked", "node_modules", "@anthropic-ai");
    const program = join(scope, "claude-agent-sdk-win32-x64");
    mkdirSync(program, { recursive: true });
    mkdirSync(join(scope, "sdk"));
    const on = { SAHKARMI_CLAUDE_ON_DEMAND: "1" };
    expect(dropClaudeProgram(dir, ["nsis"], {})).toEqual([]);
    expect(() => dropClaudeProgram(dir, ["appx"], on)).toThrow(/Store/);
    expect(existsSync(program)).toBe(true);
    expect(dropClaudeProgram(dir, ["nsis"], on)).toEqual(["claude-agent-sdk-win32-x64"]);
    expect(existsSync(program)).toBe(false);
    expect(existsSync(join(scope, "sdk"))).toBe(true);
  });
});
