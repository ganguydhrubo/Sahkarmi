import { describe, expect, it } from "vitest";
import { headsUpItems, hiddenToday, hideToday } from "./heads-up";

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
