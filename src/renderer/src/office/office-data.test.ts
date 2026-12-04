import { describe, expect, it } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "../../../shared/ipc";
import { finishedToday, readNews } from "./office-data";

function delivery(patch: Partial<QueueDelivery> & { id: string }): QueueDelivery {
  return {
    messageId: `m-${patch.id}`,
    recipientBotId: "asha",
    sender: { kind: "user" },
    text: "",
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position: null,
    turnId: null,
    error: null,
    createdAt: "2026-12-04T09:00:00",
    ...patch,
  };
}

const queues = (...deliveries: QueueDelivery[]): Record<string, QueueSnapshot> => ({
  all: { botId: "asha", paused: false, deliveries },
});

const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 11, day, hour, minute).toISOString();

describe("today's finished tasks", () => {
  it("counts only tasks completed today, by the user's own day", () => {
    const now = new Date(2026, 11, 4, 15, 0, 0);
    const state = queues(
      delivery({ id: "1", status: "completed", createdAt: at(4, 0, 5) }),
      delivery({ id: "2", status: "completed", createdAt: at(4, 14, 0) }),
      delivery({ id: "3", status: "completed", createdAt: at(3, 23, 50) }),
      delivery({ id: "4", status: "running", createdAt: at(4, 14, 30) }),
      delivery({ id: "5", status: "failed", createdAt: at(4, 14, 30) }),
      delivery({ id: "6", status: "completed", createdAt: "not a date" }),
    );
    expect(finishedToday(state, now)).toBe(2);
    expect(finishedToday({}, now)).toBe(0);
    expect(finishedToday({ gone: undefined }, now)).toBe(0);
  });
});

describe("what changed in the queues", () => {
  it("reports nothing on the first look", () => {
    const first = readNews(
      null,
      queues(delivery({ id: "1", sender: { kind: "bot", botId: "mitra" }, status: "running" })),
    );
    expect(first.messages).toEqual([]);
    expect(first.finished).toEqual([]);
    expect(first.memory.get("1")).toBe("running");
  });

  it("sees a new message from one coworker to another", () => {
    const before = readNews(null, queues());
    const snapshot = queues(
      delivery({ id: "1", sender: { kind: "bot", botId: "mitra" }, recipientBotId: "asha" }),
      delivery({ id: "2", sender: { kind: "user" }, recipientBotId: "asha" }),
      delivery({ id: "3", sender: { kind: "bot", botId: "asha" }, recipientBotId: "asha" }),
      delivery({ id: "4", sender: { kind: "bot", botId: "vikram" }, status: "completed" }),
    );
    const after = readNews(before.memory, snapshot);
    // Not the owner's message, not a note to oneself, not something already over.
    expect(after.messages).toEqual([{ from: "mitra", to: "asha" }]);
    // The same snapshot again is not news.
    expect(readNews(after.memory, snapshot).messages).toEqual([]);
  });

  it("sees a task finish once, and never calls a stopped or failed task finished", () => {
    const running = readNews(
      null,
      queues(
        delivery({ id: "1", status: "running", recipientBotId: "asha" }),
        delivery({ id: "2", status: "running", recipientBotId: "vikram" }),
        delivery({ id: "3", status: "running", recipientBotId: "kabir" }),
        delivery({ id: "4", status: "completed", recipientBotId: "neha" }),
      ),
    );
    const after = queues(
      delivery({ id: "1", status: "completed", recipientBotId: "asha" }),
      delivery({ id: "2", status: "interrupted", recipientBotId: "vikram" }),
      delivery({ id: "3", status: "failed", recipientBotId: "kabir" }),
      delivery({ id: "4", status: "completed", recipientBotId: "neha" }),
    );
    const done = readNews(running.memory, after);
    expect(done.finished).toEqual(["asha"]);
    expect(readNews(done.memory, after).finished).toEqual([]);
  });
});
