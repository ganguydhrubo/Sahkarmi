import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "../../../shared/ipc";
import { TaskQueueStrip, taskTitle, waitReason } from "./TaskQueueStrip";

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

describe("TaskQueueStrip finished work (owner's case: two failures were shown as '2 done')", () => {
  const strip = (snapshot: QueueSnapshot) =>
    render(() => (
      <TaskQueueStrip
        queue={snapshot}
        activeTurnId={null}
        onPause={noop}
        onResume={noop}
        onCancel={noop}
        onStop={noop}
      />
    ));

  it("counts two failures as zero done and keeps them in one quiet history", async () => {
    strip(
      queue([
        waiting("a", "What app is open on my screen right now?", 0, { status: "failed" }),
        waiting("b", "What app is open on my screen right now?", 0, { status: "failed" }),
      ]),
    );
    const history = screen.getByRole("button", { name: /Task history/ });
    expect(history.textContent).toContain("2 failed");
    expect(history.textContent).not.toMatch(/done/);
    expect(history).toHaveAttribute("aria-expanded", "false");
    // Idle: no zero counts, no Pause.
    expect(screen.queryByText(/queued/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
    await fireEvent.click(history);
    // History opens in the shared popover (loaded on demand), each task with its state in words.
    await vi.waitFor(() =>
      expect(document.querySelectorAll(".task-history-row.task-history-failed")).toHaveLength(2),
    );
  });

  it("keeps done, failed and stopped apart", () => {
    strip(
      queue([
        waiting("a", "One", 0, { status: "completed" }),
        waiting("b", "Two", 0, { status: "failed" }),
        waiting("c", "Three", 0, { status: "cancelled" }),
        waiting("d", "Four", 0, { status: "interrupted" }),
      ]),
    );
    expect(screen.getByRole("button", { name: /Task history/ }).textContent).toContain(
      "1 done · 1 failed · 2 stopped",
    );
  });

  it("shows nothing when no task has ever run, but keeps Resume while paused", () => {
    const { unmount } = strip(queue([]));
    expect(document.querySelector(".task-strip")).toBeNull();
    unmount();
    strip({ botId: "chief", paused: true, deliveries: [] });
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });
});

describe("TaskQueueStrip rows (reviewer's points on FIX-QUEUE)", () => {
  const five = () =>
    queue(["One", "Two", "Three", "Four", "Five"].map((text, i) => waiting(`w${i}`, text, i + 1)));
  const strip = () =>
    render(() => (
      <TaskQueueStrip
        queue={five()}
        activeTurnId={null}
        onPause={noop}
        onResume={noop}
        onCancel={noop}
        onStop={noop}
      />
    ));

  it("says how many more wait and opens the full waiting list", async () => {
    localStorage.removeItem("sahkarmi.taskStripFolded");
    strip();
    expect(document.querySelectorAll(".task-chip")).toHaveLength(3);
    const more = screen.getByRole("button", { name: "2 more waiting" });
    await fireEvent.click(more);
    expect(document.querySelectorAll(".task-chip")).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Show fewer" })).toBeInTheDocument();
  });

  it("folds to the one line from the counts and remembers it", async () => {
    localStorage.removeItem("sahkarmi.taskStripFolded");
    strip();
    const fold = screen.getByRole("button", { name: /5 waiting/ });
    expect(fold).toHaveAttribute("aria-expanded", "true");
    await fireEvent.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector(".task-chips")).toHaveAttribute("hidden");
    expect(screen.queryByRole("button", { name: "2 more waiting" })).toBeNull();
    expect(localStorage.getItem("sahkarmi.taskStripFolded")).toBe("1");
  });

  it("keeps a long name whole for the row to cut, not at 48 letters", () => {
    const long = "Send the 12 December invoices to the five clients who asked for them";
    expect(taskTitle(waiting("x", long, 1), 200)).toBe(long);
    expect(taskTitle(waiting("x", long, 1)).endsWith("…")).toBe(true);
  });
});
