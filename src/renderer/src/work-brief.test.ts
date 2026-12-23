import { afterEach, describe, expect, it } from "vitest";
import { emptyBoardState } from "../../shared/board";
import type { QueueDelivery } from "../../shared/ipc";
import { DAY_KEYS, DAY_WORDS } from "./day-words";
import {
  buildMorningBrief,
  dismissMorningBrief,
  morningBriefLines,
  showMorningBrief,
} from "./morning-brief";
import { readWorkBrief } from "./work-brief";

const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
afterEach(() => {
  bridge.sahkarmi = before;
  localStorage.clear();
});
const now = new Date(2026, 11, 23, 8).getTime();
const delivery = (id: string, more: Partial<QueueDelivery>): QueueDelivery => ({
  id,
  messageId: id,
  recipientBotId: "b",
  sender: { kind: "user" },
  text: id,
  attachments: [],
  replyToMessageId: null,
  status: "completed",
  position: null,
  turnId: `t-${id}`,
  error: null,
  createdAt: new Date(now - 3_600_000).toISOString(),
  ...more,
});

describe("the morning report (C6)", () => {
  it("counts the person's own tasks: finished and stuck, without the scheduled ones twice", async () => {
    bridge.sahkarmi = {
      board: { get: async () => emptyBoardState() },
      orchestrator: { getRuns: async () => [] },
    };
    const work = await readWorkBrief({
      botIds: ["b"],
      queues: {
        b: {
          botId: "b",
          paused: false,
          deliveries: [
            delivery("Write the offer", {}),
            delivery("Read the price list", { status: "failed", error: "no file" }),
            delivery("Daily report", { origin: "schedule" }),
            delivery("Look around", { origin: "system" }),
          ],
        },
      },
      approvals: [],
      now,
    });
    expect(work.stuck).toEqual(["Read the price list"]);
    expect(work.done).not.toContain("Daily report");
    expect(work.done).not.toContain("Look around");
    const brief = buildMorningBrief({
      schedules: [],
      runs: [],
      waiting: 0,
      now: new Date(now),
      work,
    });
    // They have a line of their own, and are not counted a second time.
    expect(brief.failed).toEqual([]);
    // Stuck work brings the card, also for someone with no schedules; its line opens the Board.
    expect(showMorningBrief(brief, false, new Date(now))).toBe(true);
    const stuck = morningBriefLines(brief, () => "").find((line) => line.tone === "failed");
    expect(stuck?.open).toBe("board");
  });

  it("sums up the day in the evening from the records: checked, late, running (F6)", async () => {
    const evening = new Date(2026, 11, 23, 18).getTime();
    const at = (hours: number) => new Date(evening - hours * 3_600_000).toISOString();
    bridge.sahkarmi = {
      board: { get: async () => emptyBoardState() },
      orchestrator: { getRuns: async () => [] },
      proof: {
        list: async () => [{ key: "t-Write the offer", botId: "b", ending: "checked" }],
        recovery: async () => ({ carriedOn: ["Sort the mails"], needsYou: [] }),
      },
    };
    const work = await readWorkBrief({
      botIds: ["b"],
      queues: {
        b: {
          botId: "b",
          paused: false,
          deliveries: [
            delivery("Write the offer", { createdAt: at(3) }),
            delivery("Look up the rate", { createdAt: at(2) }),
            // Yesterday's work is not today's.
            delivery("Old job", { createdAt: at(20) }),
            delivery("Count the stock", { createdAt: at(1), status: "running" }),
            delivery("Compare offers", { createdAt: at(5), status: "queued" }),
          ],
        },
      },
      approvals: [],
      now: evening,
    });
    expect(work.title).toBe("Your day");
    expect(work.lines?.map((line) => [line.text, line.detail])).toEqual([
      ["1 done and checked", "Write the offer"],
      ["1 done, not checked", "Look up the rate"],
      ["1 still running", "Count the stock"],
      ["1 at risk: late, stuck or waiting long", "Compare offers"],
      ["1 went on by itself after a break", undefined],
    ]);
    const brief = buildMorningBrief({ schedules: [], runs: [], waiting: 0, work });
    // The morning card was closed: the evening one still comes, once.
    dismissMorningBrief(new Date(2026, 11, 23, 8));
    expect(showMorningBrief(brief, false, new Date(evening))).toBe(true);
    dismissMorningBrief(new Date(evening));
    expect(showMorningBrief(brief, false, new Date(evening))).toBe(false);
  });

  it("has the words of the day in 17 languages", () => {
    expect(Object.keys(DAY_WORDS)).toHaveLength(17);
    for (const words of Object.values(DAY_WORDS)) {
      expect(words.split("|")).toHaveLength(DAY_KEYS.length);
      expect(words.match(/\{n\}/g)).toHaveLength(5);
    }
  });

  it("puts finished tasks first and says nothing when there is nothing", () => {
    const brief = buildMorningBrief({
      schedules: [],
      runs: [],
      waiting: 0,
      now: new Date(now),
      work: { done: ["Write the offer"], stuck: [] },
    });
    expect(brief.ran).toEqual(["Write the offer"]);
    expect(showMorningBrief(brief, false, new Date(now))).toBe(false);
  });
});
