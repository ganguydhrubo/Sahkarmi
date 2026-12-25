// @vitest-environment node

import { createHash } from "node:crypto";
import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  truncate,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MailboxStore } from "./mailbox-store";

let root: string;
let userData: string;
let shared: string;
let store: MailboxStore;

const statePath = () => join(userData, "mailbox.json");
const transfers = () => join(shared, "Transfers");
const drafts = () => join(userData, "attachment-drafts");
const readState = async () => JSON.parse(await readFile(statePath(), "utf8"));
const reopen = async () => {
  const next = new MailboxStore(userData, shared);
  await next.initialize();
  return next;
};
const userSend = (recipientBotIds: string[], text: string, extra: Record<string, unknown> = {}) =>
  store.enqueue({ sender: { kind: "user" }, recipientBotIds, text, ...extra });
const botSend = (
  botId: string,
  recipientBotIds: string[],
  text: string,
  extra: Record<string, unknown> = {},
) => store.enqueue({ sender: { kind: "bot", botId }, recipientBotIds, text, ...extra });

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-mailbox-"));
  userData = join(root, "user-data");
  shared = join(root, "Shared");
  store = new MailboxStore(userData, shared);
  await store.initialize();
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("MailboxStore on disk", () => {
  it("creates its folders and writes nothing until something changes", async () => {
    expect((await stat(drafts())).isDirectory()).toBe(true);
    expect((await stat(transfers())).isDirectory()).toBe(true);
    await expect(access(statePath())).rejects.toThrow();
    expect(store.listQueue("chief")).toEqual({ botId: "chief", paused: false, deliveries: [] });
    expect(store.conversationMessages("chief")).toEqual([]);
  });

  it("writes mailbox.json as one compact JSON line, atomically, owner-only", async () => {
    await Promise.all([
      userSend(["chief"], "one"),
      userSend(["chief"], "two"),
      userSend(["sales"], "three"),
    ]);
    const raw = await readFile(statePath(), "utf8");
    expect(raw.endsWith("\n")).toBe(true);
    expect(raw.slice(0, -1).includes("\n")).toBe(false);
    expect(raw).toBe(`${JSON.stringify(JSON.parse(raw))}\n`);
    const saved = JSON.parse(raw);
    expect(Object.keys(saved).sort()).toEqual(
      [
        "deliveries",
        "drafts",
        "idempotency",
        "messages",
        "pausedBotIds",
        "reactions",
        "version",
      ].sort(),
    );
    expect(saved.version).toBe(1);
    expect(saved.messages.map((item: { text: string }) => item.text).sort()).toEqual([
      "one",
      "three",
      "two",
    ]);
    expect((await readdir(userData)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
    if (process.platform !== "win32") {
      expect((await stat(statePath())).mode & 0o777).toBe(0o600);
    }
  });

  it("loads a mailbox in the original format unchanged and serves every part of it", async () => {
    const now = new Date().toISOString();
    const fileDir = join(transfers(), "m-user");
    await mkdir(fileDir, { recursive: true });
    await writeFile(join(fileDir, "notes.txt"), "hello");
    const fixture = {
      version: 1,
      messages: [
        {
          id: "m-user",
          sender: { kind: "user" },
          text: "Read the notes",
          attachments: [
            {
              id: "att-1",
              name: "notes.txt",
              size: 5,
              kind: "file",
              mimeType: "text/plain",
              previewKind: "text",
              previewUrl: "legacy-attachment://file/att-1",
              path: join(fileDir, "notes.txt"),
              sha256: createHash("sha256").update("hello").digest("hex"),
            },
          ],
          replyToMessageId: null,
          createdAt: now,
        },
        {
          id: "m-bot",
          sender: { kind: "bot", botId: "chief" },
          origin: "team-run",
          hops: 2,
          text: "Please draft the reply",
          attachments: [],
          replyToMessageId: "m-user",
          createdAt: now,
        },
      ],
      deliveries: [
        {
          id: "d-user",
          messageId: "m-user",
          recipientBotId: "chief",
          status: "completed",
          turnId: "turn-1",
          error: null,
          createdAt: now,
        },
        {
          id: "d-bot-1",
          messageId: "m-bot",
          recipientBotId: "sales",
          status: "queued",
          turnId: null,
          error: null,
          createdAt: now,
        },
        {
          id: "d-bot-2",
          messageId: "m-bot",
          recipientBotId: "support",
          status: "failed",
          turnId: "turn-2",
          error: "Model offline",
          createdAt: now,
          retried: true,
          retriedAs: "d-bot-3",
        },
        {
          id: "d-bot-3",
          messageId: "m-bot",
          recipientBotId: "support",
          status: "queued",
          turnId: null,
          error: null,
          createdAt: now,
          offerRerun: true,
        },
      ],
      drafts: [],
      pausedBotIds: ["support"],
      idempotency: { "thread-c:turn-1:call-9": "m-bot" },
      reactions: [{ botId: "chief", messageId: "d-user", emoji: "👍", updatedAt: now }],
    };
    await writeFile(statePath(), JSON.stringify(fixture));
    const before = await readFile(statePath(), "utf8");

    const loaded = await reopen();
    await expect(readFile(statePath(), "utf8")).resolves.toBe(before);

    expect(loaded.reactionFor("chief", "d-user")).toBe("👍");
    expect([...loaded.reactionsFor("chief")]).toEqual([["d-user", "👍"]]);
    expect(loaded.senderBotIdsForRecipient("sales")).toEqual(["chief"]);
    expect(loaded.listQueue("support").paused).toBe(true);
    expect(loaded.nextQueued("support")).toBeNull();
    expect(loaded.nextQueued("sales")?.delivery).toMatchObject({
      id: "d-bot-1",
      origin: "team-run",
      hops: 2,
      text: "Please draft the reply",
      replyToMessageId: "m-user",
      sender: { kind: "bot", botId: "chief" },
      position: 1,
    });
    expect(loaded.getDelivery("d-bot-2")?.retried).toBe(true);
    expect(loaded.getDelivery("d-bot-2")?.delivery.retriedAs).toBe("d-bot-3");
    expect(loaded.getDelivery("d-bot-3")?.delivery.offerRerun).toBe(true);
    expect(loaded.getDelivery("d-bot-1")?.retried).toBe(false);
    expect(loaded.findDeliveryByTurn("turn-1")?.delivery.id).toBe("d-user");
    expect(loaded.chainOriginBotId("m-bot")).toBeNull();
    expect(loaded.hasReplyFrom("chief", "m-user")).toBe(true);
    expect(loaded.hasBotMessageFromTurnTo("chief", "turn-1", "sales")).toBe(true);
    expect(loaded.hasBotMessageFromTurnTo("chief", "turn-1", "nobody")).toBe(false);

    const chief = loaded.conversationMessages("chief");
    expect(chief.map((item) => item.id)).toEqual(["d-user", "outbox-m-bot"]);
    expect(chief[0].attachments).toEqual([
      {
        id: "att-1",
        name: "notes.txt",
        size: 5,
        kind: "file",
        mimeType: "text/plain",
        previewKind: "text",
        previewUrl: "legacy-attachment://file/att-1",
      },
    ]);
    expect(chief[1]).toMatchObject({ turnId: "turn-1", author: "system" });
    // The failed copy that was sent again stays out of the chat.
    expect(loaded.conversationMessages("support").map((item) => item.id)).toEqual(["d-bot-3"]);

    await expect(loaded.resolveAttachment("att-1")).resolves.toEqual({
      path: await realpath(join(fileDir, "notes.txt")),
      mimeType: "text/plain",
    });
    expect(await loaded.listExportAttachments()).toEqual([
      {
        sourcePath: await realpath(join(fileDir, "notes.txt")),
        relativePath: join("attachments", "1-m-user", "att-1-notes.txt"),
      },
    ]);
  });

  it("accepts a byte-order mark and starts empty when the file is missing", async () => {
    await userSend(["chief"], "kept");
    const raw = await readFile(statePath(), "utf8");
    await writeFile(statePath(), `﻿${raw}`);
    expect((await reopen()).listQueue("chief").deliveries).toHaveLength(1);
    await rm(statePath());
    expect((await reopen()).listQueue("chief").deliveries).toEqual([]);
  });

  const broken: Array<[string, unknown]> = [
    [
      "a newer version",
      {
        version: 2,
        messages: [],
        deliveries: [],
        drafts: [],
        pausedBotIds: [],
        idempotency: {},
        reactions: [],
      },
    ],
    [
      "a missing list",
      { version: 1, messages: [], deliveries: [], drafts: [], pausedBotIds: [], idempotency: {} },
    ],
    [
      "a message without a sender",
      {
        version: 1,
        messages: [{ id: "m", text: "x", attachments: [], replyToMessageId: null, createdAt: "t" }],
        deliveries: [],
        drafts: [],
        pausedBotIds: [],
        idempotency: {},
        reactions: [],
      },
    ],
    [
      "an unknown delivery status",
      {
        version: 1,
        messages: [],
        deliveries: [
          {
            id: "d",
            messageId: "m",
            recipientBotId: "b",
            status: "lost",
            turnId: null,
            error: null,
            createdAt: "t",
          },
        ],
        drafts: [],
        pausedBotIds: [],
        idempotency: {},
        reactions: [],
      },
    ],
    [
      "an unknown reaction",
      {
        version: 1,
        messages: [],
        deliveries: [],
        drafts: [],
        pausedBotIds: [],
        idempotency: {},
        reactions: [{ botId: "b", messageId: "m", emoji: "x", updatedAt: "t" }],
      },
    ],
  ];
  for (const [label, value] of broken) {
    it(`refuses to load or overwrite a mailbox with ${label}`, async () => {
      const text = `${JSON.stringify(value)}\n`;
      await writeFile(statePath(), text);
      await expect(new MailboxStore(userData, shared).initialize()).rejects.toThrow(
        "Mailbox state is corrupt or from a newer Sahkarmi version; refusing to overwrite it.",
      );
      await expect(readFile(statePath(), "utf8")).resolves.toBe(text);
    });
  }

  it("fails on unreadable JSON without touching the file", async () => {
    await writeFile(statePath(), "{oops");
    await expect(new MailboxStore(userData, shared).initialize()).rejects.toThrow();
    await expect(readFile(statePath(), "utf8")).resolves.toBe("{oops");
  });

  it("drops drafts left by an earlier session and empties the drafts folder", async () => {
    const source = join(root, "left.txt");
    await writeFile(source, "left");
    const [draft] = await store.prepareAttachments([source]);
    await writeFile(join(drafts(), "stray.bin"), "x");
    const next = await reopen();
    expect((await readState()).drafts).toEqual([]);
    expect(await readdir(drafts())).toEqual([]);
    await expect(next.resolveAttachment(draft.id)).resolves.toBeNull();
  });
});

describe("MailboxStore attachments", () => {
  it("hands a large file over by its own place, without a copy and without a limit", async () => {
    const video = join(root, "long-video.mp4");
    await writeFile(video, "");
    // Above the total limit, by its length only.
    await truncate(video, 260 * 1024 * 1024);
    const small = join(root, "note.txt");
    await writeFile(small, "note");
    const prepared = await store.prepareAttachments([video, small]);
    expect(prepared.map((draft) => draft.size)).toEqual([260 * 1024 * 1024, 4]);
    expect(await readdir(join(drafts(), prepared[0].id))).toEqual([]);
    expect(await store.resolveAttachment(prepared[0].id)).toMatchObject({
      path: await realpath(video),
      alone: true,
    });

    const receipt = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["asha"],
      text: "Post this",
      draftIds: prepared.map((draft) => draft.id),
    });
    const context = store.nextQueued("asha");
    expect(context?.managedAttachments[0]).toMatchObject({
      name: "long-video.mp4",
      path: await realpath(video),
    });
    const kept = await readdir(join(transfers(), receipt.messageId));
    expect(kept).toEqual(["note.txt"]);
    // Known after a restart; the owner's own file is never removed with the chat.
    const next = await reopen();
    const id = context?.managedAttachments[0]?.id ?? "";
    expect((await next.resolveAttachment(id))?.path).toBe(await realpath(video));
    await rm(video);
    expect(await next.resolveAttachment(id)).toBeNull();
  });

  it("copies chosen files into a draft folder with derived metadata", async () => {
    const png = join(root, "photo.PNG");
    const pdf = join(root, "brief.pdf");
    const zip = join(root, "bundle.zip");
    await writeFile(png, "png-bytes");
    await writeFile(pdf, "%PDF");
    await writeFile(zip, "zip");
    const prepared = await store.prepareAttachments([png, pdf, zip]);
    expect(prepared.map(({ id: _id, previewUrl: _url, ...rest }) => rest)).toEqual([
      { name: "photo.PNG", size: 9, kind: "image", mimeType: "image/png", previewKind: "image" },
      { name: "brief.pdf", size: 4, kind: "file", mimeType: "application/pdf", previewKind: "pdf" },
      {
        name: "bundle.zip",
        size: 3,
        kind: "file",
        mimeType: "application/octet-stream",
        previewKind: "none",
      },
    ]);
    for (const item of prepared) {
      expect(item.previewUrl).toBe(`sahkarmi-attachment://file/${item.id}`);
    }
    const saved = (await readState()).drafts;
    expect(saved[0]).toMatchObject({
      id: prepared[0].id,
      path: join(drafts(), prepared[0].id, "photo.PNG"),
      sha256: createHash("sha256").update("png-bytes").digest("hex"),
      createdAt: expect.any(String),
    });
    await expect(readFile(saved[0].path, "utf8")).resolves.toBe("png-bytes");
    expect(await store.prepareAttachments([])).toEqual([]);
  });

  it("imports pasted bytes with a cleaned name and the given or inferred type", async () => {
    const prepared = await store.prepareImportedAttachments(
      [],
      [
        { name: "", mimeType: "image/png", bytes: new Uint8Array([1, 2]) },
        { name: "..notes.md", mimeType: "", bytes: new Uint8Array([3]) },
        { name: "x*y?.bin", mimeType: "application/json", bytes: new Uint8Array([4]) },
        { name: "...", mimeType: "", bytes: new Uint8Array([5]) },
        { name: "shot.JPEG", mimeType: " ", bytes: new Uint8Array([6]) },
      ],
    );
    expect(prepared.map((item) => [item.name, item.mimeType, item.previewKind, item.kind])).toEqual(
      [
        ["pasted-image.png", "image/png", "image", "image"],
        ["notes.md", "text/plain", "text", "file"],
        ["x-y-.bin", "application/json", "text", "file"],
        ["attachment", "application/octet-stream", "none", "file"],
        ["shot.JPEG", "image/jpeg", "image", "image"],
      ],
    );
    const saved = (await readState()).drafts;
    expect(saved[0].sha256).toBe(
      createHash("sha256")
        .update(new Uint8Array([1, 2]))
        .digest("hex"),
    );
    await expect(store.resolveAttachment(prepared[0].id)).resolves.toMatchObject({
      mimeType: "image/png",
    });
  });

  it("keeps a Hands-on capture's origin from draft to sent message, and drops a bad one", async () => {
    const origin = {
      kind: "screen-image" as const,
      captureId: "cap-1",
      capturedAt: "2026-12-18T10:00:00.000Z",
    };
    const [picture, plain, bad] = await store.prepareImportedAttachments(
      [],
      [
        { name: "screen-1.jpg", mimeType: "image/jpeg", bytes: new Uint8Array([1]), origin },
        { name: "screen-2.jpg", mimeType: "image/jpeg", bytes: new Uint8Array([2]) },
        {
          name: "x.jpg",
          mimeType: "image/jpeg",
          bytes: new Uint8Array([3]),
          origin: { kind: "made-up", captureId: "", capturedAt: 1 } as never,
        },
      ],
    );
    expect(picture.origin).toEqual(origin);
    expect(plain.origin).toBeUndefined();
    expect(bad.origin).toBeUndefined();
    const sent = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["chief"],
      text: "What app is open?",
      draftIds: [picture.id, plain.id],
    });
    const context = store.getDelivery(sent.deliveries[0].id);
    expect(context?.managedAttachments.map((item) => item.origin)).toEqual([origin, undefined]);
    expect(context?.delivery.attachments.map((item) => item.origin)).toEqual([origin, undefined]);
    // Saved state still reads back (and older builds ignore the extra field).
    const saved = (await readState()).messages.at(-1);
    expect(saved.attachments[0].origin).toEqual(origin);
  });

  it("limits the count and file kind, and leaves nothing behind on failure", async () => {
    const files = await Promise.all(
      Array.from({ length: 11 }, async (_, index) => {
        const path = join(root, `f${index}.txt`);
        await writeFile(path, "x");
        return path;
      }),
    );
    await expect(store.prepareAttachments(files)).rejects.toThrow("Choose at most 10 files.");
    const folder = join(root, "folder");
    await mkdir(folder);
    await expect(store.prepareAttachments([files[0], folder])).rejects.toThrow(
      "Only regular files can be attached: folder",
    );
    await expect(
      store.prepareImportedAttachments(
        [],
        [
          { name: "a.png", mimeType: "image/png", bytes: new Uint8Array([1]) },
          { name: "b.png", mimeType: "image/png", bytes: [1, 2] as unknown as Uint8Array },
        ],
      ),
    ).rejects.toThrow("Attachment data is invalid.");
    expect(await readdir(drafts())).toEqual([]);
    await expect(access(statePath())).rejects.toThrow();
  });

  it("discards a draft and its file", async () => {
    const source = join(root, "x.txt");
    await writeFile(source, "x");
    const [draft] = await store.prepareAttachments([source]);
    await store.discardDraft(draft.id);
    await store.discardDraft("unknown");
    expect((await readState()).drafts).toEqual([]);
    expect(await readdir(drafts())).toEqual([]);
    await expect(store.resolveAttachment(draft.id)).resolves.toBeNull();
  });

  it("moves drafts and extra files into Transfers/<messageId> with unique names", async () => {
    const a = join(root, "a", "report.csv");
    const b = join(root, "b", "report.csv");
    await mkdir(join(root, "a"));
    await mkdir(join(root, "b"));
    await writeFile(a, "first");
    await writeFile(b, "second");
    const [draft] = await store.prepareAttachments([a]);
    const receipt = await userSend(["chief"], "two reports", {
      draftIds: [draft.id],
      sourcePaths: [b],
    });
    const context = store.getDelivery(receipt.deliveries[0].id);
    expect(context?.managedAttachments.map((item) => [item.name, item.path])).toEqual([
      ["report.csv", join(transfers(), receipt.messageId, "report.csv")],
      ["report-2.csv", join(transfers(), receipt.messageId, "report-2.csv")],
    ]);
    await expect(
      readFile(join(transfers(), receipt.messageId, "report-2.csv"), "utf8"),
    ).resolves.toBe("second");
    await expect(access(join(drafts(), draft.id))).rejects.toThrow();
    expect((await readState()).drafts).toEqual([]);
    expect(await readdir(transfers())).toEqual([receipt.messageId]);
    const stored = (await readState()).messages[0].attachments[0];
    expect(stored.sha256).toBe(createHash("sha256").update("first").digest("hex"));
    await expect(store.resolveAttachment(stored.id)).resolves.toEqual({
      path: await realpath(join(transfers(), receipt.messageId, "report.csv")),
      mimeType: "text/plain",
    });
  });

  it("refuses to serve a stored attachment path outside its root", async () => {
    const outside = join(root, "secret.txt");
    await writeFile(outside, "secret");
    const inside = join(root, "inside.txt");
    await writeFile(inside, "ok");
    const receipt = await userSend(["chief"], "file", { sourcePaths: [inside] });
    const state = await readState();
    const attachmentId = state.messages[0].attachments[0].id;
    state.messages[0].attachments[0].path = outside;
    await writeFile(statePath(), JSON.stringify(state));
    const next = await reopen();
    await expect(next.resolveAttachment(attachmentId)).resolves.toBeNull();
    await expect(next.listExportAttachments()).resolves.toEqual([]);
    await rm(join(transfers(), receipt.messageId), { recursive: true });
    await expect(store.resolveAttachment(attachmentId)).resolves.toBeNull();
    await expect(store.resolveAttachment("nothing")).resolves.toBeNull();
  });

  it("lists every message's files for export under numbered folders", async () => {
    const file = join(root, "a b.txt");
    await writeFile(file, "x");
    await userSend(["chief"], "no file");
    const second = await userSend(["chief"], "file", { sourcePaths: [file] });
    const id = (await readState()).messages[1].attachments[0].id;
    expect(await store.listExportAttachments()).toEqual([
      {
        sourcePath: await realpath(join(transfers(), second.messageId, "a b.txt")),
        relativePath: join("attachments", `2-${second.messageId}`, `${id}-a b.txt`),
      },
    ]);
  });
});

describe("MailboxStore sending", () => {
  it("checks recipients, text, drafts and attachment count", async () => {
    await expect(userSend([], "x")).rejects.toThrow("At least one recipient is required.");
    await expect(
      userSend(
        Array.from({ length: 33 }, (_, index) => `b${index}`),
        "x",
      ),
    ).rejects.toThrow("A message can have at most 32 recipients.");
    await expect(userSend(["chief"], "x".repeat(100_001))).rejects.toThrow("Message is too long.");
    await expect(userSend(["chief"], "   ")).rejects.toThrow("Message cannot be empty.");
    await expect(userSend(["chief"], "x", { draftIds: ["gone"] })).rejects.toThrow(
      "Attachment draft no longer exists: gone",
    );
    const source = join(root, "one.txt");
    await writeFile(source, "1");
    const [draft] = await store.prepareAttachments([source]);
    await expect(userSend(["chief"], "x", { draftIds: [draft.id, draft.id] })).rejects.toThrow(
      "Duplicate attachment draft.",
    );
    await expect(
      userSend(["chief"], "x", { draftIds: [draft.id], sourcePaths: Array(10).fill(source) }),
    ).rejects.toThrow("Attach at most 10 files.");
    expect(store.listQueue("chief").deliveries).toEqual([]);
    // An attachment alone is a message.
    await expect(userSend(["chief"], "", { draftIds: [draft.id] })).resolves.toMatchObject({
      deliveries: [{ recipientBotId: "chief", status: "queued", position: 1 }],
    });
  });

  it("stores one message with one queued delivery per distinct recipient", async () => {
    await userSend(["chief"], "earlier");
    const receipt = await userSend(["chief", "sales", "chief"], "  Plan the week  ", {
      replyToMessageId: "m-0",
    });
    expect(receipt).toEqual({
      messageId: expect.any(String),
      deliveries: [
        { id: expect.any(String), recipientBotId: "chief", status: "queued", position: 2 },
        { id: expect.any(String), recipientBotId: "sales", status: "queued", position: 1 },
      ],
    });
    const state = await readState();
    const message = state.messages.find((item: { id: string }) => item.id === receipt.messageId);
    expect(message).toEqual({
      id: receipt.messageId,
      sender: { kind: "user" },
      text: "Plan the week",
      attachments: [],
      replyToMessageId: "m-0",
      createdAt: expect.any(String),
    });
    expect(
      state.deliveries.filter(
        (item: { messageId: string }) => item.messageId === receipt.messageId,
      ),
    ).toEqual(
      receipt.deliveries.map((item) => ({
        id: item.id,
        messageId: receipt.messageId,
        recipientBotId: item.recipientBotId,
        status: "queued",
        turnId: null,
        error: null,
        createdAt: message.createdAt,
      })),
    );
  });

  it("stores origin only when not the owner, and hops only when above zero", async () => {
    await userSend(["chief"], "owner", { origin: "owner", hops: 0 });
    await userSend(["chief"], "routine", { origin: "routine" });
    await botSend("sales", ["chief"], "relay", { hops: 3 });
    const messages = (await readState()).messages;
    expect(messages.map((item: Record<string, unknown>) => [item.origin, item.hops])).toEqual([
      [undefined, undefined],
      ["routine", undefined],
      [undefined, 3],
    ]);
    const queue = store.listQueue("chief").deliveries;
    expect(queue.map((item) => [item.origin, item.hops])).toEqual([
      [undefined, undefined],
      ["routine", undefined],
      [undefined, 3],
    ]);
  });

  it("returns the first receipt again for a repeated idempotency key", async () => {
    const first = await botSend("chief", ["sales"], "Prepare", {
      idempotencyKey: "th:turn-4:call",
    });
    await store.markStarting(first.deliveries[0].id);
    const again = await botSend("chief", ["sales"], "Different", {
      idempotencyKey: "th:turn-4:call",
    });
    expect(again).toEqual({
      messageId: first.messageId,
      deliveries: [{ ...first.deliveries[0], status: "starting", position: null }],
    });
    expect((await readState()).idempotency).toEqual({ "th:turn-4:call": first.messageId });
    const next = await reopen();
    await expect(
      next.enqueue({
        sender: { kind: "bot", botId: "chief" },
        recipientBotIds: ["sales"],
        text: "x",
        idempotencyKey: "th:turn-4:call",
      }),
    ).resolves.toMatchObject({ messageId: first.messageId });
    expect(next.hasBotMessageFromTurnTo("chief", "turn-4", "sales")).toBe(true);
  });
});

describe("MailboxStore queue", () => {
  it("numbers queued deliveries per coworker and hands them out first in, first out", async () => {
    const a = await userSend(["chief"], "a");
    const b = await userSend(["chief"], "b");
    await userSend(["sales"], "c");
    expect(store.listQueue("chief").deliveries.map((item) => [item.text, item.position])).toEqual([
      ["a", 1],
      ["b", 2],
    ]);
    const next = store.nextQueued("chief");
    expect(next?.delivery.id).toBe(a.deliveries[0].id);
    expect(next?.managedAttachments).toEqual([]);

    await store.markStarting(a.deliveries[0].id);
    expect(store.nextQueued("chief")).toBeNull();
    expect(store.startingDeliveryForBot("chief")?.delivery.id).toBe(a.deliveries[0].id);
    expect(store.listQueue("chief").deliveries.map((item) => item.position)).toEqual([null, 1]);
    await store.markRunning(a.deliveries[0].id, "turn-a");
    expect(store.startingDeliveryForBot("chief")).toBeNull();
    expect(store.nextQueued("chief")).toBeNull();
    expect(store.findDeliveryByTurn("turn-a")?.delivery.status).toBe("running");
    expect(store.unresolvedDeliveries().map((item) => item.delivery.id)).toEqual([
      a.deliveries[0].id,
    ]);
    await store.markTerminal(a.deliveries[0].id, "completed");
    expect(store.nextQueued("chief")?.delivery.id).toBe(b.deliveries[0].id);
    expect(store.unresolvedDeliveries()).toEqual([]);
  });

  it("changes status only from the allowed states", async () => {
    const sent = await userSend(["chief"], "x");
    const id = sent.deliveries[0].id;
    await store.markRunning(id, "turn-early");
    await store.markTerminal(id, "failed", "ignored");
    expect(store.getDelivery(id)?.delivery).toMatchObject({ status: "queued", turnId: null });
    await store.markStarting(id);
    await store.markStarting(id);
    await store.markRunning(id, "turn-1");
    expect(store.getDelivery(id)?.delivery).toMatchObject({ status: "running", turnId: "turn-1" });
    await store.markTerminal(id, "failed", "Network lost");
    await store.markRunning(id, "turn-2");
    await store.recoverAsInterrupted(id, "too late");
    expect(store.getDelivery(id)?.delivery).toMatchObject({
      status: "failed",
      error: "Network lost",
      turnId: "turn-1",
    });
    await expect(store.markStarting("missing")).rejects.toThrow("Unknown delivery: missing");
    await expect(store.markTerminal("missing", "completed")).rejects.toThrow(
      "Unknown delivery: missing",
    );
    expect(store.getDelivery("missing")).toBeNull();
    expect(store.findDeliveryByTurn("missing")).toBeNull();
  });

  it("marks deliveries left running by a closed app as interrupted", async () => {
    const sent = await userSend(["chief"], "x");
    const id = sent.deliveries[0].id;
    await store.markStarting(id);
    const next = await reopen();
    expect(next.unresolvedDeliveries().map((item) => item.delivery.id)).toEqual([id]);
    await next.recoverAsInterrupted(id, "Sahkarmi closed");
    expect((await reopen()).getDelivery(id)?.delivery).toMatchObject({
      status: "interrupted",
      error: "Sahkarmi closed",
    });
  });

  it("cancels only a queued delivery of that coworker", async () => {
    const sent = await userSend(["chief"], "x");
    const id = sent.deliveries[0].id;
    await expect(store.cancel("sales", id)).rejects.toThrow("Queued message was not found.");
    await store.cancel("chief", id);
    expect((await reopen()).getDelivery(id)?.delivery.status).toBe("cancelled");
    await expect(store.cancel("chief", id)).rejects.toThrow(
      "Only queued messages can be cancelled.",
    );
    expect(store.nextQueued("chief")).toBeNull();
  });

  it("pauses and resumes a coworker's queue across restarts", async () => {
    await userSend(["chief"], "x");
    await store.setPaused("chief", true);
    await store.setPaused("chief", true);
    expect((await readState()).pausedBotIds).toEqual(["chief"]);
    const next = await reopen();
    expect(next.listQueue("chief").paused).toBe(true);
    expect(next.nextQueued("chief")).toBeNull();
    await next.setPaused("chief", false);
    expect(next.nextQueued("chief")?.delivery.text).toBe("x");
    expect((await readState()).pausedBotIds).toEqual([]);
  });
});

describe("MailboxStore conversations", () => {
  it("shows the owner's message as a user item with its delivery state", async () => {
    const source = join(root, "data.json");
    await writeFile(source, "{}");
    const sent = await userSend(["chief"], "Look", {
      sourcePaths: [source],
      replyToMessageId: "r-1",
    });
    const [item] = store.conversationMessages("chief");
    expect(item).toMatchObject({
      id: sent.deliveries[0].id,
      author: "user",
      source: "user",
      text: "Look",
      replyToMessageId: "r-1",
      delivery: { id: sent.deliveries[0].id, status: "queued", position: 1 },
      status: "completed",
    });
    expect(item.exchange).toBeUndefined();
    expect(item.itemType).toBeUndefined();
    expect(item.senderBotId).toBeUndefined();
    expect(item.turnId).toBeUndefined();
    expect(item.attachments?.[0]).toMatchObject({ name: "data.json", previewKind: "text" });
    expect(store.conversationMessages("sales")).toEqual([]);

    await store.markStarting(sent.deliveries[0].id);
    await store.markRunning(sent.deliveries[0].id, "turn-x");
    await store.markTerminal(sent.deliveries[0].id, "failed", "boom");
    expect(store.conversationMessages("chief")[0]).toMatchObject({
      turnId: "turn-x",
      status: "failed",
      delivery: { status: "failed", position: null },
    });
  });

  it("shows coworker-to-coworker messages as outgoing and incoming exchanges", async () => {
    const sent = await botSend("chief", ["sales", "support"], "Split the leads", {
      idempotencyKey: "thread-1:turn-chief:call-1",
    });
    await store.markStarting(sent.deliveries[1].id);
    const exchangeDeliveries = [
      {
        id: sent.deliveries[0].id,
        recipientBotId: "sales",
        status: "queued",
        position: 1,
        error: null,
      },
      {
        id: sent.deliveries[1].id,
        recipientBotId: "support",
        status: "starting",
        position: null,
        error: null,
      },
    ];
    expect(store.conversationMessages("chief")).toEqual([
      {
        id: `outbox-${sent.messageId}`,
        turnId: "turn-chief",
        author: "system",
        source: "system",
        text: "Split the leads",
        attachments: [],
        replyToMessageId: null,
        exchange: {
          direction: "outgoing",
          messageId: sent.messageId,
          senderBotId: "chief",
          recipientBotIds: ["sales", "support"],
          replyToMessageId: null,
          deliveries: exchangeDeliveries,
        },
        createdAt: expect.any(String),
        status: "completed",
        itemType: "agent-exchange",
      },
    ]);
    expect(store.conversationMessages("sales")).toEqual([
      expect.objectContaining({
        id: sent.deliveries[0].id,
        author: "agent",
        source: "agent",
        senderBotId: "chief",
        itemType: "agent-exchange",
        delivery: { id: sent.deliveries[0].id, status: "queued", position: 1 },
        exchange: {
          direction: "incoming",
          messageId: sent.messageId,
          senderBotId: "chief",
          recipientBotIds: ["sales", "support"],
          replyToMessageId: null,
          deliveries: exchangeDeliveries,
        },
      }),
    ]);
    expect(store.senderBotIdsForRecipient("sales")).toEqual(["chief"]);
    expect(store.senderBotIdsForRecipient("chief")).toEqual([]);
  });

  it("keeps one reaction per coworker and message, replaced or cleared", async () => {
    await store.setReaction("chief", "m-1", "👍");
    await store.setReaction("chief", "m-1", "🎉");
    await store.setReaction("sales", "m-1", "❤️");
    await store.setReaction("chief", "m-2", null);
    expect(store.reactionFor("chief", "m-1")).toBe("🎉");
    expect(store.reactionFor("chief", "m-2")).toBeNull();
    const saved = (await readState()).reactions;
    expect(saved).toEqual([
      { botId: "chief", messageId: "m-1", emoji: "🎉", updatedAt: expect.any(String) },
      { botId: "sales", messageId: "m-1", emoji: "❤️", updatedAt: expect.any(String) },
    ]);
    const next = await reopen();
    expect([...next.reactionsFor("chief")]).toEqual([["m-1", "🎉"]]);
    await next.setReaction("chief", "m-1", null);
    expect(next.reactionFor("chief", "m-1")).toBeNull();
    expect((await readState()).reactions).toHaveLength(1);
  });

  it("follows a reply chain to the coworker that started it", async () => {
    const root1 = await botSend("alpha", ["beta"], "start");
    const hop = await botSend("beta", ["gamma"], "pass", { replyToMessageId: root1.messageId });
    const back = await botSend("gamma", ["alpha"], "done", { replyToMessageId: hop.messageId });
    expect(store.chainOriginBotId(back.messageId)).toBe("alpha");
    expect(store.chainOriginBotId(root1.messageId)).toBe("alpha");
    const fromOwner = await userSend(["alpha"], "owner asks");
    const reply = await botSend("alpha", ["beta"], "on it", {
      replyToMessageId: fromOwner.messageId,
    });
    expect(store.chainOriginBotId(reply.messageId)).toBeNull();
    expect(store.chainOriginBotId("unknown")).toBeNull();
    // A reply to a message that is gone ends the chain at the reply.
    const dangling = await botSend("delta", ["beta"], "x", { replyToMessageId: "vanished" });
    expect(store.chainOriginBotId(dangling.messageId)).toBe("delta");

    expect(store.hasReplyFrom("beta", root1.messageId)).toBe(true);
    expect(store.hasReplyFrom("gamma", root1.messageId)).toBe(false);
    expect(store.hasReplyFrom("alpha", fromOwner.messageId)).toBe(true);
  });

  it("finds a coworker's message from one turn to one recipient", async () => {
    await botSend("chief", ["sales"], "x", { idempotencyKey: "th:turn-7:c1" });
    await botSend("chief", ["support"], "y");
    expect(store.hasBotMessageFromTurnTo("chief", "turn-7", "sales")).toBe(true);
    expect(store.hasBotMessageFromTurnTo("chief", "turn-7", "support")).toBe(false);
    expect(store.hasBotMessageFromTurnTo("chief", "turn-8", "sales")).toBe(false);
    expect(store.hasBotMessageFromTurnTo("sales", "turn-7", "sales")).toBe(false);
  });
});

describe("MailboxStore deleting a coworker", () => {
  it("removes its deliveries, private messages, reactions, keys, pause and files", async () => {
    const file = join(root, "private.txt");
    await writeFile(file, "p");
    const own = await userSend(["chief"], "only chief", {
      sourcePaths: [file],
      idempotencyKey: "a:b:c",
    });
    const both = await userSend(["chief", "sales"], "both");
    const outgoing = await botSend("chief", ["sales"], "for sales");
    await store.setReaction("chief", "anything", "👍");
    await store.setReaction("sales", own.messageId, "👍");
    await store.setReaction("sales", both.messageId, "❤️");
    await store.setPaused("chief", true);

    await store.deleteBotData("chief");

    const state = await readState();
    expect(state.messages.map((item: { id: string }) => item.id)).toEqual([
      both.messageId,
      outgoing.messageId,
    ]);
    expect(
      state.deliveries.every((item: { recipientBotId: string }) => item.recipientBotId === "sales"),
    ).toBe(true);
    expect(state.reactions).toEqual([
      { botId: "sales", messageId: both.messageId, emoji: "❤️", updatedAt: expect.any(String) },
    ]);
    expect(state.idempotency).toEqual({});
    expect(state.pausedBotIds).toEqual([]);
    await expect(access(join(transfers(), own.messageId))).rejects.toThrow();
    expect(store.listQueue("chief").deliveries).toEqual([]);
    expect(store.conversationMessages("sales").map((item) => item.text)).toEqual([
      "both",
      "for sales",
    ]);
  });
});

describe("MailboxStore owner queue editing", () => {
  it("moves a waiting message one place up or down, only among the same coworker's", async () => {
    const send = (text: string, recipient = "chief") =>
      store.enqueue({ sender: { kind: "user" }, recipientBotIds: [recipient], text });
    const first = await send("first");
    await send("other coworker", "sales-outbound");
    const second = await send("second");
    const third = await send("third");
    const order = () =>
      store
        .listQueue("chief")
        .deliveries.filter((item) => item.status === "queued")
        .sort((left, right) => (left.position ?? 0) - (right.position ?? 0))
        .map((item) => item.text);
    await store.moveQueued("chief", third.deliveries[0].id, "up");
    expect(order()).toEqual(["first", "third", "second"]);
    await store.moveQueued("chief", first.deliveries[0].id, "down");
    expect(order()).toEqual(["third", "first", "second"]);
    // At the ends nothing moves.
    await store.moveQueued("chief", third.deliveries[0].id, "up");
    await store.moveQueued("chief", second.deliveries[0].id, "down");
    expect(order()).toEqual(["third", "first", "second"]);
    expect(store.nextQueued("chief")?.delivery.text).toBe("third");
    expect(store.nextQueued("sales-outbound")?.delivery.text).toBe("other coworker");
    // A started message cannot be moved.
    await store.markStarting(third.deliveries[0].id);
    await expect(store.moveQueued("chief", third.deliveries[0].id, "down")).rejects.toThrow(
      /Only queued/,
    );
    await expect(store.moveQueued("sales-outbound", first.deliveries[0].id, "up")).rejects.toThrow(
      /not found/,
    );
  });

  it("changes the words of a waiting message, and only of the owner's own, unstarted ones", async () => {
    const mine = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["chief"],
      text: "Send 10 invoices",
    });
    const id = mine.deliveries[0].id;
    await store.editQueued("chief", id, "  Send 12 invoices to Acme  ");
    expect(store.getDelivery(id)?.delivery.text).toBe("Send 12 invoices to Acme");
    await expect(store.editQueued("chief", id, "   ")).rejects.toThrow(/empty/);
    await expect(store.editQueued("chief", id, "x".repeat(100_001))).rejects.toThrow(/too long/);

    // Saved across a restart.
    const reopened = new MailboxStore(join(root, "user-data"), join(root, "Shared"));
    await reopened.initialize();
    expect(reopened.getDelivery(id)?.delivery.text).toBe("Send 12 invoices to Acme");

    // Sent to two coworkers: once one has started, the words stay as they were for both.
    const shared = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["chief", "sales-outbound"],
      text: "Plan the week",
    });
    await store.markStarting(shared.deliveries[1].id);
    await expect(store.editQueued("chief", shared.deliveries[0].id, "Plan")).rejects.toThrow(
      /already started/,
    );

    // A note from a coworker or from the app is not the owner's to change.
    const fromBot = await store.enqueue({
      sender: { kind: "bot", botId: "sales-outbound" },
      recipientBotIds: ["chief"],
      text: "Lead list ready",
    });
    await expect(store.editQueued("chief", fromBot.deliveries[0].id, "x")).rejects.toThrow(
      /your own/,
    );
    const fromApp = await store.enqueue({
      sender: { kind: "user" },
      origin: "system",
      recipientBotIds: ["chief"],
      text: "Routine started",
    });
    await expect(store.editQueued("chief", fromApp.deliveries[0].id, "x")).rejects.toThrow(
      /your own/,
    );

    await store.markStarting(id);
    await expect(store.editQueued("chief", id, "late")).rejects.toThrow(/already started/);
  });

  it("moves a queued message to the front of its coworker's queue only", async () => {
    const send = (text: string, recipient = "chief") =>
      store.enqueue({ sender: { kind: "user" }, recipientBotIds: [recipient], text });
    await send("first");
    await send("other coworker", "sales-outbound");
    await send("second");
    const third = await send("third");
    await store.moveToFront("chief", third.deliveries[0].id);
    expect(store.nextQueued("chief")?.delivery.text).toBe("third");
    expect(store.listQueue("chief").deliveries.map((item) => [item.text, item.position])).toEqual(
      expect.arrayContaining([
        ["third", 1],
        ["first", 2],
        ["second", 3],
      ]),
    );
    expect(store.nextQueued("sales-outbound")?.delivery.text).toBe("other coworker");
    await store.cancel("chief", third.deliveries[0].id);
    await expect(store.moveToFront("chief", third.deliveries[0].id)).rejects.toThrow(
      "Only queued messages can be sent now.",
    );
  });
});

describe("MailboxStore storage cleanup", () => {
  it("removes files of old delivered messages, never of one still waiting", async () => {
    const send = async (name: string) => {
      const source = join(root, name);
      await writeFile(source, "x".repeat(50));
      const [draft] = await store.prepareAttachments([source]);
      return store.enqueue({
        sender: { kind: "user" },
        recipientBotIds: ["chief"],
        text: name,
        draftIds: [draft.id],
      });
    };
    const done = await send("done.csv");
    const id = done.deliveries[0].id;
    await store.markStarting(id);
    await store.markRunning(id, "turn-1");
    await store.markTerminal(id, "completed");
    const waiting = await send("waiting.csv");

    const later = new MailboxStore(join(root, "user-data"), join(root, "Shared"), {
      now: () => Date.now() + 40 * 24 * 60 * 60_000,
      archiveAfterDays: Number.POSITIVE_INFINITY,
    });
    await later.initialize();
    expect(await later.removeAttachmentsOlderThan(30)).toEqual({ removed: 1, bytes: 50 });
    const transfers = join(root, "Shared", "Transfers");
    await expect(access(join(transfers, done.messageId))).rejects.toThrow();
    await expect(access(join(transfers, waiting.messageId))).resolves.toBeUndefined();
    // Newer than the limit: kept.
    expect(await later.removeAttachmentsOlderThan(60)).toEqual({ removed: 0, bytes: 0 });
  });
});

describe("MailboxStore archive", () => {
  const later = () => Date.now() + 40 * 24 * 60 * 60_000;
  const reopen = async (options = { now: later }) => {
    const next = new MailboxStore(join(root, "user-data"), join(root, "Shared"), options);
    await next.initialize();
    return next;
  };
  const finish = async (id: string) => {
    await store.markStarting(id);
    await store.markRunning(id, `turn-${id}`);
    await store.markTerminal(id, "completed");
  };

  it("archives finished messages older than 30 days and keeps them readable", async () => {
    const file = join(root, "brief.txt");
    await writeFile(file, "old brief");
    const question = await store.enqueue({
      sender: { kind: "bot", botId: "researcher" },
      recipientBotIds: ["weather"],
      text: "Old question",
      sourcePaths: [file],
      idempotencyKey: "thread-r:turn-old:call-1",
    });
    const reply = await store.enqueue({
      sender: { kind: "bot", botId: "weather" },
      recipientBotIds: ["researcher"],
      text: "Old answer",
      replyToMessageId: question.messageId,
    });
    const pending = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["weather"],
      text: "Still queued",
    });
    await finish(question.deliveries[0].id);
    await finish(reply.deliveries[0].id);
    const before = store.conversationMessages("weather").map((item) => item.text);

    const archived = await reopen();
    const saved = JSON.parse(await readFile(join(root, "user-data", "mailbox.json"), "utf8"));
    expect(saved.messages.map((item: { text: string }) => item.text)).toEqual(["Still queued"]);
    expect(saved.idempotency).toEqual({});
    const month = new Date().toISOString().slice(0, 7);
    const lines = (
      await readFile(join(root, "user-data", "mailbox-archive", `${month}.jsonl`), "utf8")
    )
      .trim()
      .split("\n");
    expect(lines).toHaveLength(2);

    expect(archived.conversationMessages("weather").map((item) => item.text)).toEqual(before);
    expect(archived.chainOriginBotId(reply.messageId)).toBe("researcher");
    expect(archived.hasReplyFrom("weather", question.messageId)).toBe(true);
    expect(archived.hasBotMessageFromTurnTo("researcher", "turn-old", "weather")).toBe(true);
    const attachmentId = archived.conversationMessages("weather")[0]?.attachments?.[0]?.id ?? "";
    await expect(archived.resolveAttachment(attachmentId)).resolves.toMatchObject({
      mimeType: "text/plain",
    });
    expect(await archived.listExportAttachments()).toHaveLength(1);
    expect(archived.nextQueued("weather")?.delivery.id).toBe(pending.deliveries[0].id);
  });

  it("ignores a duplicate archive line left by a crash between the two writes", async () => {
    const sent = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["chief"],
      text: "Once",
    });
    await finish(sent.deliveries[0].id);
    const statePath = join(root, "user-data", "mailbox.json");
    const original = await readFile(statePath, "utf8");
    await reopen();
    // Simulate the crash: archive written, but mailbox.json still the old one.
    await writeFile(statePath, original);
    const again = await reopen();
    expect(again.conversationMessages("chief").map((item) => item.text)).toEqual(["Once"]);
  });

  it("removes a deleted coworker's archived messages and files", async () => {
    const file = join(root, "note.txt");
    await writeFile(file, "x");
    const sent = await store.enqueue({
      sender: { kind: "user" },
      recipientBotIds: ["chief"],
      text: "Bye",
      sourcePaths: [file],
    });
    await finish(sent.deliveries[0].id);
    const archived = await reopen();
    await archived.deleteBotData("chief");
    expect(archived.conversationMessages("chief")).toEqual([]);
    await expect(access(join(root, "Shared", "Transfers", sent.messageId))).rejects.toThrow();
    const month = new Date().toISOString().slice(0, 7);
    await expect(
      access(join(root, "user-data", "mailbox-archive", `${month}.jsonl`)),
    ).rejects.toThrow();
  });

  it("loads once when initialize is called twice", async () => {
    const fresh = new MailboxStore(join(root, "user-data"), join(root, "Shared"));
    const first = fresh.initialize();
    expect(fresh.initialize()).toBe(first);
    await first;
    const drafts = await fresh.prepareImportedAttachments(
      [],
      [{ name: "a.png", mimeType: "image/png", bytes: new Uint8Array([1]) }],
    );
    await fresh.initialize();
    await expect(fresh.resolveAttachment(drafts[0].id)).resolves.not.toBeNull();
  });

  it("keeps a large old mailbox small and fast to write after archiving", async () => {
    const userData = join(root, "big");
    await mkdir(userData, { recursive: true });
    const old = new Date(Date.now() - 90 * 24 * 60 * 60_000).toISOString();
    const count = 20_000;
    const filler = "x".repeat(400);
    const state = {
      version: 1,
      messages: Array.from({ length: count }, (_, index) => ({
        id: `m-${index}`,
        sender: { kind: "user" },
        text: `message ${index} ${filler}`,
        attachments: [],
        replyToMessageId: null,
        createdAt: old,
      })),
      deliveries: Array.from({ length: count }, (_, index) => ({
        id: `d-${index}`,
        messageId: `m-${index}`,
        recipientBotId: `bot-${index % 17}`,
        status: "completed",
        turnId: `t-${index}`,
        error: null,
        createdAt: old,
      })),
      drafts: [],
      pausedBotIds: [],
      idempotency: Object.fromEntries(
        Array.from({ length: count }, (_, index) => [`th:turn-${index}:c`, `m-${index}`]),
      ),
      reactions: [],
    };
    await writeFile(join(userData, "mailbox.json"), JSON.stringify(state));
    const measure = async (archiveAfterDays: number) => {
      const big = new MailboxStore(userData, join(root, "Shared"), { archiveAfterDays });
      let started = performance.now();
      await big.initialize();
      const loadMs = performance.now() - started;
      started = performance.now();
      for (let index = 0; index < 20; index += 1) {
        await big.enqueue({ sender: { kind: "user" }, recipientBotIds: ["bot-1"], text: "hi" });
      }
      const writeMs = (performance.now() - started) / 20;
      const size = (await readFile(join(userData, "mailbox.json"), "utf8")).length;
      return { big, loadMs, writeMs, size };
    };
    const before = await measure(Number.POSITIVE_INFINITY);
    const after = await measure(30);
    const reloaded = await measure(30);
    console.info(
      `[mailbox bench] ${count} msgs, ${(before.size / 1e6).toFixed(1)} MB: ` +
        `no archive load ${before.loadMs.toFixed(0)} ms, write ${before.writeMs.toFixed(1)} ms/msg; ` +
        `first archive pass ${after.loadMs.toFixed(0)} ms, then write ${after.writeMs.toFixed(1)} ms/msg, ` +
        `${(after.size / 1e3).toFixed(1)} kB; next load ${reloaded.loadMs.toFixed(0)} ms`,
    );
    expect(after.size).toBeLessThan(before.size / 100);
    expect(reloaded.writeMs).toBeLessThan(before.writeMs);
    expect(reloaded.big.conversationMessages("bot-3").length).toBeGreaterThan(1_000);
  }, 60_000);
});
