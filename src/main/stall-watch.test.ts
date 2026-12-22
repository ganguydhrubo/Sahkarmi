// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type StallReport, StallWatch, setStallWatch, watchDoing } from "./stall-watch";

function block(ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // The main process is stuck on purpose.
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let watch: StallWatch | null = null;
afterEach(async () => {
  setStallWatch(null);
  await watch?.stop();
  watch = null;
});

describe("stall watch", () => {
  it("notices a stuck main process, says what it was doing, and logs it while still stuck", async () => {
    const folder = await mkdtemp(join(tmpdir(), "sahkarmi-stall-"));
    const logFile = join(folder, "app.log");
    const reports: StallReport[] = [];
    watch = new StallWatch({
      stallMs: 200,
      beatMs: 20,
      logFile,
      onStall: (report) => reports.push(report),
    });
    watch.start();
    setStallWatch(watch);
    // Let the worker start and see a few ticks.
    await wait(300);

    watchDoing("ipc:files:list", () => block(700));
    await wait(300);

    expect(reports).toHaveLength(1);
    expect(reports[0]?.doing).toBe("ipc:files:list");
    expect(reports[0]?.ms).toBeGreaterThanOrEqual(400);
    expect(await readFile(logFile, "utf8")).toMatch(/not answering .* while ipc:files:list/);
    await rm(folder, { recursive: true, force: true });
  });

  it("stays quiet while the main process answers", async () => {
    const reports: StallReport[] = [];
    watch = new StallWatch({ stallMs: 200, beatMs: 20, onStall: (report) => reports.push(report) });
    watch.start();
    await wait(300);
    block(80);
    await wait(300);
    expect(reports).toEqual([]);
  });
});
