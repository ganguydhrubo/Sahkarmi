// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConversationMessage, ConversationSnapshot, QueueDelivery } from "../shared/ipc";
import {
  conversationFingerprint,
  mergeConversationSnapshots,
  newAssistantMessage,
  normalizeCompletionStatus,
  plainAnswer,
  sameMailboxMessage,
  snapshotFromThread,
  sortConversationMessages,
  windowedSnapshot,
} from "./conversation-snapshots";
import type { DeliveryContext } from "./mailbox-store";
import type { ThreadResponse } from "./protocol";

function msg(id: string, extra: Partial<ConversationMessage> = {}): ConversationMessage {
  return {
    id,
    author: "assistant",
    text: `text of ${id}`,
    createdAt: "2026-11-01T00:00:00.000Z",
    status: "completed",
    ...extra,
  };
}

function snap(messages: ConversationMessage[], extra: Partial<ConversationSnapshot> = {}) {
  return {
    botId: "bot-1",
    threadId: "th-1",
    activeTurnId: null,
    revision: 4,
    messages,
    ...extra,
  } satisfies ConversationSnapshot;
}

it("ChatGPT's own file marks are shown as the file they name, never as code", () => {
  const mark = ':codex-file-citation{path="C:\\Work\\stock.pdf" purpose="source"}';
  expect(plainAnswer(`The total is 49 ${mark}.`)).toBe("The total is 49 (C:\\Work\\stock.pdf).");
  expect(plainAnswer('Done :codex-other{x="1"}')).toBe("Done");
  // A line for its own app only; the same signs inside a sentence or a code block stay.
  expect(plainAnswer('::browser-complete{title="Displayed greeting"}\n\nHello')).toBe("Hello");
  expect(plainAnswer('Hello\n::git-commit{cwd="C:\\x"}')).toBe("Hello");
  expect(plainAnswer('Write ::note{a="1"} there')).toBe('Write ::note{a="1"} there');
  expect(plainAnswer('```\n::note{a="1"}\n```')).toBe('```\n::note{a="1"}\n```');
  // Text that only looks alike (a style rule) is the answer itself.
  const rule = '::after{content: "x"; color: red}';
  expect(plainAnswer(rule)).toBe(rule);
  expect(plainAnswer("Nothing here: {path}")).toBe("Nothing here: {path}");
  const thread = {
    id: "th",
    turns: [{ id: "t", items: [{ id: "i", type: "agentMessage", text: `49 ${mark}` }] }],
  } as unknown as ThreadResponse["thread"];
  const text = (chatGpt: boolean) =>
    snapshotFromThread("bot-1", thread, () => null, chatGpt).messages.at(-1)?.text;
  expect(text(true)).toBe("49 (C:\\Work\\stock.pdf)");
  // Another AI may write such signs as the text itself (some page tools use them).
  expect(text(false)).toBe(`49 ${mark}`);
});

function delivery(id: string, extra: Partial<QueueDelivery> = {}): QueueDelivery {
  return {
    id,
    messageId: `m-${id}`,
    recipientBotId: "bot-1",
    sender: { kind: "user" },
    text: `delivered ${id}`,
    attachments: [],
    replyToMessageId: null,
    status: "completed",
    position: null,
    turnId: null,
    error: null,
    createdAt: "2026-11-02T08:00:00.000Z",
    ...extra,
  };
}

function finder(contexts: DeliveryContext[]) {
  return (id: string) => contexts.find((context) => context.delivery.id === id) ?? null;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("windowedSnapshot", () => {
  const many = snap([msg("a"), msg("b"), msg("c"), msg("d")], {
    plan: { turnId: "t", explanation: null, steps: [] },
  });

  it("copies everything and drops earlierCount when no window is needed", () => {
    const input = { ...many, earlierCount: 9 };
    for (const limit of [undefined, 0, 4, 10]) {
      const result = windowedSnapshot(input, limit);
      expect(result).not.toHaveProperty("earlierCount");
      expect(result.messages.map((m) => m.id)).toEqual(["a", "b", "c", "d"]);
      expect(result.messages[0]).not.toBe(input.messages[0]);
    }
    expect(input.earlierCount).toBe(9);
  });

  it("keeps the newest messages and counts the rest", () => {
    const result = windowedSnapshot(many, 2);
    expect(result.messages.map((m) => m.id)).toEqual(["c", "d"]);
    expect(result.earlierCount).toBe(2);
    expect(result.plan).toEqual(many.plan);
    expect(result.plan).not.toBe(many.plan);
    expect(result.revision).toBe(4);
    expect(many.messages).toHaveLength(4);
  });
});

describe("conversationFingerprint", () => {
  const base = snap(
    [
      msg("a", {
        tool: { name: "Run", kind: "command", status: "running", input: "x", output: null },
      }),
      msg("b", {
        text: `${"long ".repeat(20)}ending words here`,
        delivery: { id: "d", status: "queued", position: 1 },
      }),
    ],
    { plan: { turnId: "t1", explanation: null, steps: [{ text: "step", status: "pending" }] } },
  );
  const fp = conversationFingerprint(base);

  it("is stable for an equal copy and ignores bot, revision, time and author", () => {
    expect(conversationFingerprint(structuredClone(base))).toBe(fp);
    const changed = structuredClone(base);
    changed.botId = "other";
    changed.revision = 99;
    changed.messages[0] = { ...changed.messages[0], createdAt: "2030-01-01T00:00:00Z" };
    changed.messages[1] = { ...changed.messages[1], author: "user" };
    expect(conversationFingerprint(changed)).toBe(fp);
  });

  it("ignores a same-length edit away from the end of a long text", () => {
    const changed = structuredClone(base);
    changed.messages[1].text = `LONG ${changed.messages[1].text.slice(5)}`;
    expect(conversationFingerprint(changed)).toBe(fp);
  });

  it("treats a null plan like a missing one", () => {
    const withoutPlan = snap(base.messages);
    expect(conversationFingerprint({ ...withoutPlan, plan: null })).toBe(
      conversationFingerprint(withoutPlan),
    );
  });

  const changes: Array<[string, (s: ConversationSnapshot) => void]> = [
    [
      "thread id",
      (s) => {
        s.threadId = "th-2";
      },
    ],
    [
      "active turn",
      (s) => {
        s.activeTurnId = "turn-9";
      },
    ],
    [
      "message count",
      (s) => {
        s.messages.pop();
      },
    ],
    [
      "message order",
      (s) => {
        s.messages.reverse();
      },
    ],
    [
      "message id",
      (s) => {
        s.messages[0].id = "z";
      },
    ],
    [
      "status",
      (s) => {
        s.messages[0].status = "failed";
      },
    ],
    [
      "text ending",
      (s) => {
        s.messages[1].text = `${s.messages[1].text.slice(0, -1)}!`;
      },
    ],
    [
      "text length",
      (s) => {
        s.messages[0].text += "+";
      },
    ],
    [
      "item type",
      (s) => {
        s.messages[0].itemType = "commentary";
      },
    ],
    [
      "tool status",
      (s) => {
        if (s.messages[0].tool) s.messages[0].tool.status = "completed";
      },
    ],
    [
      "tool size",
      (s) => {
        if (s.messages[0].tool) s.messages[0].tool.output = "done";
      },
    ],
    [
      "attachments",
      (s) => {
        s.messages[0].attachments = [{} as never];
      },
    ],
    [
      "delivery status",
      (s) => {
        if (s.messages[1].delivery) s.messages[1].delivery.status = "running";
      },
    ],
    [
      "delivery position",
      (s) => {
        if (s.messages[1].delivery) s.messages[1].delivery.position = 2;
      },
    ],
    [
      "reaction",
      (s) => {
        s.messages[0].reaction = "👍";
      },
    ],
    [
      "citations",
      (s) => {
        s.messages[0].citations = [{} as never];
      },
    ],
    [
      "plan turn",
      (s) => {
        if (s.plan) s.plan.turnId = "t2";
      },
    ],
    [
      "plan step status",
      (s) => {
        if (s.plan) s.plan.steps[0].status = "completed";
      },
    ],
    [
      "plan step text",
      (s) => {
        if (s.plan) s.plan.steps[0].text = "a longer step";
      },
    ],
    [
      "plan removed",
      (s) => {
        delete s.plan;
      },
    ],
  ];
  for (const [name, change] of changes) {
    it(`changes with ${name}`, () => {
      const copy = structuredClone(base) as ConversationSnapshot;
      change(copy);
      expect(conversationFingerprint(copy)).not.toBe(fp);
    });
  }
});

describe("sameMailboxMessage", () => {
  it("is true for the same object and for copies that differ only in reaction", () => {
    const left = msg("a", { reaction: "👍" });
    expect(sameMailboxMessage(left, left)).toBe(true);
    expect(sameMailboxMessage(left, { ...left, reaction: "🎉" })).toBe(true);
    expect(sameMailboxMessage(msg("a"), msg("a", { reaction: "❤️" }))).toBe(true);
  });

  it("is false when any other field differs", () => {
    expect(sameMailboxMessage(msg("a"), msg("a", { text: "other" }))).toBe(false);
    expect(sameMailboxMessage(msg("a"), msg("b"))).toBe(false);
    expect(sameMailboxMessage(msg("a"), msg("a", { status: "failed" }))).toBe(false);
  });
});

describe("snapshotFromThread", () => {
  it("builds user, tool and assistant messages with times from the turn start", () => {
    const thread: ThreadResponse["thread"] = {
      id: "th-7",
      turns: [
        {
          id: "turn-1",
          status: "completed",
          startedAt: 1_700_000_000,
          items: [
            {
              type: "userMessage",
              id: "u1",
              content: [
                { type: "text", text: "line one" },
                { type: "image" },
                { type: "text", text: "line two" },
              ],
            },
            { type: "reasoning", id: "r1", text: "hidden" },
            { type: "agentMessage", id: "c1", text: "looking", phase: "commentary" },
            {
              type: "commandExecution",
              id: "cmd1",
              command: "dir",
              aggregatedOutput: "ok",
              status: "inProgress",
            },
            { type: "agentMessage", id: "a1", text: "all done" },
            { type: "agentMessage", id: "a2", text: "" },
            { type: "agentMessage", text: "no id" },
          ],
        },
      ],
    };
    const result = snapshotFromThread("bot-5", thread, () => null);
    const at = (offset: number) => new Date(1_700_000_000_000 + offset).toISOString();

    expect(result).toEqual({
      botId: "bot-5",
      threadId: "th-7",
      activeTurnId: null,
      revision: 0,
      messages: [
        {
          id: "u1",
          turnId: "turn-1",
          author: "user",
          source: "user",
          text: "line one\nline two",
          createdAt: at(0),
          status: "completed",
        },
        {
          id: "c1",
          turnId: "turn-1",
          author: "assistant",
          text: "looking",
          createdAt: at(2),
          status: "completed",
          itemType: "commentary",
        },
        {
          id: "cmd1",
          turnId: "turn-1",
          author: "assistant",
          text: "",
          createdAt: at(3),
          status: "completed",
          itemType: "toolCall",
          tool: expect.objectContaining({ kind: "command", status: "completed" }),
        },
        {
          id: "a1",
          turnId: "turn-1",
          author: "assistant",
          text: "all done",
          createdAt: at(4),
          status: "completed",
          itemType: "agentMessage",
        },
      ],
    });
    expect(result).not.toHaveProperty("plan");
    expect(result).not.toHaveProperty("earlierCount");
  });

  it("uses the mailbox delivery for ids, sender, text and time", () => {
    const fromBot = delivery("d-bot", {
      sender: { kind: "bot", botId: "bot-writer" },
      text: "from the writer",
      replyToMessageId: "prev",
      attachments: [{ id: "f1", name: "a.txt", size: 3 } as QueueDelivery["attachments"][number]],
      status: "running",
      position: 0,
      createdAt: "2026-11-03T09:00:00.000Z",
    });
    const thread: ThreadResponse["thread"] = {
      id: "th",
      turns: [
        {
          id: "t1",
          status: "failed",
          startedAt: 1,
          items: [
            {
              type: "userMessage",
              id: "u1",
              clientId: "d-bot",
              content: [{ type: "text", text: "raw" }],
            },
            { type: "agentMessage", id: "a1", text: "oops" },
          ],
        },
      ],
    };
    const result = snapshotFromThread(
      "bot-1",
      thread,
      finder([{ delivery: fromBot, managedAttachments: [] }]),
    );
    expect(result.messages[0]).toMatchObject({
      id: "d-bot",
      turnId: "t1",
      author: "agent",
      source: "agent",
      senderBotId: "bot-writer",
      replyToMessageId: "prev",
      attachments: fromBot.attachments,
      delivery: { id: "d-bot", status: "running", position: 0 },
      text: "from the writer",
      createdAt: "2026-11-03T09:00:00.000Z",
      status: "completed",
    });
    expect(result.messages[1]).toMatchObject({
      id: "a1",
      status: "failed",
      createdAt: "2026-11-03T09:00:00.001Z",
    });
  });

  it("skips retried deliveries and user items with no text", () => {
    const thread: ThreadResponse["thread"] = {
      id: "th",
      turns: [
        {
          id: "t1",
          startedAt: 100,
          items: [
            {
              type: "userMessage",
              id: "u1",
              clientId: "d1",
              content: [{ type: "text", text: "x" }],
            },
            { type: "userMessage", id: "u2", clientId: "d2", content: [{ type: "image" }] },
            { type: "userMessage", id: "u3", content: [{ type: "text", text: "kept" }] },
          ],
        },
      ],
    };
    const result = snapshotFromThread(
      "b",
      thread,
      finder([
        { delivery: delivery("d1"), managedAttachments: [], retried: true },
        { delivery: delivery("d2"), managedAttachments: [] },
      ]),
    );
    expect(result.messages.map((m) => m.id)).toEqual(["u3"]);
  });

  it("chains turn times when a turn has no start and no delivery", () => {
    const thread: ThreadResponse["thread"] = {
      id: "th",
      turns: [
        {
          id: "t1",
          startedAt: 2_000,
          items: [
            { type: "agentMessage", id: "a", text: "1" },
            { type: "agentMessage", id: "b", text: "2" },
            { type: "agentMessage", id: "c", text: "3" },
          ],
        },
        { id: "t2", items: [{ type: "agentMessage", id: "d", text: "4" }] },
        { id: "t3" },
        { id: "t4", items: [{ type: "agentMessage", id: "e", text: "5" }] },
      ],
    };
    const result = snapshotFromThread("b", thread, () => null);
    expect(result.messages.map((m) => [m.id, m.createdAt])).toEqual([
      ["a", new Date(2_000_000).toISOString()],
      ["b", new Date(2_000_001).toISOString()],
      ["c", new Date(2_000_002).toISOString()],
      ["d", new Date(2_000_003).toISOString()],
      ["e", new Date(2_000_004).toISOString()],
    ]);
  });

  it("falls back to the current time for a first turn with no clue", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
    const result = snapshotFromThread(
      "b",
      { id: "th", turns: [{ id: "t", items: [{ type: "agentMessage", id: "a", text: "hi" }] }] },
      () => null,
    );
    expect(result.messages[0].createdAt).toBe("2026-12-01T12:00:00.000Z");
  });

  it("returns an empty chat for a thread without turns", () => {
    expect(snapshotFromThread("b", { id: "th" }, () => null)).toEqual({
      botId: "b",
      threadId: "th",
      activeTurnId: null,
      revision: 0,
      messages: [],
    });
  });

  it("leaves out plan tools", () => {
    const result = snapshotFromThread(
      "b",
      {
        id: "th",
        turns: [
          {
            id: "t",
            startedAt: 5,
            items: [{ type: "dynamicToolCall", id: "p", tool: "update_plan", arguments: {} }],
          },
        ],
      },
      () => null,
    );
    expect(result.messages).toEqual([]);
  });
});

describe("mergeConversationSnapshots", () => {
  it("lets live messages win and keeps the rest, sorted by time", () => {
    const stored = snap(
      [
        msg("old", { createdAt: "2026-01-01T00:00:00Z" }),
        msg("same", { text: "stored", createdAt: "2026-01-03T00:00:00Z" }),
      ],
      { threadId: "th-stored", revision: 1, plan: null, earlierCount: 3 },
    );
    const live = snap(
      [
        msg("same", { text: "live", createdAt: "2026-01-03T00:00:00Z" }),
        msg("new", { createdAt: "2026-01-02T00:00:00Z" }),
      ],
      { botId: "bot-live", threadId: null, activeTurnId: "turn-x", revision: 8 },
    );
    const merged = mergeConversationSnapshots(stored, live);
    expect(merged).toEqual({
      botId: "bot-live",
      threadId: "th-stored",
      activeTurnId: "turn-x",
      revision: 8,
      messages: [
        msg("old", { createdAt: "2026-01-01T00:00:00Z" }),
        msg("new", { createdAt: "2026-01-02T00:00:00Z" }),
        msg("same", { text: "live", createdAt: "2026-01-03T00:00:00Z" }),
      ],
    });
    expect(stored.messages.map((m) => m.id)).toEqual(["old", "same"]);
  });

  it("shows an answer once that the stored chat keeps under another number", () => {
    const answer = (id: string, text: string, more = {}) =>
      msg(id, { turnId: "t", author: "assistant", text, ...more });
    const ids = (stored: ConversationMessage[], live: ConversationMessage[]) =>
      mergeConversationSnapshots(snap(stored), snap(live)).messages.map((m) => m.id);
    expect(ids([answer("uuid", "Made it.")], [answer("t:assistant", "Made it.")])).toEqual([
      "t:assistant",
    ]);
    // Still being written: the live one goes on.
    const half = answer("t:assistant", "Made", { status: "streaming" });
    expect(ids([answer("uuid", "Made it.")], [half])).toEqual(["t:assistant"]);
    // The same words twice, in another turn, or another text: nothing is lost.
    expect(ids([answer("u1", "Done."), answer("u2", "Done.")], [answer("l1", "Done.")])).toEqual([
      "u2",
      "l1",
    ]);
    expect(ids([answer("u1", "Done.", { turnId: "s" })], [answer("l1", "Done.")])).toHaveLength(2);
    expect(ids([answer("u1", "First.")], [answer("l1", "Second.")])).toHaveLength(2);
  });

  it("prefers the live thread id when it has one", () => {
    expect(
      mergeConversationSnapshots(snap([], { threadId: "a" }), snap([], { threadId: "b" })).threadId,
    ).toBe("b");
  });
});

describe("sortConversationMessages", () => {
  it("orders by role within a turn before time", () => {
    const late = "2026-01-01T00:00:09Z";
    const early = "2026-01-01T00:00:01Z";
    const list = [
      msg("final", { turnId: "t", createdAt: early }),
      msg("outgoing", {
        turnId: "t",
        author: "agent",
        createdAt: early,
        exchange: {
          direction: "outgoing",
          messageId: "m",
          senderBotId: "s",
          recipientBotIds: [],
          replyToMessageId: null,
          deliveries: [],
        },
      }),
      msg("tool", { turnId: "t", itemType: "toolCall", createdAt: early }),
      msg("note", { turnId: "t", itemType: "commentary", createdAt: late }),
      msg("ask", { turnId: "t", author: "user", createdAt: late }),
    ];
    sortConversationMessages(list);
    expect(list.map((m) => m.id)).toEqual(["ask", "tool", "note", "outgoing", "final"]);
  });

  it("orders other messages by time and keeps unparsable ones in place", () => {
    const list = [
      msg("c", { turnId: "t3", createdAt: "2026-01-03T00:00:00Z" }),
      msg("a", { createdAt: "2026-01-01T00:00:00Z" }),
      msg("b", { turnId: "t2", createdAt: "2026-01-02T00:00:00Z" }),
    ];
    sortConversationMessages(list);
    expect(list.map((m) => m.id)).toEqual(["a", "b", "c"]);

    const withBad = [msg("x", { createdAt: "nonsense" }), msg("y", { createdAt: "also bad" })];
    sortConversationMessages(withBad);
    expect(withBad.map((m) => m.id)).toEqual(["x", "y"]);
  });

  it("is stable for equal times", () => {
    const list = ["p", "q", "r"].map((id) => msg(id));
    sortConversationMessages(list);
    expect(list.map((m) => m.id)).toEqual(["p", "q", "r"]);
  });
});

describe("small helpers", () => {
  it("newAssistantMessage starts an empty streaming answer stamped now", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-05T05:05:05.000Z"));
    expect(newAssistantMessage("m1", "t1")).toEqual({
      id: "m1",
      turnId: "t1",
      author: "assistant",
      text: "",
      createdAt: "2026-05-05T05:05:05.000Z",
      status: "streaming",
      itemType: "agentMessage",
    });
  });

  it("normalizeCompletionStatus keeps failed and interrupted only", () => {
    expect(normalizeCompletionStatus("failed")).toBe("failed");
    expect(normalizeCompletionStatus("interrupted")).toBe("interrupted");
    expect(normalizeCompletionStatus("completed")).toBe("completed");
    expect(normalizeCompletionStatus("inProgress")).toBe("completed");
    expect(normalizeCompletionStatus("")).toBe("completed");
  });
});
