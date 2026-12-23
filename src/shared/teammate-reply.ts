import type { QueueDelivery, QueueSnapshot } from "./ipc";

const OPEN = new Set<QueueDelivery["status"]>(["queued", "starting", "running"]);

/**
 * True when this message is a teammate's answer to work this coworker gave it. An answer is not a
 * new job (A13 point 13), and one that fails does not undo work already finished (point 10).
 * The message says so itself (`replyToMessageId`); without it, it is an answer only while the
 * newest job between the two is still open. Two coworkers who once worked together may still give
 * each other new jobs.
 */
export function isTeammateReply(
  delivery: Pick<QueueDelivery, "sender" | "recipientBotId" | "createdAt" | "replyToMessageId">,
  queues: Record<string, QueueSnapshot | undefined>,
): boolean {
  if (delivery.sender.kind !== "bot") return false;
  const given = (queues[delivery.sender.botId]?.deliveries ?? []).filter(
    (job) => job.sender.kind === "bot" && job.sender.botId === delivery.recipientBotId,
  );
  if (delivery.replyToMessageId) {
    return given.some((job) => job.messageId === delivery.replyToMessageId);
  }
  const newest = given
    .filter((job) => job.createdAt < delivery.createdAt)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
  return newest !== undefined && OPEN.has(newest.status);
}
