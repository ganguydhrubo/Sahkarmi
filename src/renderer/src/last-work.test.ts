import { beforeEach, describe, expect, it } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "../../shared/ipc";
import { inTrouble, readSeenTrouble, writeSeenTrouble } from "./last-work";

const job = (id: string, status: string, minute: number) =>
  ({
    ...{ id, status, messageId: `m-${id}`, recipientBotId: "mira", sender: { kind: "user" } },
    createdAt: `2026-01-05T10:0${minute}:00.000Z`,
  }) as unknown as QueueDelivery;
const queue = (...deliveries: QueueDelivery[]) => ({
  mira: { botId: "mira", paused: false, deliveries } as QueueSnapshot,
});
const red = (more: Partial<Parameters<typeof inTrouble>[0]>) =>
  inTrouble({ botId: "mira", queues: {}, notes: [], ...more });

describe("finished means not red (A19 point 4)", () => {
  beforeEach(() => window.localStorage.clear());

  it("work done: its receipt, what it learned and a notice never make it red", () => {
    const queues = queue(job("a", "completed", 1));
    const notes = ["receipt-t1", "learned-skill-x-1", "info-5000-1", "approval-answer-9", "wait-1"];
    expect(red({ queues, notes: notes.map((id) => ({ id })) })).toBe(false);
  });

  it("a failed task is red until a later one passes", () => {
    expect(red({ queues: queue(job("a", "failed", 1)) })).toBe(true);
    expect(red({ queues: queue(job("a", "failed", 1), job("b", "completed", 2)) })).toBe(false);
  });

  it("clears when the owner has seen it, and a new failure is red again", () => {
    const seen = { delivery: "a" };
    expect(red({ queues: queue(job("a", "failed", 1)), seen })).toBe(false);
    const again = queue(job("a", "failed", 1), job("b", "failed", 2));
    expect(red({ queues: again, seen })).toBe(true);
  });

  it("a problem note is over after a later success or once seen", () => {
    const notes = [{ id: "ui-5000-0.3" }];
    expect(red({ notes })).toBe(true);
    expect(red({ notes, succeededAt: 6000 })).toBe(false);
    expect(red({ notes, succeededAt: 4000 })).toBe(true);
    expect(red({ notes, seen: { at: 6000 } })).toBe(false);
  });

  it("what was seen survives a restart", () => {
    writeSeenTrouble({ mira: { delivery: "a", at: 5 }, asha: { at: 7 } });
    expect(readSeenTrouble()).toEqual({ mira: { delivery: "a" } });
    window.localStorage.setItem("sahkarmi.seen-failed", "broken");
    expect(readSeenTrouble()).toEqual({});
  });
});
