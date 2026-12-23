import { describe, expect, it } from "vitest";
import type { RunEvent } from "./ipc";
import { performanceReport } from "./performance";

let id = 0;
function turn(patch: Partial<RunEvent> = {}): RunEvent {
  id += 1;
  return {
    id,
    botId: "maya",
    botName: "Maya",
    provider: "codex",
    model: null,
    origin: "owner",
    outcome: "completed",
    startedAt: "2026-12-10T09:00:00Z",
    durationMs: 60_000,
    toolCount: 40,
    inputTokens: null,
    outputTokens: null,
    taskId: `task-${id}`,
    turnId: `turn-${id}`,
    kind: "writing",
    ...patch,
  };
}
const many = (count: number, patch: Partial<RunEvent> = {}) =>
  Array.from({ length: count }, () => turn(patch));
const report = (events: RunEvent[], facts: Partial<Parameters<typeof performanceReport>[1]> = {}) =>
  performanceReport(
    events,
    { endings: new Map(), ratings: new Map(), ...facts },
    { from: "2026-12-08", to: "2026-12-14", beforeFrom: "2026-12-01" },
    (at) => at.slice(0, 10),
  );

describe("how well each coworker works", () => {
  it("counts results, however many turns a task took", () => {
    const events = [
      turn({ taskId: "a", outcome: "failed", failReason: "ai-error" }),
      turn({ taskId: "a", approvals: 2 }),
      turn({ taskId: "b", turnId: "b1" }),
      turn({ taskId: "c", turnId: "c1" }),
      turn({ taskId: "d", turnId: "d1" }),
      turn({ taskId: "e", outcome: "failed", failReason: "ai-error" }),
    ];
    const { lines, total } = report(events, {
      endings: new Map([
        ["b1", "checked"],
        ["c1", "unknown"],
        ["d1", "gap"],
      ]),
    });
    expect(total).toEqual({ given: 5, done: 2, checked: 1, firstTry: 1, failed: 2, outside: 0 });
    expect(lines[0]).toMatchObject({ unknown: 1, retries: 1, helped: 1, tokens: null });
  });

  it("keeps outside faults and the owner's Stop apart from the coworker's", () => {
    const { total } = report([
      turn({ outcome: "failed", failReason: "network" }),
      turn({ outcome: "failed", failReason: "usage-limit" }),
      turn({ outcome: "interrupted", failReason: "stopped-by-you" }),
    ]);
    expect(total).toMatchObject({ given: 3, failed: 0, outside: 3 });
  });

  it("compares with the period before, by the day a task began", () => {
    const { total, before } = report([
      turn({ taskId: "n", startedAt: "2026-12-07T23:00:00Z", outcome: "failed" }),
      turn({ taskId: "n", startedAt: "2026-12-08T01:00:00Z" }),
      turn(),
      turn({ startedAt: "2026-11-20T09:00:00Z" }),
    ]);
    expect([total.given, before.given]).toEqual([1, 1]);
  });

  it("gives advice only from ten tasks of a kind, with the tasks it rests on", () => {
    const bad = (events: RunEvent[]) => ({
      ratings: new Map(events.map((one) => [one.turnId ?? "", "bad"] as const)),
    });
    const nine = many(9);
    expect(report(nine, bad(nine)).advice).toEqual([]);
    const ten = many(10);
    expect(report(ten, bad(ten.slice(0, 4))).advice).toEqual([
      expect.objectContaining({ say: "rule", share: 0.4, tasks: expect.any(Array) }),
    ]);
    const cut = [...many(7), ...many(3, { outcome: "failed", failReason: "sign-in" })];
    expect(report(cut).advice[0]).toMatchObject({ say: "connection", reason: "sign-in" });
  });

  it("names another AI only when it clearly does the same kind of work better", () => {
    const weak = [...many(5), ...many(5, { outcome: "failed", failReason: "ai-error" })];
    const other = { provider: "claude", botId: "dev", botName: "Dev" } as const;
    expect(report([...weak, ...many(9, other)]).advice).toEqual([]);
    expect(report([...weak, ...many(10, { ...other, kind: "code" })]).advice).toEqual([]);
    expect(report([...weak, ...many(10, other)]).advice).toEqual([
      expect.objectContaining({ say: "other-ai", from: "codex", to: "claude", toRate: 1 }),
    ]);
  });
});
