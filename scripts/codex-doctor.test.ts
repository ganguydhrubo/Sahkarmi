// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Only the "no CLI" path is tested: a real Codex CLI would start a real app server.
const SCRIPT = join(import.meta.dirname, "codex-doctor.ts");

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "codex-doctor-test-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function runDoctor(...args: string[]) {
  const result = spawnSync("bun", [SCRIPT, ...args], {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, SAHKARMI_CODEX_PATH: join(folder, "no-such-codex.exe") },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("codex-doctor without a Codex CLI", () => {
  it.each([[[]], [["--strict"]]])(
    "prints a JSON failure to stderr and exits 1 (args %j)",
    (args) => {
      const result = runDoctor(...args);
      expect(result.code).toBe(1);
      expect(result.stdout.trim()).toBe("");
      const report = JSON.parse(result.stderr) as Record<string, unknown>;
      expect(report).toEqual({
        ok: false,
        error: "Codex CLI was not found. Install Codex, run `codex login`, then restart Sahkarmi.",
      });
    },
  );

  it("pretty-prints the failure with two-space indentation", () => {
    const result = runDoctor();
    const report = JSON.parse(result.stderr) as unknown;
    expect(result.stderr.trim()).toBe(JSON.stringify(report, null, 2));
  });
});
