import type { ConversationMessage, KnowledgeCitation } from "../../../shared/ipc";
import type { BotMessage } from "../data";
import { language } from "../preferences";

/** Hour and minute in the app's language (Arabic gets its own order), one formatter per language. */
const clocks = new Map<string, Intl.DateTimeFormat>();
function clockFormat(): Intl.DateTimeFormat {
  const code = language();
  let format = clocks.get(code);
  if (!format) {
    try {
      format = new Intl.DateTimeFormat(code, { hour: "numeric", minute: "2-digit" });
    } catch {
      format = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
    }
    clocks.set(code, format);
  }
  return format;
}

/** Hour and minute in the user's locale; anything that is not a date reads "now". */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "now";
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return "now";
  return clockFormat().format(moment);
}

/** A copy of a per-coworker record with one coworker's entry left out. */
export function withoutBot<T>(record: Record<string, T>, botId: string): Record<string, T> {
  if (!(botId in record)) return record;
  const copy = { ...record };
  delete copy[botId];
  return copy;
}

function statusLabel(message: ConversationMessage): string | undefined {
  if (message.exchange) return undefined;
  const delivery = message.delivery?.status;
  if (delivery === "queued") {
    const position = message.delivery?.position;
    return position == null ? "Queued" : `Queued #${position}`;
  }
  if (delivery === "cancelled") return "Cancelled";
  if (delivery === "failed" || message.status === "failed") return "Failed";
  if (delivery === "interrupted" || message.status === "interrupted") return "Interrupted";
  return undefined;
}

/** One stored message as a chat line. */
export function toBotMessage(message: ConversationMessage): BotMessage {
  return {
    id: message.id,
    author: message.author === "user" ? "you" : "bot",
    body: message.text,
    time: formatTime(message.createdAt),
    turnId: message.turnId,
    itemType: message.itemType,
    streaming: message.status === "streaming",
    kind: message.exchange ? "exchange" : "text",
    status: statusLabel(message),
    senderBotId: message.senderBotId ?? message.exchange?.senderBotId,
    replyToMessageId: message.replyToMessageId,
    attachments: message.attachments,
    exchange: message.exchange,
    reaction: message.reaction,
    citations: message.citations,
    failedFor: message.failedFor,
  };
}

/**
 * A whole stored chat as chat lines: tool calls become tool lines, the coworker's commentary
 * of one turn folds into a single thinking line, and replies inherit the owner's citations.
 */
export function toBotMessages(messages: ConversationMessage[]): BotMessage[] {
  const lines: BotMessage[] = [];
  const thinkingByKey = new Map<string, BotMessage & { items: string[] }>();

  for (const message of messages) {
    if (message.tool) {
      lines.push({ ...toBotMessage(message), kind: "tool", tool: message.tool });
      continue;
    }
    if (message.author === "assistant" && message.itemType === "commentary") {
      const key = message.turnId ?? message.id;
      let thinking = thinkingByKey.get(key);
      if (!thinking) {
        thinking = {
          id: `thinking:${key}`,
          turnId: message.turnId,
          author: "bot",
          body: "",
          time: formatTime(message.createdAt),
          itemType: "commentary",
          kind: "thinking",
          items: [],
          streaming: false,
        };
        thinkingByKey.set(key, thinking);
        lines.push(thinking);
      }
      if (message.text.trim()) thinking.items.push(message.text);
      if (message.status === "streaming") thinking.streaming = true;
      continue;
    }
    lines.push(toBotMessage(message));
  }

  let grounding: KnowledgeCitation[] | undefined;
  for (const line of lines) {
    if (line.author === "you") {
      grounding = line.citations;
      continue;
    }
    if ((line.kind ?? "text") !== "text") continue;
    if (grounding?.length && !line.citations?.length) line.citations = grounding;
  }
  return lines;
}

/**
 * Thinking sections that were on screen but vanished from a newer snapshot come back (closed)
 * while their turn is still in the chat, so a refresh never swallows them.
 */
export function retainThinkingMessages(previous: BotMessage[], next: BotMessage[]): BotMessage[] {
  const present = new Set(next.map((line) => line.id));
  let result = next;
  for (const old of previous) {
    if (old.kind !== "thinking" || present.has(old.id)) continue;
    const turnId = old.turnId;
    if (!turnId) continue;
    if (!result.some((line) => line.turnId === turnId)) continue;
    const restored: BotMessage = { ...old, streaming: false };
    const firstReply = result.findIndex(
      (line) => line.turnId === turnId && line.author === "bot" && line.kind !== "thinking",
    );
    let at: number;
    if (firstReply >= 0) {
      at = firstReply;
    } else {
      let last = -1;
      result.forEach((line, index) => {
        if (line.turnId === turnId) last = index;
      });
      at = last + 1;
    }
    result = [...result.slice(0, at), restored, ...result.slice(at)];
    present.add(old.id);
  }
  return result;
}
