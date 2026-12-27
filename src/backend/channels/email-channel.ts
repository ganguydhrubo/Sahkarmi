import { join } from "node:path";
import type {
  AgentEvent,
  ApprovalRequest,
  EmailStatus,
  MailReaders,
  SaveEmailSettings,
} from "../../shared/ipc";
import { JsonFile } from "../json-file";
import { isRecord } from "../protocol";
import type { SecretCodec } from "../secret-store";
import type { TelegramAgent } from "../telegram-bridge";
import type { Channel } from "./channel";
import {
  ApprovalCodes,
  addressOf,
  isFromOwner,
  looksForged,
  mailSafe,
  needsDesktop,
  ownWords,
  readDecision,
  referencedIds,
} from "./email-safety";

/**
 * Email as the phone channel: the owner's OWN mailbox, read with IMAP IDLE and written with
 * SMTP, signed in with the owner's own app password. Nothing passes through a server of ours.
 * Mail is slower than Telegram: a few seconds to a minute each way.
 */

/** A mail the owner's server delivered, already decoded by the transport. */
export interface IncomingMail {
  uid: number;
  messageId: string | null;
  from: string | null;
  subject: string;
  /** The plain-text body. */
  text: string;
  inReplyTo: string | null;
  references: string | null;
  authenticationResults: string[];
  /** Carries our X-Sahkarmi header: one of our own mails coming back into the inbox. */
  sentBySahkarmi: boolean;
}

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;
  references?: string[];
  /** Our own id for this mail, so it can be found again in the Sent folder. */
  id?: string;
}

export const mailId = (id: string, address: string): string =>
  `${id}@${address.split("@")[1] ?? "mail.local"}`;

export interface MailServerSettings {
  address: string;
  user: string;
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
}

/** IMAP + SMTP behind one small surface, so tests can use a fake mail server. */
export interface MailTransport {
  /**
   * Opens the inbox and calls onMail for every mail after `afterUid` (none on a first run:
   * only mail that arrives from now on), then keeps waiting (IDLE). onClose fires when the
   * connection drops for any reason.
   */
  open(input: {
    afterUid: number | null;
    uidValidity: number | null;
    onMail: (mail: IncomingMail) => Promise<void>;
    /** A workflow waits for a mail like this: its text is needed. */
    wanted?: (mail: { from: string; subject: string }) => boolean;
    onClose: (error?: unknown) => void;
    /** A read of new mail failed (the connection itself is still up). */
    onError?: (error: Error) => void;
  }): Promise<{ uidValidity: number; lastUid: number }>;
  /** Sends and returns the new mail's Message-ID (without angle brackets). */
  send(mail: OutgoingMail): Promise<string>;
  close(): Promise<void>;
}

export type MailTransportFactory = (settings: MailServerSettings) => MailTransport;

interface StoredEmail {
  v: 1;
  address: string;
  user: string;
  /** Sealed with the OS secret store; never sent anywhere but the owner's own mail server. */
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  coworkerId: string | null;
  /** "none", "all" or one coworker: who may read and draft here. Absent: nobody. */
  readers?: MailReaders;
  /** Message-IDs of mails Sahkarmi sent (newest last): a reply must answer one of these. */
  sent: string[];
  lastUid: number | null;
  uidValidity: number | null;
  /**
   * Our approval mails' Message-IDs → the approval each asks about. Kept on disk so a reply to
   * an old approval mail is answered as a decision (its code has expired), never run as a task.
   */
  approvalMails?: Record<string, string>;
}

interface PendingReply {
  botId: string;
  deliveryId: string;
  /** The owner's mail to answer, so the reply lands in the same thread. */
  messageId: string | null;
  references: string[];
  subject: string;
  createdAt: number;
}

const FILE = "email-channel.json";
const MAX_SENT_IDS = 300;
const PENDING_TTL_MS = 6 * 60 * 60_000;
const TERMINAL = new Set(["completed", "failed", "interrupted", "cancelled"]);
const BACKOFF_MS = [5_000, 15_000, 60_000, 5 * 60_000];
const SUBJECT = "Sahkarmi";

export interface EmailChannelOptions {
  userDataPath: string;
  agent: TelegramAgent;
  codec: SecretCodec;
  transport: MailTransportFactory;
  log?: (level: "info" | "warn" | "error", message: string, detail?: unknown) => void;
  onStatus?: (status: EmailStatus) => void;
  now?: () => number;
}

export class EmailChannel implements Channel {
  readonly id = "email" as const;
  readonly #file: JsonFile<StoredEmail | { v: 0 }>;
  readonly #agent: TelegramAgent;
  readonly #codec: SecretCodec;
  readonly #factory: MailTransportFactory;
  readonly #log: NonNullable<EmailChannelOptions["log"]>;
  readonly #onStatus: EmailChannelOptions["onStatus"];
  readonly #now: () => number;
  readonly #codes: ApprovalCodes;
  #state: StoredEmail | null = null;
  #transport: MailTransport | null = null;
  #connected = false;
  #error: string | null = null;
  #lastMailAt: string | null = null;
  #attempt = 0;
  #retry: NodeJS.Timeout | null = null;
  #stopped = true;
  #unsubscribe: (() => void) | null = null;
  #startedAt = new Date().toISOString();
  readonly #pending: PendingReply[] = [];
  readonly #notified = new Set<string>();
  #mailListener: ((mail: IncomingMail) => void) | null = null;
  #mailWanted: ((mail: { from: string; subject: string }) => boolean) | null = null;

  constructor(options: EmailChannelOptions) {
    this.#file = new JsonFile(join(options.userDataPath, FILE), { recoverCorrupt: true });
    this.#agent = options.agent;
    this.#codec = options.codec;
    this.#factory = options.transport;
    this.#log = options.log ?? (() => undefined);
    this.#onStatus = options.onStatus;
    this.#now = options.now ?? Date.now;
    this.#codes = new ApprovalCodes(this.#now);
  }

  async initialize(): Promise<void> {
    const saved = await this.#file.read(() => ({ v: 0 }), isStoredOrEmpty);
    this.#state = saved.v === 1 ? saved : null;
    if (this.#state) await this.#start();
  }

  status(): EmailStatus {
    const state = this.#state;
    return {
      configured: Boolean(state),
      connected: this.#connected,
      address: state?.address ?? null,
      imapHost: state?.imapHost ?? null,
      smtpHost: state?.smtpHost ?? null,
      coworkerId: state?.coworkerId ?? null,
      readers: state?.readers ?? "none",
      lastMailAt: this.#lastMailAt,
      error: this.#error,
    };
  }

  ready(): boolean {
    return Boolean(this.#state) && this.#connected;
  }

  /**
   * Saves the owner's mailbox and connects. The password is checked by really signing in
   * first; a wrong one is never saved.
   */
  async save(input: SaveEmailSettings): Promise<EmailStatus> {
    const address = addressOf(input.address);
    if (!address) throw new Error("Type your email address, for example name@gmail.com.");
    const password = (input.password ?? "").trim();
    const kept = this.#state && !password ? this.#codec.open(this.#state.password) : null;
    const secret = password || kept;
    if (!secret) throw new Error("Type the app password for this mailbox.");
    if (password && !this.#codec.available) {
      throw new Error("This computer cannot lock the password right now, so it was not saved.");
    }
    const settings: MailServerSettings = {
      address,
      user: (input.user ?? "").trim() || address,
      password: secret,
      imapHost: requireHost(input.imapHost, "incoming (IMAP)"),
      imapPort: requirePort(input.imapPort, 993),
      smtpHost: requireHost(input.smtpHost, "outgoing (SMTP)"),
      smtpPort: requirePort(input.smtpPort, 465),
    };
    await this.#stop();
    const sameBox = this.#state?.address === address && this.#state?.imapHost === settings.imapHost;
    this.#state = {
      v: 1,
      address,
      user: settings.user,
      password: this.#codec.seal(secret),
      imapHost: settings.imapHost,
      imapPort: settings.imapPort,
      smtpHost: settings.smtpHost,
      smtpPort: settings.smtpPort,
      coworkerId: input.coworkerId ?? this.#state?.coworkerId ?? null,
      readers: sameBox ? (this.#state?.readers ?? "none") : "none",
      sent: sameBox ? (this.#state?.sent ?? []) : [],
      lastUid: sameBox ? (this.#state?.lastUid ?? null) : null,
      uidValidity: sameBox ? (this.#state?.uidValidity ?? null) : null,
      approvalMails: sameBox ? (this.#state?.approvalMails ?? {}) : {},
    };
    await this.#save();
    await this.#start(true);
    return this.#changed();
  }

  /** "" gives the mail back to the CEO, or the first coworker. */
  async setCoworker(botId: string): Promise<EmailStatus> {
    if (!this.#state) throw new Error("Set up email first.");
    if (botId && !this.#agent.listBots().some((bot) => bot.id === botId)) {
      throw new Error("That coworker no longer exists.");
    }
    this.#state.coworkerId = botId || null;
    await this.#save();
    return this.#changed();
  }

  /** Forgets the mailbox and its password. */
  async remove(): Promise<EmailStatus> {
    await this.#stop();
    this.#state = null;
    await this.#file.write({ v: 0 });
    this.#error = null;
    return this.#changed();
  }

  /** After the computer wakes or the network returns: try again now instead of waiting. */
  wake(): void {
    if (!this.#state || this.#connected || this.#stopped) return;
    this.#attempt = 0;
    void this.#connect();
  }

  async sendToOwner(text: string, subject = SUBJECT): Promise<void> {
    await this.#send({ subject, text: mailSafe(text, 20_000) });
  }

  async stop(): Promise<void> {
    await this.#stop();
  }

  async #start(welcome = false): Promise<void> {
    this.#stopped = false;
    this.#startedAt = new Date(this.#now()).toISOString();
    this.#unsubscribe ??= this.#agent.subscribe((event) => void this.#onAgentEvent(event));
    await this.#connect();
    if (welcome && this.#connected) {
      const name = this.#coworker()?.name ?? "your coworker";
      await this.#send({
        subject: `${SUBJECT}: connected`,
        text: [
          "Hi,",
          "",
          "Sahkarmi can now work with you by email.",
          "",
          "1. Give a task: reply to this mail and write the task.",
          '   Example: "Make a short list of my meetings for tomorrow."',
          "",
          `2. Approve: when ${name} needs your OK, you get a mail with a 6-digit code.`,
          "   Reply: YES 123456  (or NO 123456)",
          "",
          "3. Payments and messages to other people: approve these only on your computer.",
          "",
          "Only your replies to Sahkarmi mails are read. Other mail is opened only if you let a coworker read this mailbox, or start a workflow from an email.",
          "",
          "Sahkarmi",
        ].join("\n"),
      }).catch((error) => this.#log("warn", "Email welcome not sent", error));
    }
  }

  async #connect(): Promise<void> {
    const state = this.#state;
    if (!state || this.#stopped) return;
    const password = this.#codec.open(state.password);
    if (!password) {
      this.#error = "The saved password cannot be opened on this computer. Type it again.";
      this.#changed();
      return;
    }
    const transport = this.#factory({ ...serverOf(state), password });
    this.#transport = transport;
    try {
      const opened = await transport.open({
        afterUid: state.lastUid,
        uidValidity: state.uidValidity,
        onMail: (mail) => this.#onMail(mail),
        wanted: (mail) => this.#mailWanted?.(mail) ?? false,
        onClose: (error) => this.#onClose(transport, error),
        onError: (error) => this.#log("warn", "Email: reading new mail failed", error),
      });
      if (this.#transport !== transport) return;
      state.uidValidity = opened.uidValidity;
      state.lastUid = Math.max(state.lastUid ?? 0, opened.lastUid);
      await this.#save();
      this.#connected = true;
      this.#error = null;
      this.#attempt = 0;
      this.#changed();
    } catch (error) {
      if (this.#transport !== transport) return;
      this.#transport = null;
      this.#connected = false;
      this.#error = plainMailError(error);
      this.#log("warn", "Email: could not connect", this.#error);
      this.#changed();
      this.#scheduleRetry();
      await transport.close().catch(() => undefined);
    }
  }

  #onClose(transport: MailTransport, error?: unknown): void {
    if (this.#transport !== transport) return;
    this.#transport = null;
    this.#connected = false;
    if (error) this.#error = plainMailError(error);
    this.#changed();
    this.#scheduleRetry();
  }

  #scheduleRetry(): void {
    if (this.#stopped || this.#retry) return;
    const wait = BACKOFF_MS[Math.min(this.#attempt, BACKOFF_MS.length - 1)] ?? 60_000;
    this.#attempt += 1;
    this.#retry = setTimeout(() => {
      this.#retry = null;
      void this.#connect();
    }, wait);
    this.#retry.unref?.();
  }

  async #stop(): Promise<void> {
    this.#stopped = true;
    if (this.#retry) clearTimeout(this.#retry);
    this.#retry = null;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    const transport = this.#transport;
    this.#transport = null;
    this.#connected = false;
    await transport?.close().catch(() => undefined);
  }

  /** Every new mail in the inbox comes here; only the owner's answers to us are acted on. */
  /**
   * "When an email arrives" workflows: told about every new mail that is not one of ours and not
   * the owner's own answer to one of ours. What they do with it goes through approvals as usual.
   */
  setMailListener(
    listener: ((mail: IncomingMail) => void) | null,
    wanted: ((mail: { from: string; subject: string }) => boolean) | null = null,
  ): void {
    this.#mailListener = listener;
    this.#mailWanted = wanted;
  }

  /** Who may read, sort and draft in this mailbox (C5): nobody until the owner chooses. */
  async setReaders(readers: MailReaders): Promise<EmailStatus> {
    if (!this.#state) throw new Error("Set up email first.");
    this.#state.readers = readers;
    await this.#save();
    return this.#changed();
  }

  /** The mailbox's own settings for one coworker, or null when it may not use it. */
  settingsFor(botId: string): MailServerSettings | null {
    const state = this.#state;
    if (!state || (state.readers !== "all" && state.readers !== botId)) return null;
    const password = this.#codec.open(state.password);
    return password ? { ...serverOf(state), password } : null;
  }

  /**
   * A Send email box: one mail from the owner's mailbox to someone else. The workflow engine
   * only calls this after the owner said yes.
   */
  async sendTo(mail: OutgoingMail): Promise<void> {
    const state = this.#state;
    const transport = this.#transport;
    if (!state || !transport) throw new Error("Email is not connected.");
    const id = (
      await transport.send({ ...mail, subject: mail.subject.slice(0, 300), text: mail.text })
    ).toLowerCase();
    state.sent = [...state.sent, id].slice(-MAX_SENT_IDS);
    await this.#save();
  }

  async #onMail(mail: IncomingMail): Promise<void> {
    const state = this.#state;
    if (!state) return;
    if (mail.uid > (state.lastUid ?? 0)) {
      state.lastUid = mail.uid;
      await this.#save();
    }
    if (mail.sentBySahkarmi) return;
    const ours = new Set(state.sent);
    if (mail.messageId && ours.has(mail.messageId.toLowerCase())) return;
    const answersUs = referencedIds(mail.inReplyTo, mail.references).some((id) => ours.has(id));
    if (!(answersUs && isFromOwner(mail.from, state.address))) {
      try {
        this.#mailListener?.(mail);
      } catch (error) {
        this.#log("warn", "Email: a workflow could not look at a new mail", error);
      }
    }
    if (!isFromOwner(mail.from, state.address)) return;
    if (looksForged(mail.authenticationResults)) {
      this.#log("warn", "Email: a mail claiming to be from you failed the server's check; ignored");
      return;
    }
    const answers = referencedIds(mail.inReplyTo, mail.references).filter((id) => ours.has(id));
    if (answers.length === 0) return;
    this.#lastMailAt = new Date(this.#now()).toISOString();
    this.#changed();

    const approvalId = answers.map((id) => state.approvalMails?.[id]).find(Boolean);
    if (approvalId) {
      await this.#decide(mail, approvalId);
      return;
    }
    await this.#task(mail);
  }

  async #decide(mail: IncomingMail, approvalId: string): Promise<void> {
    const thread = threadOf(mail);
    const answer = readDecision(mail.text);
    const approval = this.#agent.listApprovals?.().find((item) => item.id === approvalId);
    const reply = (text: string) =>
      this.#send({ subject: reSubject(mail.subject), text, ...thread }).catch((error) =>
        this.#log("warn", "Email: decision answer not sent", error),
      );
    if (!approval || approval.status !== "pending") {
      await reply("That request is already closed. Nothing was changed.");
      return;
    }
    if (needsDesktop(approval)) {
      await reply(
        "This kind of request (payments, messages to other people, posts, forms, account changes) can only be decided on your computer. Nothing was done.",
      );
      return;
    }
    if (!answer) {
      await reply(
        "I could not read a clear YES or NO together with the 6-digit code, so nothing was done. Reply again, for example: YES 123456",
      );
      return;
    }
    // The code must be this request's own, unused and in time. Using it spends it either way.
    if (this.#codes.use(answer.code) !== approvalId) {
      await reply(
        "That code is wrong, already used, or too old. Nothing was done. Open Sahkarmi to decide.",
      );
      return;
    }
    if (typeof this.#agent.decideApproval !== "function") {
      await reply("Approving from email is not available here. Open Sahkarmi to decide.");
      return;
    }
    try {
      await this.#agent.decideApproval({
        approvalId,
        decision: answer.decision,
        decidedBy: `email:${this.#state?.address ?? ""}`,
      });
      await reply(
        answer.decision === "approved"
          ? "Approved. The coworker carries on."
          : "Rejected. The coworker will not do it.",
      );
    } catch (error) {
      this.#log("warn", "Email: decision failed", error);
      await reply("Sahkarmi could not record that decision. Open Sahkarmi to decide.");
    }
  }

  async #task(mail: IncomingMail): Promise<void> {
    const text = ownWords(mail.text).slice(0, 8_000);
    if (!text) return;
    const coworker = this.#coworker();
    const thread = threadOf(mail);
    if (!coworker) {
      await this.#send({
        subject: reSubject(mail.subject),
        text: "No coworker is chosen for email yet. Open Sahkarmi → Settings → Phone to choose one.",
        ...thread,
      }).catch(() => undefined);
      return;
    }
    const result = await this.#agent.sendMessage({ botId: coworker.id, text, remote: true });
    const deliveryId = result.deliveries[0]?.id;
    if (!deliveryId) return;
    this.#pending.push({
      botId: coworker.id,
      deliveryId,
      messageId: mail.messageId,
      references: thread.references ?? [],
      subject: reSubject(mail.subject),
      createdAt: this.#now(),
    });
  }

  async #onAgentEvent(event: AgentEvent): Promise<void> {
    try {
      if (!this.#connected) return;
      if (event.type === "turn-completed") await this.#deliverReplies(event.botId);
      if (event.type === "approvals-changed") await this.#notifyApprovals(event.approvals);
    } catch (error) {
      this.#log("warn", "Email: could not send", error);
    }
  }

  async #deliverReplies(botId: string): Promise<void> {
    const now = this.#now();
    for (let index = this.#pending.length - 1; index >= 0; index -= 1) {
      if (now - (this.#pending[index]?.createdAt ?? now) > PENDING_TTL_MS)
        this.#pending.splice(index, 1);
    }
    const waiting = this.#pending.filter((item) => item.botId === botId);
    if (waiting.length === 0) return;
    const snapshot = await this.#agent.readConversation(botId);
    for (const item of waiting) {
      const at = snapshot.messages.findIndex((message) => message.id === item.deliveryId);
      const asked = snapshot.messages[at];
      if (!asked || !TERMINAL.has(asked.delivery?.status ?? "")) continue;
      this.#pending.splice(this.#pending.indexOf(item), 1);
      const replies = snapshot.messages
        .slice(at + 1)
        .filter(
          (message) =>
            message.author === "assistant" &&
            message.itemType !== "commentary" &&
            message.itemType !== "toolCall" &&
            !message.tool &&
            message.text.trim(),
        )
        .map((message) => message.text.trim());
      const status = asked.delivery?.status;
      const text =
        replies.join("\n\n") ||
        (status === "completed"
          ? "Done (no written reply). Open Sahkarmi to see what changed."
          : `The coworker could not finish (${status}). Open Sahkarmi to see why.`);
      await this.#send({
        subject: item.subject,
        text: mailSafe(text, 20_000),
        ...(item.messageId ? { inReplyTo: item.messageId } : {}),
        references: item.references,
      });
    }
  }

  async #notifyApprovals(approvals: ApprovalRequest[]): Promise<void> {
    for (const approval of approvals) {
      if (approval.status !== "pending") {
        this.#codes.forget(approval.id);
        continue;
      }
      if (approval.createdAt < this.#startedAt || this.#notified.has(approval.id)) continue;
      this.#notified.add(approval.id);
      const who =
        this.#agent.listBots().find((bot) => bot.id === approval.botId)?.name ?? "A coworker";
      const desktopOnly = needsDesktop(approval);
      const code = desktopOnly ? null : this.#codes.issue(approval.id);
      const text = [
        `${who} needs your approval.`,
        "",
        `Action: ${mailSafe(approval.title, 300)}`,
        approval.details ? mailSafe(approval.details) : null,
        approval.amount ? `Amount: ${mailSafe(approval.amount, 60)}` : null,
        "",
        desktopOnly
          ? "This kind of request can only be decided on your computer. Open Sahkarmi to allow or deny it. An email reply cannot approve it."
          : `To decide, reply to this mail with:\n  YES ${code}\nor\n  NO ${code}\nThe code works once and stops working after 30 minutes.`,
      ]
        .filter((line) => line !== null)
        .join("\n");
      try {
        const id = await this.#send({ subject: `${SUBJECT}: approval needed`, text });
        if (this.#state) {
          const kept = Object.entries(this.#state.approvalMails ?? {}).slice(-(MAX_SENT_IDS - 1));
          this.#state.approvalMails = { ...Object.fromEntries(kept), [id]: approval.id };
          await this.#save();
        }
        await this.#agent.recordApprovalDelivery?.(approval.id, null);
      } catch (error) {
        this.#notified.delete(approval.id);
        this.#codes.forget(approval.id);
        await this.#agent
          .recordApprovalDelivery?.(
            approval.id,
            error instanceof Error ? error.message : String(error),
          )
          .catch(() => undefined);
      }
    }
  }

  async #send(mail: Omit<OutgoingMail, "to">): Promise<string> {
    const state = this.#state;
    const transport = this.#transport;
    if (!state || !transport) throw new Error("Email is not connected.");
    const id = (await transport.send({ ...mail, to: state.address })).toLowerCase();
    state.sent = [...state.sent, id].slice(-MAX_SENT_IDS);
    await this.#save();
    return id;
  }

  #coworker(): { id: string; name: string } | null {
    const bots = this.#agent.listBots();
    const chosen = this.#state?.coworkerId;
    const bot =
      bots.find((candidate) => candidate.id === chosen) ?? this.#agent.ceos?.()[0] ?? bots[0];
    return bot ? { id: bot.id, name: bot.name } : null;
  }

  async #save(): Promise<void> {
    if (this.#state) await this.#file.write(this.#state);
  }

  #changed(): EmailStatus {
    const status = this.status();
    this.#onStatus?.(status);
    return status;
  }
}

function serverOf(state: StoredEmail): Omit<MailServerSettings, "password"> {
  return {
    address: state.address,
    user: state.user,
    imapHost: state.imapHost,
    imapPort: state.imapPort,
    smtpHost: state.smtpHost,
    smtpPort: state.smtpPort,
  };
}

/** The reply keeps the owner's thread: In-Reply-To their mail, References the whole chain. */
function threadOf(mail: IncomingMail): { inReplyTo?: string; references?: string[] } {
  const chain = referencedIds(mail.references, mail.inReplyTo);
  const own = mail.messageId?.toLowerCase();
  return {
    ...(own ? { inReplyTo: own } : {}),
    references: [...new Set([...chain, ...(own ? [own] : [])])].slice(-20),
  };
}

function reSubject(subject: string): string {
  const text = subject.trim() || SUBJECT;
  return /^re:/i.test(text) ? text : `Re: ${text}`;
}

function requireHost(value: unknown, what: string): string {
  const host = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw new Error(`Type the ${what} server name.`);
  return host;
}

function requirePort(value: unknown, fallback: number): number {
  const port = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isInteger(port) && port > 0 && port < 65_536 ? port : fallback;
}

/** A connection error in plain words; never the password, never the server's raw text. */
export function plainMailError(error: unknown): string {
  const text = String(
    isRecord(error) && typeof error.message === "string" ? error.message : error,
  ).toLowerCase();
  const code = isRecord(error) && typeof error.code === "string" ? error.code : "";
  const auth =
    (isRecord(error) && (error.authenticationFailed === true || error.responseCode === 535)) ||
    /auth|login|credential|password|invalid user/.test(text) ||
    code === "EAUTH";
  if (auth)
    return "The mail server refused the sign-in. Use an app password (not your normal password) and check the address.";
  if (/enotfound|eai_again|getaddrinfo/.test(text) || code === "ENOTFOUND")
    return "That mail server name was not found. Check the server names, or the internet connection.";
  if (/timed? ?out|etimedout|econnrefused|econnreset|socket|network/.test(text))
    return "The mail server could not be reached. Sahkarmi keeps trying.";
  if (/certificate|tls|ssl/.test(text)) return "A secure connection to the mail server failed.";
  return "The mail server did not accept the connection. Sahkarmi keeps trying.";
}

function isStoredOrEmpty(value: unknown): value is StoredEmail | { v: 0 } {
  if (!isRecord(value)) return false;
  if (value.v === 0) return true;
  return (
    value.v === 1 &&
    typeof value.address === "string" &&
    typeof value.user === "string" &&
    typeof value.password === "string" &&
    typeof value.imapHost === "string" &&
    typeof value.imapPort === "number" &&
    typeof value.smtpHost === "string" &&
    typeof value.smtpPort === "number" &&
    Array.isArray(value.sent)
  );
}
