import {
  type AgentExchangeSummary,
  type AgentModelId,
  type AgentReasoningEffort,
  type AttachmentSummary,
  BOT_AVATAR_COLORS,
  BOT_AVATAR_SHAPES,
  type BotAvatarColor,
  type BotAvatarShape,
  type BotTemplateRef,
  type BranchOrigin,
  type CrewAvatar,
  type KnowledgeCitation,
  type MessageReaction,
  type PendingBotRuntime,
  type PublishingAccount,
  type ToolCallSummary,
} from "../../shared/ipc";

export type BotAccent = "teal" | "orange" | "purple" | "blue" | "violet" | "coral" | "neutral";

export type MessageKind = "text" | "thinking" | "exchange" | "tool";

export interface BotMessage {
  id: string;
  author: "you" | "bot";
  body: string;
  time: string;
  turnId?: string;
  streaming?: boolean;
  animate?: boolean;
  itemType?: string;
  kind?: MessageKind;
  status?: string;
  senderBotId?: string;
  replyToMessageId?: string | null;
  attachments?: AttachmentSummary[];
  exchange?: AgentExchangeSummary;
  reaction?: MessageReaction | null;
  items?: string[];
  tool?: ToolCallSummary;
  /** Something the coworker saved for later use; the owner may undo it from the chat. */
  /** A one-line receipt after a finished task (what it did, how long it took). */
  receipt?: boolean;
  /** How long the finished task worked, for its "Worked for 42 s" line. */
  workedMs?: number;
  /** Why the task failed (shared/turn-failure.ts): the note shows the one button that fixes it. */
  fix?: import("../../shared/turn-failure").TurnErrorReason;
  /** The owner's message failed before the app was opened, for this reason (receipt.ts). */
  failedFor?: import("../../shared/turn-failure").TurnErrorReason;
  /** The work had begun: the note's button goes on from there instead of sending it again. */
  resume?: boolean;
  /** A note that Sahkarmi goes on by itself: the fault above it is no longer the last word. */
  goesOn?: boolean;
  /** The owner's message this note is about: a newer request stands below the note, not above. */
  about?: string;
  /** The raw error text, shown only under "Show details". */
  details?: string;
  /** Where this job usually stops for the owner's hands (C0c): one button opens it first. */
  openFirst?: { site: string; url: string };
  /** A rule of the owner stopped a step: "Allow once" and "Turn this rule off" (A19). */
  ruleStop?: { id: string; answered?: boolean };
  learned?: {
    source: "skill" | "memory" | "rule";
    id: string;
    workspaceId: string;
    undone?: boolean;
  };
  /** Document excerpts this message was grounded on. */
  citations?: KnowledgeCitation[];
}

export interface BotProfile {
  id: string;
  workspaceId: string;
  name: string;
  role: string;
  description: string;
  notifications: boolean;
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
  threadId: string | null;
  accent: BotAccent;
  avatarShape: BotAvatarShape;
  avatarColor: BotAvatarColor;
  avatarModel?: CrewAvatar | null;
  time: string;
  preview: string;
  updatedAt?: string | null;
  template?: BotTemplateRef;
  sharedBy?: string;
  publishingAccounts?: PublishingAccount[];
  /** Model or effort picked mid-turn; applied when the next turn starts. */
  pendingRuntime?: PendingBotRuntime | null;
  folderId?: string | null;
  branchedFrom?: BranchOrigin | null;
}

export const AVATAR_SHAPES: BotAvatarShape[] = Array.from(BOT_AVATAR_SHAPES);

export const AVATAR_COLORS: BotAvatarColor[] = Array.from(BOT_AVATAR_COLORS);

const COLOR_TO_ACCENT: Record<BotAvatarColor, BotAccent> = {
  black: "neutral",
  brown: "coral",
  red: "coral",
  orange: "orange",
  yellow: "orange",
  green: "teal",
  cyan: "teal",
  blue: "blue",
  violet: "violet",
  magenta: "purple",
  gray: "neutral",
};

export function accentForAvatarColor(color: BotAvatarColor): BotAccent {
  return COLOR_TO_ACCENT[color];
}

const HASHED_ACCENTS: readonly BotAccent[] = [
  "teal",
  "orange",
  "purple",
  "blue",
  "violet",
  "coral",
];

export function accentForBot(id: string): BotAccent {
  let hash = 0;
  for (const symbol of id) {
    hash = (hash * 31 + symbol.charCodeAt(0)) >>> 0;
  }
  return HASHED_ACCENTS[hash % HASHED_ACCENTS.length] ?? "teal";
}
