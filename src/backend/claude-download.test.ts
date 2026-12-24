// @vitest-environment node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLAUDE_PROGRAM_PINS, CLAUDE_PROGRAM_VERSION, downloadClaude } from "./claude-download";

let root = "";
let bytes: Buffer;
let pins: Record<string, string>;
const extract = async (archive: string, directory: string) => {
  execFileSync("tar", ["-xzf", archive.split(/[\\/]/).pop() ?? "", "-C", directory], {
    cwd: join(archive, ".."),
    windowsHide: true,
  });
};
beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "claude-get-"));
  await mkdir(join(root, "pkg", "package"), { recursive: true });
  await writeFile(join(root, "pkg", "package", "claude"), "x".repeat(5_000));
  execFileSync("tar", ["-czf", "made.tgz", "-C", "pkg", "package"], {
    cwd: root,
    windowsHide: true,
  });
  bytes = await readFile(join(root, "made.tgz"));
  pins = { "linux-x64": `sha512-${createHash("sha512").update(bytes).digest("base64")}` };
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const get = (fetchImpl: unknown, more: object = {}) =>
  downloadClaude({
    runtimeDirectory: join(root, "runtime"),
    // tar on Windows reads "C:" as a host name; a relative folder avoids it.
    extract: (archive, directory) => extract(archive, directory.split(/[\\/]/).pop() ?? ""),
    onProgress: vi.fn(),
    fetchImpl: fetchImpl as typeof fetch,
    platform: "linux",
    arch: "x64",
    pins,
    ...more,
  });
const parts = () =>
  readdirSync(join(root, "runtime", "claude")).filter((name) => name.endsWith(".part"));

describe("Claude's program on the first connect (A7b stage 2)", () => {
  it("pins the very archives of bun.lock", () => {
    const lock = readFileSync("bun.lock", "utf8");
    expect(Object.keys(CLAUDE_PROGRAM_PINS).sort()).toEqual([
      "darwin-arm64",
      "darwin-x64",
      "linux-arm64",
      "linux-x64",
      "win32-arm64",
      "win32-x64",
    ]);
    for (const [target, pin] of Object.entries(CLAUDE_PROGRAM_PINS)) {
      const name = `@anthropic-ai/claude-agent-sdk-${target}`;
      const line = lock.split("\n").find((row) => row.includes(`"${name}": [`));
      expect(line, target).toContain(`"${name}@${CLAUDE_PROGRAM_VERSION}"`);
      expect(line, target).toContain(pin);
    }
  });

  it("goes on from where a broken download stopped, checks it and puts it in place once", async () => {
    const half = Math.floor(bytes.length / 2);
    const asked: Array<string | undefined> = [];
    const flaky = vi.fn(async (_url: string, init: { headers: { range?: string } }) => {
      asked.push(init.headers.range);
      if (asked.length === 1) {
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array(bytes.subarray(0, half)));
            },
            async pull(controller) {
              await new Promise((resolve) => setTimeout(resolve, 100));
              controller.error(new Error("socket closed"));
            },
          }),
          { headers: { "content-length": String(bytes.length) } },
        );
      }
      return new Response(new Uint8Array(bytes.subarray(half)), {
        status: 206,
        headers: { "content-length": String(bytes.length - half) },
      });
    });
    await expect(get(flaky)).rejects.toThrow(/goes on from where it stopped/);
    expect(parts()).toHaveLength(1);
    const onProgress = vi.fn();
    const program = await get(flaky, { onProgress });
    expect(asked).toEqual([undefined, `bytes=${half}-`]);
    expect(onProgress.mock.calls.at(-1)?.[0].percent).toBe(100);
    expect(await readFile(program, "utf8")).toHaveLength(5_000);
    expect(parts()).toHaveLength(0);
    // It is there now: nothing is fetched again.
    await get(flaky);
    expect(flaky).toHaveBeenCalledTimes(2);
  });

  it("never uses a changed file, and starts afresh after it", async () => {
    const bad = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    await expect(get(bad)).rejects.toThrow(/damaged/);
    expect(parts()).toHaveLength(0);
  });

  it("gives up on a silent server in plain words", async () => {
    const silent = (_url: string, init: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new Error("no answer")));
      });
    await expect(get(silent, { stalledMs: 30 })).rejects.toThrow(/Check your internet/);
  });
});
