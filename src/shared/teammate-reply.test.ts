import { describe, expect, it } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "./ipc";
import { isTeammateReply } from "./teammate-reply";

const message = (id: string, from: string, to: string, at: string, extra = {}) =>
  ({
    id: `d-${id}`,
    messageId: id,
    sender: { kind: "bot", botId: from },
    recipientBotId: to,
    createdAt: `2026-12-23T${at}:00.000Z`,
    status: "completed",
    replyToMessageId: null,
    ...extra,
  }) as QueueDelivery;
const queueOf = (botId: string, ...deliveries: QueueDelivery[]) =>
  ({ [botId]: { botId, paused: false, deliveries } }) as Record<string, QueueSnapshot>;

describe("is a teammate's message an answer?", () => {
  const job = message("job", "a", "b", "01:00");

  it("yes, when it replies to a message this coworker sent", () => {
    const answer = message("m", "b", "a", "01:05", { replyToMessageId: "job" });
    expect(isTeammateReply(answer, queueOf("b", job))).toBe(true);
  });

  it("no, for a new job later, once the old one is finished", () => {
    expect(isTeammateReply(message("m", "b", "a", "02:00"), queueOf("b", job))).toBe(false);
  });

  it("no, when it replies to something else", () => {
    const other = message("m", "b", "a", "01:05", { replyToMessageId: "elsewhere" });
    const open = queueOf("b", { ...job, status: "running" });
    expect(isTeammateReply(other, open)).toBe(false);
  });

  it("without a reply id: only while the newest job between them is open", () => {
    const bare = message("m", "b", "a", "01:05");
    expect(isTeammateReply(bare, queueOf("b", { ...job, status: "running" }))).toBe(true);
    const newer = message("job2", "a", "b", "01:03");
    expect(isTeammateReply(bare, queueOf("b", { ...job, status: "running" }, newer))).toBe(false);
  });
});
