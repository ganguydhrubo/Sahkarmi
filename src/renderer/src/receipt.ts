import type { BotMessage } from "./data";
import { failureNote } from "./failure-note";
import { t } from "./i18n";
import { isSystemNote } from "./message-display";

/** "Done in 2 min · 6 steps · 2 files · 1 approval": only the parts that are not zero. */
export function receiptText(done: {
  steps: number;
  files: number;
  approvals: number;
  ms: number;
}): string {
  const seconds = Math.max(1, Math.round(done.ms / 1000));
  const time =
    seconds < 60
      ? t("receiptSeconds", { count: String(seconds) })
      : t("receiptMinutes", { count: String(Math.round(seconds / 60)) });
  const parts = [t("receiptDone", { time })];
  parts.push(t(done.steps === 1 ? "receiptStep" : "receiptSteps", { count: String(done.steps) }));
  if (done.files > 0)
    parts.push(t(done.files === 1 ? "receiptFile" : "receiptFiles", { count: String(done.files) }));
  if (done.approvals > 0)
    parts.push(
      t(done.approvals === 1 ? "receiptApproval" : "receiptApprovals", {
        count: String(done.approvals),
      }),
    );
  return parts.join(" · ");
}

/**
 * The chat with the app's own notes: the line of a finished task stands after that task's last
 * message, the other notes at the end. Tasks can follow each other without a new message of the
 * owner (an approval, a routine, a phone message), so the lines would pile up at the end.
 * A fault stands above the request that came after it (fault 81).
 */
export function withNotes(messages: BotMessage[], notes: BotMessage[]): BotMessage[] {
  const chat = withOldFault(messages, notes);
  const lines = new Map<number, BotMessage[]>();
  const rest: BotMessage[] = [];
  for (const note of notes) {
    const asked = note.about ? chat.findIndex((message) => message.id === note.about) : -1;
    const newer = asked < 0 ? [] : chat.slice(asked + 1).filter((item) => item.author === "you");
    if (newer[0]) {
      // "Press Resume" is no use above newer work: the message itself offers "Send again".
      if (note.resume && newer.some((item) => !isSystemNote(item))) continue;
      const before = chat.indexOf(newer[0]) - 1;
      lines.set(before, [...(lines.get(before) ?? []), note]);
      continue;
    }
    const turnId = note.receipt && /^receipt-(.+)$/.exec(note.id)?.[1];
    const at = turnId ? chat.findLastIndex((message) => message.turnId === turnId) : -1;
    if (at < 0) rest.push(note);
    else lines.set(at, [...(lines.get(at) ?? []), note]);
  }
  if (lines.size === 0) return [...chat, ...rest];
  return [...chat.flatMap((message, index) => [message, ...(lines.get(index) ?? [])]), ...rest];
}

/** Faults with no other way on than to go on from where the work stopped. */
export const STOPS_MIDWAY = new Set<NonNullable<BotMessage["fix"]>>([
  "ai-error",
  "ai-silent",
  "network",
]);

/**
 * The last message of the owner failed before the app was opened: its note, with the reason and the
 * one button, is written again (fault 55). Notes of this run speak for themselves.
 */
function withOldFault(chat: BotMessage[], notes: BotMessage[]): BotMessage[] {
  const last = chat.findLast((message) => message.author === "you");
  if (!last?.failedFor || notes.some((note) => note.fix || note.goesOn)) return chat;
  // Its work had begun: sent whole once more, the first half would be done twice.
  const begun = chat.some((line) => line.kind === "tool" && line.turnId === last.turnId);
  const midway = begun && STOPS_MIDWAY.has(last.failedFor);
  const note: BotMessage = {
    id: `old-fault-${last.id}`,
    author: "bot",
    body: midway ? t("workStopped") : failureNote("", last.failedFor).body,
    time: last.time,
    fix: last.failedFor,
    ...(begun ? { resume: true } : {}),
  };
  return [...chat, note];
}
