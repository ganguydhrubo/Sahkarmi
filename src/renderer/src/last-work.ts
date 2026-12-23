import type { QueueDelivery, QueueSnapshot } from "../../shared/ipc";
import { isTeammateReply } from "../../shared/teammate-reply";

export function newestDelivery(queue: QueueSnapshot | undefined): QueueDelivery | undefined {
  return queue?.deliveries.reduce<QueueDelivery | undefined>(
    (latest, delivery) => (!latest || delivery.createdAt > latest.createdAt ? delivery : latest),
    undefined,
  );
}

/** The last task was cut short: the coworker is free, but "Available" would hide that (point 12). */
export function lastWorkStopped(queue: QueueSnapshot | undefined): boolean {
  return newestDelivery(queue)?.status === "interrupted";
}

/** Notes about a real problem carry this and the time they came; every other note only tells. */
export const PROBLEM_NOTE_PREFIX = "ui-";

/** What the owner has looked at already in a coworker's chat. */
export interface SeenTrouble {
  /** The failed task that was there when the chat was open. */
  delivery?: string;
  /** Notes up to this time (ms). */
  at?: number;
}

/**
 * Red only for a task that ended failed, or a problem the app reported, with no later success,
 * until the owner has seen it (A19 point 4). A receipt, something learned or a notice comes
 * after good work and never makes a coworker red.
 */
export function inTrouble(input: {
  botId: string;
  queues: Record<string, QueueSnapshot | undefined>;
  notes: readonly { id: string }[];
  seen?: SeenTrouble;
  /** When this coworker last finished a task well (ms). */
  succeededAt?: number;
}): boolean {
  const { queues, seen } = input;
  const newest = newestDelivery(queues[input.botId]);
  if (
    newest?.status === "failed" &&
    newest.id !== seen?.delivery &&
    // A teammate's answer that could not be read does not undo this coworker's own work.
    !isTeammateReply(newest, queues)
  ) {
    return true;
  }
  const over = Math.max(seen?.at ?? 0, input.succeededAt ?? 0);
  return input.notes.some((note) => {
    if (!note.id.startsWith(PROBLEM_NOTE_PREFIX)) return false;
    return Number.parseInt(note.id.slice(PROBLEM_NOTE_PREFIX.length), 10) > over;
  });
}

const SEEN_KEY = "sahkarmi.seen-failed";

/** Kept over a restart, so a failure the owner has read does not turn red again. */
export function readSeenTrouble(): Record<string, SeenTrouble> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string")
        .map(([botId, delivery]) => [botId, { delivery }]),
    );
  } catch {
    return {};
  }
}

export function writeSeenTrouble(seen: Record<string, SeenTrouble>): void {
  try {
    const kept = Object.entries(seen).flatMap(([botId, { delivery }]) =>
      delivery ? [[botId, delivery]] : [],
    );
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Without storage it only shows once more after a restart.
  }
}
