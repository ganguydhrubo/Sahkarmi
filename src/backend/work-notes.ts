import type { ApprovalRequest, ConversationMessage } from "../shared/ipc";
import { redact } from "./permission-policy";

/**
 * The part of the hand-over note that a long chat would otherwise lose (A11 G1, A10 #4): what the
 * owner decided earlier, what he approved or refused, and what is still open. Built by rules from
 * what Sahkarmi already has; no AI is asked, and likely keys and passwords are taken out.
 */

const SAID_CHARS = 2_000;
const SAID_ONE_CHARS = 200;
const ANSWERS = 10;

/** Words of a choice, a rule or a correction; a number (price, date, count) counts as one too. */
const DECISION =
  /\d|\b(use|always|never|don'?t|do not|must|only|instead|choose|chose|decided?|prefer|keep|change|call it|name it|should|deadline|format|language)\b|সবসময়|কখনও|শুধু|ঠিক করেছি|বদলে|हमेशा|कभी नहीं|सिर्फ|केवल|तय|بدل|دائم|siempre|nunca|solo|toujours|jamais|immer|nie|nur|всегда|никогда|только/iu;

function fromOwner(message: ConversationMessage): boolean {
  const text = message.text.trim();
  return message.author === "user" && text.length >= 6 && !text.startsWith("[");
}

/** The owner's earlier words, decisions first when there is no room for all; oldest first. */
export function earlierWords(messages: readonly ConversationMessage[]): string[] {
  const said = messages.filter(fromOwner).map((message, index) => ({
    index,
    text: redact(message.text, SAID_ONE_CHARS),
    decides: DECISION.test(message.text),
  }));
  const kept: typeof said = [];
  const seen = new Set<string>();
  let room = SAID_CHARS;
  // Newest first, so that a later choice is never the one dropped for an older one.
  for (const wanted of [true, false]) {
    for (const item of [...said].reverse()) {
      if (item.decides !== wanted || seen.has(item.text)) continue;
      if (item.text.length + 3 > room) continue;
      seen.add(item.text);
      room -= item.text.length + 3;
      kept.push(item);
    }
  }
  return kept.sort((left, right) => left.index - right.index).map((item) => item.text);
}

/** What the owner answered to this coworker's requests, newest last. */
export function approvalLines(
  approvals: readonly ApprovalRequest[],
  since: string | null = null,
): string[] {
  return approvals
    .filter((item) => item.kind !== "permission")
    .filter((item) => item.status !== "expired" && (!since || item.createdAt >= since))
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .slice(-ANSWERS)
    .map((item) => {
      const answer =
        item.status === "approved"
          ? "the owner said yes"
          : item.status === "rejected"
            ? "the owner said NO"
            : "still waiting for the owner";
      const note = item.note?.trim() ? ` ("${redact(item.note, 120)}")` : "";
      return `${redact(item.title, 140)}: ${answer}${note}`;
    });
}

/** The coworker's last question, when the owner has not answered it yet. */
export function openQuestion(messages: readonly ConversationMessage[]): string | null {
  const last = [...messages]
    .reverse()
    .find(
      (message) =>
        (message.author === "user" || message.author === "assistant") &&
        message.itemType !== "commentary" &&
        !message.tool &&
        message.text.trim(),
    );
  if (last?.author !== "assistant") return null;
  const question = last.text
    .split(/(?<=[.!?？؟।。])\s*|\n+/u)
    .map((part) => part.trim())
    .filter((part) => /[?？؟]$/u.test(part))
    .at(-1);
  return question ? redact(question, 300) : null;
}
