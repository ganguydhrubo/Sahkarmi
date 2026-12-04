// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = join(import.meta.dirname, "prepare-release.ts");

const NOTES = `# Changelog

Intro text.

## [Unreleased]

### Fixed

- Something small.

## [1.2.3] - 2026-01-01

- Older notes.
`;

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "prep-release-test-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function writeFixture(manifest: Record<string, unknown>, changelog: string): void {
  writeFileSync(join(folder, "package.json"), JSON.stringify(manifest));
  writeFileSync(join(folder, "CHANGELOG.md"), changelog);
}

function runRelease(...args: string[]) {
  const result = spawnSync("bun", [SCRIPT, ...args], { cwd: folder, encoding: "utf8" });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

function readManifestText(): string {
  return readFileSync(join(folder, "package.json"), "utf8");
}

function readChangelog(): string {
  return readFileSync(join(folder, "CHANGELOG.md"), "utf8");
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

describe("prepare-release increments", () => {
  it.each([
    ["patch", "1.2.4"],
    ["minor", "1.3.0"],
    ["major", "2.0.0"],
  ])("%s turns 1.2.3 into %s", (increment, expected) => {
    writeFixture({ name: "demo", version: "1.2.3", private: true }, NOTES);
    const before = utcToday();
    const result = runRelease(increment);
    const after = utcToday();

    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(
      `Prepared Sahkarmi v${expected}. Review, commit, push, run preflight, then tag it.`,
    );
    const manifest = JSON.parse(readManifestText()) as Record<string, unknown>;
    expect(manifest).toEqual({ name: "demo", version: expected, private: true });

    const changelog = readChangelog();
    const heading = new RegExp(
      `## \\[${expected.replaceAll(".", "\\.")}\\] - (\\d{4}-\\d{2}-\\d{2})`,
    );
    const date = heading.exec(changelog)?.[1];
    expect([before, after]).toContain(date);
  });
});

describe("prepare-release file output", () => {
  it("writes package.json with two-space indentation, a final newline and the same key order", () => {
    writeFixture({ zeta: 1, version: "0.9.9", alpha: { nested: true } }, NOTES);
    expect(runRelease("patch").code).toBe(0);
    expect(readManifestText()).toBe(
      `${JSON.stringify({ zeta: 1, version: "0.9.10", alpha: { nested: true } }, null, 2)}\n`,
    );
  });

  it("moves the Unreleased entries under the new heading and leaves the rest untouched", () => {
    writeFixture({ version: "1.2.3" }, NOTES);
    expect(runRelease("minor").code).toBe(0);
    const date = /## \[1\.3\.0\] - (\S+)/.exec(readChangelog())?.[1] ?? "";
    expect(readChangelog()).toBe(
      NOTES.replace("## [Unreleased]", `## [Unreleased]\n\n## [1.3.0] - ${date}`),
    );
  });

  it("only rewrites the first Unreleased heading", () => {
    const twice = `## [Unreleased]\n\n- a\n\n## [Unreleased]\n\n- b\n`;
    writeFixture({ version: "3.0.0" }, twice);
    expect(runRelease("patch").code).toBe(0);
    const changelog = readChangelog();
    expect(changelog.match(/## \[Unreleased\]/g)).toHaveLength(2);
    expect(changelog.match(/## \[3\.0\.1\]/g)).toHaveLength(1);
    expect(changelog.indexOf("## [3.0.1]")).toBeLessThan(changelog.indexOf("- a"));
  });
});

describe("prepare-release refusals", () => {
  function expectUnchanged(manifest: Record<string, unknown>, changelog: string): void {
    expect(JSON.parse(readManifestText())).toEqual(manifest);
    expect(readChangelog()).toBe(changelog);
  }

  it.each([[[]], [["huge"]], [["Patch"]]])("rejects the arguments %j with usage text", (args) => {
    const manifest = { version: "1.2.3" };
    writeFixture(manifest, NOTES);
    const result = runRelease(...args);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("Usage: bun scripts/prepare-release.ts <major|minor|patch>");
    expectUnchanged(manifest, NOTES);
  });

  it.each(["1.2", "v1.2.3", "1.2.3-beta.1", "1.2.3+build"])(
    "rejects the non-semver version %s",
    (version) => {
      const manifest = { version };
      writeFixture(manifest, NOTES);
      const result = runRelease("patch");
      expect(result.code).not.toBe(0);
      expect(result.stderr).toContain(`Package version is not semver: ${version}`);
      expectUnchanged(manifest, NOTES);
    },
  );

  it("checks the version before the changelog", () => {
    writeFixture({ version: "nope" }, "# Changelog\n");
    const result = runRelease("patch");
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("Package version is not semver: nope");
  });

  it("refuses a changelog without an Unreleased heading", () => {
    const manifest = { version: "1.2.3" };
    const changelog = "# Changelog\n\n## [1.2.3] - 2026-01-01\n";
    writeFixture(manifest, changelog);
    const result = runRelease("patch");
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("CHANGELOG.md has no Unreleased heading");
    expectUnchanged(manifest, changelog);
  });

  it("refuses when the next version is already in the changelog", () => {
    const manifest = { version: "1.2.3" };
    const changelog = `${NOTES}\n## [1.2.4] - 2025-05-05\n`;
    writeFixture(manifest, changelog);
    const result = runRelease("patch");
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("CHANGELOG.md already contains 1.2.4");
    expectUnchanged(manifest, changelog);
  });

  it("fails when package.json is missing", () => {
    writeFileSync(join(folder, "CHANGELOG.md"), NOTES);
    const result = runRelease("patch");
    expect(result.code).not.toBe(0);
    expect(result.stdout).not.toContain("Prepared Sahkarmi");
  });
});
