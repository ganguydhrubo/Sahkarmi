/**
 * Reads what the app already knows (queues, approvals, statuses) for the Office. Only reads:
 * nothing here sends, starts, stops or changes anything.
 */
import type { QueueDeliveryStatus, QueueSnapshot } from "../../../shared/ipc";

type Queues = Record<string, QueueSnapshot | undefined>;

/** How many tasks were finished today (the user's own day), for the whiteboard. */
export function finishedToday(queues: Queues, now: Date): number {
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let count = 0;
  for (const queue of Object.values(queues)) {
    for (const delivery of queue?.deliveries ?? []) {
      if (delivery.status !== "completed") continue;
      const at = Date.parse(delivery.createdAt);
      if (Number.isFinite(at) && at >= dayStart) count++;
    }
  }
  return count;
}

export type DeliveryMemory = Map<string, QueueDeliveryStatus>;

export interface OfficeNews {
  memory: DeliveryMemory;
  /** A coworker handed a message to another coworker. */
  messages: Array<{ from: string; to: string }>;
  /** Coworkers whose task just finished. */
  finished: string[];
}

const LIVE: QueueDeliveryStatus[] = ["queued", "starting", "running"];

/**
 * What changed in the queues since the last look. The first look (no memory yet) reports
 * nothing: the Office never replays old history as if it happened now.
 */
export function readNews(memory: DeliveryMemory | null, queues: Queues): OfficeNews {
  const next: DeliveryMemory = new Map();
  const messages: OfficeNews["messages"] = [];
  const finished: string[] = [];
  for (const queue of Object.values(queues)) {
    for (const delivery of queue?.deliveries ?? []) {
      next.set(delivery.id, delivery.status);
      if (!memory) continue;
      const before = memory.get(delivery.id);
      if (
        before === undefined &&
        delivery.sender.kind === "bot" &&
        delivery.sender.botId !== delivery.recipientBotId &&
        LIVE.includes(delivery.status)
      ) {
        messages.push({ from: delivery.sender.botId, to: delivery.recipientBotId });
      }
      if (delivery.status === "completed" && before !== undefined && before !== "completed") {
        if (!finished.includes(delivery.recipientBotId)) finished.push(delivery.recipientBotId);
      }
    }
  }
  return { memory: next, messages, finished };
}
