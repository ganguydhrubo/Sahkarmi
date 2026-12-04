import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  saveWithoutOverwrite,
  telegramAttachment,
  telegramFileNote,
  telegramHtml,
  withReplyQuote,
} from "./telegram-bridge";

describe("Telegram formatting", () => {
  it("turns a coworker's Markdown into safe Telegram HTML", () => {
    expect(telegramHtml("## Report\n**Total:** 5 < 7 & `x<y`\n- one\n- two")).toBe(
      "<b>Report</b>\n<b>Total:</b> 5 &lt; 7 &amp; <code>x&lt;y</code>\n• one\n• two",
    );
    expect(telegramHtml("See [GST](https://gst.gov.in/a?b=1)")).toBe(
      'See <a href="https://gst.gov.in/a?b=1">GST</a>',
    );
    expect(telegramHtml("Run:\n```bash\necho **hi** <b>\n```\nDone")).toBe(
      "Run:\n<pre>echo **hi** &lt;b&gt;</pre>\nDone",
    );
    // A link that is not http(s) stays plain text.
    expect(telegramHtml("[x](javascript:alert(1))")).toBe("[x](javascript:alert(1))");
  });
});

describe("Telegram messages to the coworker", () => {
  it("quotes the message the owner replied to", () => {
    expect(withReplyQuote("Send it", "Invoice ready\nTotal 500")).toBe(
      "> Invoice ready\n> Total 500\n\nSend it",
    );
    expect(withReplyQuote("Hi", undefined)).toBe("Hi");
  });

  it("finds the photo, file or voice note and describes it", () => {
    const chat = { id: 1, type: "private" };
    expect(
      telegramAttachment({
        chat,
        photo: [
          { file_id: "small", file_size: 10 },
          { file_id: "big", file_size: 900 },
        ],
      }),
    ).toMatchObject({ id: "big", kind: "photo", extension: ".jpg" });
    expect(
      telegramAttachment({ chat, document: { file_id: "d", file_name: "bill.pdf" } }),
    ).toMatchObject({ id: "d", kind: "file", name: "bill.pdf" });
    expect(telegramAttachment({ chat, voice: { file_id: "v" } })).toMatchObject({
      kind: "voice note",
    });
    expect(telegramAttachment({ chat, text: "hi" })).toBeNull();
    expect(telegramFileNote("photo", "C:\\x.jpg", "Add this bill")).toBe(
      "[The owner sent a photo from Telegram. It is saved at: C:\\x.jpg]\n\nAdd this bill",
    );
  });
});

describe("Telegram received files", () => {
  it("keeps every photo of an album that arrives in the same second", async () => {
    const folder = await mkdtemp(join(tmpdir(), "sahkarmi-telegram-files-"));
    try {
      const first = await saveWithoutOverwrite(
        folder,
        "2026-12-03T10-00-00-photo",
        ".jpg",
        Buffer.from("a"),
      );
      const second = await saveWithoutOverwrite(
        folder,
        "2026-12-03T10-00-00-photo",
        ".jpg",
        Buffer.from("b"),
      );
      expect(basename(first ?? "")).toBe("2026-12-03T10-00-00-photo.jpg");
      expect(basename(second ?? "")).toBe("2026-12-03T10-00-00-photo-2.jpg");
      expect(await readFile(first ?? "", "utf8")).toBe("a");
      expect(await readFile(second ?? "", "utf8")).toBe("b");
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
