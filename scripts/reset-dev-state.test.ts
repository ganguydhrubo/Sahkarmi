// @vitest-environment node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = join(import.meta.dirname, "reset-dev-state.ts");

let fakeHome = "";

beforeEach(() => {
  fakeHome = mkdtempSync(join(tmpdir(), "reset-dev-home-"));
});

afterEach(() => {
  rmSync(fakeHome, { recursive: true, force: true });
});

function appSupport(): string {
  return join(fakeHome, "Library", "Application Support");
}

function runReset() {
  const result = spawnSync("bun", [SCRIPT], {
    cwd: fakeHome,
    encoding: "utf8",
    env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("reset-dev-state", () => {
  it("removes the dev profile folder and everything in it", () => {
    const devState = join(appSupport(), "Sahkarmi Dev");
    mkdirSync(join(devState, "nested", "deeper"), { recursive: true });
    writeFileSync(join(devState, "settings.json"), "{}");
    writeFileSync(join(devState, "nested", "deeper", "log.txt"), "x");

    const result = runReset();

    expect(result.code).toBe(0);
    expect(existsSync(devState)).toBe(false);
    expect(result.stdout).toContain("Sahkarmi dev state reset.");
    expect(result.stdout).toContain("Agent workspaces and CLI sessions were not changed.");
  });

  it("leaves sibling folders alone", () => {
    mkdirSync(join(appSupport(), "Sahkarmi Dev"), { recursive: true });
    mkdirSync(join(appSupport(), "Sahkarmi"), { recursive: true });
    writeFileSync(join(appSupport(), "Sahkarmi", "keep.txt"), "keep");

    expect(runReset().code).toBe(0);
    expect(existsSync(join(appSupport(), "Sahkarmi", "keep.txt"))).toBe(true);
  });

  it("reports when there is nothing to reset and still exits 0", () => {
    const result = runReset();
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      `No Sahkarmi dev state found at ${join(appSupport(), "Sahkarmi Dev")}.`,
    );
    expect(result.stdout).not.toContain("Sahkarmi dev state reset.");
  });

  it("only looks under Library/Application Support, not the Windows AppData profile", () => {
    const windowsProfile = join(fakeHome, "AppData", "Roaming", "Sahkarmi Dev");
    mkdirSync(windowsProfile, { recursive: true });

    const result = runReset();

    expect(result.code).toBe(0);
    expect(result.stdout).toContain("No Sahkarmi dev state found at");
    expect(existsSync(windowsProfile)).toBe(true);
  });
});
