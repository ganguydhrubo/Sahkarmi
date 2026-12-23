import { describe, expect, it } from "vitest";
import type { ScheduledTask } from "../../shared/ipc";
import { headsUpItems, hiddenToday, hideToday, lateTwice, signedOutJobs } from "./heads-up";

const GB = 1024 ** 3;
const limit = (usedPercent: number | null, status: "ok" | "warning" | "limited" = "ok") => ({
  id: "w",
  label: "Weekly",
  usedPercent,
  resetsAt: null,
  status,
  source: "test",
  observedAt: "2026-12-03T00:00:00Z",
  dataLabel: "exact" as never,
});

describe("heads-up", () => {
  it("says nothing when all is well", () => {
    expect(
      headsUpItems({
        disk: { freeBytes: 150 * GB, totalBytes: 500 * GB },
        providers: [{ provider: "codex", limits: [limit(40)] }],
        deviceProblems: [],
      }),
    ).toEqual([]);
    expect(headsUpItems({ disk: null, providers: [], deviceProblems: [] })).toEqual([]);
  });

  it("warns about low disk space, a limit that is near and a device that is not working", () => {
    const items = headsUpItems({
      disk: { freeBytes: 3.2 * GB, totalBytes: 500 * GB },
      providers: [
        { provider: "codex", limits: [limit(88), limit(20)] },
        { provider: "claude", limits: [limit(null)] },
      ],
      deviceProblems: ["HD Camera"],
    });
    // Never more than two at a time.
    expect(items.map((item) => item.id)).toEqual(["disk", "limit:codex"]);
    expect(items[0].values.free).toBe("3.2");
    expect(items[1]).toMatchObject({
      level: "warning",
      values: { name: "ChatGPT", percent: "88" },
    });
  });

  it("puts the serious one first and counts a reached limit as 100%", () => {
    const items = headsUpItems({
      disk: { freeBytes: 4 * GB, totalBytes: 500 * GB },
      providers: [{ provider: "claude", limits: [limit(null, "limited")] }],
      deviceProblems: [],
    });
    expect(items[0]).toMatchObject({ id: "limit:claude", level: "critical" });
    expect(items[0].values.percent).toBe("100");
  });

  it("hides one cause for today only", () => {
    const saved = new Map<string, string>();
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    };
    const hidden = hideToday("disk", "2026-12-03", storage);
    const signals = {
      disk: { freeBytes: 1 * GB, totalBytes: 500 * GB },
      providers: [],
      deviceProblems: ["Printer"],
    };
    expect(headsUpItems(signals, hidden).map((item) => item.kind)).toEqual(["device"]);
    expect(hiddenToday("2026-12-03", storage).has("disk")).toBe(true);
    expect(hiddenToday("2026-12-04", storage).size).toBe(0);
    expect(hiddenToday("2026-12-03", { getItem: () => "{broken" }).size).toBe(0);
  });
});

describe("resting AI and jobs tonight", () => {
  it("says when a resting AI is back, and counts jobs due before 6 in the morning", async () => {
    const { headsUpItems: items, jobsTonight } = await import("./heads-up");
    const now = Date.parse("2026-12-10T20:00:00");
    const found = items({
      disk: null,
      providers: [],
      deviceProblems: [],
      resting: [{ provider: "claude", until: "2026-12-10T23:30:00" }],
      now,
    });
    expect(found.map((item) => [item.kind, item.values.name])).toEqual([["rest", "Claude"]]);
    const evening = new Date("2026-12-10T20:00:00");
    const due = [
      { enabled: true, nextRunAt: "2026-12-10T22:00:00" },
      { enabled: true, nextRunAt: "2026-12-11T05:30:00" },
      { enabled: true, nextRunAt: "2026-12-11T09:00:00" },
      { enabled: false, nextRunAt: "2026-12-10T23:00:00" },
    ];
    expect(jobsTonight(due, evening)).toBe(2);
    expect(jobsTonight(due, new Date("2026-12-10T11:00:00"))).toBe(0);
  });
});

describe("schedules that wait for a sign-in or start late", () => {
  const NOW = Date.parse("2026-12-01T18:00:00Z");
  const task = (over: Partial<ScheduledTask> = {}): ScheduledTask => ({
    id: "s1",
    botId: "riya",
    text: "Send the daily report",
    cadence: { kind: "daily", time: "06:00" },
    enabled: true,
    createdAt: "",
    lastRunAt: null,
    nextRunAt: "2026-12-02T06:00:00Z",
    ...over,
  });
  const store = () => {
    const kept = new Map<string, string>();
    return {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    };
  };
  const late = (day: number, hour: number, minute: number) => {
    const at = new Date(2026, 11, day, hour, minute).toISOString();
    return task({ lastRunAt: at, lastNote: { kind: "late", at } });
  };

  it("counts only the jobs of the next day whose AI is signed out", () => {
    const jobs = [task(), task({ id: "s2", enabled: false }), task({ id: "s3", botId: "dev" })];
    const of = (botId: string) => (botId === "riya" ? "claude" : "codex");
    const signedOut = signedOutJobs(["claude", "muse"], jobs, of, NOW);
    expect(signedOut).toEqual([{ provider: "claude", jobs: 1 }]);
    const [item] = headsUpItems({ disk: null, providers: [], deviceProblems: [], signedOut });
    expect(item).toMatchObject({ kind: "signin", level: "critical" });
    expect(item.values).toEqual({ name: "Claude", count: "1" });
  });

  it("offers another time after two late runs, not after one, and not once it is on time", () => {
    const storage = store();
    expect(lateTwice([late(1, 9, 10)], storage)).toEqual([]);
    // The same late run read again is still one.
    expect(lateTwice([late(1, 9, 10)], storage)).toEqual([]);
    expect(lateTwice([late(2, 9, 20)], storage)).toEqual([
      { id: "s1", text: "Send the daily report", due: "06:00", to: "09:30" },
    ]);
    expect(lateTwice([task({ lastRunAt: "2026-12-03T06:00:00Z" })], storage)).toEqual([]);
    expect(lateTwice([late(4, 9, 0)], storage)).toEqual([]);
  });
});
