import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import type { ConversationSnapshot, QueueSnapshot } from "../shared/ipc";
import type { DeliveryWaitPort } from "./delivery-wait";
import { PHONE_REPLY_LIMIT, schedulePhoneText, sendScheduleResultToPhone } from "./schedule-phone";

function port(status: "completed" | "failed", reply: string): DeliveryWaitPort {
  const events = new EventEmitter();
  return {
    listQueue: () =>
      ({
        deliveries: [{ id: "d1", status, turnId: "t1", error: status === "failed" ? "x" : null }],
      }) as unknown as QueueSnapshot,
    readConversation: async () =>
      ({
        messages: [{ author: "assistant", turnId: "t1", text: reply, itemType: "message" }],
      }) as unknown as ConversationSnapshot,
    on: (event, listener) => events.on(event, listener),
    off: (event, listener) => events.off(event, listener),
  };
}

const task = { botId: "emma", text: "Make today's sales summary", botName: "Emma" };

describe("scheduled task result to the phone", () => {
  it("sends the coworker's reply with the job and name", async () => {
    const send = vi.fn(async (_text: string) => undefined);
    const sent = await sendScheduleResultToPhone(
      port("completed", "Sales: Rs 42,000"),
      task,
      "d1",
      {
        phoneReady: () => true,
        send,
      },
    );
    expect(sent).toBe(true);
    expect(send).toHaveBeenCalledWith('🗓 Emma: "Make today\'s sales summary"\n\nSales: Rs 42,000');
  });

  it("does nothing, and does not wait, when no phone is connected", async () => {
    const send = vi.fn(async (_text: string) => undefined);
    const listQueue = vi.fn();
    const sent = await sendScheduleResultToPhone(
      { ...port("completed", "x"), listQueue },
      task,
      "d1",
      { phoneReady: () => false, send },
    );
    expect(sent).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(listQueue).not.toHaveBeenCalled();
  });

  it("a failed run says so in plain words with one next step", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async (_text: string) => undefined);
    const done = sendScheduleResultToPhone(port("failed", ""), task, "d1", {
      phoneReady: () => true,
      send,
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    vi.useRealTimers();
    expect(send.mock.calls[0]?.[0]).toBe(
      "🗓 Emma could not finish today's \"Make today's sales summary\". Open Sahkarmi to see why and run it again.",
    );
  });

  it("a long reply is cut, and says the rest is in the app", () => {
    const text = schedulePhoneText(task, { ok: true, reply: "a".repeat(PHONE_REPLY_LIMIT + 50) });
    expect(text.length).toBeLessThan(PHONE_REPLY_LIMIT + 120);
    expect(text).toContain("(The full result is in Sahkarmi.)");
  });
});
