import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentStatus } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import NewCoworkerAi from "./NewCoworkerAi";
import TeamAiSheet from "./TeamAiSheet";
import { TEAM_AI_WORDS } from "./team-ai-words";

const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
const bot = (id: string, role: string, workspaceId = "w1") =>
  ({ id, name: id, role, description: "", workspaceId, model: "opencode-free" }) as BotProfile;
/** Ten made-up coworkers, and one of another workspace. */
const bots = [
  bot("Lead", "Team lead"),
  bot("Dev", "Software engineer"),
  bot("Writer", "Content writer"),
  bot("Inbox", "Inbox organizer"),
  bot("Notes", "Meeting notes"),
  ...["A", "B", "C", "D", "E"].map((name) => bot(name, "Sales planner")),
  bot("Other", "Lawyer", "w2"),
];
const status = {
  phase: "ready",
  providers: [
    { id: "claude", state: "available" },
    { id: "opencode", state: "available" },
  ],
} as unknown as AgentStatus;
const setEngineSettings = vi.fn(async () => ({}));

beforeEach(() => {
  bridge.sahkarmi = {
    agent: {
      teamAis: vi.fn(async () => ({
        ais: [
          { provider: "claude", model: "claude-opus-5", costMb: 450 },
          { provider: "opencode", model: "opencode-free", costMb: 150 },
        ],
        roomMb: 2_100,
        limit: 12,
        records: {},
      })),
    },
    assignments: {
      overview: vi.fn(async () => [
        {
          kind: "api",
          id: "a",
          name: "Weather",
          connected: true,
          available: true,
          note: null,
          access: { everyone: false, ceo: false, botIds: ["Dev"], workspaceIds: [], providers: [] },
        },
      ]),
    },
    orchestrator: { getEngineSettings: vi.fn(async () => ({})), setEngineSettings },
  };
});
afterEach(() => {
  cleanup();
  bridge.sahkarmi = before;
});

function show(over: { fresh?: string[] } = {}) {
  const saved: Record<string, string> = {};
  const onClose = vi.fn();
  render(() => (
    <TeamAiSheet
      workspaceId="w1"
      workspaceName="Shop"
      bots={bots}
      leadBotId="Lead"
      working={new Set(["Dev"])}
      modelOptions={[]}
      agentStatus={status}
      onSave={async (id, model) => {
        saved[id] = model;
      }}
      onClose={onClose}
      {...over}
    />
  ));
  return { saved, onClose };
}

describe("AIs for this team", () => {
  it("fills ten coworkers in one tap, says how many work together, and saves only the changes", async () => {
    const { saved, onClose } = show();
    const best = await screen.findByRole("button", { name: "Best fit" });
    await vi.waitFor(() => expect(best).toBeEnabled());
    expect(screen.getByText("10 of these 10 can work at the same time on this PC.")).toBeVisible();
    fireEvent.click(best);
    expect(screen.getByText("6 of these 10 can work at the same time on this PC.")).toBeVisible();
    expect(screen.getByText("At work now: changes at its next message.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Undo: Writer" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(saved.Lead).toBe("claude-opus-5");
    expect(Object.keys(saved).sort()).toEqual(["A", "B", "C", "D", "Dev", "E", "Lead"]);
  });

  it("spreads so that all ten can work at once", async () => {
    const { saved, onClose } = show();
    const spread = await screen.findByRole("button", { name: "Spread over my AIs" });
    await vi.waitFor(() => expect(spread).toBeEnabled());
    fireEvent.click(spread);
    expect(screen.getByText("10 of these 10 can work at the same time on this PC.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(Object.values(saved)).toEqual(["claude-opus-5", "claude-opus-5"]);
  });

  it("is filled in for the ones just made, and leaves the others", async () => {
    show({ fresh: ["Dev"] });
    expect(await screen.findByRole("button", { name: "Undo: Dev" })).toBeVisible();
    expect(screen.getAllByRole("button", { name: /^Undo/ })).toHaveLength(1);
  });

  it("shows on the second tab what each coworker may use", async () => {
    show();
    fireEvent.click(screen.getByRole("tab", { name: "Apps and skills" }));
    expect(await screen.findByText(/Uses:\s+Weather/)).toBeVisible();
    expect(within(screen.getByRole("dialog")).getAllByText("Nothing connected yet.")).toHaveLength(
      9,
    );
  });

  it("has its words in every language", () => {
    for (const words of Object.values(TEAM_AI_WORDS)) {
      expect(words.together).toMatch(/\{n\}/);
      expect(words.together).toMatch(/\{m\}/);
    }
    expect(Object.keys(TEAM_AI_WORDS)).toHaveLength(17);
  });

  it("Settings: new coworkers use the best fit, or always one AI", async () => {
    render(() => <NewCoworkerAi modelOptions={[]} agentStatus={status} />);
    const best = await screen.findByRole("checkbox", { name: "Best fit" });
    expect(best).toBeChecked();
    fireEvent.click(best);
    expect(setEngineSettings).toHaveBeenCalledWith({ newCoworkerAi: "opencode-free" });
  });
});
