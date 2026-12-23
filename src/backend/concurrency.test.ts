// @vitest-environment node

import { describe, expect, it } from "vitest";
import { canWorkNow, fairOrder, memoryStep, type SlotInput, slotFor } from "./concurrency";

const slot = (patch: Partial<SlotInput> = {}) =>
  slotFor({
    limit: 64,
    working: 3,
    backgroundWorking: 3,
    kind: "background",
    step: "free",
    roomMb: 1_000,
    costMb: 150,
    ...patch,
  });

describe("a place for one more coworker (A16)", () => {
  it("lets twelve work with the number 64 and enough memory", () => {
    let working = 0;
    let roomMb = 3_300;
    // Four on Claude, then shared AIs, each start taking its own cost out of the free memory.
    while (working < 40) {
      const costMb = working < 4 ? 450 : 120;
      if (slot({ working, backgroundWorking: working, roomMb, costMb }) !== "free") break;
      roomMb -= costMb;
      working += 1;
    }
    expect(working).toBeGreaterThanOrEqual(12);
  });

  it("compares only the new one's cost: those at work are out of the free number already", () => {
    expect(slot({ working: 10, roomMb: 150 })).toBe("free");
    expect(slot({ working: 10, roomMb: 149 })).toBe("memory");
    // A heavy coworker does not fit where a shared one still does.
    expect(slot({ roomMb: 300, costMb: 450 })).toBe("memory");
    // Its program is open already: it costs nothing more.
    expect(slot({ roomMb: -200, costMb: 0 })).toBe("free");
  });

  it("the owner's number is the ceiling, for everyone", () => {
    expect(slot({ limit: 3 })).toBe("busy");
    expect(slot({ limit: 3, kind: "owner" })).toBe("busy");
    expect(slot({ limit: 0, working: 0 })).toBe("free");
  });

  it("work never stops: one always works, and what the owner types starts", () => {
    expect(slot({ step: "critical", working: 0, roomMb: -900 })).toBe("free");
    expect(slot({ step: "critical", kind: "owner", roomMb: -900 })).toBe("free");
    expect(slot({ step: "critical", roomMb: 900 })).toBe("memory");
  });

  it("short of memory, one background task at a time; housekeeping pauses from tight on", () => {
    expect(slot({ step: "short", backgroundWorking: 0, roomMb: 0 })).toBe("free");
    expect(slot({ step: "short", backgroundWorking: 1 })).toBe("memory");
    // With more memory free it is never stricter, and the owner's own limit counts in every step.
    expect(slot({ step: "tight", backgroundWorking: 0, roomMb: 0 })).toBe("free");
    for (const step of ["free", "tight", "short"] as const) {
      const full = { backgroundWorking: 0, roomMb: -50, limitRoomMb: -50 };
      expect(slot({ step, ...full })).toBe("memory");
    }
    expect(slot({ step: "tight", kind: "housekeeping", working: 0 })).toBe("memory");
    expect(slot({ step: "free", kind: "housekeeping" })).toBe("free");
  });

  it("names the four steps from the share in use and the free amount", () => {
    const at = (freeMb: number, totalMb = 16_000) => memoryStep({ freeMb, totalMb });
    expect([at(6_000), at(3_900), at(1_800), at(1_000), at(700)]).toEqual([
      "free",
      "tight",
      "short",
      "critical",
      "critical",
    ]);
    expect(memoryStep({ freeMb: Number.NaN, totalMb: 16_000 })).toBe("free");
  });

  it("counts how many can work now, cheapest first, up to the owner's number", () => {
    const idle = [
      { heavy: true, costMb: 450 },
      { heavy: false, costMb: 100 },
      { heavy: false, costMb: 100 },
      { heavy: true, costMb: 450 },
    ];
    const working = { heavy: 1, shared: 1 };
    expect(canWorkNow({ limit: 64, working, idle, roomMb: 700 })).toEqual({ heavy: 2, shared: 3 });
    expect(canWorkNow({ limit: 3, working, idle, roomMb: 700 })).toEqual({ heavy: 1, shared: 2 });
    expect(canWorkNow({ limit: 9, working: { heavy: 0, shared: 0 }, idle, roomMb: -50 })).toEqual({
      heavy: 0,
      shared: 1,
    });
  });
});

describe("fair order", () => {
  it("keeps arrival order when nobody was served yet", () => {
    expect(
      fairOrder([
        { botId: "a", kind: "background" as const, lastServedAt: undefined },
        { botId: "b", kind: "background" as const, lastServedAt: undefined },
      ]),
    ).toEqual(["a", "b"]);
  });

  it("serves the coworker served least recently first; never served goes first", () => {
    expect(
      fairOrder([
        { botId: "busy", kind: "background" as const, lastServedAt: 300 },
        { botId: "older", kind: "background" as const, lastServedAt: 100 },
        { botId: "new", kind: "background" as const, lastServedAt: undefined },
      ]),
    ).toEqual(["new", "older", "busy"]);
  });

  it("puts owner-typed messages first whatever the history", () => {
    expect(
      fairOrder([
        { botId: "routine", kind: "background" as const, lastServedAt: undefined },
        { botId: "owner", kind: "owner" as const, lastServedAt: 999 },
      ]),
    ).toEqual(["owner", "routine"]);
  });

  it("then goal tasks, routines and housekeeping; the open chat first among equals", () => {
    expect(
      fairOrder([
        { botId: "check", kind: "housekeeping", lastServedAt: undefined },
        { botId: "routine", kind: "background", lastServedAt: undefined },
        { botId: "goal", kind: "goal", lastServedAt: 9 },
        { botId: "typed", kind: "owner", lastServedAt: 5 },
        { botId: "open", kind: "owner", lastServedAt: 8, onScreen: true },
      ]),
    ).toEqual(["open", "typed", "goal", "routine", "check"]);
  });

  it("rotates: a coworker that just finished goes behind those already waiting", () => {
    const served = new Map<string, number>([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    const order: string[] = [];
    let clock = 10;
    // One slot; every coworker always has more queued work.
    for (let turn = 0; turn < 6; turn += 1) {
      const next = fairOrder(
        ["a", "b", "c"].map((botId) => ({
          botId,
          kind: "background" as const,
          lastServedAt: served.get(botId),
        })),
      )[0];
      if (!next) throw new Error("no one waiting");
      order.push(next);
      served.set(next, clock++);
    }
    expect(order).toEqual(["a", "b", "c", "a", "b", "c"]);
  });
});
