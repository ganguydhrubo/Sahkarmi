import { createHash, randomUUID } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync } from "node:fs";
import {
  appendFile,
  copyFile,
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative } from "node:path";
import type {
  AgentExchangeSummary,
  AttachmentDataInput,
  AttachmentKind,
  AttachmentOrigin,
  AttachmentPreviewKind,
  AttachmentSummary,
  ConversationMessage,
  DraftAttachment,
  KnowledgeCitation,
  MessageOrigin,
  MessageReaction,
  QueueDelivery,
  QueueDeliveryStatus,
  QueuedMessageReceipt,
  QueueSnapshot,
} from "../shared/ipc";
import { isMessageReaction } from "../shared/ipc";
import { renameWithRetry } from "./json-file";
import { isRecord } from "./protocol";
import { spellings } from "./workspace-places";

const MAX_ATTACHMENTS = 10;
/** Up to here a file is copied; a larger one is handed over by its own place on the disk. */
export const MAX_COPY_BYTES = 100 * 1024 * 1024;
const MAX_TOTAL_BYTES = 250 * 1024 * 1024;
const MAX_RECIPIENTS = 32;
const MAX_TEXT_LENGTH = 100_000;
const DIR_MODE = 0o700;
const FILE_MODE = 0o600;
const TOTAL_LIMIT_ERROR = "Attachments exceed the 250 MB total limit.";
/** Finished messages older than this move from mailbox.json to the monthly archive. */
const ARCHIVE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60_000;
const TERMINAL_STATUSES = new Set<QueueDeliveryStatus>([
  "completed",
  "failed",
  "interrupted",
  "cancelled",
]);

type MessageSender = { kind: "user" } | { kind: "bot"; botId: string };

/** A file kept by the store: its public summary plus where it lives and its content hash. */
type StoredAttachment = AttachmentSummary & {
  path: string;
  sha256: string;
  /** The person's own file, not a copy of it: never moved, changed or removed by the store. */
  inPlace?: true;
};

/** An attachment chosen in the composer but not sent yet. */
type StoredDraft = StoredAttachment & { createdAt: string };

interface StoredMessage {
  id: string;
  sender: MessageSender;
  /** Left out for the owner's own messages (and in older data). */
  origin?: MessageOrigin;
  /** Coworker-to-coworker messages in a row that led to this one. */
  hops?: number;
  text: string;
  attachments: StoredAttachment[];
  replyToMessageId: string | null;
  createdAt: string;
}

interface StoredDelivery {
  id: string;
  messageId: string;
  recipientBotId: string;
  status: QueueDeliveryStatus;
  turnId: string | null;
  error: string | null;
  createdAt: string;
  /** This failed copy was sent again; the chat hides it. */
  retried?: boolean;
  retriedAs?: string;
  offerRerun?: boolean;
  citations?: KnowledgeCitation[];
}

interface StoredState {
  version: 1;
  messages: StoredMessage[];
  deliveries: StoredDelivery[];
  drafts: StoredDraft[];
  pausedBotIds: string[];
  idempotency: Record<string, string>;
  reactions: StoredReaction[];
  archivedBotIds?: string[];
}

/** One archived message per line of a monthly mailbox-archive file. */
interface ArchivedRecord {
  v: 1;
  message: StoredMessage;
  deliveries: StoredDelivery[];
  sourceTurnId?: string;
}

export interface MailboxStoreOptions {
  /** Days after which finished messages are archived (default 30). */
  archiveAfterDays?: number;
  now?: () => number;
  /** The Shared folder whose Transfers keeps the files of a message to these coworkers. */
  sharedFor?: (botIds: readonly string[]) => string;
  /** The Shared folders of all workspaces. */
  allShared?: () => string[];
}

interface StoredReaction {
  botId: string;
  messageId: string;
  emoji: MessageReaction;
  updatedAt: string;
}

interface EnqueueInput {
  sender: MessageSender;
  origin?: MessageOrigin;
  hops?: number;
  recipientBotIds: string[];
  text: string;
  replyToMessageId?: string | null;
  draftIds?: string[];
  sourcePaths?: string[];
  idempotencyKey?: string;
}

export interface DeliveryContext {
  delivery: QueueDelivery;
  managedAttachments: Array<AttachmentSummary & { path: string }>;
  retried?: boolean;
}

export interface ExportedAttachmentFile {
  sourcePath: string;
  relativePath: string;
}

const EMPTY_STATE: StoredState = {
  version: 1,
  messages: [],
  deliveries: [],
  drafts: [],
  pausedBotIds: [],
  idempotency: {},
  reactions: [],
};

function freshState(): StoredState {
  return structuredClone(EMPTY_STATE);
}

const transfersIn = (shared: string) => join(shared, "Transfers");

/** Coworker keys look like "<threadId>:<turnId>:<callId>"; the turn is the second-to-last part. */
function turnIdFromKey(key: string): string | undefined {
  const parts = key.split(":");
  if (parts.length < 3) return undefined;
  return parts.at(-2) || undefined;
}

export class MailboxStore {
  readonly #statePath: string;
  readonly #draftsRoot: string;
  readonly #transfersRoot: string;
  #state: StoredState = freshState();
  #writeQueue: Promise<void> = Promise.resolve();
  #nextWrite: Promise<void> | null = null;
  /** Set by every change; the queued write runs only when something changed. */
  #dirty = false;
  #initializing: Promise<void> | null = null;
  readonly #archiveRoot: string;
  readonly #archiveAfterMs: number;
  readonly #now: () => number;
  readonly #sharedFor: (botIds: readonly string[]) => string;
  readonly #allShared: () => string[];
  /** Archived messages, read from disk only when an old message is needed. */
  #archive: Map<string, ArchivedRecord> | null = null;
  readonly #messageIndex = new Map<string, StoredMessage>();
  readonly #sourceTurnIndex = new Map<string, string>();
  /** Messages that had failed before this start, with their stored error. */
  readonly #failedBefore = new Map<string, string>();

  constructor(userDataPath: string, sharedRoot: string, options: MailboxStoreOptions = {}) {
    this.#statePath = join(userDataPath, "mailbox.json");
    this.#draftsRoot = join(userDataPath, "attachment-drafts");
    this.#transfersRoot = join(sharedRoot, "Transfers");
    this.#archiveRoot = join(userDataPath, "mailbox-archive");
    this.#archiveAfterMs = (options.archiveAfterDays ?? ARCHIVE_AFTER_DAYS) * DAY_MS;
    this.#now = options.now ?? Date.now;
    this.#sharedFor = options.sharedFor ?? (() => sharedRoot);
    this.#allShared = options.allShared ?? (() => [sharedRoot]);
  }

  #transferRoots(): string[] {
    return [...new Set([this.#transfersRoot, ...this.#allShared().map(transfersIn)])];
  }

  async #removeTransfers(messageId: string): Promise<void> {
    for (const root of this.#transferRoots()) {
      await rm(join(root, messageId), { recursive: true, force: true });
    }
  }

  /** The coworkers a file under Transfers was sent by or to; null for anything else. */
  partiesOfTransfer(path: string): string[] | null {
    // A short name or a link names the same file (76).
    const asked = spellings(path);
    const roots = this.#transferRoots().flatMap(spellings);
    const [root, inside] = asked
      .flatMap((one) => roots.filter((each) => isWithin(each, one)).map((each) => [each, one]))
      .at(0) ?? [null, path];
    const id = root ? relative(root, inside as string).split(/[\\/]/)[0] : null;
    if (!id) return null;
    const archived = this.#messageIndex.has(id) ? undefined : this.#loadArchive().get(id);
    const message = this.#messageIndex.get(id) ?? archived?.message;
    if (!message) return null;
    const deliveries = archived?.deliveries ?? this.#state.deliveries;
    return [
      ...(message.sender.kind === "bot" ? [message.sender.botId] : []),
      ...deliveries.filter((one) => one.messageId === id).map((one) => one.recipientBotId),
    ];
  }

  #rebuildIndexes(): void {
    this.#messageIndex.clear();
    for (const msg of this.#state.messages) {
      this.#messageIndex.set(msg.id, msg);
    }
    this.#sourceTurnIndex.clear();
    for (const [key, messageId] of Object.entries(this.#state.idempotency)) {
      const parts = key.split(":");
      if (parts.length >= 3) {
        const turnId = parts.at(-2);
        if (turnId) this.#sourceTurnIndex.set(messageId, turnId);
      }
    }
  }

  initialize(): Promise<void> {
    if (!this.#initializing) this.#initializing = this.#load();
    return this.#initializing;
  }

  async #load(): Promise<void> {
    await Promise.all(
      [dirname(this.#statePath), this.#draftsRoot, this.#transfersRoot].map((folder) =>
        mkdir(folder, { recursive: true, mode: DIR_MODE }),
      ),
    );
    this.#state = await this.#readStateFile();
    this.noteOldFailures();
    this.#rebuildIndexes();
    if (this.#state.drafts.length > 0) {
      // Drafts never outlive the session that chose them.
      this.#state.drafts = [];
      await this.#persist();
    }
    await rm(this.#draftsRoot, { recursive: true, force: true });
    await mkdir(this.#draftsRoot, { recursive: true, mode: DIR_MODE });
    await this.archiveOldMessages();
  }

  /**
   * Moves finished messages older than 30 days to mailbox-archive/YYYY-MM.jsonl so mailbox.json
   * stays small. The archive is appended first and mailbox.json rewritten after, so a crash in
   * between only leaves a duplicate line, which reading ignores. Idempotency keys of archived or
   * missing messages are dropped. Returns how many messages moved.
   */
  async archiveOldMessages(): Promise<number> {
    if (!Number.isFinite(this.#archiveAfterMs)) return 0;
    const cutoff = this.#now() - this.#archiveAfterMs;
    const deliveriesByMessage = new Map<string, StoredDelivery[]>();
    for (const delivery of this.#state.deliveries) {
      const list = deliveriesByMessage.get(delivery.messageId) ?? [];
      list.push(delivery);
      deliveriesByMessage.set(delivery.messageId, list);
    }
    const byMonth = new Map<string, ArchivedRecord[]>();
    const moved = new Set<string>();
    for (const message of this.#state.messages) {
      const created = Date.parse(message.createdAt);
      if (!Number.isFinite(created) || created >= cutoff) continue;
      const deliveries = deliveriesByMessage.get(message.id) ?? [];
      if (!deliveries.every((delivery) => TERMINAL_STATUSES.has(delivery.status))) continue;
      const sourceTurnId = this.#sourceTurnId(message.id);
      const month = message.createdAt.slice(0, 7);
      const records = byMonth.get(month) ?? [];
      records.push({ v: 1, message, deliveries, ...(sourceTurnId ? { sourceTurnId } : {}) });
      byMonth.set(month, records);
      moved.add(message.id);
    }
    const liveIds = new Set(this.#state.messages.map((message) => message.id));
    const staleKeys = Object.entries(this.#state.idempotency).filter(
      ([, messageId]) => moved.has(messageId) || !liveIds.has(messageId),
    );
    if (moved.size === 0 && staleKeys.length === 0) return 0;

    if (moved.size > 0) {
      await mkdir(this.#archiveRoot, { recursive: true, mode: 0o700 });
      for (const [month, records] of byMonth) {
        const lines = records.map((record) => `${JSON.stringify(record)}\n`).join("");
        await appendFile(join(this.#archiveRoot, `${safeMonth(month)}.jsonl`), lines, {
          encoding: "utf8",
          mode: 0o600,
        });
      }
    }
    const archivedBotIds = new Set(this.#state.archivedBotIds ?? []);
    for (const records of byMonth.values()) {
      for (const record of records) {
        for (const botId of recordBotIds(record)) archivedBotIds.add(botId);
        this.#archive?.set(record.message.id, record);
      }
    }
    this.#state.messages = this.#state.messages.filter((message) => !moved.has(message.id));
    this.#state.deliveries = this.#state.deliveries.filter(
      (delivery) => !moved.has(delivery.messageId),
    );
    for (const [key] of staleKeys) delete this.#state.idempotency[key];
    if (archivedBotIds.size > 0) this.#state.archivedBotIds = [...archivedBotIds];
    for (const id of moved) {
      this.#messageIndex.delete(id);
      this.#sourceTurnIndex.delete(id);
    }
    await this.#persist();
    return moved.size;
  }

  prepareAttachments(paths: string[]): Promise<DraftAttachment[]> {
    return this.prepareImportedAttachments(paths, []);
  }

  /** Copies chosen files and pasted bytes into fresh draft folders, all or nothing. */
  async prepareImportedAttachments(
    paths: string[],
    data: AttachmentDataInput[],
  ): Promise<DraftAttachment[]> {
    if (paths.length === 0 && data.length === 0) return [];
    if (paths.length + data.length > MAX_ATTACHMENTS) throw new Error("Choose at most 10 files.");

    const draftIds: string[] = [];
    const created: StoredDraft[] = [];
    let totalBytes = 0;
    const count = (bytes: number) => {
      totalBytes += bytes;
      if (totalBytes > MAX_TOTAL_BYTES) throw new Error(TOTAL_LIMIT_ERROR);
    };
    const newDraftFolder = async (): Promise<{ id: string; folder: string }> => {
      const id = randomUUID();
      draftIds.push(id);
      const folder = join(this.#draftsRoot, id);
      await mkdir(folder, { recursive: true, mode: DIR_MODE });
      return { id, folder };
    };

    try {
      for (const candidate of paths) {
        const source = await inspectSourceFile(candidate);
        const inPlace = source.size > MAX_COPY_BYTES;
        if (!inPlace) count(source.size);
        const { id, folder } = await newDraftFolder();
        const name = sanitizeFileName(source.path);
        const target = inPlace ? source.path : join(folder, name);
        if (!inPlace) await copyFile(source.path, target);
        const meta = attachmentMetadata(name);
        created.push({
          id,
          name,
          size: source.size,
          kind: meta.kind,
          mimeType: meta.mimeType,
          previewKind: meta.previewKind,
          previewUrl: attachmentPreviewUrl(id),
          path: target,
          ...(inPlace ? { inPlace } : {}),
          // Of a copy only: reading gigabytes for it would keep the person waiting.
          sha256: inPlace ? "" : await fileSha256(source.path),
          createdAt: new Date().toISOString(),
        });
      }
      for (const item of data) {
        const bytes = toBytes(item.bytes);
        if (bytes.byteLength > MAX_COPY_BYTES) {
          throw new Error(`${item.name} exceeds the 100 MB limit.`);
        }
        count(bytes.byteLength);
        const { id, folder } = await newDraftFolder();
        const name = item.name ? sanitizeFileName(item.name) : "pasted-image.png";
        const target = join(folder, name);
        await writeFile(target, bytes, { mode: FILE_MODE });
        const meta = attachmentMetadata(name, item.mimeType);
        created.push({
          id,
          name,
          size: bytes.byteLength,
          kind: meta.kind,
          mimeType: meta.mimeType,
          previewKind: meta.previewKind,
          previewUrl: attachmentPreviewUrl(id),
          ...(isAttachmentOrigin(item.origin) ? { origin: item.origin } : {}),
          path: target,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          createdAt: new Date().toISOString(),
        });
      }
      this.#state.drafts.push(...created);
      await this.#persist();
      return created.map(attachmentSummary);
    } catch (error) {
      const ours = new Set(draftIds);
      this.#state.drafts = this.#state.drafts.filter((draft) => !ours.has(draft.id));
      await Promise.all(
        draftIds.map((id) => rm(join(this.#draftsRoot, id), { recursive: true, force: true })),
      );
      throw error;
    }
  }

  async discardDraft(id: string): Promise<void> {
    const index = this.#state.drafts.findIndex((draft) => draft.id === id);
    if (index < 0) return;
    const [draft] = this.#state.drafts.splice(index, 1);
    try {
      await this.#persist();
    } catch (error) {
      this.#state.drafts.splice(index, 0, draft);
      throw error;
    }
    await rm(join(this.#draftsRoot, id), { recursive: true, force: true });
  }

  /** True when the message was enqueued under an idempotency key that starts with `prefix`. */
  enqueuedWithKey(messageId: string, prefix: string): boolean {
    return Object.entries(this.#state.idempotency).some(
      ([key, id]) => id === messageId && key.startsWith(prefix),
    );
  }

  async enqueue(input: EnqueueInput): Promise<QueuedMessageReceipt> {
    const key = input.idempotencyKey;
    if (key && Object.hasOwn(this.#state.idempotency, key)) {
      return this.#receipt(this.#state.idempotency[key]);
    }

    const recipients = [...new Set(input.recipientBotIds)];
    if (recipients.length === 0) throw new Error("At least one recipient is required.");
    if (recipients.length > MAX_RECIPIENTS) {
      throw new Error("A message can have at most 32 recipients.");
    }
    const text = input.text.trim();
    if (text.length > MAX_TEXT_LENGTH) throw new Error("Message is too long.");

    const usedDrafts: StoredDraft[] = [];
    const seenDraftIds = new Set<string>();
    for (const draftId of input.draftIds ?? []) {
      const draft = this.#state.drafts.find((candidate) => candidate.id === draftId);
      if (!draft) throw new Error(`Attachment draft no longer exists: ${draftId}`);
      if (seenDraftIds.has(draftId)) throw new Error("Duplicate attachment draft.");
      seenDraftIds.add(draftId);
      usedDrafts.push(draft);
    }
    const files = [...usedDrafts.map((draft) => draft.path), ...(input.sourcePaths ?? [])];
    if (!text && files.length === 0) throw new Error("Message cannot be empty.");
    if (files.length > MAX_ATTACHMENTS) throw new Error("Attach at most 10 files.");

    const messageId = randomUUID();
    const attachments = await this.#commitAttachments(messageId, files, recipients);
    // A draft's origin (a Hands-on screen capture) stays with the sent file; files follow the
    // drafts' order, then any source paths.
    usedDrafts.forEach((draft, index) => {
      const attachment = attachments[index];
      if (attachment && draft.origin) attachment.origin = draft.origin;
    });
    const createdAt = new Date().toISOString();
    const message: StoredMessage = {
      id: messageId,
      sender: input.sender,
      ...(input.origin && input.origin !== "owner" ? { origin: input.origin } : {}),
      ...(input.hops ? { hops: input.hops } : {}),
      text,
      attachments,
      replyToMessageId: input.replyToMessageId ?? null,
      createdAt,
    };
    const deliveries: StoredDelivery[] = recipients.map((recipientBotId) => ({
      id: randomUUID(),
      messageId,
      recipientBotId,
      status: "queued",
      turnId: null,
      error: null,
      createdAt,
    }));

    this.#state.messages.push(message);
    this.#state.deliveries.push(...deliveries);
    this.#messageIndex.set(messageId, message);
    if (key) {
      this.#state.idempotency[key] = messageId;
      const turnId = turnIdFromKey(key);
      if (turnId) this.#sourceTurnIndex.set(messageId, turnId);
    }
    const usedIds = new Set(usedDrafts.map((draft) => draft.id));
    this.#state.drafts = this.#state.drafts.filter((draft) => !usedIds.has(draft.id));

    try {
      await this.#persist();
    } catch (error) {
      this.#state.messages = this.#state.messages.filter((item) => item.id !== messageId);
      this.#state.deliveries = this.#state.deliveries.filter(
        (item) => item.messageId !== messageId,
      );
      this.#messageIndex.delete(messageId);
      this.#sourceTurnIndex.delete(messageId);
      if (key && this.#state.idempotency[key] === messageId) delete this.#state.idempotency[key];
      const listed = new Set(this.#state.drafts.map((draft) => draft.id));
      for (const draft of usedDrafts) {
        if (!listed.has(draft.id)) this.#state.drafts.push(draft);
      }
      await this.#removeTransfers(messageId);
      throw error;
    }

    await Promise.all(
      usedDrafts.map((draft) =>
        rm(join(this.#draftsRoot, draft.id), { recursive: true, force: true }),
      ),
    );
    return this.#receipt(messageId);
  }

  listQueue(botId: string): QueueSnapshot {
    const positions = this.#queuedPositions();
    return {
      botId,
      paused: this.#state.pausedBotIds.includes(botId),
      deliveries: this.#state.deliveries
        .filter((delivery) => delivery.recipientBotId === botId)
        .map((delivery) => this.#publicDelivery(delivery, positions)),
    };
  }

  /** At a start of the app, or of its page alone after a crash: these notes are gone (56). */
  noteOldFailures(): void {
    for (const { id, status, error } of this.#state.deliveries) {
      if (status === "failed" && error) this.#failedBefore.set(id, error);
    }
  }

  /** The stored error of a message that had failed before the page was opened. */
  failedBefore(deliveryId: string): string | null {
    return this.#failedBefore.get(deliveryId) ?? null;
  }

  conversationMessages(botId: string): ConversationMessage[] {
    const positions = this.#queuedPositions();
    const liveByMessage = new Map<string, StoredDelivery[]>();
    for (const delivery of this.#state.deliveries) {
      const list = liveByMessage.get(delivery.messageId);
      if (list) list.push(delivery);
      else liveByMessage.set(delivery.messageId, [delivery]);
    }
    const items: ConversationMessage[] = [];
    if (this.#state.archivedBotIds?.includes(botId)) {
      for (const record of this.#loadArchive().values()) {
        if (!recordBotIds(record).includes(botId)) continue;
        this.#appendConversationItems(items, botId, record.message, record.deliveries, positions);
      }
    }
    for (const message of this.#state.messages) {
      const deliveries = liveByMessage.get(message.id) ?? [];
      this.#appendConversationItems(items, botId, message, deliveries, positions);
    }
    return items;
  }

  #appendConversationItems(
    items: ConversationMessage[],
    botId: string,
    message: StoredMessage,
    deliveries: StoredDelivery[],
    positions: Map<string, number>,
  ): void {
    const recipientBotIds = deliveries.map((delivery) => delivery.recipientBotId);
    const attachments = message.attachments.map(attachmentSummary);
    let exchangeDeliveries: AgentExchangeSummary["deliveries"] | null = null;
    const exchangeList = (): AgentExchangeSummary["deliveries"] => {
      if (!exchangeDeliveries) {
        exchangeDeliveries = deliveries.map((delivery) => {
          const shown = this.#toPublicDelivery(delivery, message, positions);
          return {
            id: shown.id,
            recipientBotId: shown.recipientBotId,
            status: shown.status,
            position: shown.position,
            error: shown.error,
          };
        });
      }
      return exchangeDeliveries;
    };
    const senderBotId = message.sender.kind === "bot" ? message.sender.botId : undefined;

    if (senderBotId === botId) {
      items.push({
        id: `outbox-${message.id}`,
        turnId: this.#sourceTurnId(message.id),
        author: "system",
        source: "system",
        text: message.text,
        attachments,
        replyToMessageId: message.replyToMessageId,
        exchange: {
          direction: "outgoing",
          messageId: message.id,
          senderBotId: botId,
          recipientBotIds,
          replyToMessageId: message.replyToMessageId,
          deliveries: exchangeList(),
        },
        createdAt: message.createdAt,
        status: "completed",
        itemType: "agent-exchange",
      });
    }

    for (const delivery of deliveries) {
      if (delivery.recipientBotId !== botId || delivery.retried) continue;
      const shown = this.#toPublicDelivery(delivery, message, positions);
      const author = senderBotId ? "agent" : "user";
      items.push({
        id: delivery.id,
        turnId: delivery.turnId ?? undefined,
        author,
        source: author,
        text: message.text,
        senderBotId,
        attachments,
        replyToMessageId: message.replyToMessageId,
        citations: delivery.citations,
        delivery: { id: shown.id, status: shown.status, position: shown.position },
        exchange: senderBotId
          ? {
              direction: "incoming",
              messageId: message.id,
              senderBotId,
              recipientBotIds,
              replyToMessageId: message.replyToMessageId,
              deliveries: exchangeList(),
            }
          : undefined,
        createdAt: message.createdAt,
        status: delivery.status === "failed" ? "failed" : "completed",
        itemType: senderBotId ? "agent-exchange" : undefined,
      });
    }
  }

  reactionFor(botId: string, messageId: string): MessageReaction | null {
    return (
      this.#state.reactions.find(
        (reaction) => reaction.botId === botId && reaction.messageId === messageId,
      )?.emoji ?? null
    );
  }

  reactionsFor(botId: string): Map<string, MessageReaction> {
    const result = new Map<string, MessageReaction>();
    for (const reaction of this.#state.reactions) {
      if (reaction.botId === botId) result.set(reaction.messageId, reaction.emoji);
    }
    return result;
  }

  async setReaction(
    botId: string,
    messageId: string,
    emoji: MessageReaction | null,
  ): Promise<void> {
    const reactions = this.#state.reactions;
    const index = reactions.findIndex(
      (reaction) => reaction.botId === botId && reaction.messageId === messageId,
    );
    if (emoji === null) {
      if (index < 0) return;
      reactions.splice(index, 1);
    } else {
      const record: StoredReaction = {
        botId,
        messageId,
        emoji,
        updatedAt: new Date().toISOString(),
      };
      if (index >= 0) reactions[index] = record;
      else reactions.push(record);
    }
    await this.#persist();
  }

  /** The turn a coworker's message was sent from, when known. */
  #sourceTurnId(messageId: string): string | undefined {
    const indexed = this.#sourceTurnIndex.get(messageId);
    if (indexed) return indexed;
    // Only look in the archive when something else already loaded it.
    const archived = this.#archive?.get(messageId)?.sourceTurnId;
    if (archived) return archived;
    for (const [key, value] of Object.entries(this.#state.idempotency)) {
      if (value !== messageId) continue;
      const turnId = turnIdFromKey(key);
      if (turnId) this.#sourceTurnIndex.set(messageId, turnId);
      return turnId;
    }
    return undefined;
  }

  senderBotIdsForRecipient(botId: string): string[] {
    const senders = new Set<string>();
    for (const delivery of this.#state.deliveries) {
      if (delivery.recipientBotId !== botId) continue;
      const sender = this.#requireMessage(delivery.messageId).sender;
      if (sender.kind === "bot") senders.add(sender.botId);
    }
    return [...senders];
  }

  nextQueued(botId: string): DeliveryContext | null {
    if (this.#state.pausedBotIds.includes(botId)) return null;
    let firstQueued: StoredDelivery | undefined;
    for (const delivery of this.#state.deliveries) {
      if (delivery.recipientBotId !== botId) continue;
      if (delivery.status === "starting" || delivery.status === "running") return null;
      if (!firstQueued && delivery.status === "queued") firstQueued = delivery;
    }
    return firstQueued ? this.#context(firstQueued) : null;
  }

  /** The files that came with a message to this coworker and are still there, to send it again. */
  filesOf(id: string, botId: string): string[] {
    const own = this.#state.deliveries.find((one) => one.id === id && one.recipientBotId === botId);
    const files = own ? this.#context(own).managedAttachments : [];
    return files.map((file) => file.path).filter((path) => existsSync(path));
  }

  getDelivery(id: string): DeliveryContext | null {
    const delivery = this.#state.deliveries.find((candidate) => candidate.id === id);
    return delivery ? this.#context(delivery) : null;
  }

  findDeliveryByTurn(turnId: string): DeliveryContext | null {
    const delivery = this.#state.deliveries.find((candidate) => candidate.turnId === turnId);
    return delivery ? this.#context(delivery) : null;
  }

  /** This coworker's deliveries hidden because the same message was sent again. */
  retriedDeliveryIds(botId: string): Set<string> {
    const ids = new Set<string>();
    for (const delivery of this.#state.deliveries) {
      if (delivery.recipientBotId === botId && delivery.retried) ids.add(delivery.id);
    }
    return ids;
  }

  startingDeliveryForBot(botId: string): DeliveryContext | null {
    const delivery = this.#state.deliveries.find(
      (candidate) =>
        candidate.recipientBotId === botId &&
        candidate.status === "starting" &&
        candidate.turnId === null,
    );
    return delivery ? this.#context(delivery) : null;
  }

  /**
   * Settings > Storage: removes files sent with messages older than `days`. A message still
   * waiting to be delivered keeps its files whatever its age. The chat keeps the message; its
   * file card then says the file is gone.
   */
  async removeAttachmentsOlderThan(days: number): Promise<{ removed: number; bytes: number }> {
    const cutoff = this.#now() - Math.max(0, days) * 24 * 60 * 60_000;
    const pendingMessages = new Set(
      this.#state.deliveries
        .filter((delivery) => !TERMINAL_STATUSES.has(delivery.status))
        .map((delivery) => delivery.messageId),
    );
    let removed = 0;
    let bytes = 0;
    const entries = await Promise.all(
      this.#transferRoots().map(async (root) =>
        (await readdir(root, { withFileTypes: true }).catch(() => [])).map((entry) => ({
          entry,
          folder: join(root, entry.name),
        })),
      ),
    );
    for (const { entry, folder } of entries.flat()) {
      if (!entry.isDirectory() || pendingMessages.has(entry.name)) continue;
      const message = this.#messageIndex.get(entry.name);
      const created = message ? Date.parse(message.createdAt) : Number.NaN;
      const age = Number.isFinite(created)
        ? created
        : ((await stat(folder).catch(() => null))?.mtimeMs ?? Number.POSITIVE_INFINITY);
      if (age >= cutoff) continue;
      const size = await folderBytes(folder);
      try {
        await rm(folder, { recursive: true, force: true, maxRetries: 2 });
        removed += 1;
        bytes += size;
      } catch {
        // A file still open elsewhere; try again another time.
      }
    }
    return { removed, bytes };
  }

  /** Forgets a deleted coworker: its deliveries, messages only it could see, and their files. */
  async deleteBotData(botId: string): Promise<void> {
    const snapshot = structuredClone(this.#state);
    const state = this.#state;
    state.deliveries = state.deliveries.filter((delivery) => delivery.recipientBotId !== botId);
    const stillAddressed = new Set(state.deliveries.map((delivery) => delivery.messageId));
    const removed = new Set<string>();
    state.messages = state.messages.filter((message) => {
      if (stillAddressed.has(message.id)) return true;
      removed.add(message.id);
      return false;
    });
    state.pausedBotIds = state.pausedBotIds.filter((id) => id !== botId);
    state.reactions = state.reactions.filter(
      (reaction) => reaction.botId !== botId && !removed.has(reaction.messageId),
    );
    for (const [key, messageId] of Object.entries(state.idempotency)) {
      if (removed.has(messageId)) delete state.idempotency[key];
    }
    try {
      await this.#persist();
    } catch (error) {
      this.#state = snapshot;
      throw error;
    }
    for (const id of await this.#deleteArchivedBotData(botId)) removed.add(id);
    await Promise.all([...removed].map((id) => this.#removeTransfers(id)));
  }

  /** The coworker whose message started the reply chain this message belongs to. */
  chainOriginBotId(messageId: string): string | null {
    let current = this.#findMessage(messageId);
    if (!current) return null;
    const visited = new Set<string>([current.id]);
    while (current.replyToMessageId) {
      const parent = this.#findMessage(current.replyToMessageId);
      if (!parent) break;
      if (visited.has(parent.id)) return null;
      visited.add(parent.id);
      current = parent;
    }
    return current.sender.kind === "bot" ? current.sender.botId : null;
  }

  hasReplyFrom(botId: string, messageId: string): boolean {
    const isReply = (message: StoredMessage) =>
      message.sender.kind === "bot" &&
      message.sender.botId === botId &&
      message.replyToMessageId === messageId;
    if (this.#state.messages.some(isReply)) return true;
    if (!this.#state.archivedBotIds?.includes(botId)) return false;
    for (const record of this.#loadArchive().values()) {
      if (isReply(record.message)) return true;
    }
    return false;
  }

  hasBotMessageFromTurnTo(botId: string, turnId: string, recipientBotId: string): boolean {
    const fromBot = (message: StoredMessage) =>
      message.sender.kind === "bot" && message.sender.botId === botId;
    for (const message of this.#state.messages) {
      if (!fromBot(message) || this.#sourceTurnId(message.id) !== turnId) continue;
      const reached = this.#state.deliveries.some(
        (delivery) =>
          delivery.messageId === message.id && delivery.recipientBotId === recipientBotId,
      );
      if (reached) return true;
    }
    if (!this.#state.archivedBotIds?.includes(botId)) return false;
    for (const record of this.#loadArchive().values()) {
      if (
        fromBot(record.message) &&
        record.sourceTurnId === turnId &&
        record.deliveries.some((delivery) => delivery.recipientBotId === recipientBotId)
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Removes a deleted coworker's deliveries from the archive files (rewritten only when they hold
   * some). Returns the archived messages no other coworker can see any more.
   */
  async #deleteArchivedBotData(botId: string): Promise<string[]> {
    if (!this.#state.archivedBotIds?.includes(botId)) return [];
    const archive = this.#loadArchive();
    const removed: string[] = [];
    const touchedMonths = new Set<string>();
    for (const [id, record] of [...archive]) {
      if (!recordBotIds(record).includes(botId)) continue;
      touchedMonths.add(safeMonth(record.message.createdAt.slice(0, 7)));
      const deliveries = record.deliveries.filter((item) => item.recipientBotId !== botId);
      if (deliveries.length === 0) {
        archive.delete(id);
        removed.push(id);
      } else {
        archive.set(id, { ...record, deliveries });
      }
    }
    for (const month of touchedMonths) {
      const lines = [...archive.values()]
        .filter((record) => safeMonth(record.message.createdAt.slice(0, 7)) === month)
        .map((record) => `${JSON.stringify(record)}\n`)
        .join("");
      const path = join(this.#archiveRoot, `${month}.jsonl`);
      if (!lines) {
        await rm(path, { force: true });
        continue;
      }
      const temporaryPath = `${path}.${process.pid}.${randomUUID()}.tmp`;
      await writeFile(temporaryPath, lines, { encoding: "utf8", mode: 0o600 });
      await renameWithRetry(temporaryPath, path);
    }
    const stillArchived = new Set<string>();
    for (const record of archive.values()) {
      for (const id of recordBotIds(record)) stillArchived.add(id);
    }
    this.#state.archivedBotIds = [...stillArchived];
    await this.#persist();
    return removed;
  }

  /** A message from mailbox.json, or from the archive when it has been archived. */
  #findMessage(id: string): StoredMessage | undefined {
    const live = this.#messageIndex.get(id) ?? this.#state.messages.find((item) => item.id === id);
    if (live || !this.#state.archivedBotIds?.length) return live;
    return this.#loadArchive().get(id)?.message;
  }

  /**
   * Reads every monthly archive file once (only when an old message is needed). Duplicate lines
   * from an interrupted archive step are ignored, and a message still in mailbox.json wins.
   */
  #loadArchive(): Map<string, ArchivedRecord> {
    if (this.#archive) return this.#archive;
    const archive = new Map<string, ArchivedRecord>();
    let files: string[] = [];
    try {
      files = readdirSync(this.#archiveRoot)
        .filter((name) => /^\d{4}-\d{2}\.jsonl$/.test(name))
        .sort();
    } catch {
      // No archive yet.
    }
    for (const file of files) {
      let text = "";
      try {
        text = readFileSync(join(this.#archiveRoot, file), "utf8");
      } catch {
        continue;
      }
      for (const line of text.split("\n")) {
        const record = parseArchivedRecord(line);
        if (!record || archive.has(record.message.id)) continue;
        if (this.#messageIndex.has(record.message.id)) continue;
        archive.set(record.message.id, record);
      }
    }
    this.#archive = archive;
    return archive;
  }

  async markStarting(deliveryId: string): Promise<void> {
    await this.#updateDelivery(deliveryId, ["queued"], { status: "starting", error: null });
  }

  /** Remembers which document excerpts an owner message was sent with. */
  async setCitations(deliveryId: string, citations: KnowledgeCitation[]): Promise<void> {
    const delivery = this.#state.deliveries.find((candidate) => candidate.id === deliveryId);
    if (!delivery) return;
    delivery.citations = citations;
    await this.#persist();
  }

  /** Puts a delivery that could not start back in its place in the queue, to start later. */
  async markQueuedAgain(deliveryId: string, reason: string | null = null): Promise<void> {
    await this.#updateDelivery(deliveryId, ["starting"], {
      status: "queued",
      turnId: null,
      error: reason,
    });
  }

  async markRunning(deliveryId: string, turnId: string): Promise<void> {
    await this.#updateDelivery(deliveryId, ["starting", "running"], {
      status: "running",
      turnId,
      error: null,
    });
  }

  async markTerminal(
    deliveryId: string,
    status: "completed" | "failed" | "interrupted",
    error: string | null = null,
  ): Promise<void> {
    await this.#updateDelivery(deliveryId, ["starting", "running"], { status, error });
  }

  /** The turn ended well but brought no answer: the message is not "done". */
  async markUnanswered(deliveryId: string, error: string): Promise<void> {
    await this.#updateDelivery(deliveryId, ["completed"], { status: "failed", error });
  }

  /** Hides a failed copy; `nextDeliveryId` links it to the copy sent again, for waiters to follow. */
  /** Links a failed message to the one that follows it; `hide` takes the failed one off the chat. */
  async markRetried(deliveryId: string, nextDeliveryId?: string, hide = true): Promise<void> {
    const delivery = this.#state.deliveries.find((candidate) => candidate.id === deliveryId);
    if (!delivery) return;
    if (hide) delivery.retried = true;
    if (nextDeliveryId) delivery.retriedAs = nextDeliveryId;
    await this.#persist();
  }

  async setOfferRerun(deliveryId: string, offer: boolean): Promise<void> {
    const delivery = this.#state.deliveries.find((candidate) => candidate.id === deliveryId);
    if (!delivery || Boolean(delivery.offerRerun) === offer) return;
    if (offer) delivery.offerRerun = true;
    else delete delivery.offerRerun;
    await this.#persist();
  }

  async cancel(botId: string, deliveryId: string): Promise<void> {
    const delivery = this.#state.deliveries.find(
      (candidate) => candidate.id === deliveryId && candidate.recipientBotId === botId,
    );
    if (!delivery) throw new Error("Queued message was not found.");
    if (delivery.status !== "queued") throw new Error("Only queued messages can be cancelled.");
    delivery.status = "cancelled";
    await this.#persist();
  }

  /** Moves a queued message ahead of the coworker's other queued messages. */
  async moveToFront(botId: string, deliveryId: string): Promise<void> {
    const deliveries = this.#state.deliveries;
    const index = deliveries.findIndex(
      (candidate) => candidate.id === deliveryId && candidate.recipientBotId === botId,
    );
    const delivery = deliveries[index];
    if (!delivery) throw new Error("Queued message was not found.");
    if (delivery.status !== "queued") throw new Error("Only queued messages can be sent now.");
    const firstQueued = deliveries.findIndex(
      (candidate) => candidate.recipientBotId === botId && candidate.status === "queued",
    );
    if (firstQueued === index) return;
    deliveries.splice(index, 1);
    deliveries.splice(firstQueued, 0, delivery);
    await this.#persist();
  }

  /**
   * Changes the words of a message that has not started yet. A message sent to several coworkers
   * can only be changed while none of them has started it, so they all get the same words.
   */
  async editQueued(botId: string, deliveryId: string, text: string): Promise<void> {
    const delivery = this.#state.deliveries.find(
      (candidate) => candidate.id === deliveryId && candidate.recipientBotId === botId,
    );
    if (!delivery) throw new Error("Queued message was not found.");
    if (delivery.status !== "queued") throw new Error("This message has already started.");
    const message = this.#requireMessage(delivery.messageId);
    if (message.sender.kind !== "user" || message.origin === "system") {
      throw new Error("Only your own messages can be changed.");
    }
    const started = this.#state.deliveries.some(
      (candidate) =>
        candidate.messageId === message.id &&
        candidate.status !== "queued" &&
        candidate.status !== "cancelled",
    );
    if (started) {
      throw new Error(
        "Another coworker has already started this message, so it can no longer be changed.",
      );
    }
    const trimmed = text.trim();
    if (trimmed.length > 100_000) throw new Error("Message is too long.");
    if (!trimmed && message.attachments.length === 0) throw new Error("Message cannot be empty.");
    if (trimmed === message.text) return;
    message.text = trimmed;
    await this.#persist();
  }

  /** Moves a queued message one place earlier or later among the coworker's queued messages. */
  async moveQueued(botId: string, deliveryId: string, direction: "up" | "down"): Promise<void> {
    const deliveries = this.#state.deliveries;
    const index = deliveries.findIndex(
      (candidate) => candidate.id === deliveryId && candidate.recipientBotId === botId,
    );
    const delivery = deliveries[index];
    if (!delivery) throw new Error("Queued message was not found.");
    if (delivery.status !== "queued") throw new Error("Only queued messages can be moved.");
    const isNeighbour = (candidate: StoredDelivery) =>
      candidate.recipientBotId === botId && candidate.status === "queued";
    let other = -1;
    if (direction === "up") {
      for (let at = index - 1; at >= 0; at -= 1)
        if (isNeighbour(deliveries[at])) {
          other = at;
          break;
        }
    } else {
      for (let at = index + 1; at < deliveries.length; at += 1)
        if (isNeighbour(deliveries[at])) {
          other = at;
          break;
        }
    }
    if (other < 0) return;
    deliveries[index] = deliveries[other];
    deliveries[other] = delivery;
    await this.#persist();
  }

  async setPaused(botId: string, paused: boolean): Promise<void> {
    const ids = this.#state.pausedBotIds;
    if (paused) {
      if (!ids.includes(botId)) ids.push(botId);
    } else {
      this.#state.pausedBotIds = ids.filter((id) => id !== botId);
    }
    await this.#persist();
  }

  unresolvedDeliveries(): DeliveryContext[] {
    return this.#state.deliveries
      .filter((delivery) => delivery.status === "starting" || delivery.status === "running")
      .map((delivery) => this.#context(delivery));
  }

  async recoverAsInterrupted(deliveryId: string, reason: string): Promise<void> {
    await this.#updateDelivery(deliveryId, ["starting", "running"], {
      status: "interrupted",
      error: reason,
    });
  }

  /** Finds a draft or sent file by id, only if it is still a real file inside its own folder. */
  async resolveAttachment(
    id: string,
  ): Promise<{ path: string; mimeType: string; alone?: boolean } | null> {
    const draft = this.#state.drafts.find((candidate) => candidate.id === id);
    if (draft?.inPlace) return resolveInPlace(draft);
    if (draft) return resolveManagedAttachment(this.#draftsRoot, draft);
    const findIn = (messages: Iterable<StoredMessage>): StoredAttachment | undefined => {
      for (const message of messages) {
        const match = message.attachments.find((attachment) => attachment.id === id);
        if (match) return match;
      }
      return undefined;
    };
    const live = findIn(this.#state.messages);
    if (live) return this.#resolveSent(live);
    if (this.#state.archivedBotIds?.length) {
      const archived = findIn([...this.#loadArchive().values()].map((record) => record.message));
      if (archived) return this.#resolveSent(archived);
    }
    return null;
  }

  async #resolveSent(
    attachment: StoredAttachment,
  ): Promise<{ path: string; mimeType: string; alone?: boolean } | null> {
    if (attachment.inPlace) return resolveInPlace(attachment);
    const root = this.#transferRoots().find((one) => isWithin(one, attachment.path));
    return root ? resolveManagedAttachment(root, attachment) : null;
  }

  /** Every sent file that still exists, with a stable place for it inside an export. */
  async listExportAttachments(): Promise<ExportedAttachmentFile[]> {
    const messages: StoredMessage[] = [];
    if (this.#state.archivedBotIds?.length) {
      for (const record of this.#loadArchive().values()) messages.push(record.message);
    }
    messages.push(...this.#state.messages);
    const files: ExportedAttachmentFile[] = [];
    for (const [index, message] of messages.entries()) {
      for (const attachment of message.attachments) {
        const resolved = await this.#resolveSent(attachment);
        if (!resolved) continue;
        files.push({
          sourcePath: resolved.path,
          relativePath: join(
            "attachments",
            `${index + 1}-${exportSegment(message.id)}`,
            `${exportSegment(attachment.id)}-${exportSegment(attachment.name)}`,
          ),
        });
      }
    }
    return files;
  }

  #context(delivery: StoredDelivery): DeliveryContext {
    const message = this.#requireMessage(delivery.messageId);
    return {
      delivery: this.#toPublicDelivery(delivery, message, this.#queuedPositions()),
      retried: delivery.retried === true,
      managedAttachments: message.attachments.map((attachment) => ({
        ...attachmentSummary(attachment),
        path: attachment.path,
      })),
    };
  }

  #publicDelivery(
    delivery: StoredDelivery,
    positions: Map<string, number> = this.#queuedPositions(),
  ): QueueDelivery {
    return this.#toPublicDelivery(delivery, this.#requireMessage(delivery.messageId), positions);
  }

  #toPublicDelivery(
    delivery: StoredDelivery,
    message: StoredMessage,
    positions: Map<string, number>,
  ): QueueDelivery {
    return {
      ...delivery,
      sender: structuredClone(message.sender),
      ...(message.origin ? { origin: message.origin } : {}),
      ...(message.hops ? { hops: message.hops } : {}),
      text: message.text,
      attachments: message.attachments.map(attachmentSummary),
      replyToMessageId: message.replyToMessageId,
      position: delivery.status === "queued" ? (positions.get(delivery.id) ?? null) : null,
    };
  }

  /** 1, 2, 3… for each coworker's queued deliveries, in queue order. */
  #queuedPositions(): Map<string, number> {
    const counters = new Map<string, number>();
    const positions = new Map<string, number>();
    for (const delivery of this.#state.deliveries) {
      if (delivery.status !== "queued") continue;
      const next = (counters.get(delivery.recipientBotId) ?? 0) + 1;
      counters.set(delivery.recipientBotId, next);
      positions.set(delivery.id, next);
    }
    return positions;
  }

  #receipt(messageId: string): QueuedMessageReceipt {
    const positions = this.#queuedPositions();
    return {
      messageId,
      deliveries: this.#state.deliveries
        .filter((delivery) => delivery.messageId === messageId)
        .map((delivery) => ({
          id: delivery.id,
          recipientBotId: delivery.recipientBotId,
          status: delivery.status,
          position: delivery.status === "queued" ? (positions.get(delivery.id) ?? null) : null,
        })),
    };
  }

  /** Copies a message's files into Transfers/<messageId>, appearing there all at once. */
  async #commitAttachments(
    messageId: string,
    paths: string[],
    recipients: readonly string[],
  ): Promise<StoredAttachment[]> {
    if (paths.length === 0) return [];
    const sources: Array<{ path: string; size: number }> = [];
    for (const candidate of paths) sources.push(await inspectSourceFile(candidate));
    const totalBytes = sources.reduce(
      (sum, source) => sum + (source.size > MAX_COPY_BYTES ? 0 : source.size),
      0,
    );
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error(TOTAL_LIMIT_ERROR);

    const root = transfersIn(this.#sharedFor(recipients));
    const staging = join(root, `.tmp-${messageId}`);
    const finalFolder = join(root, messageId);
    try {
      await mkdir(staging, { recursive: true, mode: DIR_MODE });
      const usedNames = new Set<string>();
      const attachments: StoredAttachment[] = [];
      for (const source of sources) {
        const name = uniqueName(sanitizeFileName(source.path), usedNames);
        const id = randomUUID();
        const inPlace = source.size > MAX_COPY_BYTES;
        if (!inPlace) await copyFile(source.path, join(staging, name));
        const meta = attachmentMetadata(name);
        attachments.push({
          id,
          name,
          size: source.size,
          kind: meta.kind,
          mimeType: meta.mimeType,
          previewKind: meta.previewKind,
          previewUrl: attachmentPreviewUrl(id),
          path: inPlace ? source.path : join(finalFolder, name),
          ...(inPlace ? { inPlace } : {}),
          sha256: inPlace ? "" : await fileSha256(source.path),
        });
      }
      await renameWithRetry(staging, finalFolder);
      return attachments;
    } catch (error) {
      await rm(staging, { recursive: true, force: true });
      throw error;
    }
  }

  async #updateDelivery(
    id: string,
    allowedStatuses: QueueDeliveryStatus[],
    patch: Partial<Pick<StoredDelivery, "status" | "turnId" | "error">>,
  ): Promise<void> {
    const delivery = this.#state.deliveries.find((candidate) => candidate.id === id);
    if (!delivery) throw new Error(`Unknown delivery: ${id}`);
    if (!allowedStatuses.includes(delivery.status)) return;
    Object.assign(delivery, patch);
    await this.#persist();
  }

  #requireMessage(id: string): StoredMessage {
    const message = this.#findMessage(id);
    if (!message) throw new Error(`Mailbox message is missing: ${id}`);
    return message;
  }

  async #readStateFile(): Promise<StoredState> {
    let raw: string;
    try {
      raw = await readFile(this.#statePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return freshState();
      throw error;
    }
    const parsed: unknown = JSON.parse(raw.replace(/^﻿/, ""));
    if (!isStoredState(parsed)) {
      throw new Error(
        "Mailbox state is corrupt or from a newer Sahkarmi version; refusing to overwrite it.",
      );
    }
    return parsed;
  }

  /**
   * Saves the whole state. Changes made while a write is waiting to start ride along with it;
   * otherwise a new write is chained behind the one in flight.
   */
  async #persist(): Promise<void> {
    this.#dirty = true;
    if (this.#nextWrite) {
      await this.#nextWrite;
      return;
    }
    const write = this.#writeQueue.catch(() => undefined).then(() => this.#writeStateFile());
    this.#nextWrite = write;
    this.#writeQueue = write;
    await write;
  }

  async #writeStateFile(): Promise<void> {
    this.#nextWrite = null;
    if (!this.#dirty) return;
    this.#dirty = false;
    const text = `${JSON.stringify(this.#state)}\n`;
    const temporaryPath = `${this.#statePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, text, { encoding: "utf8", mode: FILE_MODE });
      await renameWithRetry(temporaryPath, this.#statePath);
    } catch (error) {
      this.#dirty = true;
      await rm(temporaryPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }
}

/** The stored file, if it is still a regular file strictly inside `root` (links resolved). */
/** The person's own file, not a copy: the files beside it have nothing to do with the chat. */
async function resolveInPlace(attachment: StoredAttachment) {
  const found = await resolveManagedAttachment(dirname(attachment.path), attachment);
  return found && { ...found, alone: true };
}

async function resolveManagedAttachment(
  root: string,
  attachment: StoredAttachment,
): Promise<{ path: string; mimeType: string } | null> {
  try {
    const [realRoot, realFile] = await Promise.all([realpath(root), realpath(attachment.path)]);
    if (!isWithin(realRoot, realFile)) return null;
    if (!(await stat(realFile)).isFile()) return null;
    return { path: realFile, mimeType: attachment.mimeType };
  } catch {
    return null;
  }
}

async function inspectSourceFile(candidate: string): Promise<{ path: string; size: number }> {
  const realFile = await realpath(candidate);
  const info = await stat(realFile);
  const label = basename(realFile);
  if (!info.isFile()) throw new Error(`Only regular files can be attached: ${label}`);
  return { path: realFile, size: info.size };
}

function fileSha256(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => hash.update(chunk))
      .on("error", reject)
      .on("end", () => resolve(hash.digest("hex")));
  });
}

const UNSAFE_NAME_CHARS = /[^\p{L}\p{N}._ -]+/gu;

function sanitizeFileName(value: string): string {
  const cleaned = basename(value)
    .replace(UNSAFE_NAME_CHARS, "-")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 180);
  return cleaned || "attachment";
}

function exportSegment(value: string): string {
  const cleaned = basename(value).replace(UNSAFE_NAME_CHARS, "-").replace(/^\.+/, "").slice(0, 120);
  return cleaned || "item";
}

/** `report.csv`, then `report-2.csv`, `report-3.csv`… within one message. */
function uniqueName(name: string, used: Set<string>): string {
  let chosen = name;
  if (used.has(chosen)) {
    const dot = name.lastIndexOf(".");
    const stem = dot < 0 ? name : name.slice(0, dot);
    const extension = dot < 0 ? "" : name.slice(dot);
    for (let n = 2; ; n += 1) {
      chosen = `${stem}-${n}${extension}`;
      if (!used.has(chosen)) break;
    }
  }
  used.add(chosen);
  return chosen;
}

const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};
const TEXT_SUFFIXES = [
  ".txt",
  ".md",
  ".markdown",
  ".csv",
  ".json",
  ".log",
  ".xml",
  ".yml",
  ".yaml",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".css",
  ".htm",
  ".html",
];

function inferMimeType(name: string): string {
  const lower = name.toLowerCase();
  const extension = extname(lower);
  if (IMAGE_TYPES[extension]) return IMAGE_TYPES[extension];
  if (extension === ".pdf") return "application/pdf";
  if (TEXT_SUFFIXES.some((suffix) => lower.endsWith(suffix))) return "text/plain";
  return "application/octet-stream";
}

function attachmentMetadata(
  name: string,
  explicitMimeType?: string,
): { kind: AttachmentKind; mimeType: string; previewKind: AttachmentPreviewKind } {
  const mimeType = explicitMimeType?.trim() || inferMimeType(name);
  let previewKind: AttachmentPreviewKind = "none";
  if (mimeType.startsWith("image/")) previewKind = "image";
  else if (mimeType === "application/pdf") previewKind = "pdf";
  else if (mimeType.startsWith("text/") || mimeType === "application/json") previewKind = "text";
  return { kind: previewKind === "image" ? "image" : "file", mimeType, previewKind };
}

function attachmentPreviewUrl(id: string): string {
  return `sahkarmi-attachment://file/${id}`;
}

function attachmentSummary(attachment: StoredAttachment): AttachmentSummary {
  const meta = attachmentMetadata(attachment.name, attachment.mimeType);
  return {
    id: attachment.id,
    name: attachment.name,
    size: attachment.size,
    kind: meta.kind,
    mimeType: meta.mimeType,
    previewKind: meta.previewKind,
    // Served exactly as stored, including old links and files that never had one.
    previewUrl: attachment.previewUrl,
    ...(isAttachmentOrigin(attachment.origin) ? { origin: attachment.origin } : {}),
  };
}

function isAttachmentOrigin(value: unknown): value is AttachmentOrigin {
  return (
    isRecord(value) &&
    (value.kind === "screen-image" || value.kind === "screen-text") &&
    typeof value.captureId === "string" &&
    value.captureId.length > 0 &&
    value.captureId.length <= 64 &&
    typeof value.capturedAt === "string"
  );
}

function toBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  throw new Error("Attachment data is invalid.");
}

const isString = (value: unknown): value is string => typeof value === "string";
const isStringOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === "string";
const DELIVERY_STATUSES: readonly QueueDeliveryStatus[] = [
  "queued",
  "starting",
  "running",
  "completed",
  "failed",
  "interrupted",
  "cancelled",
];

function isStoredState(value: unknown): value is StoredState {
  return (
    isRecord(value) &&
    value.version === 1 &&
    Array.isArray(value.messages) &&
    value.messages.every(isStoredMessage) &&
    Array.isArray(value.deliveries) &&
    value.deliveries.every(isStoredDelivery) &&
    Array.isArray(value.drafts) &&
    value.drafts.every(isStoredDraft) &&
    Array.isArray(value.pausedBotIds) &&
    value.pausedBotIds.every(isString) &&
    isRecord(value.idempotency) &&
    Object.values(value.idempotency).every(isString) &&
    Array.isArray(value.reactions) &&
    value.reactions.every(isStoredReaction)
  );
}

function isStoredAttachment(value: unknown): value is StoredAttachment {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    typeof value.size === "number" &&
    (value.kind === "image" || value.kind === "file") &&
    isString(value.mimeType) &&
    (value.previewKind === "image" ||
      value.previewKind === "pdf" ||
      value.previewKind === "text" ||
      value.previewKind === "none") &&
    (value.previewUrl === undefined || isString(value.previewUrl)) &&
    (value.origin === undefined || isAttachmentOrigin(value.origin)) &&
    isString(value.path) &&
    isString(value.sha256)
  );
}

function isStoredDraft(value: unknown): value is StoredDraft {
  return (
    isStoredAttachment(value) && isString((value as unknown as Record<string, unknown>).createdAt)
  );
}

function isStoredMessage(value: unknown): value is StoredMessage {
  if (!isRecord(value) || !isRecord(value.sender)) return false;
  const sender = value.sender;
  const validSender = sender.kind === "user" || (sender.kind === "bot" && isString(sender.botId));
  return (
    validSender &&
    isString(value.id) &&
    isString(value.text) &&
    Array.isArray(value.attachments) &&
    value.attachments.every(isStoredAttachment) &&
    isStringOrNull(value.replyToMessageId) &&
    isString(value.createdAt)
  );
}

function isStoredDelivery(value: unknown): value is StoredDelivery {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.messageId) &&
    isString(value.recipientBotId) &&
    DELIVERY_STATUSES.includes(value.status as QueueDeliveryStatus) &&
    isStringOrNull(value.turnId) &&
    isStringOrNull(value.error) &&
    (value.citations === undefined || Array.isArray(value.citations)) &&
    isString(value.createdAt)
  );
}

function isStoredReaction(value: unknown): value is StoredReaction {
  return (
    isRecord(value) &&
    isString(value.botId) &&
    isString(value.messageId) &&
    isMessageReaction(value.emoji) &&
    isString(value.updatedAt)
  );
}

function recordBotIds(record: ArchivedRecord): string[] {
  const ids = record.deliveries.map((delivery) => delivery.recipientBotId);
  if (record.message.sender.kind === "bot") ids.push(record.message.sender.botId);
  return [...new Set(ids)];
}

function safeMonth(month: string): string {
  return /^\d{4}-\d{2}$/.test(month) ? month : "0000-00";
}

function parseArchivedRecord(line: string): ArchivedRecord | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const value: unknown = JSON.parse(trimmed);
    if (
      isRecord(value) &&
      value.v === 1 &&
      isStoredMessage(value.message) &&
      Array.isArray(value.deliveries) &&
      value.deliveries.every(isStoredDelivery) &&
      (value.sourceTurnId === undefined || typeof value.sourceTurnId === "string")
    ) {
      return value as unknown as ArchivedRecord;
    }
  } catch {
    // A torn last line from a crash: skip it.
  }
  return null;
}

function isWithin(root: string, path: string): boolean {
  const relation = relative(root, path);
  return relation !== "" && !relation.startsWith("..") && !isAbsolute(relation);
}

async function folderBytes(folder: string): Promise<number> {
  let total = 0;
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) total += await folderBytes(path);
    else total += (await stat(path).catch(() => null))?.size ?? 0;
  }
  return total;
}
