import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { UsagePing } from "./usage-ping";
import { ramBand, SIGNAL_SCREENS, UsageSignals } from "./usage-signals";

const DEVICE = { platform: "win32", osVersion: "10.0.26100", ramBand: "16 GB" };
let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "sahkarmi-signals-"));
});
afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

async function started(version = "0.38.0") {
  const signals = new UsageSignals(folder, DEVICE);
  await signals.initialize(version);
  return signals;
}

describe("app health signals", () => {
  it("is on by default: counts without being asked", async () => {
    const signals = await started();
    expect(signals.choice()).toBe("on");
    signals.note("screen", "home");
    signals.note("crash", "window");
    expect(signals.summary()).toMatchObject({ screens: { home: 1 }, crashes: { window: 1 } });
  });

  it("counts nothing and sends nothing after a no", async () => {
    const signals = await started();
    await signals.setEnabled(false);
    expect(signals.choice()).toBe("off");
    signals.note("screen", "home");
    signals.note("crash", "window");
    expect(signals.summary()).toBeNull();
    await signals.flush();
    const saved = JSON.parse(await readFile(join(folder, "usage-signals.json"), "utf8"));
    expect(saved.enabled).toBe(false);
    expect(saved.screens).toEqual({});
    expect(saved.crashes).toEqual({});
  });

  it("keeps only numbers and words from the fixed lists", async () => {
    const signals = await started();
    await signals.setEnabled(true);
    signals.note("screen", "home");
    signals.note("screen", "home");
    signals.note("screen", "settings");
    signals.note("screen", "C:\\Users\\Someone\\secret.txt");
    signals.note("screen", "https://bank.example/login");
    signals.note("crash", "window");
    signals.note("crash", "Dhrubo's PC");
    signals.note("language", "bn");
    signals.note("language", "my private note");
    signals.note("startMs", 1234.5);
    signals.note("startMs", "fast");
    signals.note("readyToShowMs", 1651);
    signals.note("readyToShowMs", "private");
    expect(signals.summary()).toEqual({
      platform: "win32",
      osVersion: "10.0.26100",
      ramBand: "16 GB",
      language: "bn",
      opens: 1,
      startMs: 1200,
      readyToShowMs: 1700,
      crashes: { window: 1 },
      screens: { home: 2, settings: 1 },
      updatedFrom: null,
    });
    // Nothing else can be in the summary, whatever was passed in.
    expect(JSON.stringify(signals.summary())).not.toMatch(/secret|bank|Dhrubo|private/);
  });

  it("starts again from zero after the daily note, and wipes everything on a no", async () => {
    const signals = await started();
    await signals.setEnabled(true);
    signals.note("screen", "usage");
    signals.note("crash", "gpu");
    await signals.sent();
    expect(signals.summary()).toMatchObject({ opens: 0, crashes: {}, screens: {} });

    signals.note("screen", "usage");
    expect(await signals.setEnabled(false)).toBe("off");
    expect(signals.summary()).toBeNull();
    const saved = JSON.parse(await readFile(join(folder, "usage-signals.json"), "utf8"));
    expect(saved).toMatchObject({ enabled: false, opens: 0, screens: {}, crashes: {} });
  });

  it("notes an update from the version before, and counts each start", async () => {
    const first = await started("0.37.0");
    await first.setEnabled(true);
    await first.flush();
    const second = await started("0.38.0");
    expect(second.summary()).toMatchObject({ updatedFrom: "0.37.0", opens: 2 });
  });

  it("drops anything unexpected found in a saved file", async () => {
    await writeFile(
      join(folder, "usage-signals.json"),
      JSON.stringify({
        v: 1,
        enabled: true,
        opens: 3,
        screens: { home: 2, "D:\\private": 9 },
        crashes: { window: "many" },
        language: "someone@example.com",
        lastVersion: "0.38.0",
        note: "free text",
      }),
    );
    const signals = await started("0.38.0");
    const summary = signals.summary();
    expect(summary).toMatchObject({ screens: { home: 2 }, crashes: {}, language: null, opens: 4 });
    expect(JSON.stringify(summary)).not.toMatch(/private|example\.com|free text/);
  });

  it("counts the Office as a screen by its fixed name only", () => {
    expect(SIGNAL_SCREENS).toContain("office");
  });

  it("puts memory into bands", () => {
    const gb = 1024 ** 3;
    expect(ramBand(3.8 * gb)).toBe("4 GB or less");
    expect(ramBand(7.9 * gb)).toBe("8 GB");
    expect(ramBand(15.8 * gb)).toBe("16 GB");
    expect(ramBand(64 * gb)).toBe("more than 32 GB");
    expect(ramBand(Number.NaN)).toBe("unknown");
  });
});

describe("daily note with app health", () => {
  async function ping(signals: UsageSignals | null) {
    const bodies: Array<Record<string, unknown>> = [];
    const usage = new UsagePing(folder, {
      version: "0.38.0",
      channel: "installer",
      now: () => new Date(2026, 11, 3, 10, 0, 0),
      timeZone: () => "Asia/Kolkata",
      fetch: async (_url, init) => {
        bodies.push(JSON.parse(String(init.body)));
        return new Response("ok");
      },
      signals: () => signals?.summary() ?? null,
      onSent: () => signals?.sent(),
    });
    await usage.initialize();
    return { usage, bodies };
  }

  it("adds the summary unless app health was refused, then starts counting again", async () => {
    const signals = await started();
    const { usage, bodies } = await ping(signals);
    await usage.setEnabled(true);
    // Daily count yes, app health refused earlier: the note carries no summary.
    await signals.setEnabled(false);
    expect(await usage.sendIfDue()).toBe("sent");
    expect(bodies[0]).not.toHaveProperty("signals");

    await signals.setEnabled(true);
    signals.note("screen", "home");
    const second = await ping(signals);
    await rm(join(folder, "usage-count.json"));
    await second.usage.initialize();
    await second.usage.setEnabled(true);
    expect(await second.usage.sendIfDue()).toBe("sent");
    expect(second.bodies[0].signals).toMatchObject({ screens: { home: 1 }, ramBand: "16 GB" });
    expect(signals.summary()).toMatchObject({ screens: {} });
  });

  it("sends nothing at all when the daily count is off, even with app health on", async () => {
    const signals = await started();
    await signals.setEnabled(true);
    const { usage, bodies } = await ping(signals);
    await usage.setEnabled(false);
    expect(await usage.sendIfDue()).toBe("off");
    expect(bodies).toHaveLength(0);
  });
});
