import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, For } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { ApprovalRequest } from "../../../shared/ipc";
import { stableApprovals } from "../approval-list";
import { ApprovalCard } from "./ApprovalCard";

const approval = {
  id: "approval-1",
  botId: "chief",
  title: "Run git push",
  status: "pending" as const,
  kind: "permission" as const,
  details: "",
  category: "other" as const,
  amount: null,
  createdAt: "2026-10-26T10:00:00.000Z",
  decidedAt: null,
  note: null,
} satisfies ApprovalRequest;

describe("ApprovalCard in the chat", () => {
  it("takes focus, rejects on Esc and approves on Enter in the note", async () => {
    const onDecide = vi.fn(async () => undefined);
    render(() => (
      <ul>
        <ApprovalCard
          approval={approval}
          bot={undefined}
          onDecide={onDecide}
          onOpenCoworker={() => undefined}
          inline
        />
      </ul>
    ));
    const approve = screen.getByRole("button", { name: "Allow once" });
    expect(document.activeElement).toBe(approve);
    expect(screen.getByText("Enter allows once · Esc does not allow")).toBeInTheDocument();

    fireEvent.keyDown(approve, { key: "Escape" });
    expect(onDecide).toHaveBeenLastCalledWith("approval-1", "rejected", "");
    await Promise.resolve();

    const note = screen.getByPlaceholderText("Add a note (optional)");
    fireEvent.input(note, { target: { value: "fine" } });
    fireEvent.keyDown(note, { key: "Enter" });
    await vi.waitFor(() =>
      expect(onDecide).toHaveBeenLastCalledWith("approval-1", "approved", "fine"),
    );
  });
});

describe("where a request came from", () => {
  const card = (value: ApprovalRequest) =>
    render(() => (
      <ul>
        <ApprovalCard
          approval={value}
          bot={undefined}
          onDecide={async () => undefined}
          onOpenCoworker={() => undefined}
        />
      </ul>
    ));

  it("names the web page the coworker read, after the title", () => {
    card({ ...approval, provenance: { kind: "web", label: "example-shop.in" } });
    expect(screen.getByText("Where this request came from:")).toBeInTheDocument();
    expect(screen.getByText(/A web page it read \(example-shop\.in\)/)).toBeInTheDocument();
  });

  it("names another coworker and the owner's phone", () => {
    card({ ...approval, provenance: { kind: "coworker", label: "Asha" } });
    expect(screen.getByText(/Another coworker \(Asha\)/)).toBeInTheDocument();
    card({ ...approval, id: "approval-3", provenance: { kind: "remote" } });
    expect(screen.getByText(/You asked, from your phone/)).toBeInTheDocument();
  });

  it("shows nothing for older requests without it", () => {
    card(approval);
    expect(screen.queryByText("Where this request came from:")).toBeNull();
  });
});

describe("the approval list stays still", () => {
  const second = { ...approval, id: "approval-2", title: "Send invoice" };
  /** What the app receives on every event: the same requests, freshly copied. */
  const copies = (list: ApprovalRequest[]) => list.map((item) => ({ ...item }));

  function list(
    update: (current: ApprovalRequest[], next: ApprovalRequest[]) => ApprovalRequest[],
  ) {
    const [approvals, setApprovals] = createSignal<ApprovalRequest[]>(copies([approval, second]));
    const mounted = vi.fn();
    render(() => (
      <ul>
        <For each={approvals()}>
          {(item) => {
            mounted();
            return (
              <ApprovalCard
                approval={item}
                bot={undefined}
                onDecide={async () => undefined}
                onOpenCoworker={() => undefined}
                inline
              />
            );
          }}
        </For>
      </ul>
    ));
    return {
      mounted,
      emit: (next: ApprovalRequest[]) => setApprovals((current) => update(current, next)),
    };
  }

  it("reproduces the defect: fresh copies rebuild every card and lose what was typed", () => {
    const { mounted, emit } = list((_current, next) => next);
    const note = screen.getAllByPlaceholderText(/note/i)[0] as HTMLInputElement;
    fireEvent.input(note, { target: { value: "half typed" } });
    expect(mounted).toHaveBeenCalledTimes(2);
    emit(copies([approval, second]));
    expect(mounted).toHaveBeenCalledTimes(4);
    expect(note.isConnected).toBe(false);
    expect((screen.getAllByPlaceholderText(/note/i)[0] as HTMLInputElement).value).toBe("");
  });

  it("keeps cards, typed notes and focus through 50 repeated events", () => {
    const { mounted, emit } = list(stableApprovals);
    const note = screen.getAllByPlaceholderText(/note/i)[0] as HTMLInputElement;
    fireEvent.input(note, { target: { value: "half typed" } });
    note.focus();
    for (let event = 0; event < 50; event += 1) emit(copies([approval, second]));
    expect(mounted).toHaveBeenCalledTimes(2);
    expect(note.isConnected).toBe(true);
    expect(note.value).toBe("half typed");
    expect(document.activeElement).toBe(note);
  });

  it("rebuilds only the card that changed, and removes only the one that left", () => {
    const { mounted, emit } = list(stableApprovals);
    const note = screen.getAllByPlaceholderText(/note/i)[0] as HTMLInputElement;
    emit(copies([approval, { ...second, routedToBotId: "ceo" }]));
    expect(mounted).toHaveBeenCalledTimes(3);
    emit(copies([approval]));
    expect(note.isConnected).toBe(true);
    expect(screen.getAllByPlaceholderText(/note/i)).toHaveLength(1);
  });

  it("returns the very same list when nothing changed, so nothing even re-renders", () => {
    const current = copies([approval, second]);
    expect(stableApprovals(current, copies(current))).toBe(current);
    expect(stableApprovals(current, [])).toEqual([]);
  });
});

describe("Approvals tabs", () => {
  it("shows waiting first, history and the phone commands each in their own tab", async () => {
    const { ApprovalsView } = await import("./ApprovalsView");
    const { PHONE_COMMANDS, PHONE_MENU } = await import("../../../shared/phone-commands");
    render(() => (
      <ApprovalsView
        approvals={[approval, { ...approval, id: "done-1", title: "Old one", status: "approved" }]}
        bots={[]}
        onDecide={async () => undefined}
        onOpenCoworker={() => undefined}
      />
    ));
    expect(screen.getByRole("tab", { name: /Waiting/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Run git push")).toBeTruthy();
    expect(screen.queryByText("Old one")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getByText("Old one")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "From your phone" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(PHONE_COMMANDS.length);
    expect(screen.getByText("/flow <name>")).toBeTruthy();
    // Telegram's own menu is built from the same list.
    expect(PHONE_MENU.map((entry) => `/${entry.command}`)).toContain("/flow");
  });
});

describe("Approvals and sign-ins together (A13 point 11)", () => {
  it("lists a sign-in that waits, counts it, and goes to that chat", async () => {
    const { ApprovalsView } = await import("./ApprovalsView");
    const onOpenCoworker = vi.fn();
    const view = render(() => (
      <ApprovalsView
        approvals={[approval]}
        asks={[
          {
            id: "secure:1",
            botId: "chief",
            title: "Enter your password",
            createdAt: "",
            signIn: true,
          },
        ]}
        bots={[{ id: "chief", name: "Chief", role: "Lead" } as never]}
        onDecide={async () => undefined}
        onOpenCoworker={onOpenCoworker}
      />
    ));
    expect(view.container.querySelector(".center-view-badge")?.textContent).toContain("2");
    const row = screen.getByText("Enter your password").closest("li") as HTMLElement;
    const button = row.querySelector("button") as HTMLElement;
    expect(button).toHaveTextContent("Sign in");
    fireEvent.click(button);
    expect(onOpenCoworker).toHaveBeenCalledWith("chief");
  });
});

describe("Help in the browser (3o E and G)", () => {
  it("is answered on its card: take over, done, or not needed", async () => {
    const { ApprovalsView } = await import("./ApprovalsView");
    const browser = {
      activate: vi.fn(async () => undefined),
      takeOver: vi.fn(async () => undefined),
      handBack: vi.fn(async () => undefined),
      declineTakeover: vi.fn(async () => Promise.reject(new Error("The app is closing"))),
    };
    const before = window.sahkarmi;
    window.sahkarmi = { ...before, browser } as never;
    const open = vi.fn();
    render(() => (
      <ApprovalsView
        approvals={[]}
        asks={[
          {
            id: "takeover:1",
            botId: "chief",
            title: "Solve the puzzle",
            createdAt: "",
            takeover: { tabId: "tab-1" },
          },
        ]}
        bots={[{ id: "chief", name: "Chief", role: "Lead" } as never]}
        onDecide={async () => undefined}
        onOpenCoworker={open}
      />
    ));
    const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    try {
      press("Take over");
      await vi.waitFor(() => expect(browser.takeOver).toHaveBeenCalled());
      expect(open).toHaveBeenCalledWith("chief");
      expect(browser.activate).toHaveBeenCalledWith("tab-1");
      // Only this coworker's request is answered.
      press("Done, carry on");
      expect(browser.handBack).toHaveBeenCalledWith(null, "chief");
      press("Not needed");
      expect(browser.declineTakeover).toHaveBeenCalledWith(null, "chief");
      expect((await screen.findByRole("alert")).textContent).toContain("The app is closing");
    } finally {
      window.sahkarmi = before;
    }
  });
});

describe("Approvals peek", () => {
  it("opens a quick look at the coworker; Open chat still goes to the chat", async () => {
    const { ApprovalsView } = await import("./ApprovalsView");
    const onOpenCoworker = vi.fn();
    render(() => (
      <ApprovalsView
        approvals={[approval]}
        bots={[{ id: "chief", name: "Chief", role: "Lead" } as never]}
        onDecide={async () => undefined}
        onOpenCoworker={onOpenCoworker}
        onSendMessage={async () => true}
      />
    ));
    const open = screen
      .queryAllByRole("button")
      .find((button) => /Chief/.test(button.textContent ?? ""));
    expect(open).toBeTruthy();
    fireEvent.click(open as HTMLElement);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onOpenCoworker).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Open chat|chat/i }));
    expect(onOpenCoworker).toHaveBeenCalledWith("chief");
  });
});
