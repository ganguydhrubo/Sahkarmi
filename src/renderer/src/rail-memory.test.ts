import { afterEach, describe, expect, it } from "vitest";
import {
  moveRailRow,
  noteRailState,
  railDoneAt,
  railManualOrder,
  railPlans,
  railTimeline,
  resetRailMemory,
} from "./rail-memory";

afterEach(() => resetRailMemory());

describe("rail memory", () => {
  it("records a team job: given, the lead's plan count, finished with Done and the timeline", () => {
    noteRailState({ lead: "working", a: "idle", b: "idle" }, {}, 1000);
    noteRailState(
      { lead: "working", a: "working", b: "working" },
      {
        a: { kind: "writing", line: "Draft the offer", from: "lead" } as never,
        b: { kind: "research", line: "Check prices", from: "lead" } as never,
      },
      2000,
    );
    expect(railPlans().get("lead")).toEqual({ parts: 2, done: 0 });
    expect(railTimeline().map((entry) => `${entry.kind}:${entry.botId}`)).toEqual([
      "gave:b",
      "gave:a",
    ]);
    noteRailState(
      { lead: "working", a: "idle", b: "working" },
      { b: { kind: "research", line: "Check prices", from: "lead" } as never },
      3000,
    );
    expect(railDoneAt().get("a")).toBe(3000);
    expect(railPlans().get("lead")).toEqual({ parts: 2, done: 1 });
    expect(railTimeline()[0]).toMatchObject({ kind: "done", botId: "a", lead: "lead" });
    // A coworker that starts again is no longer "done".
    noteRailState({ lead: "working", a: "working", b: "working" }, {}, 4000);
    expect(railDoneAt().has("a")).toBe(false);
  });

  it("keeps the owner's own order when a row is dropped on another", () => {
    moveRailRow(["a", "b", "c"], "c", "a");
    expect(railManualOrder()).toEqual(["c", "a", "b"]);
  });
});
