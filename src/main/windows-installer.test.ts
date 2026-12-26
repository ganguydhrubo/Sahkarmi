// @vitest-environment node

import { spawn } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import {
  INSTALL_BUSY_FILE,
  INSTALL_RESULT_FILE,
  INSTALL_SCRIPT,
  installBusyFile,
  installedByInstaller,
  installFailureReason,
  isOwnersCopy,
  launchWindowsInstaller,
  takeInstallResult,
  writeInstallResult,
} from "./windows-installer";

describe("install helper script", () => {
  it("is plain ASCII with Windows line ends, so cmd reads it on any code page", () => {
    expect(/^[\x20-\x7e\r\n]*$/.test(INSTALL_SCRIPT)).toBe(true);
    expect(INSTALL_SCRIPT.split("\r\n").length).toBeGreaterThan(10);
    expect(INSTALL_SCRIPT.replace(/\r\n/g, "")).not.toContain("\n");
  });

  /**
   * Starts the real helper through launchWindowsInstaller, so it runs exactly as Sahkarmi runs
   * it: detached, hidden, with no console and no standard input. (Started from a console, as
   * an earlier test did, a pipe in the script worked; started from the app it hung forever.)
   * A copy of Node stands in for both the installer and Sahkarmi: NODE_OPTIONS loads a script
   * that records each run and exits with the next code from FAKE_CODES, whatever the
   * arguments. A folder name with a space, "&" and Hindi letters checks that paths survive cmd.
   */
  async function runHelper(
    codes: number[],
    options: {
      pid?: number;
      mode?: "restart" | "quit";
      appMissing?: boolean;
      runs?: number;
    } = {},
  ) {
    const root = mkdtempSync(join(tmpdir(), "sahkarmi-helper-"));
    const dir = join(root, "सहकर्मी & co");
    mkdirSync(dir);
    const runs = join(dir, "runs.txt");
    const fake = join(dir, "fake.js");
    writeFileSync(
      fake,
      `const fs = require("fs");
const runs = ${JSON.stringify(runs)};
const done = fs.existsSync(runs) ? fs.readFileSync(runs, "utf8").split("\\n").filter(Boolean).length : 0;
// Node reads the first argument as its script path: "/S" arrives as "C:\\S".
const args = process.argv.slice(1).map((arg, i) => (i === 0 && /^[A-Za-z]:[\\\\/]S$/.test(arg) ? "/S" : arg));
const busy = fs.existsSync(${JSON.stringify(join(dir, INSTALL_BUSY_FILE))});
fs.appendFileSync(runs, JSON.stringify({ at: Date.now(), args, busy }) + "\\n");
process.exit(Number(process.env.FAKE_CODES.split(",")[done] ?? 0));`,
    );
    const installer = join(dir, "Fake Setup.exe");
    copyFileSync(process.execPath, installer);
    // The real installer and Sahkarmi are window programs: as a console program the stand-in
    // would open a black window on the screen of whoever runs the tests.
    const program = openSync(installer, "r+");
    const header = Buffer.alloc(4);
    readSync(program, header, 0, 4, 0x3c);
    writeSync(program, Buffer.from([2, 0]), 0, 2, header.readUInt32LE(0) + 0x5c);
    closeSync(program);
    await launchWindowsInstaller({
      installer,
      mode: options.mode ?? "quit",
      version: "9.9.9",
      appExe: options.appMissing ? join(dir, "Gone.exe") : installer,
      pid: options.pid ?? 999_999_999,
      resultDir: dir,
      scriptDir: dir,
      env: {
        ...process.env,
        FAKE_CODES: codes.join(","),
        NODE_OPTIONS: `--require "${fake.replaceAll("\\", "/")}"`,
      },
    });
    const resultFile = join(dir, INSTALL_RESULT_FILE);
    // Wait for a whole result, not just the file: under load a check could land between the
    // file appearing and its text arriving (the helper now moves a finished file in place).
    const whole = () => {
      try {
        return Boolean(JSON.parse(readFileSync(resultFile, "utf8")));
      } catch {
        return false;
      }
    };
    const end = Date.now() + 90_000;
    while (!whole() && Date.now() < end) await sleep(200);
    // In restart mode a failed install opens the old app again: give it a moment to record.
    await sleep(options.mode === "restart" ? 1500 : 200);
    const readLines = () =>
      existsSync(runs)
        ? readFileSync(runs, "utf8")
            .split("\n")
            .filter(Boolean)
            .map((line) => JSON.parse(line) as { at: number; args: string[]; busy: boolean })
        : [];
    // What the helper opens last (the app, or the installer's window) starts after the result
    // is written; on a slow machine that takes more than a moment.
    const lastRun = Date.now() + 30_000;
    while (options.runs && readLines().length < options.runs && Date.now() < lastRun)
      await sleep(200);
    const lines = readLines();
    return { dir, lines, outcome: takeInstallResult(dir) };
  }

  it.runIf(process.platform === "win32")(
    "installs silently once and records success",
    async () => {
      const run = await runHelper([0]);
      expect(run.lines.map((line) => line.args)).toEqual([["/S", "--updated"]]);
      expect(run.outcome).toEqual({ version: "9.9.9", code: 0, attempts: 1 });
      expect(existsSync(join(run.dir, INSTALL_RESULT_FILE))).toBe(false);
    },
    60_000,
  );

  it.runIf(process.platform === "win32")(
    "retries silently while a file is still in use, then records the outcome",
    async () => {
      const recovered = await runHelper([2, 2, 0]);
      expect(recovered.lines).toHaveLength(3);
      expect(recovered.outcome).toEqual({ version: "9.9.9", code: 0, attempts: 3 });

      const stuck = await runHelper([2, 2, 2, 0]);
      expect(stuck.lines).toHaveLength(3);
      expect(stuck.outcome).toEqual({ version: "9.9.9", code: 2, attempts: 3 });
    },
    240_000,
  );

  it.runIf(process.platform === "win32")(
    "after Restart, opens the new version itself, or the old one again when it failed",
    async () => {
      const ok = await runHelper([0], { mode: "restart" });
      expect(ok.lines.map((line) => line.args)).toEqual([["/S", "--updated", "--force-run"]]);

      const failed = await runHelper([2, 2, 2, 0], { mode: "restart", runs: 4 });
      expect(failed.outcome?.code).toBe(2);
      // Three silent attempts, then the old app reopened with no arguments.
      expect(failed.lines.map((line) => line.args)).toEqual([
        ["/S", "--updated", "--force-run"],
        ["/S", "--updated", "--force-run"],
        ["/S", "--updated", "--force-run"],
        [],
      ]);
    },
    240_000,
  );

  it.runIf(process.platform === "win32")(
    "waits until Sahkarmi has exited before the installer runs",
    async () => {
      // The app writes down when it exits: the test's own "exit" event can arrive late on a
      // loaded PC, which made a correct run look as if the installer started too early.
      const exitFile = join(mkdtempSync(join(tmpdir(), "sahkarmi-exit-")), "exit.txt");
      const app = spawn(
        process.execPath,
        [
          "-e",
          `setTimeout(() => { require("fs").writeFileSync(${JSON.stringify(exitFile)}, String(Date.now())); process.exit(0); }, 4000)`,
        ],
        { stdio: "ignore", windowsHide: true },
      );
      const exited = new Promise<void>((resolve) => app.once("exit", () => resolve()));
      const run = await runHelper([0], { pid: app.pid });
      await exited;
      const exitAt = Number(readFileSync(exitFile, "utf8"));
      expect(run.lines).toHaveLength(1);
      expect(run.lines[0].at).toBeGreaterThanOrEqual(exitAt);
    },
    60_000,
  );

  it.runIf(process.platform === "win32")(
    "marks the install as under way until the helper is done",
    async () => {
      const run = await runHelper([2, 0], { mode: "restart" });
      // While the installer runs (and between its attempts) the marker is there...
      expect(run.lines.map((line) => line.busy)).toEqual([true, true]);
      // ...and gone once the helper has recorded the result.
      expect(run.outcome?.code).toBe(0);
      expect(existsSync(join(run.dir, INSTALL_BUSY_FILE))).toBe(false);
    },
    60_000,
  );

  it.runIf(process.platform === "win32")(
    "never ends with no app: runs the installer again, then shows it",
    async () => {
      const run = await runHelper([2, 2, 2, 2], {
        mode: "restart",
        appMissing: true,
        runs: 5,
      });
      expect(run.outcome?.code).toBe(2);
      expect(run.lines.map((line) => line.args)).toEqual([
        ["/S", "--updated", "--force-run"],
        ["/S", "--updated", "--force-run"],
        ["/S", "--updated", "--force-run"],
        // Sahkarmi.exe is missing: one more silent run, then the installer's own window.
        ["/S", "--updated", "--force-run"],
        [],
      ]);
      expect(run.lines.at(-1)?.busy).toBe(false);
      expect(existsSync(join(run.dir, INSTALL_BUSY_FILE))).toBe(false);
    },
    240_000,
  );

  it.runIf(process.platform === "win32")("refuses a missing installer", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-helper-"));
    await expect(
      launchWindowsInstaller({
        installer: join(dir, "gone.exe"),
        mode: "restart",
        version: "9.9.9",
        appExe: "x",
        pid: 1,
        resultDir: dir,
        scriptDir: dir,
      }),
    ).rejects.toThrow(/missing/);
  });
});

describe("install results", () => {
  it("is read once and explained in plain words", () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-result-"));
    expect(takeInstallResult(dir)).toBeNull();
    writeInstallResult(dir, { version: "0.25.0", code: 2, attempts: 3 });
    expect(takeInstallResult(dir)).toEqual({ version: "0.25.0", code: 2, attempts: 3 });
    expect(takeInstallResult(dir)).toBeNull();
    expect(installFailureReason(2)).toMatch(/still in use/);
    expect(installFailureReason(1)).toMatch(/closed/);
    expect(installFailureReason(77)).toMatch(/code 77/);
  });

  it("knows an install that is under way from a leftover or finished one", () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-busy-"));
    expect(installBusyFile(dir, "0.39.0")).toBeNull();
    const file = join(dir, INSTALL_BUSY_FILE);
    writeFileSync(file, "0.40.0");
    // The old version, opened again while the helper still waits or installs.
    expect(installBusyFile(dir, "0.39.0")).toBe(file);
    // The new version, opened by the installer a moment before the helper clears the marker.
    expect(installBusyFile(dir, "0.40.0")).toBeNull();
    expect(existsSync(file)).toBe(true);
    // Windows started after it was written: its helper is gone, so nobody waits for it.
    expect(installBusyFile(dir, "0.39.0", Date.now(), Date.now() + 5_000)).toBeNull();
    writeFileSync(file, "0.40.0");
    // A marker from an install that was cut off (PC switched off) is dropped.
    expect(installBusyFile(dir, "0.39.0", Date.now() + 16 * 60_000)).toBeNull();
    expect(existsSync(file)).toBe(false);
    expect(installFailureReason(112)).toMatch(/disk space/);
  });

  it("tells an installed copy from one Scoop unpacked", () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-copy-"));
    const exe = join(dir, "Sahkarmi.exe");
    writeFileSync(exe, "");
    expect(installedByInstaller(exe)).toBe(false);
    writeFileSync(join(dir, "Uninstall Sahkarmi.exe"), "");
    expect(installedByInstaller(exe)).toBe(true);
  });

  it("a copy that is not installed leaves the Start-menu shortcut and autostart alone (fault 48)", () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-copy-"));
    const run = { platform: "win32", execPath: join(dir, "Sahkarmi.exe") };
    expect(isOwnersCopy(run, "Sahkarmi")).toBe(false);
    expect(isOwnersCopy({ ...run, windowsStore: true }, "Sahkarmi")).toBe(true);
    expect(isOwnersCopy({ ...run, platform: "darwin" }, "Sahkarmi")).toBe(true);
    writeFileSync(join(dir, "Uninstall Sahkarmi.exe"), "");
    expect(isOwnersCopy(run, "Sahkarmi")).toBe(true);
    // Electron writes the shortcut at the first touch of Notification, even isSupported().
    const main = readFileSync(join(import.meta.dirname, "index.ts"), "utf8");
    expect(main.match(/Notification\.\w+\(/g)).toEqual(["Notification.isSupported("]);
    expect(main).toMatch(
      /return isOwnersCopy\(process, app\.getName\(\)\) && Notification\.isSupported/,
    );
    expect(main).toMatch(/!isOwnersCopy\(process, app\.getName\(\)\)\s+\? null/);
  });
});
