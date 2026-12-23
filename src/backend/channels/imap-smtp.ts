import { ImapFlow } from "imapflow";
import { createTransport } from "nodemailer";
import type {
  IncomingMail,
  MailServerSettings,
  MailTransport,
  MailTransportFactory,
  OutgoingMail,
} from "./email-channel";
import { mailId } from "./email-channel";
import { mailWords } from "./imap-mailbox";

/** How often the inbox is looked at even without an IDLE notice. */
const POLL_MS = 60_000;

/** What one fetched message carries (the fields asked for in fetchNew). */
interface FetchedMessage {
  uid: number;
  envelope?: {
    messageId?: string;
    inReplyTo?: string;
    subject?: string;
    from?: Array<{ name?: string; address?: string }>;
  };
  headers?: Buffer;
  bodyStructure?: unknown;
}

/**
 * The real mail connection: imapflow (MIT) waits on the inbox with IMAP IDLE, nodemailer
 * (MIT-0) sends. Both talk only to the owner's own mail server, over TLS, with the owner's own
 * app password. Here only the owner's replies to Sahkarmi are downloaded, and mails that start a
 * workflow the owner switched on; of others only the headers are read. Nothing is marked read.
 */

const MAX_BODY_BYTES = 256 * 1024;
const MARK = "X-Sahkarmi";

interface BodyNode {
  type?: string;
  part?: string;
  disposition?: string;
  childNodes?: BodyNode[];
}

/** The first text/plain part that is not an attachment; "1" for a plain single-part mail. */
export function plainPart(node: BodyNode | undefined): string | null {
  if (!node) return null;
  if (node.childNodes?.length) {
    for (const child of node.childNodes) {
      const found = plainPart(child);
      if (found) return found;
    }
    return null;
  }
  if (node.type === "text/plain" && node.disposition !== "attachment") return node.part ?? "1";
  return null;
}

/** Raw header lines → the values of one header (folded lines joined). */
export function headerValues(raw: Buffer | string | undefined, name: string): string[] {
  const text = (Buffer.isBuffer(raw) ? raw.toString("utf8") : (raw ?? "")).replace(
    /\r?\n[ \t]+/g,
    " ",
  );
  const prefix = `${name.toLowerCase()}:`;
  return text
    .split(/\r?\n/)
    .filter((line) => line.toLowerCase().startsWith(prefix))
    .map((line) => line.slice(prefix.length).trim());
}

export async function readText(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > MAX_BODY_BYTES) break;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export const imapSmtpTransport: MailTransportFactory = (settings) => new ImapSmtp(settings);

class ImapSmtp implements MailTransport {
  readonly #settings: MailServerSettings;
  #client: ImapFlow | null = null;
  #closed = false;
  #poll: NodeJS.Timeout | null = null;

  constructor(settings: MailServerSettings) {
    this.#settings = settings;
  }

  async open(input: Parameters<MailTransport["open"]>[0]) {
    const client = new ImapFlow({
      host: this.#settings.imapHost,
      port: this.#settings.imapPort,
      secure: this.#settings.imapPort === 993,
      auth: { user: this.#settings.user, pass: this.#settings.password },
      // Its own logging would print server lines; Sahkarmi logs only plain outcomes.
      logger: false,
      emitLogs: false,
    });
    this.#client = client;
    client.on("error", () => undefined);
    client.on("close", () => {
      if (!this.#closed) input.onClose(new Error("connection closed"));
    });
    await client.connect();
    await client.mailboxOpen("INBOX", { readOnly: true });
    const mailbox = client.mailbox;
    const uidValidity = Number(mailbox && typeof mailbox === "object" ? mailbox.uidValidity : 0);
    const uidNext = mailbox && typeof mailbox === "object" ? mailbox.uidNext : 1;
    // A first run, or a mailbox the server renumbered, starts from now: old mail is not read.
    let last =
      input.afterUid !== null && input.uidValidity === uidValidity ? input.afterUid : uidNext - 1;

    let busy = Promise.resolve();
    const fetchNew = () => {
      busy = busy
        .then(async () => {
          // The whole list first, then the bodies: imapflow runs one command at a time, so a
          // download inside the fetch loop waits for the loop that waits for it, for ever.
          const fresh: FetchedMessage[] = [];
          for await (const message of client.fetch(
            `${last + 1}:*`,
            {
              uid: true,
              envelope: true,
              bodyStructure: true,
              headers: ["authentication-results", "references", MARK.toLowerCase()],
            },
            { uid: true },
          )) {
            if (message.uid > last) fresh.push(message as FetchedMessage);
          }
          for (const message of fresh) {
            last = message.uid;
            await input.onMail(await this.#toMail(client, message, input.wanted));
          }
        })
        .catch((error) =>
          input.onError?.(error instanceof Error ? error : new Error(String(error))),
        );
      return busy;
    };
    // New mail while IDLE (imapflow idles by itself between commands).
    client.on("exists", () => void fetchNew());
    // Some servers (and some networks) never send the IDLE notice: look once a minute as well.
    this.#poll = setInterval(() => void fetchNew(), POLL_MS);
    this.#poll.unref?.();
    // Mail that came while Sahkarmi was closed or offline.
    await fetchNew();
    return { uidValidity, lastUid: last };
  }

  async #toMail(
    client: ImapFlow,
    message: FetchedMessage,
    wanted?: (mail: { from: string; subject: string }) => boolean,
  ): Promise<IncomingMail> {
    const from = message.envelope?.from?.[0]?.address ?? null;
    const base = {
      uid: message.uid,
      messageId: stripBrackets(message.envelope?.messageId),
      from,
      subject: message.envelope?.subject ?? "",
      inReplyTo: message.envelope?.inReplyTo ?? null,
      references: headerValues(message.headers, "references").join(" ") || null,
      authenticationResults: headerValues(message.headers, "authentication-results"),
      sentBySahkarmi: headerValues(message.headers, MARK).length > 0,
    };
    // The owner's own mail, or one that starts a workflow the owner switched on. For anyone else
    // the body is not downloaded.
    const owner = this.#settings.address.toLowerCase();
    if (base.sentBySahkarmi) return { ...base, text: "" };
    if (from?.toLowerCase() !== owner) {
      if (!wanted?.({ from: from ?? "", subject: base.subject })) return { ...base, text: "" };
      return { ...base, text: await mailWords(client, message.uid, message.bodyStructure) };
    }
    const part = plainPart(message.bodyStructure as BodyNode | undefined);
    if (!part) return { ...base, text: "" };
    const download = await client.download(String(message.uid), part, { uid: true });
    return { ...base, text: download.content ? await readText(download.content) : "" };
  }

  async send(mail: OutgoingMail): Promise<string> {
    const transport = createTransport({
      host: this.#settings.smtpHost,
      port: this.#settings.smtpPort,
      secure: this.#settings.smtpPort === 465,
      requireTLS: this.#settings.smtpPort !== 465,
      auth: { user: this.#settings.user, pass: this.#settings.password },
    });
    try {
      const sent = await transport.sendMail({
        from: this.#settings.address,
        to: mail.to,
        subject: mail.subject,
        text: mail.text,
        headers: { [MARK]: "1" },
        ...(mail.id ? { messageId: `<${mailId(mail.id, this.#settings.address)}>` } : {}),
        ...(mail.inReplyTo ? { inReplyTo: `<${mail.inReplyTo}>` } : {}),
        ...(mail.references?.length
          ? { references: mail.references.map((id) => `<${id}>`).join(" ") }
          : {}),
      });
      const id = stripBrackets(sent.messageId);
      if (!id) throw new Error("The mail server did not confirm the mail.");
      return id;
    } finally {
      transport.close();
    }
  }

  async close(): Promise<void> {
    this.#closed = true;
    if (this.#poll) clearInterval(this.#poll);
    this.#poll = null;
    const client = this.#client;
    this.#client = null;
    await client?.logout().catch(() => client.close());
  }
}

function stripBrackets(id: string | null | undefined): string | null {
  const text = (id ?? "").trim().replace(/^<|>$/g, "");
  return text || null;
}
