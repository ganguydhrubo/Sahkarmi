// @vitest-environment node

import { describe, expect, it } from "vitest";
import { runOffThread } from "./off-thread";

describe("starting a program from another thread (A2)", () => {
  it("gives each caller its own program's output", async () => {
    const say = (word: string) =>
      runOffThread(process.execPath, ["-e", `process.stdout.write(${JSON.stringify(word)})`]);
    expect(await Promise.all([say("one"), say("two"), say("three")])).toEqual([
      "one",
      "two",
      "three",
    ]);
  });

  it("fails like execFile: a missing program, a bad end, a program that hangs", async () => {
    await expect(runOffThread("no-such-program-here", [])).rejects.toThrow(/ENOENT/);
    await expect(runOffThread(process.execPath, ["-e", "process.exit(3)"])).rejects.toThrow();
    await expect(
      runOffThread(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { timeout: 300 }),
    ).rejects.toThrow();
    // The thread is still there for the next one.
    expect(await runOffThread(process.execPath, ["-p", "1+1"])).toMatch(/^2/);
  });

  it("answers when the program ends, also when another program still holds its output open", async () => {
    // Windows: a program started by another thread at that moment can inherit the pipe. A free AI
    // that did so made the version check, and with it the app's start, wait 25 seconds.
    const holder = "setTimeout(() => {}, 9000)";
    const code = `require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(holder)}], { stdio: ["ignore", "inherit", "inherit"], windowsHide: true, detached: true }).unref(); process.stdout.write("1.2.3\\n", () => process.exit(0));`;
    const start = Date.now();
    const out = await runOffThread(process.execPath, ["-e", code], { timeout: 20_000 });
    expect(out).toBe("1.2.3\n");
    expect(Date.now() - start).toBeLessThan(6_000);
  });

  it("gives long output whole, and says when a program failed or took too long", async () => {
    const node = (code: string, options = {}) =>
      runOffThread(process.execPath, ["-e", code], options);
    expect(await node('process.stdout.write("x".repeat(900000))')).toHaveLength(900_000);
    await expect(node('console.error("no such thing"); process.exit(3)')).rejects.toThrow(
      /no such thing/,
    );
    await expect(node("setTimeout(() => {}, 9000)", { timeout: 700 })).rejects.toThrow(/in time/);
  });
});
