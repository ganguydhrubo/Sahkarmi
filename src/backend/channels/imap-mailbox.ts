import { ImapFlow } from "imapflow";
import MailComposer from "nodemailer/lib/mail-composer";
import type { MailServerSettings } from "./email-channel";
import { headerValues, plainPart, readText } from "./imap-smtp";
import { draftId, type FoundMail, type Mailbox, type OpenedMail } from "./mail-desk";

/**
 * The owner's mailbox for the desk. Each request opens its own connection and closes it, so the
 * waiting one for new mail is never held up. Reading marks nothing as read.
 */
const MAX_TEXT = 20_000;

interface Part {
  type?: string;
  part?: string;
  disposition?: string;
  dispositionParameters?: { filename?: string };
  parameters?: { name?: string };
  childNodes?: Part[];
}

const every = (node: Part | undefined): Part[] =>
  node ? [node, ...(node.childNodes ?? []).flatMap(every)] : [];

/** The words of a mail that has only a web-page body. */
export function htmlWords(html: string): string {
  return html
    .replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<\/t[dh]\b[^>]*>/gi, "\t")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d{1,7});/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&amp;/gi, "&")
    .replace(/[ \u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\s*\n\s*\n\s*/g, "\n\n")
    .trim();
}

/** The readable words of one message: its plain part, else its web-page part. */
export async function mailWords(
  client: ImapFlow,
  uid: number,
  structure: unknown,
): Promise<string> {
  const root = structure as Part | undefined;
  const plain = plainPart(root);
  const html = plain
    ? null
    : every(root).find((part) => part.type === "text/html" && part.disposition !== "attachment");
  const part = plain ?? (html ? (html.part ?? "1") : null);
  if (!part) return "";
  const download = await client.download(String(uid), part, { uid: true });
  const words = download.content ? await readText(download.content) : "";
  return html ? htmlWords(words) : words;
}

/** "INBOX/Work:841": the folder and the number of the mail in it. */
const idOf = (folder: string, uid: number) => `${encodeURIComponent(folder)}:${uid}`;
const readId = (id: string): { folder: string; uid: number } | null => {
  const match = /^(.+):(\d{1,10})$/.exec(id);
  if (!match) return null;
  try {
    return { folder: decodeURIComponent(match[1]), uid: Number(match[2]) };
  } catch {
    return null;
  }
};

export function imapMailbox(settings: MailServerSettings): Mailbox {
  const using = async <T>(work: (client: ImapFlow) => Promise<T>): Promise<T> => {
    const client = new ImapFlow({
      host: settings.imapHost,
      port: settings.imapPort,
      secure: settings.imapPort === 993,
      auth: { user: settings.user, pass: settings.password },
      logger: false,
      emitLogs: false,
    });
    client.on("error", () => undefined);
    await client.connect();
    try {
      return await work(client);
    } finally {
      await client.logout().catch(() => client.close());
    }
  };
  const person = (list: Array<{ name?: string; address?: string }> | undefined) =>
    (list ?? [])
      .map((one) => (one.name ? `${one.name} <${one.address ?? ""}>` : (one.address ?? "")))
      .join(", ");

  return {
    search: (query) =>
      using(async (client) => {
        const folder = query.folder || "INBOX";
        await client.mailboxOpen(folder, { readOnly: true });
        const criteria = {
          ...(query.from ? { from: query.from } : {}),
          ...(query.subject ? { subject: query.subject } : {}),
          ...(query.text ? { body: query.text } : {}),
          ...(query.unread ? { seen: false } : {}),
          ...(query.sinceDays
            ? { since: new Date(Date.now() - query.sinceDays * 86_400_000) }
            : {}),
        };
        const uids = await client.search(Object.keys(criteria).length ? criteria : { all: true }, {
          uid: true,
        });
        const newest = (uids || []).slice(-query.limit);
        if (!newest.length) return [];
        const found: FoundMail[] = [];
        for await (const message of client.fetch(
          newest.join(","),
          { uid: true, envelope: true, flags: true },
          { uid: true },
        )) {
          found.push({
            id: idOf(folder, message.uid),
            from: person(message.envelope?.from),
            subject: message.envelope?.subject ?? "",
            date: message.envelope?.date ? new Date(message.envelope.date).toISOString() : "",
            unread: !message.flags?.has("\\Seen"),
          });
        }
        return found.reverse();
      }),
    read: (id) =>
      using(async (client): Promise<OpenedMail | null> => {
        const place = readId(id);
        if (!place) return null;
        await client.mailboxOpen(place.folder, { readOnly: true });
        const message = await client.fetchOne(
          String(place.uid),
          { uid: true, envelope: true, flags: true, bodyStructure: true, headers: ["references"] },
          { uid: true },
        );
        if (!message) return null;
        const words = await mailWords(client, place.uid, message.bodyStructure);
        return {
          id,
          from: person(message.envelope?.from),
          to: person(message.envelope?.to),
          subject: message.envelope?.subject ?? "",
          date: message.envelope?.date ? new Date(message.envelope.date).toISOString() : "",
          unread: !message.flags?.has("\\Seen"),
          text: words.slice(0, MAX_TEXT),
          cut: words.length > MAX_TEXT,
          attachments: every(message.bodyStructure as Part | undefined)
            .filter((part) => part.disposition === "attachment")
            .map((part) => part.dispositionParameters?.filename ?? part.parameters?.name ?? "file"),
          messageId: (message.envelope?.messageId ?? "").replace(/^<|>$/g, "") || null,
          references: headerValues(message.headers, "references")
            .join(" ")
            .split(/\s+/)
            .map((one) => one.replace(/^<|>$/g, ""))
            .filter(Boolean),
        };
      }),
    folders: () =>
      using(async (client) =>
        (await client.list()).filter((box) => !box.flags.has("\\Noselect")).map((box) => box.path),
      ),
    move: (ids, folder) =>
      using(async (client) => {
        const groups = new Map<string, number[]>();
        for (const place of ids.map(readId)) {
          if (place) groups.set(place.folder, [...(groups.get(place.folder) ?? []), place.uid]);
        }
        let moved = 0;
        for (const [from, uids] of groups) {
          if (from === folder) continue;
          await client.mailboxOpen(from);
          const result = await client.messageMove(uids.join(","), folder, { uid: true });
          if (result) moved += result.uidMap?.size ?? uids.length;
        }
        return moved;
      }),
    wasSent: (messageId) =>
      using(async (client) => {
        const sent = (await client.list()).find((box) => box.specialUse === "\\Sent");
        if (!sent) return false;
        await client.mailboxOpen(sent.path, { readOnly: true });
        const found = await client.search({ header: { "message-id": messageId } }, { uid: true });
        return Boolean(found && found.length > 0);
      }),
    draft: (mail) =>
      using(async (client) => {
        const drafts = (await client.list()).find((box) => box.specialUse === "\\Drafts");
        if (!drafts) throw new Error("This mailbox has no Drafts folder.");
        const raw = await new MailComposer({
          from: settings.address,
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          messageId: `<${draftId()}>`,
          ...(mail.inReplyTo ? { inReplyTo: `<${mail.inReplyTo}>` } : {}),
          ...(mail.references?.length
            ? { references: mail.references.map((one) => `<${one}>`).join(" ") }
            : {}),
        })
          .compile()
          .build();
        await client.append(drafts.path, raw, ["\\Draft", "\\Seen"]);
      }),
  };
}
