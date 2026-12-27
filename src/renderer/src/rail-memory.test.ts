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

  it("says a part is finished when its task left the queue before the turn ended (27 Dec)", () => {
    const part = { kind: "writing", line: "Count the kites", from: "lead" } as never;
    const ending = { kind: "thinking", line: "Working" } as never;
    noteRailState({ a: "idle" }, {}, 1000);
    noteRailState({ a: "working" }, { a: part }, 2000);
    noteRailState({ a: "working" }, { a: ending }, 3000);
    noteRailState({ a: "idle" }, {}, 3100);
    expect(railTimeline()[0]).toMatchObject({
      kind: "done",
      lead: "lead",
      line: "Count the kites",
    });
    // The owner's own task after that is nobody's part.
    noteRailState({ a: "working" }, { a: ending }, 4000);
    noteRailState({ a: "idle" }, {}, 5000);
    expect(railTimeline().map((entry) => entry.kind)).toEqual(["done", "gave"]);
  });

  it("counts Done from when the work ended, not from the app's start (A13 point 12)", () => {
    const now = 10_000_000;
    noteRailState({ a: "working" }, {}, now);
    noteRailState({ a: "idle" }, {}, now + 1000, { a: now - 5 * 60 * 60_000 });
    expect(railDoneAt().get("a")).toBe(now - 5 * 60 * 60_000);
    // Work seen from its start ends when it ends, whatever the chat's saved time says.
    noteRailState({ a: "working" }, {}, now + 2000);
    noteRailState({ a: "idle" }, {}, now + 900_000, { a: now + 2000 });
    expect(railDoneAt().get("a")).toBe(now + 900_000);
  });

  it("keeps the owner's own order when a row is dropped on another", () => {
    moveRailRow(["a", "b", "c"], "c", "a");
    expect(railManualOrder()).toEqual(["c", "a", "b"]);
  });
});
