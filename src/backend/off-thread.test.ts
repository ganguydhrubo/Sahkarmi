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
});
