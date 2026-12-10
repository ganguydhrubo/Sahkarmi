import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApprovalRequest, CoworkerStatus, QueueSnapshot } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { setOfficeCalm } from "../preferences";
import { OfficePreview, OfficeView } from "./OfficeView";
import {
  type FakeCanvas,
  type FakeFrames,
  installFakeCanvas,
  installFakeFrames,
} from "./test-canvas";

let fakeCanvas: FakeCanvas;
let frames: FakeFrames;
let visibility: DocumentVisibilityState = "visible";

beforeEach(() => {
  vi.useFakeTimers();
  fakeCanvas = installFakeCanvas();
  frames = installFakeFrames();
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
});

afterEach(() => {
  setOfficeCalm(false);
  frames.restore();
  fakeCanvas.restore();
  vi.useRealTimers();
});

/** Flips the Office's "less movement" switch. (jsdom's storage uses a 0 ms timer of its own.) */
function calm(on: boolean): void {
  setOfficeCalm(on);
  vi.advanceTimersByTime(1);
}

function show(next: DocumentVisibilityState): void {
  visibility = next;
  document.dispatchEvent(new Event("visibilitychange"));
}

const bot = (id: string, name: string, role: string) => ({ id, name, role }) as BotProfile;

const approval = {
  id: "approval-7",
  botId: "vikram",
  title: "Send the invoice to Mehta Traders",
  status: "pending",
  details: "",
  category: "other",
  amount: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  decidedAt: null,
  note: null,
} satisfies ApprovalRequest;

function setup(
  options: {
    statuses?: Record<string, CoworkerStatus>;
    approvals?: ApprovalRequest[];
    queues?: Record<string, QueueSnapshot>;
  } = {},
) {
  const [bots, setBots] = createSignal<BotProfile[]>([
    bot("asha", "Asha", "Accounts"),
    bot("vikram", "Vikram", "Sales"),
    bot("mitra", "Mitra", "Chief of staff"),
  ]);
  const [statuses, setStatuses] = createSignal<Record<string, CoworkerStatus>>(
    options.statuses ?? { asha: "working", vikram: "waiting", mitra: "idle" },
  );
  const [queues, setQueues] = createSignal<Record<string, QueueSnapshot>>(options.queues ?? {});
  const onOpenCoworker = vi.fn();
  const onDecide = vi.fn(async () => undefined);
  const onSendMessage = vi.fn(async () => true);
  const view = render(() => (
    <div>
      <p>The chat is still here</p>
      <OfficeView
        bots={bots()}
        statuses={statuses()}
        work={{ asha: { kind: "writing", line: "Writing the sales summary" } as never }}
        approvals={options.approvals ?? [approval]}
        queues={queues()}
        onOpenCoworker={onOpenCoworker}
        onDecide={onDecide}
        onSendMessage={onSendMessage}
      />
    </div>
  ));
  return { ...view, setBots, setStatuses, setQueues, onOpenCoworker, onDecide, onSendMessage };
}

describe("Office screen", () => {
  it("shows the room, the counts and one button per coworker with their state", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Office" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Pixel office with 3 coworkers" })).toBeInTheDocument();
    expect(screen.getByText("1 working")).toBeInTheDocument();
    expect(screen.getByText("1 waiting for you")).toBeInTheDocument();
    expect(screen.getByText("1 resting")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Coworkers in the office" });
    expect(list.querySelectorAll("button")).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: "Asha, Accounts. Working: Writing the sales summary" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Vikram, Sales. Waiting for your OK: Send the invoice to Mehta Traders",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mitra, Chief of staff. Resting" }),
    ).toBeInTheDocument();
  });

  it("keyboard: focus shows name, role and task; activating opens a quick look in the Office", () => {
    const { onOpenCoworker, container } = setup();
    const asha = screen.getByRole("button", { name: /^Asha/ });
    asha.focus();
    const tip = container.querySelector(".office-tip");
    expect(tip).toHaveTextContent("Asha");
    expect(tip).toHaveTextContent("Accounts");
    expect(tip).toHaveTextContent("Working: Writing the sales summary");
    fireEvent.click(asha);
    const peek = screen.getByRole("dialog", { name: "Quick look at Asha" });
    expect(peek).toHaveTextContent("Working: Writing the sales summary");
    // The Office stays: the room is still there behind the quick look.
    expect(screen.getByRole("img", { name: "Pixel office with 3 coworkers" })).toBeInTheDocument();
    expect(onOpenCoworker).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Open full chat/ }));
    expect(onOpenCoworker).toHaveBeenCalledWith("asha");
    asha.blur();
    expect(container.querySelector(".office-tip")).toBeNull();
  });

  it("a coworker waiting at the counter: OK from the quick look, without leaving the Office", async () => {
    const { onDecide } = setup();
    fireEvent.click(screen.getByRole("button", { name: /^Vikram/ }));
    const peek = screen.getByRole("dialog", { name: "Quick look at Vikram" });
    expect(peek).toHaveTextContent("Send the invoice to Mehta Traders");
    fireEvent.click(screen.getByRole("button", { name: "Allow once" }));
    await waitFor(() => expect(onDecide).toHaveBeenCalledWith("approval-7", "approved", ""));
  });

  it("a coworker waiting for something else than an approval gets no OK buttons", () => {
    setup({ approvals: [] });
    fireEvent.click(screen.getByRole("button", { name: "Vikram, Sales. Waiting for your OK" }));
    screen.getByRole("dialog", { name: "Quick look at Vikram" });
    expect(screen.queryByRole("button", { name: "Allow once" })).toBeNull();
  });

  it("a short message from the quick look goes to that coworker; Esc closes it", async () => {
    const { onSendMessage } = setup();
    fireEvent.click(screen.getByRole("button", { name: /^Mitra/ }));
    const box = screen.getByRole("textbox", { name: "Message Mitra…" });
    fireEvent.input(box, { target: { value: "Please check the stock list" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(onSendMessage).toHaveBeenCalledWith("mitra", "Please check the stock list"),
    );
    expect(await screen.findByText("Sent. Mitra has it.")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Quick look at Mitra" })).toBeNull();
  });

  it("mouse: hover shows the coworker, a click opens the quick look", () => {
    const { onOpenCoworker, container } = setup();
    const canvas = screen.getByRole("img") as HTMLCanvasElement;
    // The room is drawn 1:1 in this test: screen pixels are room pixels.
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect;
    // Asha has the first desk (cell corner 16, 112).
    fireEvent.mouseMove(canvas, { clientX: 30, clientY: 125 });
    expect(container.querySelector(".office-tip")).toHaveTextContent("Asha");
    expect(canvas).toHaveClass("office-canvas-pointing");
    fireEvent.click(canvas, { clientX: 30, clientY: 125 });
    expect(screen.getByRole("dialog", { name: "Quick look at Asha" })).toBeInTheDocument();
    expect(onOpenCoworker).not.toHaveBeenCalled();
    // Empty floor: nothing to point at, nothing new opens.
    fireEvent.mouseMove(canvas, { clientX: 5, clientY: 100 });
    expect(container.querySelector(".office-tip")).toBeNull();
    fireEvent.click(canvas, { clientX: 5, clientY: 100 });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("the whiteboard and the switch open the Board", () => {
    const onOpenBoard = vi.fn();
    render(() => (
      <OfficeView
        bots={[bot("asha", "Asha", "Accounts")]}
        statuses={{ asha: "idle" }}
        work={{}}
        approvals={[]}
        queues={{}}
        onOpenCoworker={() => undefined}
        onDecide={async () => undefined}
        onSendMessage={async () => true}
        onOpenBoard={onOpenBoard}
      />
    ));
    const canvas = screen.getByRole("img") as HTMLCanvasElement;
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect;
    // The whiteboard hangs at room pixels 156..204 x 9..35.
    fireEvent.mouseMove(canvas, { clientX: 180, clientY: 20 });
    expect(canvas).toHaveAttribute("title", "Open the Board");
    fireEvent.click(canvas, { clientX: 180, clientY: 20 });
    expect(onOpenBoard).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Board" }));
    expect(onOpenBoard).toHaveBeenCalledTimes(2);
  });

  it("updates live: a new coworker gets a button, a renamed one a new name", () => {
    const { setBots, setStatuses } = setup();
    setBots((current) => [...current, bot("neha", "Neha", "Support")]);
    expect(screen.getByRole("button", { name: "Neha, Support. Resting" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Pixel office with 4 coworkers" })).toBeInTheDocument();
    setBots((current) =>
      current.map((entry) =>
        entry.id === "mitra" ? bot("mitra", "Meera", "Chief of staff") : entry,
      ),
    );
    expect(screen.getByRole("button", { name: /^Meera/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Mitra/ })).toBeNull();
    setStatuses({ asha: "error", vikram: "idle", mitra: "working", neha: "idle" });
    expect(
      screen.getByRole("button", { name: "Asha, Accounts. Stuck, needs a look" }),
    ).toBeInTheDocument();
  });

  it("shows today's finished count and announces a finished task", () => {
    const today = new Date();
    const delivery = (status: "running" | "completed") => ({
      id: "d1",
      messageId: "m1",
      recipientBotId: "asha",
      sender: { kind: "user" as const },
      text: "",
      attachments: [],
      replyToMessageId: null,
      status,
      position: null,
      turnId: null,
      error: null,
      createdAt: today.toISOString(),
    });
    const { setQueues } = setup({
      queues: { asha: { botId: "asha", paused: false, deliveries: [delivery("running")] } },
    });
    expect(screen.getByText("Done today: 0")).toBeInTheDocument();
    setQueues({ asha: { botId: "asha", paused: false, deliveries: [delivery("completed")] } });
    expect(screen.getByText("Done today: 1")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Asha finished a task");
  });

  it("has a friendly note when there are no coworkers yet", () => {
    const { setBots } = setup();
    setBots([]);
    expect(
      screen.getByText("No coworkers yet. Add one and a desk appears here."),
    ).toBeInTheDocument();
  });
});

describe("Office screen: cost when nobody looks", () => {
  it("runs no timer and no frame after it is closed", () => {
    const { unmount } = setup();
    frames.run();
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    const requests = frames.request.mock.calls.length;
    const drawn = fakeCanvas.calls.drawImage;
    vi.advanceTimersByTime(60_000);
    show("hidden");
    show("visible");
    expect(frames.request.mock.calls.length).toBe(requests);
    expect(fakeCanvas.calls.drawImage).toBe(drawn);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops while the window is hidden or minimised, and comes back after", () => {
    const { setStatuses } = setup();
    frames.run();
    show("hidden");
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    const requests = frames.request.mock.calls.length;
    const drawn = fakeCanvas.calls.drawImage;
    vi.advanceTimersByTime(60_000);
    setStatuses({ asha: "idle", vikram: "working", mitra: "waiting" });
    expect(frames.request.mock.calls.length).toBe(requests);
    expect(fakeCanvas.calls.drawImage).toBe(drawn);
    show("visible");
    expect(vi.getTimerCount()).toBe(1);
    frames.run();
    expect(fakeCanvas.calls.drawImage).toBeGreaterThan(drawn);
  });

  it("stops listening for team handoffs when closed", () => {
    const stop = vi.fn();
    const onEvent = vi.fn(() => stop);
    vi.stubGlobal("sahkarmi", { agent: { onEvent } });
    const { unmount } = setup();
    expect(onEvent).toHaveBeenCalledTimes(1);
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe("Office screen: reduced motion", () => {
  it("with the Office's own switch: no timer at all, states stay readable", () => {
    calm(true);
    setup();
    frames.run();
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    expect(
      screen.getByRole("button", { name: /^Vikram, Sales. Waiting for your OK/ }),
    ).toBeInTheDocument();
  });

  it("follows the computer's own setting", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    setup();
    frames.run();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("switching it on while open stops the timer; off starts it again", () => {
    setup();
    frames.run();
    expect(vi.getTimerCount()).toBe(1);
    calm(true);
    expect(vi.getTimerCount()).toBe(0);
    calm(false);
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe("Office screen: when drawing fails", () => {
  it("only the Office shows the error; Retry draws it again", () => {
    setup();
    frames.run();
    fakeCanvas.breakDrawing(true);
    vi.advanceTimersByTime(500);
    frames.run();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not draw the office");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Everything else in Sahkarmi keeps working.",
    );
    // The rest of the app is untouched, and nothing of the Office is left running.
    expect(screen.getByText("The chat is still here")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Office" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);

    fakeCanvas.breakDrawing(false);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("img", { name: "Pixel office with 3 coworkers" })).toBeInTheDocument();
    frames.run();
    expect(vi.getTimerCount()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: /^Asha/ }));
    expect(screen.getByRole("dialog", { name: "Quick look at Asha" })).toBeInTheDocument();
  });

  it("shows the same note when the canvas cannot start at all", () => {
    fakeCanvas.restore();
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    setup();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not draw the office");
    expect(screen.getByText("The chat is still here")).toBeInTheDocument();
    spy.mockRestore();
    fakeCanvas = installFakeCanvas();
  });
});

describe("OfficePreview", () => {
  it("draws a small live office and leaves nothing running when removed", () => {
    const { unmount } = render(() => <OfficePreview />);
    expect(
      screen.getByRole("img", { name: "A small live preview of the pixel office" }),
    ).toBeInTheDocument();
    frames.run();
    expect(fakeCanvas.calls.drawImage).toBeGreaterThan(0);
    expect(vi.getTimerCount()).toBe(1);
    show("hidden");
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    show("visible");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
  });
});
