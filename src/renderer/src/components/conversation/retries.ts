import type { BotMessage } from "../../data";
import { isSystemNote } from "../../message-display";

/** Statuses an owner message can end in that offer "Send again". */
export const RESENDABLE_STATUSES = new Set(["Failed", "Interrupted", "Cancelled"]);

/**
 * Folds a request the owner sent again after it failed (owner, 18 Dec: three identical big
 * bubbles, two with "Failed · Send again"). Only a real retry is folded: an owner message that
 * ended Failed, Interrupted or Cancelled, followed (as the owner's next message) by the same
 * words. The earlier tries are hidden and the last one says how many attempts it took. A request
 * that was answered and then asked again is not a retry and stays as it is.
 */
export function foldRetries(
  messages: readonly { id: string; author: string; body: string; status?: string }[],
): { hidden: Set<string>; attempts: Map<string, number> } {
  const hidden = new Set<string>();
  const attempts = new Map<string, number>();
  let previous: (typeof messages)[number] | null = null;
  for (const message of messages) {
    if (message.author !== "you") continue;
    const body = message.body.trim();
    if (
      previous &&
      body &&
      previous.body.trim() === body &&
      RESENDABLE_STATUSES.has(previous.status ?? "")
    ) {
      hidden.add(previous.id);
      attempts.set(message.id, (attempts.get(previous.id) ?? 1) + 1);
      attempts.delete(previous.id);
    }
    previous = message;
  }
  return { hidden, attempts };
}

/**
 * One message of the owner shows one fault (A20). When Sahkarmi tried again by itself, only the
 * newest note stands: the last fault, or that the work goes on.
 */
export function withoutOldFaults(messages: BotMessage[]): BotMessage[] {
  if (!messages.some((message) => message.fix)) return messages;
  const kept: BotMessage[] = [];
  let newer = false;
  for (const message of messages.toReversed()) {
    if (message.author === "you" && !isSystemNote(message)) newer = false;
    if (message.fix && newer) continue;
    if (message.fix || message.goesOn) newer = true;
    kept.push(message);
  }
  return kept.length === messages.length ? messages : kept.reverse();
}
