// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Fixture apps fail before the fuse and launch checks, so nothing real is started.
const SCRIPT = join(import.meta.dirname, "verify-windows-package.ts");

let workspace = "";

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), "verify-win-test-"));
  writeFileSync(join(workspace, "package.json"), JSON.stringify({ version: "4.5.6" }));
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

function put(relative: string, contents: string | Buffer): void {
  const target = join(workspace, relative);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, contents);
}

function portableExecutable(machine: number): Buffer {
  const bytes = Buffer.alloc(512);
  bytes.write("MZ", 0, "ascii");
  bytes.writeUInt32LE(0x80, 0x3c);
  bytes.write("PE\0\0", 0x80, "ascii");
  bytes.writeUInt16LE(machine, 0x84);
  return bytes;
}

function makeApp(folder: string, executable: Buffer, skip: string[] = []): void {
  const files: Record<string, string | Buffer> = {
    "Sahkarmi.exe": executable,
    "resources/app.asar": "asar",
    "resources/licenses/Electron-LICENSE": "license",
    "resources/licenses/LICENSES.chromium.html": "<html></html>",
  };
  for (const [name, contents] of Object.entries(files)) {
    if (!skip.includes(name)) put(join(folder, name), contents);
  }
}

function verify(...args: string[]) {
  const result = spawnSync("bun", [SCRIPT, ...args], { cwd: workspace, encoding: "utf8" });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

function expectFailure(result: ReturnType<typeof verify>, message: string): void {
  expect(result.code).not.toBe(0);
  expect(result.code).not.toBeNull();
  expect(result.stderr).toContain(message);
  expect(result.stdout).not.toContain("Verified");
}

describe.runIf(process.platform === "win32")("verify-windows-package", () => {
  it("looks in dist/win-unpacked by default and fails when it is missing", () => {
    const result = verify();
    expectFailure(result, "ENOENT");
    expect(result.stderr).toContain("win-unpacked");
  });

  it("uses the first argument that is not a flag as the app folder", () => {
    makeApp("custom-app", portableExecutable(0x8664), [
      "resources/licenses/LICENSES.chromium.html",
    ]);
    const result = verify("--require-update-metadata", "custom-app");
    expectFailure(result, "LICENSES.chromium.html");
    expect(result.stderr).toContain("custom-app");
  });

  it.each([
    "Sahkarmi.exe",
    "resources/app.asar",
    "resources/licenses/Electron-LICENSE",
    "resources/licenses/LICENSES.chromium.html",
  ])("requires %s", (missing) => {
    makeApp("dist/win-unpacked", portableExecutable(0x8664), [missing]);
    const result = verify();
    expectFailure(result, "ENOENT");
    expect(result.stderr).toContain(missing.split("/").at(-1));
  });

  it("requires a string version in package.json", () => {
    writeFileSync(join(workspace, "package.json"), JSON.stringify({ version: 7 }));
    makeApp("dist/win-unpacked", portableExecutable(0x8664));
    expectFailure(verify(), "package.json version is missing.");
  });

  it("rejects an executable without an MZ header", () => {
    makeApp("dist/win-unpacked", Buffer.alloc(512, 0x41));
    expectFailure(verify(), "The executable has no MZ header.");
  });

  it("rejects an executable without a PE header", () => {
    const executable = portableExecutable(0x8664);
    executable.write("XX", 0x80, "ascii");
    makeApp("dist/win-unpacked", executable);
    expectFailure(verify(), "The executable has no PE header.");
  });

  it.each([
    [0x14c, "0x14c"],
    [0xaa64, "0xaa64"],
  ])("rejects machine type %i as not x64", (machine, shown) => {
    makeApp("dist/win-unpacked", portableExecutable(machine));
    expectFailure(verify(), `Expected a Windows x64 executable, but its machine type is ${shown}.`);
  });

  it("checks the product name of an x64 executable that has no version resource", () => {
    makeApp("dist/win-unpacked", portableExecutable(0x8664));
    const result = verify();
    expectFailure(result, "Unexpected product name:");
    expect(result.stderr).toContain("(expected Sahkarmi)");
  });
});
