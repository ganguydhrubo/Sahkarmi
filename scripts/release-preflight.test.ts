// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// The passing path needs a macOS keychain and GitHub secrets, so only refusals are tested.
const SCRIPT = join(import.meta.dirname, "release-preflight.ts");

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "preflight-test-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function runPreflight() {
  const result = spawnSync("bun", [SCRIPT], {
    cwd: folder,
    encoding: "utf8",
    // Stop git from finding a repository above the temp folder.
    env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("release-preflight", () => {
  it("fails when package.json is missing", () => {
    writeFileSync(join(folder, "CHANGELOG.md"), "## [1.0.0] - 2026-01-01\n");
    const result = runPreflight();
    expect(result.code).not.toBe(0);
    expect(result.code).not.toBeNull();
    expect(result.stdout).not.toContain("release preflight passed");
  });

  it("fails outside a git repository even when the version files agree", () => {
    writeFileSync(join(folder, "package.json"), JSON.stringify({ version: "1.0.0" }));
    writeFileSync(join(folder, "CHANGELOG.md"), "## [Unreleased]\n\n## [1.0.0] - 2026-01-01\n");
    const result = runPreflight();
    expect(result.code).not.toBe(0);
    expect(result.code).not.toBeNull();
    expect(result.stdout).not.toContain("release preflight passed");
  });

  it.runIf(process.platform === "win32")(
    "can never pass on Windows, where the macOS keychain tool does not exist",
    () => {
      writeFileSync(join(folder, "package.json"), JSON.stringify({ version: "1.0.0" }));
      writeFileSync(join(folder, "CHANGELOG.md"), "## [1.0.0] - 2026-01-01\n");
      spawnSync("git", ["init", "-q", folder], { encoding: "utf8" });
      const result = runPreflight();
      expect(result.code).not.toBe(0);
      expect(result.stdout).not.toContain("release preflight passed");
    },
  );
});
