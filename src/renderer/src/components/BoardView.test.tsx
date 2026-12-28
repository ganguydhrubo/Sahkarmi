import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type BoardActionResult,
  type BoardCardRecord,
  type BoardState,
  emptyBoardState,
} from "../../../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  QueueDelivery,
  QueueSnapshot,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { BoardView } from "./BoardView";
import { HomeBoardSummary } from "./HomeBoardSummary";

function bot(id: string, name: string, role: string): BotProfile {
  return {
    id,
    workspaceId: "ws",
    name,
    role,
    description: "",
    notifications: true,
    model: "opencode-free",
    reasoningEffort: "medium",
    threadId: null,
    accent: "neutral",
    avatarShape: "blob",
    avatarColor: "orange",
    time: "",
    preview: "",
  } as BotProfile;
}

const TEAM = [
  bot("mitra", "Mitra", "Team · Lead"),
  bot("asha", "Asha", "Team · Accounts"),
  bot("vikram", "Vikram", "Team · Sales"),
];

function delivery(id: string, botId: string, extra: Partial<QueueDelivery> = {}): QueueDelivery {
  return {
    id,
    messageId: `m-${id}`,
    recipientBotId: botId,
    sender: { kind: "user" },
    origin: "owner",
    text: `Task ${id}`,
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position: null,
    turnId: null,
    error: null,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    ...extra,
  };
}

function queues(...list: QueueDelivery[]): Record<string, QueueSnapshot> {
  const result: Record<string, QueueSnapshot> = {};
  for (const item of list) {
    const id = item.recipientBotId;
    result[id] ??= { botId: id, paused: false, deliveries: [] };
    result[id].deliveries.push(item);
  }
  return result;
}

function record(extra: Partial<BoardCardRecord> = {}): BoardCardRecord {
  const at = new Date().toISOString();
  return {
    id: "c1",
    title: "Make the GST summary",
    text: "Make the GST summary for last month",
    botId: "asha",
    createdAt: at,
    updatedAt: at,
    workspaceId: "ws",
    acceptanceCriteria: ["Totals match the sales sheet"],
    stage: "doing",
    deliveryId: null,
    deliveryIds: [],
    reviewerBotId: null,
    reviewDeliveryId: null,
    review: null,
    fixRounds: 0,
    waitReason: null,
    doneBy: null,
    movedByOwner: false,
    finishedAt: null,
    ...extra,
  };
}

const approval: ApprovalRequest = {
  id: "a1",
  botId: "vikram",
  title: "Send the offer email",
  details: "To 40 customers",
  category: "other",
  amount: null,
  status: "pending",
  createdAt: new Date().toISOString(),
  decidedAt: null,
  note: null,
};

interface Api {
  listeners: Set<(event: AgentEvent) => void>;
  board: {
    get: ReturnType<typeof vi.fn>;
    summary: ReturnType<typeof vi.fn>;
    createCard: ReturnType<typeof vi.fn>;
    move: ReturnType<typeof vi.fn>;
    reassign: ReturnType<typeof vi.fn>;
    setCoworkerReview: ReturnType<typeof vi.fn>;
  };
  readConversation: ReturnType<typeof vi.fn>;
  openAttachment: ReturnType<typeof vi.fn>;
  usage: ReturnType<typeof vi.fn>;
}

function install(state: BoardState = emptyBoardState()): Api {
  const listeners = new Set<(event: AgentEvent) => void>();
  const ok = async (): Promise<BoardActionResult> => ({ state });
  const api: Api = {
    listeners,
    board: {
      get: vi.fn(async () => state),
      summary: vi.fn(async () => ({ finishedYesterday: 0, waiting: 0 })),
      createCard: vi.fn(ok),
      move: vi.fn(ok),
      reassign: vi.fn(ok),
      setCoworkerReview: vi.fn(async (enabled: boolean) => ({ ...state, coworkerReview: enabled })),
    },
    readConversation: vi.fn(async (botId: string) => ({
      botId,
      threadId: null,
      activeTurnId: null,
      revision: 1,
      messages: [],
    })),
    openAttachment: vi.fn(async () => undefined),
    usage: vi.fn(async () => undefined),
  };
  (window as unknown as { sahkarmi: unknown }).sahkarmi = {
    board: api.board,
    orchestrator: { getRuns: vi.fn(async () => []) },
    usageSignals: { note: api.usage },
    agent: {
      onEvent: (listener: (event: AgentEvent) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      readConversation: api.readConversation,
      openAttachment: api.openAttachment,
    },
  };
  return api;
}

const QUEUES = queues(
  delivery("q", "asha", { text: "File the GST return" }),
  delivery("r", "mitra", { status: "running", turnId: "turn-r", text: "Plan the week" }),
  delivery("c", "vikram", { status: "completed", turnId: "turn-c", text: "Call the customer" }),
  delivery("f", "asha", { status: "failed", error: "No credit left", text: "Send reminders" }),
);

function show(
  props: Partial<Parameters<typeof BoardView>[0]> = {},
  state: BoardState = emptyBoardState(),
) {
  const api = install(state);
  const onOpenCoworker = vi.fn();
  const onOpenApprovals = vi.fn();
  const view = render(() => (
    <BoardView
      bots={TEAM}
      queues={QUEUES}
      approvals={[approval]}
      leadBotId="mitra"
      defaultBotId="asha"
      onOpenCoworker={onOpenCoworker}
      onOpenApprovals={onOpenApprovals}
      {...props}
    />
  ));
  return { api, onOpenCoworker, onOpenApprovals, ...view };
}

const column = (name: RegExp) => screen.getByRole("region", { name });
const columnCount = () => document.querySelectorAll("[data-column]").length;
const cardItem = (title: string) => {
  const item = screen.getByText(title).closest("li");
  if (!item) throw new Error(`no card ${title}`);
  return item as HTMLElement;
};

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  delete (window as unknown as { sahkarmi?: unknown }).sahkarmi;
});

describe("Board", () => {
  it("has a small thumb up and down on finished tasks only, and a second click takes it back", async () => {
    show();
    let given = {};
    const rateTurn = vi.fn(async (input?: { botId: string; turnId: string; feedback: unknown }) => {
      if (input)
        given = input.feedback ? { [`${input.botId}:${input.turnId}`]: input.feedback } : {};
      return given;
    });
    Object.assign(window.sahkarmi as object, { intelligence: { rateTurn } });
    const done = await waitFor(() => column(/^Done/));
    const good = () => within(done).getByRole("button", { name: "Good: Call the customer" });
    await waitFor(() => expect(good()).toHaveAttribute("aria-pressed", "false"));
    expect(screen.getAllByTitle("Good")).toHaveLength(1);
    fireEvent.click(good());
    await waitFor(() => expect(good()).toHaveAttribute("aria-pressed", "true"));
    fireEvent.click(good());
    await waitFor(() => expect(good()).toHaveAttribute("aria-pressed", "false"));
    expect(rateTurn).toHaveBeenLastCalledWith(expect.objectContaining({ feedback: null }));
  });

  it("shows the five columns with existing work in the right ones", async () => {
    show();
    await waitFor(() => expect(screen.getByText("File the GST return")).toBeInTheDocument());
    expect(screen.getByRole("heading", { level: 1, name: "Board" })).toBeInTheDocument();
    expect(within(column(/^To do/)).getByText("File the GST return")).toBeInTheDocument();
    expect(within(column(/^In progress/)).getByText("Plan the week")).toBeInTheDocument();
    expect(within(column(/^Done/)).getByText("Call the customer")).toBeInTheDocument();
    const needsOk = column(/^Needs your OK/);
    expect(within(column(/^To do/)).getByText("Send reminders")).toBeInTheDocument();
    expect(within(needsOk).getByText("Send the offer email")).toBeInTheDocument();
    expect(within(needsOk).getByText("Waiting for your OK")).toBeInTheDocument();
    // Failed work is kept apart from approvals (owner, 18 Dec).
    expect(within(needsOk).queryByText("Could not finish. Open the chat to see why.")).toBeNull();
    expect(
      within(column(/^To do/)).getByText("Could not finish. Open the chat to see why."),
    ).toBeInTheDocument();
    // An empty column says what it is for.
    expect(within(column(/^Review/)).getByText("Nothing is being checked.")).toBeInTheDocument();
    // Card: coworker name and how long it has run.
    expect(within(cardItem("Plan the week")).getByText("Mitra")).toBeInTheDocument();
    expect(within(cardItem("Plan the week")).getByText(/^Working for /)).toBeInTheDocument();
  });

  it("filters by coworker, by status and by what waits for the owner", async () => {
    show();
    await waitFor(() => expect(screen.getByText("Plan the week")).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Coworker"), { target: { value: "asha" } });
    expect(screen.queryByText("Plan the week")).not.toBeInTheDocument();
    expect(screen.getByText("File the GST return")).toBeInTheDocument();
    expect(screen.getByText("Send reminders")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Only waiting for me/ }));
    expect(screen.queryByText("File the GST return")).not.toBeInTheDocument();
    expect(screen.getByText("Send reminders")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "done" } });
    expect(columnCount()).toBe(1);
    expect(screen.getByText("No card matches these filters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(columnCount()).toBe(5);
    expect(screen.getByText("Plan the week")).toBeInTheDocument();

    // The coworker row is folded away (the Everyone menu filters): it shows only while a card
    // is dragged, as drop targets for giving the card to someone else.
    expect(screen.queryByRole("button", { name: /^Vikram$/ })).toBeNull();
  });

  it("a coworker's face shown while dragging keeps only their cards", async () => {
    show();
    await waitFor(() => expect(screen.getByText("File the GST return")).toBeInTheDocument());
    fireEvent.dragStart(cardItem("File the GST return"));
    const face = document.querySelector(".board-person") as HTMLElement;
    fireEvent.click(face);
    expect(face).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(face);
    expect(face).toHaveAttribute("aria-pressed", "false");
  });

  it("moves a card with the keyboard: the Move to menu, and Alt+Arrow", async () => {
    const { api } = show();
    await waitFor(() => expect(screen.getByText("File the GST return")).toBeInTheDocument());

    const more = screen.getByRole("button", { name: "Move or hand over: File the GST return" });
    fireEvent.click(more);
    const menu = screen.getByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "In progress",
      "Needs your OK",
      "Review",
      "Done",
      "Mitra",
      "Vikram",
    ]);
    await waitFor(() => expect(document.activeElement).toBe(items[0]));
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(items[5]);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(more);

    fireEvent.click(more);
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Done" }));
    await waitFor(() =>
      expect(api.board.move).toHaveBeenCalledWith({
        key: "delivery:q",
        column: "done",
        basis: "todo",
      }),
    );
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    const open = within(cardItem("File the GST return")).getAllByRole("button")[0] as HTMLElement;
    fireEvent.keyDown(open, { key: "ArrowRight", altKey: true });
    await waitFor(() =>
      expect(api.board.move).toHaveBeenLastCalledWith({
        key: "delivery:q",
        column: "doing",
        basis: "todo",
      }),
    );
    // Usage data: a fixed word only.
    expect(api.usage).toHaveBeenCalledWith("event", {
      name: "feature_used",
      fields: { feature: "board", action: "card-moved" },
    });
    // An approval is decided in Approvals: it has no move menu.
    expect(
      screen.queryByRole("button", { name: "Move or hand over: Send the offer email" }),
    ).not.toBeInTheDocument();
  });

  it("drags a card to another column", async () => {
    const { api } = show();
    await waitFor(() => expect(screen.getByText("File the GST return")).toBeInTheDocument());
    const card = cardItem("File the GST return");
    expect(card).toHaveAttribute("draggable", "true");
    const target = column(/^Done/);

    fireEvent.dragStart(card);
    expect(card).toHaveClass("board-card-dragging");
    fireEvent.dragOver(target);
    expect(target).toHaveClass("board-column-over");
    fireEvent.drop(target);
    await waitFor(() =>
      expect(api.board.move).toHaveBeenCalledWith({
        key: "delivery:q",
        column: "done",
        basis: "todo",
      }),
    );
    expect(card).not.toHaveClass("board-card-dragging");

    // Dropping it where it already is does nothing.
    api.board.move.mockClear();
    fireEvent.dragStart(card);
    fireEvent.drop(column(/^To do/));
    expect(api.board.move).not.toHaveBeenCalled();
    // An approval card cannot be dragged at all.
    expect(cardItem("Send the offer email")).toHaveAttribute("draggable", "false");
  });

  it("gives a card to another coworker by dropping it on their face, or from the menu", async () => {
    const { api } = show();
    await waitFor(() => expect(screen.getByText("File the GST return")).toBeInTheDocument());
    fireEvent.dragStart(cardItem("File the GST return"));
    const face = screen.getByRole("button", { name: /^Vikram$/ });
    fireEvent.dragOver(face);
    expect(face).toHaveClass("board-person-over");
    fireEvent.drop(face);
    await waitFor(() =>
      expect(api.board.reassign).toHaveBeenCalledWith({
        key: "delivery:q",
        botId: "vikram",
        fromBotId: "asha",
      }),
    );

    // The coworker is busy with it: the page says so in plain words.
    api.board.reassign.mockResolvedValueOnce({ state: emptyBoardState(), problem: "busy" });
    fireEvent.click(screen.getByRole("button", { name: "Move or hand over: Send reminders" }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Mitra" }));
    expect(await screen.findByText(/Asha is working on this right now/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByText(/Asha is working on this right now/)).not.toBeInTheDocument();

    // Work in progress cannot be handed over from the menu, only moved.
    fireEvent.click(screen.getByRole("button", { name: "Move or hand over: Plan the week" }));
    expect(
      within(screen.getByRole("menu")).queryByRole("menuitem", { name: "Vikram" }),
    ).not.toBeInTheDocument();
  });

  it("creates a task in plain words and hands it to the chosen coworker", async () => {
    const made = { ...emptyBoardState(), cards: [record()] };
    const { api } = show();
    api.board.createCard.mockResolvedValueOnce({ state: made, key: "card:c1" });
    await waitFor(() => expect(screen.getByText("Plan the week")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /New task/ }));
    const dialog = screen.getByRole("dialog", { name: "New task" });
    const send = within(dialog).getByRole("button", { name: "Hand it over" });
    expect(send).toBeDisabled();
    fireEvent.input(within(dialog).getByLabelText("What should be done?"), {
      target: { value: "Make the GST summary for last month" },
    });
    fireEvent.input(within(dialog).getByLabelText(/^Done when/), {
      target: { value: "- Totals match the sales sheet\n\n2. Saved as Excel" },
    });
    expect(within(dialog).getByLabelText("Who should do it?")).toHaveValue("asha");
    fireEvent.change(within(dialog).getByLabelText("Who should do it?"), {
      target: { value: "vikram" },
    });
    fireEvent.click(send);

    await waitFor(() =>
      expect(api.board.createCard).toHaveBeenCalledWith({
        botId: "vikram",
        text: "Make the GST summary for last month",
        acceptanceCriteria: ["Totals match the sales sheet", "Saved as Excel"],
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // The new card is on the board and open in the side panel.
    expect(await screen.findByRole("complementary")).toHaveTextContent("Make the GST summary");
    expect(api.usage).toHaveBeenCalledWith("event", {
      name: "feature_used",
      fields: { feature: "board", action: "card-created" },
    });
  });

  it("keeps the dialog open with a friendly line when the task cannot be handed over", async () => {
    const { api } = show();
    api.board.createCard.mockResolvedValueOnce({
      state: emptyBoardState(),
      problem: "send-failed",
    });
    await waitFor(() => expect(screen.getByText("Plan the week")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /New task/ }));
    fireEvent.input(screen.getByLabelText("What should be done?"), { target: { value: "Do it" } });
    fireEvent.click(screen.getByRole("button", { name: "Hand it over" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not hand this over/);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets the team lead split a big job through the existing team project call", async () => {
    const onStartTeam = vi.fn(async () => undefined);
    const { api } = show({ onStartTeam });
    await waitFor(() => expect(screen.getByText("Plan the week")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /New task/ }));
    fireEvent.input(screen.getByLabelText("What should be done?"), {
      target: { value: "Launch the Diwali sale" },
    });
    fireEvent.click(screen.getByLabelText(/Split into steps for the team/));
    fireEvent.click(screen.getByRole("button", { name: "Hand it over" }));
    await waitFor(() => expect(onStartTeam).toHaveBeenCalledWith("Launch the Diwali sale"));
    expect(api.board.createCard).not.toHaveBeenCalled();
  });

  it("moves cards by itself when the Board's notes change, and shows the verdict", async () => {
    const { api } = show(
      { queues: {}, approvals: [] },
      { ...emptyBoardState(), cards: [record()] },
    );
    await waitFor(() =>
      expect(within(column(/^In progress/)).getByText("Make the GST summary")).toBeInTheDocument(),
    );
    const emit = (cards: BoardCardRecord[]) => {
      for (const listener of api.listeners) {
        listener({ type: "board-changed", state: { ...emptyBoardState(), cards } });
      }
    };

    emit([record({ stage: "review", reviewerBotId: "mitra" })]);
    await waitFor(() =>
      expect(within(column(/^Review/)).getByText("Make the GST summary")).toBeInTheDocument(),
    );
    expect(within(column(/^Review/)).getByText("Mitra is checking")).toBeInTheDocument();

    emit([
      record({
        stage: "doing",
        fixRounds: 1,
        reviewerBotId: "mitra",
        review: { verdict: "fix", reason: "March is missing.", reviewerBotId: "mitra", at: "" },
      }),
    ]);
    const doing = column(/^In progress/);
    await waitFor(() => expect(within(doing).getByText("Fix needed")).toBeInTheDocument());
    expect(within(doing).getByText("March is missing.")).toBeInTheDocument();

    emit([
      record({
        stage: "done",
        doneBy: "review",
        reviewerBotId: "mitra",
        review: { verdict: "pass", reason: "Totals match.", reviewerBotId: "mitra", at: "" },
      }),
    ]);
    await waitFor(() => expect(within(column(/^Done/)).getByText("Passed")).toBeInTheDocument());
  });

  it("opens a card's side panel: the task, what done means, updates, files and the verdict", async () => {
    const state: BoardState = {
      ...emptyBoardState(),
      cards: [
        record({
          stage: "done",
          doneBy: "review",
          deliveryId: "work",
          deliveryIds: ["work"],
          reviewerBotId: "mitra",
          review: { verdict: "pass", reason: "Totals match.", reviewerBotId: "mitra", at: "" },
        }),
      ],
    };
    const { api, onOpenCoworker } = show(
      {
        approvals: [],
        queues: queues(delivery("work", "asha", { status: "completed", turnId: "turn-work" })),
      },
      state,
    );
    api.readConversation.mockResolvedValue({
      botId: "asha",
      threadId: null,
      activeTurnId: null,
      revision: 1,
      messages: [
        {
          id: "m1",
          author: "assistant",
          text: "The summary is ready.",
          createdAt: new Date().toISOString(),
          status: "completed",
          turnId: "turn-work",
          attachments: [{ id: "local:abc", name: "gst-summary.xlsx" }],
        },
        {
          id: "m2",
          author: "assistant",
          text: "Something from another task",
          createdAt: new Date().toISOString(),
          status: "completed",
          turnId: "turn-other",
        },
      ],
    });
    await waitFor(() => expect(screen.getByText("Make the GST summary")).toBeInTheDocument());
    fireEvent.click(
      within(cardItem("Make the GST summary")).getAllByRole("button")[0] as HTMLElement,
    );

    const panel = await screen.findByRole("complementary");
    expect(within(panel).getByText("Make the GST summary for last month")).toBeInTheDocument();
    expect(within(panel).getByText("Totals match the sales sheet")).toBeInTheDocument();
    expect(within(panel).getByText("Checked by Mitra")).toBeInTheDocument();
    expect(within(panel).getByText("Totals match.")).toBeInTheDocument();
    expect(await within(panel).findByText("The summary is ready.")).toBeInTheDocument();
    expect(within(panel).queryByText("Something from another task")).not.toBeInTheDocument();

    fireEvent.click(within(panel).getByRole("button", { name: /gst-summary\.xlsx/ }));
    expect(api.openAttachment).toHaveBeenCalledWith({ attachmentId: "local:abc", action: "open" });

    fireEvent.change(within(panel).getByLabelText("Move to"), { target: { value: "todo" } });
    await waitFor(() =>
      expect(api.board.move).toHaveBeenCalledWith({
        key: "card:c1",
        column: "todo",
        basis: "done",
      }),
    );
    fireEvent.click(within(panel).getByRole("button", { name: /Open chat/ }));
    expect(onOpenCoworker).toHaveBeenCalledWith("asha");
    fireEvent.click(within(panel).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("takes the owner to the approval from a card that waits for his OK", async () => {
    const { onOpenApprovals } = show();
    await waitFor(() => expect(screen.getByText("Send the offer email")).toBeInTheDocument());
    fireEvent.click(within(cardItem("Send the offer email")).getByRole("button"));
    const panel = await screen.findByRole("complementary");
    fireEvent.click(within(panel).getByRole("button", { name: "Open approval" }));
    expect(onOpenApprovals).toHaveBeenCalled();
  });

  it("OK or No and a short message right on the card, without leaving the Board", async () => {
    const onDecide = vi.fn(async () => undefined);
    const onSendMessage = vi.fn(async () => true);
    const { onOpenApprovals } = show({ onDecide, onSendMessage });
    await waitFor(() => expect(screen.getByText("Send the offer email")).toBeInTheDocument());
    fireEvent.click(within(cardItem("Send the offer email")).getByRole("button"));
    const panel = await screen.findByRole("complementary");
    expect(within(panel).queryByRole("button", { name: "Open approval" })).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: "Allow once" }));
    await waitFor(() => expect(onDecide).toHaveBeenCalledWith("a1", "approved", ""));
    expect(onOpenApprovals).not.toHaveBeenCalled();
    fireEvent.input(within(panel).getByRole("textbox", { name: "Message Vikram…" }), {
      target: { value: "Send it after lunch" },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(onSendMessage).toHaveBeenCalledWith("vikram", "Send it after lunch"),
    );
  });

  it("a task that could not finish offers Resume, once (A14 row 10)", async () => {
    const onSendMessage = vi.fn(async () => true);
    show({ onSendMessage });
    await screen.findByText("Send reminders");
    fireEvent.click(within(cardItem("Send reminders")).getAllByRole("button")[0] as HTMLElement);
    const panel = await screen.findByRole("complementary");
    fireEvent.click(within(panel).getByRole("button", { name: "Resume" }));
    expect(onSendMessage).toHaveBeenCalledWith(
      "asha",
      expect.stringMatching(/do nothing twice\.\n\nSend reminders$/),
    );
    await waitFor(() => expect(within(panel).queryByRole("button", { name: "Resume" })).toBeNull());
  });

  it("the Office | Board switch opens the Office", async () => {
    const onOpenOffice = vi.fn();
    show({ onOpenOffice });
    const nav = await screen.findByRole("navigation", {
      name: "Switch view: Office, Board or Workflows",
    });
    expect(within(nav).getByRole("button", { name: "Board" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    fireEvent.click(within(nav).getByRole("button", { name: "Office" }));
    expect(onOpenOffice).toHaveBeenCalled();
  });

  it("switches coworker review off and on", async () => {
    const { api } = show();
    const toggle = await screen.findByRole("switch", { name: "Coworker review" });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(api.board.setCoworkerReview).toHaveBeenCalledWith(false));
    await waitFor(() => expect(toggle).not.toBeChecked());
  });

  it("greets a team with no work yet, and stops listening when the page closes", async () => {
    const { api, unmount } = show({ queues: {}, approvals: [] });
    expect(await screen.findByText("Your team's work, on one page")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /New task/ }));
    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(api.listeners.size).toBe(1);
    unmount();
    expect(api.listeners.size).toBe(0);
  });
});

describe("Home's morning line", () => {
  it("is hidden when there is nothing to say", async () => {
    const api = install();
    render(() => <HomeBoardSummary onOpen={() => undefined} />);
    await waitFor(() => expect(api.board.summary).toHaveBeenCalled());
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says what was finished yesterday and what waits, and opens the Board", async () => {
    const api = install();
    api.board.summary.mockResolvedValue({ finishedYesterday: 4, waiting: 2 });
    const onOpen = vi.fn();
    render(() => <HomeBoardSummary onOpen={onOpen} />);
    const line = await screen.findByRole("button", {
      name: /Yesterday your team finished 4 tasks · 2 tasks are waiting for your approval/,
    });
    fireEvent.click(line);
    expect(onOpen).toHaveBeenCalled();
  });

  it("says only the half that is not zero", async () => {
    const api = install();
    api.board.summary.mockResolvedValue({ finishedYesterday: 0, waiting: 3 });
    render(() => <HomeBoardSummary onOpen={() => undefined} />);
    expect(await screen.findByText("3 tasks are waiting for your approval")).toBeInTheDocument();
  });
});

describe("a long history on the Board", () => {
  it("draws the newest cards first and leaves unchanged cards alone when work moves on", async () => {
    install();
    const many = Array.from({ length: 70 }, (_, index) =>
      delivery(`d${index}`, "asha", {
        status: "completed",
        text: `Count the kites of kind ${index}`,
        createdAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      }),
    );
    const running = delivery("now", "vikram", { status: "running", text: "Call the shop" });
    const [work, setWork] = createSignal(queues(...many, running));
    const { container } = render(() => (
      <BoardView
        bots={TEAM}
        queues={work()}
        approvals={[]}
        leadBotId="mitra"
        defaultBotId="asha"
        onOpenCoworker={vi.fn()}
        onOpenApprovals={vi.fn()}
      />
    ));
    await waitFor(() => expect(container.querySelector('[data-card="delivery:d0"]')).toBeTruthy());
    const done = () => container.querySelectorAll(".board-column-done .board-card").length;
    expect(done()).toBe(50);
    const card = container.querySelector('[data-card="delivery:d0"]');

    setWork(queues(...many.map((item) => ({ ...item })), { ...running, status: "completed" }));
    expect(container.querySelector(".board-column-done .board-count")?.textContent).toBe("71");
    expect(container.querySelector('[data-card="delivery:d0"]')).toBe(card);

    fireEvent.click(within(container).getByRole("button", { name: /71/ }));
    expect(done()).toBe(71);
  });
});
