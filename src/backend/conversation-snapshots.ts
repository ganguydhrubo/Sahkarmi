import { createHash } from "node:crypto";
import type { ConversationMessage, ConversationSnapshot } from "../shared/ipc";
import type { DeliveryContext } from "./mailbox-store";
import type { ThreadItem, ThreadResponse } from "./protocol";
import { isToolItem, toolCallFromItem } from "./tool-calls";

type Thread = ThreadResponse["thread"];
type Turn = NonNullable<Thread["turns"]>[number];
type DeliveryLookup = (deliveryId: string) => DeliveryContext | null;

const TAIL_CHARACTERS = 24;

/** A deep copy that keeps only the newest `limit` messages and counts the ones left out. */
export function windowedSnapshot(
  snapshot: ConversationSnapshot,
  limit: number | undefined,
): ConversationSnapshot {
  const copy = structuredClone(snapshot);
  delete copy.earlierCount;
  const total = copy.messages.length;
  if (!limit || limit >= total) return copy;
  copy.messages = copy.messages.slice(total - limit);
  copy.earlierCount = total - limit;
  return copy;
}

/** An opaque string that changes whenever what the chat window shows changes. */
export function conversationFingerprint(snapshot: ConversationSnapshot): string {
  const parts: unknown[] = [snapshot.threadId, snapshot.activeTurnId, snapshot.messages.length];
  for (const message of snapshot.messages) {
    parts.push([
      message.id,
      message.status,
      message.text.length,
      message.text.slice(-TAIL_CHARACTERS),
      message.itemType ?? null,
      message.tool?.status ?? null,
      message.tool ? JSON.stringify(message.tool).length : -1,
      message.attachments?.length ?? 0,
      message.delivery?.status ?? null,
      message.delivery?.position ?? null,
      message.reaction ?? null,
      message.citations?.length ?? 0,
    ]);
  }
  const plan = snapshot.plan;
  parts.push(
    plan ? [plan.turnId, plan.steps.map((step) => [step.status, step.text.length])] : null,
  );
  return createHash("sha1").update(JSON.stringify(parts)).digest("base64url");
}

/** True when two messages match in everything except their reaction. */
export function sameMailboxMessage(left: ConversationMessage, right: ConversationMessage): boolean {
  if (left === right) return true;
  const { reaction: _leftReaction, ...leftRest } = left;
  const { reaction: _rightReaction, ...rightRest } = right;
  return JSON.stringify(leftRest) === JSON.stringify(rightRest);
}

function parsedTime(value: string | undefined): number | null {
  if (value === undefined) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

function firstDeliveryTime(turn: Turn, findDelivery: DeliveryLookup): number | null {
  const first = turn.items?.find(
    (item) => item.type === "userMessage" && typeof item.clientId === "string",
  );
  if (!first || typeof first.clientId !== "string") return null;
  return parsedTime(findDelivery(first.clientId)?.delivery.createdAt);
}

function userText(item: ThreadItem): string {
  const parts = Array.isArray(item.content) ? item.content : [];
  return parts
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");
}

function userMessageFrom(
  item: ThreadItem,
  id: string,
  turnId: string,
  createdAt: string,
  findDelivery: DeliveryLookup,
): ConversationMessage | null {
  const context = typeof item.clientId === "string" ? findDelivery(item.clientId) : null;
  if (context?.retried) return null;
  const text = userText(item);
  if (!text) return null;
  if (!context) {
    return { id, turnId, author: "user", source: "user", text, createdAt, status: "completed" };
  }
  const { delivery } = context;
  const sender = delivery.sender;
  const fromBot = sender.kind === "bot";
  return {
    id: delivery.id,
    turnId,
    author: fromBot ? "agent" : "user",
    source: fromBot ? "agent" : "user",
    senderBotId: sender.kind === "bot" ? sender.botId : undefined,
    replyToMessageId: delivery.replyToMessageId,
    attachments: delivery.attachments,
    delivery: { id: delivery.id, status: delivery.status, position: delivery.position },
    text: delivery.text,
    createdAt: delivery.createdAt,
    status: "completed",
  };
}

function messageFromItem(
  item: ThreadItem,
  turn: Turn,
  createdAt: string,
  findDelivery: DeliveryLookup,
  fromChatGpt: boolean,
): ConversationMessage | null {
  const id = item.id;
  if (typeof id !== "string") return null;
  if (item.type === "userMessage") {
    return userMessageFrom(item, id, turn.id, createdAt, findDelivery);
  }
  if (isToolItem(item)) {
    const tool = toolCallFromItem(item, true);
    if (!tool) return null;
    return {
      id,
      turnId: turn.id,
      author: "assistant",
      text: "",
      createdAt,
      status: "completed",
      itemType: "toolCall",
      tool,
    };
  }
  if (item.type === "agentMessage" && typeof item.text === "string" && item.text) {
    return {
      id,
      turnId: turn.id,
      author: "assistant",
      text: fromChatGpt ? plainAnswer(item.text) : item.text,
      createdAt,
      status: normalizeCompletionStatus(turn.status ?? "completed"),
      itemType: typeof item.phase === "string" ? item.phase : "agentMessage",
    };
  }
  return null;
}

/** Rebuilds a chat from an App Server thread, using mailbox deliveries for user messages. */
export function snapshotFromThread(
  botId: string,
  thread: Thread,
  findDelivery: DeliveryLookup,
  /** Only its program writes marks for its own app; in another AI's answer they are text. */
  fromChatGpt = false,
): ConversationSnapshot {
  const messages: ConversationMessage[] = [];
  let previous: { base: number; count: number } | null = null;
  for (const turn of thread.turns ?? []) {
    const items = turn.items ?? [];
    const base: number =
      firstDeliveryTime(turn, findDelivery) ??
      (turn.startedAt ? turn.startedAt * 1000 : null) ??
      (previous ? previous.base + previous.count : Date.now());
    items.forEach((item, index) => {
      const createdAt = new Date(base + index).toISOString();
      const message = messageFromItem(item, turn, createdAt, findDelivery, fromChatGpt);
      if (message) messages.push(message);
    });
    previous = { base, count: items.length };
  }
  sortConversationMessages(messages);
  return { botId, threadId: thread.id, activeTurnId: null, revision: 0, messages };
}

const isAnswerText = (message: ConversationMessage) =>
  message.author === "assistant" && !message.tool && Boolean(message.text.trim());

/** The same answer, whole in the stored chat and whole or still being written in the live one. */
function isTwin(stored: ConversationMessage, live: ConversationMessage): boolean {
  if (stored.id === live.id || !stored.turnId || stored.turnId !== live.turnId) return false;
  const [whole, now] = [stored.text.trim(), live.text.trim()];
  return whole === now || (live.status === "streaming" && whole.startsWith(now));
}

/** Joins a stored chat with the live one; live messages win on the same id. */
export function mergeConversationSnapshots(
  stored: ConversationSnapshot,
  live: ConversationSnapshot,
): ConversationSnapshot {
  const byId = new Map<string, ConversationMessage>();
  // Claude keeps its answer under another number than the one it had while it was written.
  const shown = live.messages.filter(isAnswerText);
  for (const message of stored.messages) {
    const twin = isAnswerText(message) ? shown.findIndex((other) => isTwin(message, other)) : -1;
    if (twin === -1) byId.set(message.id, message);
    else shown.splice(twin, 1);
  }
  for (const message of live.messages) byId.set(message.id, message);
  const messages = [...byId.values()];
  sortConversationMessages(messages);
  return {
    botId: live.botId,
    threadId: live.threadId ?? stored.threadId,
    activeTurnId: live.activeTurnId,
    revision: live.revision,
    messages,
  };
}

function roleRank(message: ConversationMessage): number {
  if (message.exchange?.direction === "incoming" || message.author === "user") return 0;
  if (
    message.author === "assistant" &&
    (message.itemType === "commentary" || message.itemType === "toolCall")
  ) {
    return 1;
  }
  if (message.exchange?.direction === "outgoing") return 2;
  if (message.author === "assistant") return 3;
  return 2;
}

/** Stable in-place sort: role order inside a turn, then oldest first. */
export function sortConversationMessages(messages: ConversationMessage[]): void {
  messages.sort((left, right) => {
    if (left.turnId && left.turnId === right.turnId) {
      const byRole = roleRank(left) - roleRank(right);
      if (byRole !== 0) return byRole;
    }
    const leftTime = parsedTime(left.createdAt);
    const rightTime = parsedTime(right.createdAt);
    if (leftTime === null || rightTime === null) return 0;
    return leftTime - rightTime;
  });
}

/**
 * Codex marks a file it used as `:codex-file-citation{path="..."}` and tells its own app things on
 * a line like `::browser-complete{title="..."}`: only that app draws them. Code blocks are kept.
 */
export function plainAnswer(text: string): string {
  if (!/:codex-|^::/m.test(text)) return text;
  return text
    .split(/(```[\s\S]*?(?:```|$))/)
    .map((part, index) =>
      index % 2
        ? part
        : part
            .replace(/^::[a-z][a-z-]*\{(?:\s*[\w-]+="[^"\n]*",?)+\s*\}[ \t]*(?:\n+|$)/gm, "")
            .replace(/\s*:codex-[a-z-]+\{([^{}\n]*)\}/g, (_mark, inside: string) => {
              const path = /\bpath="([^"]+)"/.exec(inside)?.[1];
              return path ? ` (${path})` : "";
            }),
    )
    .join("")
    .trimEnd();
}

/** An empty assistant answer that is about to stream in. */
export function newAssistantMessage(id: string, turnId: string): ConversationMessage {
  return {
    id,
    turnId,
    author: "assistant",
    text: "",
    createdAt: new Date().toISOString(),
    status: "streaming",
    itemType: "agentMessage",
  };
}

export function normalizeCompletionStatus(status: string): "completed" | "failed" | "interrupted" {
  if (status === "failed" || status === "interrupted") return status;
  return "completed";
}
