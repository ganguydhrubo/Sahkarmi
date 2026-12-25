import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveContext } from "../../../shared/ipc";
import HandsOnPanel from "./HandsOnPanel";

const context = (extra: Partial<LiveContext> = {}): LiveContext => ({
  nonce: 0,
  bot: { id: "maya", name: "Maya" },
  chosen: false,
  team: [{ id: "maya", name: "Maya" }],
  busy: false,
  turnId: null,
  steps: [],
  latestReply: null,
  answer: null,
  approval: null,
  approvalBot: null,
  waiting: 0,
  secureWaiting: false,
  line: null,
  ...extra,
});

let push: (context: LiveContext) => void;
const live = {
  context: vi.fn(async (): Promise<LiveContext | null> => null),
  onContext: vi.fn((listener: typeof push) => {
    push = listener;
    return () => undefined;
  }),
  approvalShown: vi.fn(async () => undefined),
  closePopup: vi.fn(async () => undefined),
  stop: vi.fn(async () => ({})),
  command: vi.fn(async () => true),
  realtimeOptions: vi.fn(async () => []),
};
const decide = vi.fn(async () => undefined);

beforeEach(() => {
  vi.clearAllMocks();
  window.sahkarmi = {
    ...window.sahkarmi,
    live,
    approvals: { decide },
  } as unknown as typeof window.sahkarmi;
});

describe("the Open Dive pop-up window (B0)", () => {
  it("belongs to no coworker until one is chosen, and closes with its X", async () => {
    render(() => <HandsOnPanel />);
    push(context());
    expect(await screen.findByText(/open approvals/i)).toBeInTheDocument();
    expect(screen.queryByText(/Maya/)).toBeNull();
    push(context({ chosen: true }));
    expect(await screen.findByText(/Maya/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(live.closePopup).toHaveBeenCalled();
  });

  it("shows one waiting request, says which one it shows, and answers it with a click", async () => {
    render(() => <HandsOnPanel />);
    const approval = {
      id: "a1",
      botId: "maya",
      title: "Send the invoice",
      details: "",
      category: "message",
      amount: null,
      status: "pending",
      createdAt: new Date().toISOString(),
    } as unknown as NonNullable<LiveContext["approval"]>;
    push(context({ approval, approvalBot: { id: "maya", name: "Maya" }, waiting: 1 }));
    expect(await screen.findByText("Send the invoice")).toBeInTheDocument();
    expect(live.approvalShown).toHaveBeenLastCalledWith("a1");
    fireEvent.click(screen.getByRole("button", { name: /Allow once/ }));
    await waitFor(() =>
      expect(decide).toHaveBeenCalledWith({ approvalId: "a1", decision: "approved", note: null }),
    );
    push(context());
    await waitFor(() => expect(live.approvalShown).toHaveBeenLastCalledWith(null));
    expect(screen.queryByText("Send the invoice")).toBeNull();
  });

  it("says what to do when there is no coworker yet", async () => {
    render(() => <HandsOnPanel />);
    push(context({ bot: null, team: [] }));
    expect(await screen.findByText(/Make a coworker first/)).toBeInTheDocument();
  });
});
