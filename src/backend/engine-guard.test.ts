// @vitest-environment node

import { type ChildProcess, spawn } from "node:child_process";
import { copyFileSync, linkSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProcessRow } from "./app-memory";
import { EngineGuard, enginesToTie } from "./engine-guard";

const row = (pid: number, ppid: number, name: string, startedTicks = pid): ProcessRow => ({
  pid,
  ppid,
  name,
  bytes: 1,
  startedTicks,
});

describe("which programs are tied to the app", () => {
  it("takes the AI programs and their workers, and nothing a coworker opened", () => {
    const rows = [
      row(1, 0, "explorer.exe"),
      row(10, 1, "Sahkarmi.exe"),
      row(20, 10, "agy_acp_server.exe"),
      row(21, 20, "localharness_external.exe"),
      row(22, 21, "powershell.exe"),
      row(23, 22, "EXCEL.EXE"),
      row(30, 10, "cmd.exe"),
      row(31, 30, "node.exe"),
      row(32, 31, "chrome.exe"),
      row(40, 10, "claude.exe"),
      row(50, 10, "Sahkarmi-0.44.0-x64.exe"),
      // The owner's own.
      row(60, 1, "claude.exe"),
      row(61, 1, "codex.exe"),
    ];
    expect(enginesToTie(rows, 10, new Set([20, 30]))).toEqual([20, 21, 30, 31, 40]);
  });

  it("does not follow a number Windows gave to a newer program", () => {
    // 20's first owner is gone; the owner's own claude.exe (5) is older than today's 20.
    const rows = [row(10, 1, "Sahkarmi.exe"), row(20, 10, "codex.exe"), row(5, 20, "claude.exe")];
    expect(enginesToTie(rows, 10, new Set([20]))).toEqual([20]);
  });
});

describe("the guard", () => {
  it("ties a program at once, its workers at the next look, and ends all when the app closes", () => {
    const rows = [row(process.pid, 0, "Sahkarmi.exe", 1), row(900_001, process.pid, "agy_x.exe")];
    const job = { add: vi.fn(() => true), end: vi.fn() };
    const guard = new EngineGuard(job, () => rows);
    guard.started(900_001);
    expect(job.add.mock.calls).toEqual([[900_001]]);
    rows.push(row(900_002, 900_001, "localharness_external.exe"));
    guard.look();
    guard.look();
    expect(job.add.mock.calls).toEqual([[900_001], [900_002]]);
    // One that started a moment before Quit is still taken along.
    rows.push(row(900_003, process.pid, "opencode.exe"));
    guard.endAll();
    expect(job.add).toHaveBeenLastCalledWith(900_003);
    expect(job.end).toHaveBeenCalledOnce();
  });
});

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const gone = async (pid: number) => {
  for (let i = 0; i < 50 && alive(pid); i += 1) await new Promise((done) => setTimeout(done, 100));
  return !alive(pid);
};

// Real programs: an "app" starts an AI server that starts its worker and a program for the owner.
describe.runIf(process.platform === "win32")("on this Windows", () => {
  const cleanup: (() => void)[] = [];
  afterEach(() => {
    for (const step of cleanup.splice(0).reverse()) step();
  });

  async function startApp(
    guarded = true,
  ): Promise<{ app: ChildProcess; pids: Record<string, number> }> {
    const dir = mkdtempSync(join(tmpdir(), "engine-guard-"));
    const names = ["agy_test_server.exe", "localharness_test.exe", "ownersfile_test.exe"];
    for (const name of names) {
      try {
        linkSync(process.execPath, join(dir, name));
      } catch {
        copyFileSync(process.execPath, join(dir, name));
      }
    }
    cleanup.push(() => {
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        // A copy of the program can stay locked for a moment; the temp folder is cleaned later.
      }
    });
    // Next to node_modules, so the bundle finds koffi.
    const bundles = resolve("node_modules/.cache/engine-guard-test");
    mkdirSync(bundles, { recursive: true });
    const bundle = join(bundles, `guard-${process.pid}-${Date.now()}.mjs`);
    await build({
      entryPoints: ["src/backend/engine-guard.ts"],
      outfile: bundle,
      bundle: true,
      format: "esm",
      platform: "node",
      external: ["koffi"],
      logLevel: "error",
    });
    cleanup.push(() => rmSync(bundle, { force: true }));
    const at = (name: string) => JSON.stringify(join(dir, name));
    const stay = "setInterval(() => {}, 1000);";
    // detached: Node ends its own direct children with it, which would hide what is tested here.
    const server = `const { spawn } = require("node:child_process");
      const run = (file) => spawn(file, ["-e", ${JSON.stringify(stay)}], { windowsHide: true, stdio: "ignore", detached: true }).pid;
      console.log(JSON.stringify({ worker: run(${at("localharness_test.exe")}), file: run(${at("ownersfile_test.exe")}) }));
      ${stay}`;
    const main = `import { spawn } from "node:child_process";
      import { endEngines, engineStarted } from ${JSON.stringify(`file:///${bundle.replaceAll("\\", "/")}`)};
      const child = spawn(${at("agy_test_server.exe")}, ["-e", ${JSON.stringify(server)}], { windowsHide: true });
      if (${guarded}) engineStarted(child.pid);
      child.stdout.once("data", (text) => setTimeout(() =>
        console.log(JSON.stringify({ server: child.pid, ...JSON.parse(text) })), 6000));
      process.stdin.once("data", () => { endEngines(); process.exit(0); });
      ${stay}`;
    const app = spawn(process.execPath, ["--input-type=module", "-e", main], { windowsHide: true });
    let errors = "";
    app.stderr?.on("data", (chunk) => {
      errors += chunk;
    });
    const pids = await new Promise<Record<string, number>>((done, fail) => {
      app.stdout?.once("data", (text) => done(JSON.parse(String(text))));
      app.once("exit", () => fail(new Error(errors || "ended early")));
    });
    cleanup.push(() => {
      for (const pid of Object.values(pids)) if (alive(pid)) process.kill(pid);
    });
    return { app, pids };
  }

  it("without the guard the worker stays behind (the fault of 24 December)", async () => {
    const { app, pids } = await startApp(false);
    app.kill("SIGKILL");
    expect(await gone(pids.server)).toBe(true);
    expect(alive(pids.worker)).toBe(true);
  }, 60_000);

  it("a crash or Task Manager: Windows ends the AI and its worker, not the owner's file", async () => {
    const { app, pids } = await startApp();
    expect(Object.values(pids).every(alive)).toBe(true);
    app.kill("SIGKILL");
    expect(await gone(pids.server)).toBe(true);
    expect(await gone(pids.worker)).toBe(true);
    expect(alive(pids.file)).toBe(true);
  }, 60_000);

  it("Quit: the same, before the app is gone", async () => {
    const { app, pids } = await startApp();
    app.stdin?.write("quit");
    expect(await gone(pids.server)).toBe(true);
    expect(await gone(pids.worker)).toBe(true);
    expect(alive(pids.file)).toBe(true);
  }, 60_000);
});
