import { afterEach, describe, expect, it } from "vitest";
import { emptyBoardState } from "../../shared/board";
import type { QueueDelivery } from "../../shared/ipc";
import { buildMorningBrief, morningBriefLines, showMorningBrief } from "./morning-brief";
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
    expect(brief.failed).toEqual(["Read the price list"]);
    // Stuck work brings the card, also for someone with no schedules; its line opens the Board.
    expect(showMorningBrief(brief, false, new Date(now))).toBe(true);
    const stuck = morningBriefLines(brief, () => "").find((line) => line.tone === "failed");
    expect(stuck?.open).toBe("board");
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
