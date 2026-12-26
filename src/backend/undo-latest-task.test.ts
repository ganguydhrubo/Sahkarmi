// @vitest-environment node
/** Which turns "Undo this coworker's changes" puts back, with the real stores (fault 42). */
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MessageOrigin } from "../shared/ipc";
import { AgentService } from "./agent-service";
import { BotStore } from "./bot-store";
import type { BrowserHost } from "./browser-host";
import { MailboxStore } from "./mailbox-store";
import {
  afterBreakNote,
  brokenFilesNote,
  continuationNote,
  STILL_BUSY_NOTE,
} from "./turn-continuation";
import { UndoStore } from "./undo-store";

const BOT = "asha-accounts";
let root = "";
let mailbox: MailboxStore;
let undo: UndoStore;
let service: AgentService;
let turns = 0;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-undo-latest-"));
  const userData = join(root, "user-data");
  const store = new BotStore(userData, join(root, "home"));
  await store.initialize();
  mailbox = new MailboxStore(userData, store.sharedRoot);
  await mailbox.initialize();
  undo = new UndoStore(userData);
  const noop = () => undefined;
  const browser = new Proxy({}, { get: () => () => noop }) as unknown as BrowserHost;
  service = new AgentService(store, mailbox, browser);
  turns = 0;
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

const at = (name: string) => join(root, name);
const text = (name: string) => readFile(at(name), "utf8").catch(() => null);

/** One finished turn; `files` are written with the app knowing, `behind` by a command. */
async function turn(
  message: { text?: string; origin?: MessageOrigin; from?: string },
  files: Record<string, string>,
  behind: Record<string, string> = {},
): Promise<void> {
  const { from, origin } = message;
  const receipt = await mailbox.enqueue({
    sender: from ? { kind: "bot", botId: from } : { kind: "user" },
    ...(origin ? { origin } : {}),
    recipientBotIds: [BOT],
    text: message.text ?? "Do the next job",
  });
  const id = receipt.deliveries[0]?.id ?? "";
  turns += 1;
  const turnId = `turn-${turns}`;
  await mailbox.markStarting(id);
  await mailbox.markRunning(id, turnId);
  const paths = Object.keys(files).map(at);
  await undo.backup(BOT, turnId, paths, [root]);
  for (const [name, words] of Object.entries({ ...files, ...behind }))
    await writeFile(at(name), words);
  await undo.seal(BOT, turnId);
  await mailbox.markTerminal(id, "completed");
}

const owner = { origin: "owner" } as const;

describe("undoing a coworker's latest task", () => {
  it("(a) an owner's task after a scheduled run: only that task", async () => {
    await turn(owner, { "a.txt": "first" });
    await turn({ origin: "schedule" }, { "a.txt": "scheduled", "s.txt": "scheduled" });
    await turn(owner, { "a.txt": "latest" });
    expect(await service.undoLatestTask(BOT)).toBe(1);
    expect(await text("a.txt")).toBe("scheduled");
    expect(await text("s.txt")).toBe("scheduled");
  });

  it("(b) a task the app's own notes carried on: all of it and nothing before", async () => {
    await turn({ origin: "schedule" }, { "a.txt": "scheduled" });
    await turn(owner, { "b.txt": "before" });
    await turn(owner, { "a.txt": "1", "b.txt": "1" });
    const notes = [
      { text: afterBreakNote("Do the next job") },
      { text: STILL_BUSY_NOTE },
      { text: continuationNote({ kind: "plan", openSteps: "Save it" }, 1) },
      { text: brokenFilesNote(["a.txt"]) },
      { text: '[Approval APPROVED] "Save"', origin: "system" as const },
    ];
    for (const [index, note] of notes.entries())
      await turn(note, { "a.txt": `note ${index}`, [`n${index}.txt`]: "made" });
    expect(await service.undoLatestTask(BOT)).toBe(2 + notes.length * 2);
    expect(await text("a.txt")).toBe("scheduled");
    expect(await text("b.txt")).toBe("before");
    expect(notes.some((_note, index) => existsSync(at(`n${index}.txt`)))).toBe(false);
  });

  it("(c) the latest task changed files only by a command: nothing, older work stays", async () => {
    await turn({ origin: "routine" }, { "a.txt": "routine" });
    await turn(owner, { "a.txt": "older" });
    await turn(owner, {}, { "b.txt": "by a command" });
    expect(await service.undoLatestTask(BOT)).toBe(0);
    expect(await text("a.txt")).toBe("older");
    expect(await text("b.txt")).toBe("by a command");
  });

  it.each<[string, { origin?: MessageOrigin; from?: string }]>([
    ["a routine", { origin: "routine" }],
    ["a scheduled run", { origin: "schedule" }],
    ["a team run", { origin: "team-run" }],
    ["a teammate's message", { from: "chief" }],
  ])("(d) %s as the latest: only that", async (_name, message) => {
    await turn(owner, { "a.txt": "older" });
    await turn(message, { "a.txt": "latest", "d.txt": "latest" });
    expect(await service.undoLatestTask(BOT)).toBe(2);
    expect(await text("a.txt")).toBe("older");
    expect(existsSync(at("d.txt"))).toBe(false);
  });

  it("(e) no earlier run at all: the one task, then the owner's latest of two", async () => {
    expect(await service.undoLatestTask(BOT)).toBe(0);
    await turn(owner, { "a.txt": "only" });
    expect(await service.undoLatestTask(BOT)).toBe(1);
    expect(existsSync(at("a.txt"))).toBe(false);
    await turn(owner, { "a.txt": "one" });
    await turn(owner, { "a.txt": "two" });
    expect(await service.undoLatestTask(BOT)).toBe(1);
    expect(await text("a.txt")).toBe("one");
    // Pressed again: the latest task is already back, the one before it stays.
    expect(await service.undoLatestTask(BOT)).toBe(0);
    expect(await text("a.txt")).toBe("one");
  });

  it("the store writes every origin but the owner's", async () => {
    const seen: Array<string | undefined> = [];
    for (const origin of ["owner", "team-run", "routine", "schedule", "system"] as const) {
      await turn({ origin }, {});
      seen.push(mailbox.listQueue(BOT).deliveries.at(-1)?.origin);
    }
    expect(seen).toEqual([undefined, "team-run", "routine", "schedule", "system"]);
  });
});
