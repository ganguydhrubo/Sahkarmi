import {
  type AgentProviderId,
  type BrowserBounds,
  type BrowserOpenInput,
  type BrowserVisibilityInput,
  type CancelQueuedMessageInput,
  type ImportAttachmentsInput,
  type InterruptTurnInput,
  isAgentModel,
  isAgentProvider,
  isAvatarColor,
  isAvatarShape,
  isBotTemplateRef,
  isCrewAvatar,
  isMessageReaction,
  isReasoningEffort,
  type MacPermissionId,
  type OpenAttachmentInput,
  type RespondToPromptInput,
  type SendMessageInput,
  type SetMessageReactionInput,
  type SetQueuePausedInput,
  type UpdateBotInput,
} from "../../shared/ipc";
import { readyJob } from "../../shared/ready-jobs";

/**
 * Checks for what the window sends over IPC. Every function takes the raw value and returns the
 * typed request, or throws a short message the window can show.
 */

/** A plain object (not null, not an array). */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string with something besides spaces in it, returned as given. */
export function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${field} is required.`);
  }
  return value;
}

/** null and undefined mean "none"; anything else must be a real string. */
function optionalId(value: unknown, field: string): string | null {
  return value === null || value === undefined ? null : requireString(value, field);
}

export function parseSendMessage(input: unknown): SendMessageInput {
  if (!isObject(input)) throw new Error("Invalid send message request.");
  const drafts = input.attachmentDraftIds ?? [];
  if (!Array.isArray(drafts) || drafts.some((id) => typeof id !== "string")) {
    throw new Error("Invalid attachment drafts.");
  }
  if (typeof input.text !== "string") throw new Error("text is required.");
  const text = input.text;
  if (text.trim() === "" && drafts.length === 0) {
    throw new Error("A message or attachment is required.");
  }
  const reply = input.replyToMessageId ?? null;
  if (reply !== null && typeof reply !== "string") throw new Error("Invalid reply target.");
  const botId = requireString(input.botId, "botId");
  const message: SendMessageInput = {
    botId,
    text,
    attachmentDraftIds: drafts as string[],
    replyToMessageId: reply?.trim() ? reply.trim() : null,
  };
  if (typeof input.filesOf === "string" && input.filesOf) message.filesOf = input.filesOf;
  if (input.steer === true) message.steer = true;
  if (input.understandFirst === true) message.understandFirst = true;
  if (input.practice !== undefined) {
    const practice = isObject(input.practice) ? input.practice : {};
    const id = requireString(practice.id, "practice.id");
    const language = requireString(practice.language, "practice.language");
    if (!readyJob(id) || !/^[a-z]{2}$/.test(language)) throw new Error("Unknown ready job.");
    message.practice = { id, language };
  }
  // For anonymous usage data only: fixed words, anything else is left out.
  if (input.mode === "quick" || input.mode === "careful" || input.mode === "free") {
    message.mode = input.mode;
  }
  if (
    input.start === "starter" ||
    input.start === "typed" ||
    input.start === "suggestion" ||
    input.start === "voice"
  ) {
    message.start = input.start;
  }
  return message;
}

export function parseMessageReaction(input: unknown): SetMessageReactionInput {
  if (!isObject(input)) throw new Error("Invalid message reaction request.");
  const emoji = input.emoji;
  if (emoji !== null && !isMessageReaction(emoji)) throw new Error("Invalid message reaction.");
  return {
    botId: requireString(input.botId, "botId"),
    messageId: requireString(input.messageId, "messageId"),
    emoji,
  };
}

export function parseUpdateBot(input: unknown): UpdateBotInput {
  if (!isObject(input)) throw new Error("Invalid bot update request.");
  const update: UpdateBotInput = { botId: requireString(input.botId, "botId") };
  const present = (key: string) => input[key] !== undefined;

  for (const key of ["name", "role", "description"] as const) {
    if (!present(key)) continue;
    const value = input[key];
    if (typeof value !== "string") throw new Error(`Invalid ${key}.`);
    update[key] = value;
  }
  if (present("notifications")) {
    if (typeof input.notifications !== "boolean") throw new Error("Invalid notifications value.");
    update.notifications = input.notifications;
  }
  if (present("model")) {
    if (!isAgentModel(input.model)) throw new Error("Invalid agent model.");
    update.model = input.model;
  }
  if (present("reasoningEffort")) {
    if (!isReasoningEffort(input.reasoningEffort)) throw new Error("Invalid reasoning effort.");
    update.reasoningEffort = input.reasoningEffort;
  }
  if (present("avatarShape")) {
    if (!isAvatarShape(input.avatarShape)) throw new Error("Invalid avatar shape.");
    update.avatarShape = input.avatarShape;
  }
  if (present("avatarColor")) {
    if (!isAvatarColor(input.avatarColor)) throw new Error("Invalid avatar color.");
    update.avatarColor = input.avatarColor;
  }
  if (present("avatarModel")) {
    const avatar = input.avatarModel;
    if (avatar !== null && !isCrewAvatar(avatar)) throw new Error("Invalid crew avatar.");
    update.avatarModel = avatar;
  }
  if (present("template")) {
    if (!isBotTemplateRef(input.template)) throw new Error("Invalid coworker template.");
    update.template = input.template;
  }
  return update;
}

export function parseImportAttachments(input: unknown): ImportAttachmentsInput {
  if (!isObject(input) || !Array.isArray(input.paths) || !Array.isArray(input.data)) {
    throw new Error("Invalid attachment import.");
  }
  const paths = input.paths.map((path) => {
    if (typeof path !== "string" || path === "") throw new Error("Invalid attachment path.");
    return path;
  });
  const data = input.data.map((item) => {
    if (
      !isObject(item) ||
      typeof item.name !== "string" ||
      typeof item.mimeType !== "string" ||
      !(item.bytes instanceof Uint8Array)
    ) {
      throw new Error("Invalid attachment data.");
    }
    return { name: item.name, mimeType: item.mimeType, bytes: item.bytes };
  });
  return { paths, data };
}

export function parseOpenAttachment(input: unknown): OpenAttachmentInput {
  if (!isObject(input) || (input.action !== "open" && input.action !== "reveal")) {
    throw new Error("Invalid attachment action.");
  }
  return { attachmentId: requireString(input.attachmentId, "attachmentId"), action: input.action };
}

/** One queued delivery of one coworker (cancel, rerun, send now, edit, move, dismiss). */
export function parseCancelQueuedMessage(input: unknown): CancelQueuedMessageInput {
  if (!isObject(input)) throw new Error("Invalid queue cancellation request.");
  return {
    botId: requireString(input.botId, "botId"),
    deliveryId: requireString(input.deliveryId, "deliveryId"),
  };
}

export function parseSetQueuePaused(input: unknown): SetQueuePausedInput {
  if (!isObject(input) || typeof input.paused !== "boolean") {
    throw new Error("Invalid queue pause request.");
  }
  return { botId: requireString(input.botId, "botId"), paused: input.paused };
}

export function parseInterrupt(input: unknown): InterruptTurnInput {
  if (!isObject(input)) throw new Error("Invalid interrupt request.");
  return {
    botId: requireString(input.botId, "botId"),
    turnId: requireString(input.turnId, "turnId"),
  };
}

export function parsePromptResponse(input: unknown): RespondToPromptInput {
  if (
    !isObject(input) ||
    (typeof input.requestId !== "string" && typeof input.requestId !== "number")
  ) {
    throw new Error("Invalid prompt response.");
  }
  if (!isObject(input.answers)) throw new Error("Prompt answers are required.");
  const answers: Record<string, string[]> = {};
  for (const [question, answer] of Object.entries(input.answers)) {
    if (!Array.isArray(answer) || answer.some((part) => typeof part !== "string")) {
      throw new Error("Invalid prompt answer.");
    }
    answers[question] = answer as string[];
  }
  return { requestId: input.requestId, answers };
}

export function parseBrowserOpen(input: unknown): BrowserOpenInput {
  if (!isObject(input)) throw new Error("Invalid browser open request.");
  const url = requireString(input.url, "url");
  return {
    url,
    tabId: typeof input.tabId === "string" && input.tabId !== "" ? input.tabId : null,
    ownerThreadId: optionalId(input.ownerThreadId, "ownerThreadId"),
    ownerBotId: optionalId(input.ownerBotId, "ownerBotId"),
  };
}

export function parseVisibility(input: unknown): BrowserVisibilityInput {
  if (!isObject(input) || typeof input.visible !== "boolean") {
    throw new Error("Invalid browser visibility request.");
  }
  const visibility: BrowserVisibilityInput = {
    visible: input.visible,
    bounds: input.bounds === undefined ? undefined : parseBounds(input.bounds),
  };
  if (input.botId !== undefined) {
    visibility.botId = input.botId === null ? null : requireString(input.botId, "botId");
  }
  if (input.threadId !== undefined) {
    visibility.threadId =
      input.threadId === null ? null : requireString(input.threadId, "threadId");
  }
  return visibility;
}

export function parseBounds(input: unknown): BrowserBounds {
  if (!isObject(input)) throw new Error("Invalid browser bounds.");
  const bound = (field: "x" | "y" | "width" | "height"): number => {
    const value = input[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Invalid browser bound: ${field}.`);
    }
    return value;
  };
  const x = bound("x");
  const y = bound("y");
  const width = bound("width");
  const height = bound("height");
  return { x, y, width, height };
}

/** The AI provider chosen on the setup screen. */
export function parseProvider(input: unknown): AgentProviderId {
  if (typeof input !== "object" || input === null) throw new Error("Setup input is required.");
  const provider = (input as { preferredProvider?: unknown }).preferredProvider;
  if (!isAgentProvider(provider)) throw new Error("Unknown provider.");
  return provider;
}

export function parseMacPermission(input: unknown): MacPermissionId {
  if (input !== "screen-recording" && input !== "accessibility") {
    throw new Error("Unknown macOS permission.");
  }
  return input;
}
