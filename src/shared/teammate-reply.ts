import type { QueueDelivery, QueueSnapshot } from "./ipc";

/**
 * True when this message is a teammate's answer to work this coworker gave it. An answer is not a
 * new job (A13 point 13), and one that fails does not undo work already finished (point 10).
 */
export function isTeammateReply(
  delivery: Pick<QueueDelivery, "sender" | "recipientBotId" | "createdAt">,
  queues: Record<string, QueueSnapshot | undefined>,
): boolean {
  if (delivery.sender.kind !== "bot") return false;
  return (queues[delivery.sender.botId]?.deliveries ?? []).some(
    (earlier) =>
      earlier.sender.kind === "bot" &&
      earlier.sender.botId === delivery.recipientBotId &&
      earlier.createdAt < delivery.createdAt,
  );
}
