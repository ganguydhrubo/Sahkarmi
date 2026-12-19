import { fireEvent, render, within } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { ApprovalRequest } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { PeekApproval } from "../office/OfficePeek";
import { ApprovalCard } from "./ApprovalCard";
import { ApprovalsView } from "./ApprovalsView";

const bot = { id: "asha", name: "Asha Ledger", role: "Accountant" } as BotProfile;

const request = {
  id: "approval-7",
  botId: "asha",
  title: "Asha Ledger wants to send the March invoice to Rao Traders",
  status: "pending" as const,
  kind: "permission" as const,
  permissionCategory: "external_messages",
  riskLevel: "high" as const,
  details: [
    "Asha Ledger is asking your permission to send an email to Rao Traders.",
    "Why: you asked for the March invoice to go out today.",
    "What will happen: the email leaves your computer and Rao Traders can read it.",
    "Can it be undone? No. Once it is sent or posted, other people can see it.",
  ].join("\n"),
  technical: "send_email to=accounts@raotraders.in",
  provenance: { kind: "owner" as const },
  category: "message" as const,
  amount: null,
  createdAt: "2026-12-10T10:00:00.000Z",
  decidedAt: null,
  note: null,
} satisfies ApprovalRequest;

const decide = async () => undefined;

/** The card as each place renders it. */
const places = {
  approvals: () =>
    render(() => (
      <ApprovalsView
        approvals={[request]}
        bots={[bot]}
        onDecide={decide}
        onOpenCoworker={() => undefined}
      />
    )),
  office: () =>
    render(() => (
      <PeekApproval approval={request} bot={bot} onDecide={decide} onOpenChat={() => undefined} />
    )),
  // The chat dock renders the card inline (Conversation.tsx).
  chat: () =>
    render(() => (
      <ul>
        <ApprovalCard
          approval={request}
          bot={bot}
          onDecide={decide}
          onOpenCoworker={() => undefined}
          inline
        />
      </ul>
    )),
};

describe("one ApprovalCard in every place", () => {
  for (const [place, mount] of Object.entries(places)) {
    it(`${place}: plain title first, who and why next, Allow once primary, details folded`, () => {
      const { container, unmount } = mount();
      const card = container.querySelector<HTMLElement>(".approval-card");
      if (!card) throw new Error("no approval card");

      // The coworker's face, then the plain title as the first thing to read (design approve.png).
      expect(card.firstElementChild).toHaveClass("approval-card-top");
      expect(card.querySelector(".approval-card-titles")?.firstElementChild?.tagName).toBe("H3");
      expect(card.querySelector("h3")?.textContent).toBe(request.title);
      expect(card).toHaveClass("approval-risk-high");
      expect(card.dataset.risk).toBe("high");

      const head = card.querySelector(".approval-card-head");
      expect(head?.textContent).toContain("Asha Ledger");
      expect(card.querySelector(".approval-provenance")?.textContent).toBe(
        "Where this request came from: You asked",
      );
      const view = within(card);
      expect(view.getByText(/you asked for the March invoice/)).toBeInTheDocument();
      expect(view.getByRole("button", { name: "Allow once" })).toHaveClass("button-primary");

      // The exact command is read before the buttons, never behind Details (owner, 19 Dec);
      // what will happen and the undo line wait behind Details.
      const command = card.querySelector(".approval-command pre");
      expect(command?.textContent).toBe(request.technical);
      const actions = card.querySelector(".approval-actions");
      if (!command || !actions) throw new Error("no command or buttons");
      // The buttons come after the request in the card, so they can never sit over it.
      expect(
        command.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const why = card.querySelector(".approval-details");
      if (!why) throw new Error("no request text");
      expect(why.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(view.queryByText(/the email leaves your computer/)).toBeNull();
      expect(card.querySelector(".approval-technical")).toBeNull();
      fireEvent.click(view.getByRole("button", { name: "Details" }));
      expect(view.getByText(/the email leaves your computer/)).toBeInTheDocument();
      expect(card.querySelectorAll("pre")).toHaveLength(1);
      unmount();
    });
  }
});

describe("Always allow on the card", () => {
  it("offers Always allow after three allows and saves it before allowing this request", async () => {
    const { vi, waitFor } = await import("vitest").then(async (v) => ({
      vi: v.vi,
      waitFor: (await import("@solidjs/testing-library")).waitFor,
    }));
    const allowAlways = vi.fn(async () => ({}));
    window.sahkarmi = {
      ...window.sahkarmi,
      permissions: {
        ...window.sahkarmi?.permissions,
        alwaysOffered: vi.fn(async () => true),
        allowAlways,
      },
    } as unknown as typeof window.sahkarmi;
    const onDecide = vi.fn(async () => undefined);
    const view = render(() => (
      <ApprovalCard
        approval={{ ...request, permissionCategory: "file_create", riskLevel: "low" }}
        bot={bot}
        onDecide={onDecide}
        onOpenCoworker={() => undefined}
      />
    ));
    const always = await view.findByRole("button", { name: "Always allow" });
    await fireEvent.click(always);
    await waitFor(() => expect(onDecide).toHaveBeenCalledWith("approval-7", "approved", ""));
    expect(allowAlways).toHaveBeenCalledWith("asha", "file_create");
  });
});

describe("no consent by habit", () => {
  function inline(approval: ApprovalRequest, onDecide = vi.fn(async () => undefined)) {
    const view = render(() => (
      <ul>
        <ApprovalCard
          approval={approval}
          bot={bot}
          onDecide={onDecide}
          onOpenCoworker={() => undefined}
          inline
        />
      </ul>
    ));
    return { view, onDecide };
  }

  it("never puts focus on Allow once for a message, payment or post, and Enter in the note does not allow", async () => {
    const { view, onDecide } = inline(request);
    const allow = view.getByRole("button", { name: "Allow once" });
    expect(document.activeElement).not.toBe(allow);
    const note = view.getByPlaceholderText("Add a note (optional)");
    note.focus();
    await fireEvent.input(note, { target: { value: "ok" } });
    await fireEvent.keyDown(note, { key: "Enter" });
    expect(onDecide).not.toHaveBeenCalled();
  });

  it("keeps the quick keys for an everyday step", async () => {
    const everyday = {
      ...request,
      permissionCategory: "file_read",
      riskLevel: "low" as const,
      category: "other" as const,
    } satisfies ApprovalRequest;
    const { view } = inline(everyday);
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Allow once" }));
  });
});
