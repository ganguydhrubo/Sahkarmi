// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Only the "no CLI" path is tested: with a real Codex CLI the script starts a paid turn.
const SCRIPT = join(import.meta.dirname, "filesystem-smoke.ts");

let folder = "";
let scratchTemp = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "fs-smoke-test-"));
  scratchTemp = join(folder, "temp");
  mkdirSync(scratchTemp);
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function runSmoke(...args: string[]) {
  const result = spawnSync("bun", [SCRIPT, ...args], {
    cwd: folder,
    encoding: "utf8",
    env: {
      ...process.env,
      SAHKARMI_CODEX_PATH: join(folder, "no-such-codex.exe"),
      TEMP: scratchTemp,
      TMP: scratchTemp,
      TMPDIR: scratchTemp,
    },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("filesystem-smoke without a Codex CLI", () => {
  it.each([[[]], [["--imagegen"]]])("fails without printing a success report (args %j)", (args) => {
    const result = runSmoke(...args);
    expect(result.code).not.toBe(0);
    expect(result.code).not.toBeNull();
    expect(result.stderr).toContain("Codex CLI was not found");
    expect(result.stdout).not.toContain('"ok": true');
  });

  it("removes its temporary folder after a failure", () => {
    runSmoke();
    const leftovers = readdirSync(scratchTemp).filter((name) =>
      name.startsWith("sahkarmi-filesystem-smoke-"),
    );
    expect(leftovers).toEqual([]);
  });
});
