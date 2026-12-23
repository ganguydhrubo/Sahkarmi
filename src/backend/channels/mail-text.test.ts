// @vitest-environment node
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import type { IncomingMail } from "./email-channel";

/** One stranger's mail and one from another stranger, in a made-up mailbox. */
const mails = [
  { uid: 11, from: "orders@shop.example", subject: "Order 5" },
  { uid: 12, from: "news@ads.example", subject: "Sale" },
];
const downloaded: string[] = [];
vi.mock("imapflow", () => ({
  ImapFlow: class extends EventEmitter {
    mailbox = { uidValidity: 1, uidNext: 13 };
    connect = async () => undefined;
    mailboxOpen = async () => undefined;
    logout = async () => undefined;
    close = () => undefined;
    async *fetch() {
      for (const mail of mails) {
        yield {
          uid: mail.uid,
          envelope: { from: [{ address: mail.from }], subject: mail.subject, messageId: "<m>" },
          bodyStructure: { type: "text/plain", part: "1" },
        };
      }
    }
    download = async (uid: string) => {
      downloaded.push(uid);
      return { content: Readable.from([Buffer.from("2 boxes")]) };
    };
  },
}));
const { imapSmtpTransport } = await import("./imap-smtp");

describe("a mail that starts a workflow", () => {
  it("comes with its text; every other stranger's mail stays unopened", async () => {
    const got: IncomingMail[] = [];
    const transport = imapSmtpTransport({
      address: "me@home.example",
      user: "me",
      password: "x",
      imapHost: "h",
      imapPort: 993,
      smtpHost: "h",
      smtpPort: 465,
    });
    await transport.open({
      afterUid: 10,
      uidValidity: 1,
      onMail: async (mail) => void got.push(mail),
      wanted: (mail) => mail.from.includes("shop.example"),
      onClose: () => undefined,
    });
    await transport.close();
    expect(got.map((mail) => mail.text)).toEqual(["2 boxes", ""]);
    expect(downloaded).toEqual(["11"]);
  });
});
