// @vitest-environment node

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_ENGINE_SETTINGS } from "../shared/ipc";
import { EngineSettingsStore, normaliseEngineSettings } from "./engine-settings";

const MEMORY_DEFAULTS = {
  concurrencyMode: "fixed",
  memoryLimitMb: DEFAULT_ENGINE_SETTINGS.memoryLimitMb,
  memoryWarnPercent: DEFAULT_ENGINE_SETTINGS.memoryWarnPercent,
  maxStepsPerTurn: DEFAULT_ENGINE_SETTINGS.maxStepsPerTurn,
};

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

describe("engine settings", () => {
  it.each([
    [{}, { maxConcurrentTurns: 12, watchdogMinutes: 45 }],
    [
      { maxConcurrentTurns: 99, watchdogMinutes: 1 },
      { maxConcurrentTurns: 64, watchdogMinutes: 5 },
    ],
    [
      { maxConcurrentTurns: 0, watchdogMinutes: 9_999 },
      { maxConcurrentTurns: 1, watchdogMinutes: 240 },
    ],
    [
      { maxConcurrentTurns: "4", watchdogMinutes: Number.NaN },
      { maxConcurrentTurns: 12, watchdogMinutes: 45 },
    ],
  ])("keeps %j within limits", (input, expected) => {
    expect(normaliseEngineSettings(input)).toEqual({ ...expected, ...MEMORY_DEFAULTS });
  });

  it("saves a change and reads it back after a restart", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-engine-settings-"));
    roots.push(root);
    const first = new EngineSettingsStore(root);
    await first.initialize();
    await first.update({ maxConcurrentTurns: 2 });
    const again = new EngineSettingsStore(root);
    await again.initialize();
    expect(again.get()).toEqual({ maxConcurrentTurns: 2, watchdogMinutes: 45, ...MEMORY_DEFAULTS });
  });

  it("starts a new install on an 8 GB PC with fewer coworkers at once, and leaves others alone", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-engine-settings-"));
    roots.push(root);
    const store = new EngineSettingsStore(root);
    await store.initialize();
    await store.fitNewInstall(16_000);
    expect(store.get().maxConcurrentTurns).toBe(12);
    await store.fitNewInstall(8_100);
    expect(store.get().maxConcurrentTurns).toBe(4);
    await store.update({ maxConcurrentTurns: 9 });
    await store.fitNewInstall(8_100);
    expect(store.get().maxConcurrentTurns).toBe(9);
  });

  it("keeps the memory limit at Automatic (0) or between 1 GB and the PC's RAM", () => {
    expect(normaliseEngineSettings({ memoryLimitMb: -5 }).memoryLimitMb).toBe(0);
    expect(normaliseEngineSettings({ memoryLimitMb: 100 }).memoryLimitMb).toBe(1024);
    expect(normaliseEngineSettings({ memoryLimitMb: 10_000_000 }).memoryLimitMb).toBeLessThan(
      10_000_000,
    );
    expect(normaliseEngineSettings({ memoryWarnPercent: 10 }).memoryWarnPercent).toBe(50);
    expect(normaliseEngineSettings({ maxStepsPerTurn: 5 }).maxStepsPerTurn).toBe(50);
  });

  it("keeps the turn cap fixed unless Auto is chosen, and keeps the number for later", () => {
    expect(normaliseEngineSettings({}).concurrencyMode).toBe("fixed");
    const auto = normaliseEngineSettings({ concurrencyMode: "auto", maxConcurrentTurns: 5 });
    expect(auto).toMatchObject({ concurrencyMode: "auto", maxConcurrentTurns: 5 });
    // A later change of another setting keeps Auto; an unknown value keeps what was there.
    expect(normaliseEngineSettings({ watchdogMinutes: 30 }, auto).concurrencyMode).toBe("auto");
    expect(normaliseEngineSettings({ concurrencyMode: "turbo" }, auto).concurrencyMode).toBe(
      "auto",
    );
    expect(normaliseEngineSettings({ concurrencyMode: "fixed" }, auto)).toMatchObject({
      concurrencyMode: "fixed",
      maxConcurrentTurns: 5,
    });
  });

  it("keeps the owner's backup order of AIs: known AIs only, each once", () => {
    // Not set: the key is absent, so nothing changes for owners who never set one.
    expect(normaliseEngineSettings({})).not.toHaveProperty("backupOrder");
    const set = normaliseEngineSettings({
      backupOrder: ["codex", "antigravity", "codex", "no-such-ai", 7, "opencode"],
    });
    expect(set.backupOrder).toEqual(["codex", "antigravity", "opencode"]);
    // Another setting changes: the order stays. An empty list clears it.
    expect(normaliseEngineSettings({ watchdogMinutes: 30 }, set).backupOrder).toEqual([
      "codex",
      "antigravity",
      "opencode",
    ]);
    expect(normaliseEngineSettings({ backupOrder: [] }, set)).not.toHaveProperty("backupOrder");
    expect(normaliseEngineSettings({ backupOrder: "codex" }, set).backupOrder).toEqual([
      "codex",
      "antigravity",
      "opencode",
    ]);
  });
});

describe("the light way's step choice", () => {
  it("keeps a chosen step, writes nothing for automatic, ignores unknown values", () => {
    expect(normaliseEngineSettings({ computerStep: "light" }).computerStep).toBe("light");
    expect("computerStep" in normaliseEngineSettings({ computerStep: "auto" })).toBe(false);
    expect("computerStep" in normaliseEngineSettings({ computerStep: "turbo" })).toBe(false);
    const chosen = normaliseEngineSettings({ computerStep: "strong" });
    expect(normaliseEngineSettings({ watchdogMinutes: 30 }, chosen).computerStep).toBe("strong");
    expect("computerStep" in normaliseEngineSettings({ computerStep: "auto" }, chosen)).toBe(false);
  });
});
