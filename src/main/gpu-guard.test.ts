// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  applyGpuGuard,
  CRASH_WINDOW_MS,
  noteGpuCrash,
  readGpuGuard,
  safeGraphicsActive,
} from "./gpu-guard";

let root = "";
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-gpu-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function fakeApp() {
  const switches: string[] = [];
  let disabled = false;
  let listener: ((event: unknown, details: { type: string; reason: string }) => void) | null = null;
  return {
    switches,
    get disabled() {
      return disabled;
    },
    gone: (type: string, reason: string) => listener?.({}, { type, reason }),
    app: {
      commandLine: { appendSwitch: (name: string) => switches.push(name) },
      disableHardwareAcceleration: () => {
        disabled = true;
      },
      on: (_event: "child-process-gone", fn: typeof listener) => {
        listener = fn;
      },
    },
  };
}

describe("GPU guard", () => {
  it("lifts the crash limit and keeps hardware graphics on a normal start", () => {
    const fake = fakeApp();
    expect(applyGpuGuard(fake.app, root, () => undefined)).toBe(false);
    expect(fake.switches).toEqual(["disable-gpu-process-crash-limit"]);
    expect(fake.disabled).toBe(false);
  });

  it("turns on safe graphics for the next start after 3 GPU crashes in 10 minutes", () => {
    const fake = fakeApp();
    const logs: string[] = [];
    applyGpuGuard(fake.app, root, (message) => logs.push(message));
    fake.gone("GPU", "crashed");
    fake.gone("Utility", "crashed");
    fake.gone("GPU", "clean-exit");
    fake.gone("GPU", "crashed");
    expect(safeGraphicsActive(readGpuGuard(root))).toBe(false);
    fake.gone("GPU", "killed");
    expect(safeGraphicsActive(readGpuGuard(root))).toBe(true);
    expect(logs).toHaveLength(3);

    const next = fakeApp();
    expect(applyGpuGuard(next.app, root, () => undefined)).toBe(true);
    expect(next.disabled).toBe(true);
  });

  it("forgets crashes far apart, and tries hardware graphics again after the safe days", async () => {
    const start = Date.parse("2026-12-03T10:00:00Z");
    noteGpuCrash(root, start);
    noteGpuCrash(root, start + CRASH_WINDOW_MS + 1);
    noteGpuCrash(root, start + 2 * CRASH_WINDOW_MS + 2);
    expect(readGpuGuard(root).safeUntil).toBeNull();

    await writeFile(
      join(root, "gpu-guard.json"),
      JSON.stringify({ v: 1, crashes: [], safeUntil: Date.now() - 1 }),
    );
    const fake = fakeApp();
    expect(applyGpuGuard(fake.app, root, () => undefined)).toBe(false);
    expect(fake.disabled).toBe(false);
    expect(readGpuGuard(root).safeUntil).toBeNull();
  });

  it("starts normally with a broken note file", async () => {
    await writeFile(join(root, "gpu-guard.json"), "{broken");
    const fake = fakeApp();
    expect(applyGpuGuard(fake.app, root, () => undefined)).toBe(false);
  });
});
