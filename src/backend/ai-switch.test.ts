import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ConversationMessage } from "../shared/ipc";
import {
  AiSwitchStore,
  awayNote,
  DEFAULT_LIMIT_COOLDOWN_MS,
  friendlyAiName,
  LimitWatch,
  limitResetFromText,
  nextBackup,
  switchNote,
  withHandover,
} from "./ai-switch";

let counter = 0;
function message(
  author: ConversationMessage["author"],
  text: string,
  extra: Partial<ConversationMessage> = {},
): ConversationMessage {
  counter += 1;
  return {
    id: `m${counter}`,
    author,
    text,
    createdAt: new Date(1_700_000_000_000 + counter * 1_000).toISOString(),
    status: "completed",
    ...extra,
  };
}

describe("the hand-over note for a new AI", () => {
  it("gives the goal, what is done, the files and the next step", () => {
    const note = switchNote({
      from: "codex",
      to: "antigravity",
      reason: "limit",
      messages: [
        message("user", "Make the Diwali offer price list for my saree shop, in Excel"),
        message("assistant", "Reading the stock sheet", { itemType: "commentary" }),
        message("assistant", "", {
          itemType: "toolCall",
          tool: {
            name: "shell",
            kind: "command",
            status: "completed",
            input: "dir stock",
            output: "SECRET-TOOL-OUTPUT",
          },
        }),
        message("assistant", "The price list is ready with 42 sarees and a 10% Diwali offer.", {
          attachments: [
            {
              id: "a1",
              name: "Diwali-price-list.xlsx",
              size: 10,
              kind: "file",
              mimeType: "application/vnd.ms-excel",
              previewKind: "none",
              previewUrl: null,
            },
          ],
        }),
        message("user", "ok"),
        message("user", "Now add a GST column"),
      ],
    });
    expect(note).toContain("Hand-over note from Sahkarmi");
    expect(note).toContain("ChatGPT (Codex) could not carry on");
    expect(note).toContain("you (Google Antigravity)");
    // The goal is the latest real request, not "ok".
    expect(note).toContain("Goal: Now add a GST column");
    expect(note).toContain("Your last reply was: The price list is ready with 42 sarees");
    expect(note).toContain("Diwali-price-list.xlsx");
    expect(note).toContain("Next step: The owner's latest message has no answer yet");
    expect(note).toContain("Owner: Make the Diwali offer price list");
    // The steps already taken and the working notes go along; a tool's output never does.
    expect(note).toContain("- shell: dir stock (done)");
    expect(note).toContain("- Reading the stock sheet");
    expect(note).not.toContain("SECRET-TOOL-OUTPUT");
    expect(note).toContain(
      "Never generate, download or write again something that is already there",
    );
  });

  it("hands over a long job that was all tool work: plan, steps taken and files made", () => {
    // ChatGPT made the scenes, ran out of its limit mid-task and never replied in words.
    const note = switchNote({
      from: "codex",
      to: "claude",
      reason: "limit",
      messages: [
        message("user", "Make the 176 second animated Bengali folk song video from the brief"),
        message("assistant", "", {
          itemType: "toolCall",
          tool: {
            name: "Browser Act",
            kind: "browser",
            status: "completed",
            input: "Google Vids: Create scene 3 of 12",
            output: "page text ".repeat(500),
          },
        }),
        message("assistant", "", {
          itemType: "toolCall",
          status: "interrupted",
          tool: {
            name: "view_file",
            kind: "file",
            status: "running",
            input: "scenes/scene-03.mp4",
            output: null,
          },
        }),
      ],
      plan: {
        turnId: "t1",
        explanation: null,
        steps: [
          { text: "Audit the brief and existing assets", status: "completed" },
          { text: "Generate all animated scenes in Google Vids", status: "in_progress" },
          { text: "Verify the audio mix", status: "pending" },
        ],
      },
      files: ["C:/work/scenes/scene-03.mp4", "C:/work/scenes/scene-02.mp4"],
    });
    expect(note).toContain("- [done] Audit the brief and existing assets");
    expect(note).toContain("- [was being done] Generate all animated scenes in Google Vids");
    expect(note).toContain("- [not started] Verify the audio mix");
    expect(note).toContain("You had not replied to the owner yet.");
    expect(note).toContain("- Browser Act: Google Vids: Create scene 3 of 12 (done)");
    expect(note).toContain("- view_file: scenes/scene-03.mp4 (not finished)");
    expect(note).toContain("scene-02.mp4");
    expect(note).toContain(
      'Next step: Carry on with the plan from this step: "Generate all animated scenes in Google Vids"',
    );
    expect(note).not.toContain("page text page text");
    expect(note?.length).toBeLessThan(4_000);
  });

  it("says the owner chose the move, and carries the open steps of the plan", () => {
    const note = switchNote({
      from: "claude",
      to: "codex",
      reason: "owner",
      messages: [
        message("user", "Prepare the school fee reminder letters"),
        message("assistant", "Two of three letters are written."),
      ],
      plan: {
        turnId: "t1",
        explanation: null,
        steps: [
          { text: "Write class 5 letter", status: "completed" },
          { text: "Write class 6 letter", status: "in_progress" },
        ],
      },
    });
    expect(note).toContain("The owner moved this coworker from Claude to you (ChatGPT (Codex))");
    expect(note).toContain("- [done] Write class 5 letter");
    expect(note).toContain(
      'Next step: Carry on with the plan from this step: "Write class 6 letter"',
    );
  });

  it("is empty for a coworker that never spoke, and stays short for a long chat", () => {
    expect(switchNote({ from: "codex", to: "claude", reason: "owner", messages: [] })).toBeNull();
    const long = Array.from({ length: 200 }, (_, index) =>
      message(index % 2 ? "assistant" : "user", `Message ${index} ${"word ".repeat(400)}`),
    );
    const note = switchNote({ from: "codex", to: "claude", reason: "owner", messages: long });
    expect(note?.length).toBeLessThan(10_000);
    expect(note).toContain("Message 199");
    expect(note).not.toContain("Message 100 ");
  });

  it("keeps the owner's choices through a chat of 200 turns, and the open question (A11 G1)", () => {
    const choices: Record<number, string> = {
      3: "Use the price list from March, not the new one",
      41: "Never write the discount above 15 percent",
      77: "The report must be in Bangla, two pages",
      120: "Send it to nobody before I have read it",
      165: "Change of plan: the discount may go up to 20 percent",
    };
    const messages: ConversationMessage[] = [
      message("user", "Make the yearly offer report for the shop"),
    ];
    for (let turn = 1; turn <= 200; turn += 1) {
      messages.push(message("user", choices[turn] ?? "Fine, please go on with it"));
      messages.push(
        message(
          "assistant",
          turn === 200 ? "Page two is ready. Which logo shall I put on it?" : "Done.",
        ),
      );
    }
    const note =
      switchNote({
        from: "claude",
        to: "claude",
        reason: "too-long",
        messages,
        approvals: ["Send the draft to the printer: the owner said NO"],
      }) ?? "";
    for (const choice of [choices[3], choices[41], choices[77], choices[165]]) {
      expect(note).toContain(choice);
    }
    expect(note).toContain("Send it to nobody");
    // The later choice comes after the one it replaces.
    expect(note.indexOf("20 percent")).toBeGreaterThan(note.indexOf("15 percent"));
    expect(note).toContain("not answered yet: Which logo shall I put on it?");
    expect(note).toContain("the owner said NO");
    expect(note.length).toBeLessThan(14_000);
  });

  it("carries choices from before the last renewal, and never a password", () => {
    const note =
      switchNote({
        from: "codex",
        to: "codex",
        reason: "too-long",
        before: [message("user", "Always round to 2 digits; password: hunter2222")],
        messages: Array.from({ length: 20 }, () => message("user", "Please go on with this")),
      }) ?? "";
    expect(note).toContain("Always round to 2 digits");
    expect(note).not.toContain("hunter2222");
  });

  it("tells a returning AI what was said while another AI covered", () => {
    expect(awayNote([message("user", "Add GST please")], "opencode")).toBeNull();
    const note = awayNote(
      [message("user", "Add GST please"), message("assistant", "GST column added at 5%.")],
      "opencode",
    );
    expect(note).toContain("OpenCode (free) covered for you");
    expect(note).toContain("The covering AI: GST column added at 5%.");
    expect(withHandover(note ?? "", "Next?")).toMatch(/--- the message to answer now ---\nNext\?$/);
  });

  it("uses the names owners use", () => {
    expect(friendlyAiName("codex")).toBe("ChatGPT");
    expect(friendlyAiName("antigravity")).toBe("Gemini");
    expect(friendlyAiName("opencode")).toBe("the free AI");
    expect(friendlyAiName("claude")).toBe("Claude");
  });
});

describe("the owner's backup order", () => {
  const ready = () => true;

  it("moves to the next AI in the order and wraps around", () => {
    const order = ["codex", "antigravity", "opencode"] as const;
    expect(nextBackup(order, "codex", ready)).toBe("antigravity");
    expect(nextBackup(order, "antigravity", ready)).toBe("opencode");
    expect(nextBackup(order, "opencode", ready)).toBe("codex");
    // An AI outside the order starts at the top of it.
    expect(nextBackup(order, "claude", ready)).toBe("codex");
  });

  it("skips AIs that are not ready or already tried, and gives up when none is left", () => {
    const order = ["codex", "antigravity", "opencode"] as const;
    expect(nextBackup(order, "codex", (provider) => provider !== "antigravity")).toBe("opencode");
    expect(nextBackup(order, "codex", ready, new Set(["antigravity", "opencode"]))).toBeNull();
    expect(nextBackup(order, "codex", () => false)).toBeNull();
    expect(nextBackup([], "codex", ready)).toBeNull();
    expect(nextBackup(["codex"], "codex", ready)).toBeNull();
  });

  it("skips an AI at its limit until the limit is back", () => {
    let now = 1_000_000;
    const watch = new LimitWatch(() => now);
    expect(watch.limited("codex")).toBe(false);
    watch.mark("codex");
    expect(watch.limited("codex")).toBe(true);
    expect(watch.until("codex")).toBe(1_000_000 + DEFAULT_LIMIT_COOLDOWN_MS);
    now += DEFAULT_LIMIT_COOLDOWN_MS + 1;
    expect(watch.limited("codex")).toBe(false);
    watch.mark("claude", now + 5_000);
    expect(watch.until("claude")).toBe(now + 5_000);
    watch.clear("claude");
    expect(watch.limited("claude")).toBe(false);
  });

  it("reads when the limit comes back from the AI's own words", () => {
    const now = 10_000_000;
    expect(
      limitResetFromText("quota for your account is used up; it resets in 9h54m20s.", now),
    ).toBe(now + (9 * 3600 + 54 * 60 + 20) * 1_000);
    expect(limitResetFromText("You've hit your usage limit. Try again in 35 minutes.", now)).toBe(
      now + 35 * 60_000,
    );
    // ChatGPT gives a clock time: today when it is still ahead, else tomorrow.
    const noon = new Date(2026, 10, 18, 12, 0, 0).getTime();
    const chatgpt = "You’ve hit your usage limit. Upgrade to Pro, or try again at 8:22 PM.";
    expect(limitResetFromText(chatgpt, noon)).toBe(new Date(2026, 10, 18, 20, 22, 0).getTime());
    const lateNight = new Date(2026, 10, 18, 23, 0, 0).getTime();
    expect(limitResetFromText(chatgpt, lateNight)).toBe(
      new Date(2026, 10, 19, 20, 22, 0).getTime(),
    );
    // A used-up plan with no time: an hour. A brief "too many requests": ten minutes.
    expect(limitResetFromText("You've hit your usage limit.", now)).toBe(
      now + DEFAULT_LIMIT_COOLDOWN_MS,
    );
    expect(limitResetFromText("HTTP 429 Too Many Requests", now)).toBe(now + 10 * 60_000);
  });
});

describe("what is kept on disk for a move", () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "sk-ai-switch-"));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("keeps the note and the earlier chat across a restart", async () => {
    const store = new AiSwitchStore(root);
    await store.load();
    const reply = message("assistant", "The list is ready.");
    const ownerMessage = message("user", "Make the list", {
      delivery: { id: "d1", status: "completed", position: null },
    });
    await store.remember("chief", "thread-1", [ownerMessage, reply]);
    await store.setPending("chief", {
      note: "NOTE",
      from: "codex",
      to: "claude",
      at: new Date().toISOString(),
    });

    const again = new AiSwitchStore(root);
    await again.load();
    expect(again.pending("chief")?.note).toBe("NOTE");
    // The owner's own message stays with the mailbox; the reply is kept under the old chat's id.
    expect(again.earlier("chief").map((item) => item.message.id)).toEqual([`thread-1:${reply.id}`]);
    expect(again.earlier("chief")[0].threadId).toBe("thread-1");
  });

  it("keeps each coworker's earlier chat in its own file, so a save never rewrites everyone's (A13 point 26)", async () => {
    const store = new AiSwitchStore(root);
    await store.load();
    await store.remember("chief", "thread-1", [message("assistant", "Chief's long reply")]);
    await store.remember("asha", "thread-9", [message("assistant", "Asha's reply")]);
    const main = await readFile(join(root, "ai-switch.json"), "utf8").catch(() => "");
    expect(main).not.toContain("long reply");
    const chief = await readFile(join(root, "ai-switch-earlier", "chief.json"), "utf8");
    expect(chief).toContain("Chief's long reply");
    expect(chief).not.toContain("Asha's reply");
    const again = new AiSwitchStore(root);
    await again.load();
    expect(again.earlier("asha").map((item) => item.message.text)).toEqual(["Asha's reply"]);
  });

  /** The main file as 0.42 writes it: everyone's earlier chat inside. */
  const write042 = (texts: string[]) =>
    writeFile(
      join(root, "ai-switch.json"),
      JSON.stringify({
        pending: {},
        earlier: {
          chief: texts.map((text) => ({
            threadId: "t-old",
            message: { ...message("assistant", text), id: `t-old:${text}` },
          })),
        },
      }),
    );
  const start = async () => {
    const store = new AiSwitchStore(root);
    await store.load();
    return store;
  };
  const texts = (store: AiSwitchStore) => store.earlier("chief").map((item) => item.message.text);
  const mainFile = () => readFile(join(root, "ai-switch.json"), "utf8");
  const own = () => join(root, "ai-switch-earlier", "chief.json");

  it("an earlier chat leaves the main file only when its own file is written (3a, fault 1)", async () => {
    await write042(["Kept from 0.42"]);
    // A file stands where the folder must be: no own file can be written.
    await writeFile(join(root, "ai-switch-earlier"), "in the way");
    const store = await start();
    expect(texts(store)).toEqual(["Kept from 0.42"]);
    await store.setPending("asha", {
      note: "NOTE",
      from: "codex",
      to: "claude",
      at: new Date().toISOString(),
    });
    expect(await mainFile()).toContain("Kept from 0.42");
    expect(await mainFile()).toContain("NOTE");
    // The next start, with nothing in the way, carries it over.
    await rm(join(root, "ai-switch-earlier"));
    expect(texts(await start())).toEqual(["Kept from 0.42"]);
    expect(await readFile(own(), "utf8")).toContain("Kept from 0.42");
    expect(await mainFile()).not.toContain("Kept from 0.42");
  });

  it("0.42, 0.43, back to 0.42, 0.43 again: joined, own file first, nothing twice (3a, fault 2)", async () => {
    await write042(["one", "two"]);
    await (await start()).remember("chief", "t-new", [message("assistant", "three")]);
    // 0.42 again: it does not know the own files and starts a list of its own in the main file.
    await write042(["two", "four"]);
    expect(texts(await start())).toEqual(["one", "two", "three", "four"]);
    expect(texts(await start())).toEqual(["one", "two", "three", "four"]);
    expect(await mainFile()).not.toContain("four");
  });

  it("an own file that cannot be read for a moment is never written over", async () => {
    await write042(["one"]);
    await start();
    const good = await readFile(own(), "utf8");
    // Not readable as a file, like one another program holds.
    await rm(own());
    await mkdir(own());
    const store = await start();
    await store.remember("chief", "t-new", [message("assistant", "two")]);
    expect(await mainFile()).toContain("two");
    await rm(own(), { recursive: true });
    await writeFile(own(), good);
    expect(texts(await start())).toEqual(["one", "two"]);
  });

  it("a damaged own file is put aside, not written over", async () => {
    await mkdir(join(root, "ai-switch-earlier"));
    await writeFile(own(), '[{"threadId":"t-old"');
    const store = await start();
    await store.remember("chief", "t-new", [message("assistant", "new")]);
    expect(texts(await start())).toEqual(["new"]);
    const names = await readdir(join(root, "ai-switch-earlier"));
    expect(names.some((name) => name.startsWith("chief.json.corrupt-"))).toBe(true);
  });

  it("carries an old single file over without losing anything (A13 point 26)", async () => {
    const old = new AiSwitchStore(root);
    await old.load();
    const reply = message("assistant", "Kept from 0.42");
    await writeFile(
      join(root, "ai-switch.json"),
      JSON.stringify({
        pending: {},
        earlier: { chief: [{ threadId: "t-old", message: { ...reply, id: "t-old:x" } }] },
      }),
    );
    const store = new AiSwitchStore(root);
    await store.load();
    expect(store.earlier("chief").map((item) => item.message.text)).toEqual(["Kept from 0.42"]);
    await store.setPending("chief", null);
    await store.remember("chief", "t-new", [message("assistant", "New")]);
    const again = new AiSwitchStore(root);
    await again.load();
    expect(again.earlier("chief").map((item) => item.message.text)).toEqual([
      "Kept from 0.42",
      "New",
    ]);
    expect(await readFile(join(root, "ai-switch.json"), "utf8")).not.toContain("Kept from 0.42");
  });

  it("does not keep a message twice over several moves", async () => {
    const store = new AiSwitchStore(root);
    const first = message("assistant", "First AI's reply");
    await store.remember("chief", "thread-1", [first]);
    // On the second AI the screen shows the kept copy plus the new reply.
    const onScreen = [
      { ...store.earlier("chief")[0].message },
      message("assistant", "Second AI's reply"),
    ];
    await store.remember("chief", "thread-2", onScreen);
    expect(store.earlier("chief").map((item) => item.threadId)).toEqual(["thread-1", "thread-2"]);
    await store.dropThread("chief", "thread-1");
    expect(store.earlier("chief").map((item) => item.threadId)).toEqual(["thread-2"]);
  });

  it("cuts very long tool output and marks unfinished messages as stopped", async () => {
    const store = new AiSwitchStore(root);
    await store.remember("chief", "thread-1", [
      message("assistant", "", {
        itemType: "toolCall",
        status: "streaming",
        tool: {
          name: "shell",
          kind: "command",
          status: "running",
          input: "x".repeat(50_000),
          output: "y".repeat(50_000),
        },
      }),
    ]);
    const kept = store.earlier("chief")[0].message;
    expect(kept.status).toBe("interrupted");
    expect(kept.tool?.status).toBe("failed");
    expect(kept.tool?.output?.length).toBeLessThan(2_100);
  });

  it("remembers who covers for a coworker, and forgets everything with the coworker", async () => {
    const store = new AiSwitchStore(root);
    await store.setCover("chief", {
      model: "gpt-5.5",
      reasoningEffort: "medium",
      threadId: "thread-1",
      coveringModel: "opencode-free",
      since: new Date().toISOString(),
      stayUntil: Date.now() + 60_000,
    });
    const again = new AiSwitchStore(root);
    await again.load();
    expect(again.covers().chief?.coveringModel).toBe("opencode-free");
    await again.forget("chief");
    expect(again.covers().chief).toBeUndefined();
    expect(again.pending("chief")).toBeNull();
    expect(again.earlier("chief")).toEqual([]);
  });
});
