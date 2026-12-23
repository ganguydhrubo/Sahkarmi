import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import CoworkersView from "./CoworkersView";

function bot(id: string, name: string, role: string): BotProfile {
  return {
    id,
    workspaceId: "ws-1",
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

const TEAM = [bot("mira", "Mira", "Data analyst"), bot("tara", "Tara", "Content writer")];

describe("Coworkers page", () => {
  function show() {
    const calls = {
      onOpenChat: vi.fn(),
      onSkill: vi.fn(),
      onSettings: vi.fn(),
      onNew: vi.fn(),
    };
    render(() => <CoworkersView bots={TEAM} statuses={{ tara: "working" }} {...calls} />);
    return calls;
  }

  it("shows every coworker with role and status, and the counts", () => {
    show();
    expect(screen.getByRole("heading", { name: "Coworkers" })).toBeInTheDocument();
    expect(screen.getByText("Data analyst")).toBeInTheDocument();
    expect(screen.getByText("2 coworkers")).toBeInTheDocument();
    expect(screen.getByText("1 in progress")).toBeInTheDocument();
    const tara = screen.getByText("Tara").closest("li") as HTMLElement;
    expect(within(tara).getByText("In progress")).toBeInTheDocument();
  });

  it("offers once to delete coworkers that were never used, only on a click (A13 point 24)", async () => {
    localStorage.clear();
    const unused = ["n1", "n2", "n3"].map((id) => bot(id, "New coworker", ""));
    const talked = { ...bot("n4", "New coworker", ""), threadId: "thread-1" };
    const onClearEmpty = vi.fn(async () => undefined);
    render(() => (
      <CoworkersView
        bots={[...TEAM, ...unused, talked]}
        statuses={{}}
        onOpenChat={vi.fn()}
        onSkill={vi.fn()}
        onSettings={vi.fn()}
        onNew={vi.fn()}
        onClearEmpty={onClearEmpty}
      />
    ));
    expect(screen.getByText("3 coworkers were added but never used.")).toBeInTheDocument();
    expect(onClearEmpty).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete them" }));
    expect(onClearEmpty).toHaveBeenCalledWith(["n1", "n2", "n3"]);
    await vi.waitFor(() => expect(screen.queryByText(/never used/)).toBeNull());
  });

  it("opens the chat, fills the box from a skill without sending, opens settings and adds one", () => {
    const calls = show();
    const mira = screen.getByText("Mira").closest("li") as HTMLElement;
    fireEvent.click(within(mira).getByRole("button", { name: /Open chat/ }));
    expect(calls.onOpenChat).toHaveBeenCalledWith("mira");
    const skill = mira.querySelector(".coworker-card-skill") as HTMLElement;
    fireEvent.click(skill);
    expect(calls.onSkill).toHaveBeenCalledWith("mira", expect.any(String));
    // The pin is the rail's own "Pin to top", shared: pressed once, pressed again.
    const pin = within(mira).getByRole("button", { name: "Pin to top: Mira" });
    fireEvent.click(pin);
    expect(within(mira).getByRole("button", { name: "Unpin: Mira" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(mira).getByRole("button", { name: "Unpin: Mira" }));
    fireEvent.click(within(mira).getByRole("button", { name: "Settings for Mira" }));
    expect(calls.onSettings).toHaveBeenCalledWith("mira");
    fireEvent.click(screen.getAllByRole("button", { name: /New coworker/ })[0]);
    expect(calls.onNew).toHaveBeenCalled();
  });

  it("finds by name or skill", async () => {
    show();
    await fireEvent.input(screen.getByRole("searchbox", { name: "Find a name or skill" }), {
      target: { value: "content" },
    });
    expect(screen.queryByText("Mira")).toBeNull();
    expect(screen.getByText("Tara")).toBeInTheDocument();
  });
});
