import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "../../../shared/ipc";
import { TaskQueueStrip, waitReason } from "./TaskQueueStrip";

function waiting(id: string, text: string, position: number, extra: Partial<QueueDelivery> = {}) {
  return {
    id,
    messageId: `m-${id}`,
    recipientBotId: "chief",
    sender: { kind: "user" },
    text,
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position,
    turnId: null,
    error: null,
    createdAt: "2026-12-03T10:00:00.000Z",
    ...extra,
  } as QueueDelivery;
}

function queue(deliveries: QueueDelivery[]): QueueSnapshot {
  return { botId: "chief", paused: false, deliveries };
}

const noop = () => undefined;

describe("TaskQueueStrip waiting messages", () => {
  it("moves a waiting message up or down, with no move past either end", () => {
    const onMove = vi.fn();
    render(() => (
      <TaskQueueStrip
        queue={queue([waiting("a", "First job", 1), waiting("b", "Second job", 2)])}
        activeTurnId={null}
        onPause={noop}
        onResume={noop}
        onCancel={noop}
        onStop={noop}
        onMove={onMove}
        onEdit={async () => true}
      />
    ));
    const up = screen.getAllByRole("button", { name: /^Move up/ });
    const down = screen.getAllByRole("button", { name: /^Move down/ });
    expect((up[0] as HTMLButtonElement).disabled).toBe(true);
    expect((down[1] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(up[1]);
    fireEvent.click(down[0]);
    expect(onMove.mock.calls).toEqual([
      ["b", "up"],
      ["a", "down"],
    ]);
  });

  it("changes the words and closes once saved; coworkers' notes cannot be changed", async () => {
    const onEdit = vi.fn(async () => true);
    render(() => (
      <TaskQueueStrip
        queue={queue([
          waiting("a", "Send 10 invoices", 1),
          waiting("b", "Lead list ready", 2, { sender: { kind: "bot", botId: "sales" } }),
        ])}
        activeTurnId={null}
        onPause={noop}
        onResume={noop}
        onCancel={noop}
        onStop={noop}
        onMove={noop}
        onEdit={onEdit}
      />
    ));
    const editButtons = screen.getAllByRole("button", { name: /^Edit/ });
    expect(editButtons).toHaveLength(1);
    fireEvent.click(editButtons[0]);
    const box = screen.getByLabelText("Change this waiting message") as HTMLTextAreaElement;
    expect(box.value).toBe("Send 10 invoices");
    fireEvent.input(box, { target: { value: "Send 12 invoices" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(onEdit).toHaveBeenCalledWith("a", "Send 12 invoices"));
    await vi.waitFor(() =>
      expect(screen.queryByLabelText("Change this waiting message")).toBeNull(),
    );
  });

  it("says why the first message is waiting", () => {
    expect(waitReason(0, 1, false)).toBeNull();
    expect(waitReason(2, 1, true)).toBe("waitPaused");
    expect(waitReason(2, 1, false)).toBe("waitBusy");
    expect(waitReason(1, 0, false)).toBe("waitSlot");
    render(() => (
      <TaskQueueStrip
        queue={queue([waiting("a", "Send 10 invoices", 1)])}
        activeTurnId={null}
        onPause={noop}
        onResume={noop}
        onCancel={noop}
        onStop={noop}
      />
    ));
    expect(screen.getByTestId("task-wait-reason").textContent).toContain("Waiting to start");
  });
});
