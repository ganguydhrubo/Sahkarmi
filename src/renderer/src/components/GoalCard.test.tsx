import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrchestratorRun } from "../../../shared/ipc";
import GoalCard from "./GoalCard";
import { GOAL_WORDS } from "./goal-words";

const before = window.sahkarmi;
afterEach(() => {
  window.sahkarmi = before;
});

const run = (extra: Partial<OrchestratorRun>) =>
  ({
    id: "run-1",
    objective: "Find all overdue payments",
    status: "running",
    goal: { outcome: "x", due: null, concerns: "", needs: [], allowed: [], success: [] },
    tasks: [
      { id: "a", title: "Read", status: "completed", verification: "verified", dependencies: [] },
      { id: "b", title: "List", status: "completed", verification: "unverified", dependencies: [] },
      { id: "c", title: "Write", status: "running", assignedBotId: "asha", dependencies: [] },
      { id: "d", title: "Close", status: "pending", dependencies: ["c"] },
    ],
    instances: [{ botId: "asha", botName: "Asha" }],
    ...extra,
  }) as unknown as OrchestratorRun;

const withApi = (orchestrator: object) => {
  window.sahkarmi = { ...before, orchestrator } as unknown as typeof window.sahkarmi;
};

describe("the goal card", () => {
  it("has every word in all 17 languages with its places", () => {
    const places = (word: string) => (word.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.keys(GOAL_WORDS)).toHaveLength(17);
    for (const words of Object.values(GOAL_WORDS)) {
      expect(words.map(places)).toEqual(GOAL_WORDS.en.map(places));
    }
  });

  it("counts only checked tasks and names who works", () => {
    render(() => <GoalCard run={run({})} onOpen={() => undefined} />);
    expect(screen.getByText("1 of 4 done and checked")).toBeInTheDocument();
    expect(screen.getByText("1 done, not checked")).toBeInTheDocument();
    expect(screen.getByText("Working now: Asha")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
  });

  it("asks the lead's question once and sends the answer", async () => {
    const answerGoal = vi.fn(async () => null);
    withApi({ answerGoal });
    render(() => (
      <GoalCard
        run={run({
          status: "paused",
          unplanned: true,
          question: { text: "Which file?", answer: null },
        })}
        onOpen={() => undefined}
      />
    ));
    expect(screen.queryByRole("progressbar")).toBeNull();
    await fireEvent.input(screen.getByRole("textbox"), { target: { value: "sales.xlsx" } });
    await fireEvent.click(screen.getByRole("button", { name: "Make the plan" }));
    expect(answerGoal).toHaveBeenCalledWith({ runId: "run-1", answer: "sales.xlsx" });
  });

  it("changes the goal, and asks about a made coworker only at the end", async () => {
    const changeGoal = vi.fn(async () => null);
    const keepMade = vi.fn(async () => null);
    withApi({ changeGoal, keepMade });
    const made = [{ botId: "tara", name: "Tara", answer: null }];
    const view = render(() => <GoalCard run={run({ made })} onOpen={() => undefined} />);
    expect(screen.queryByText(/Tara was made/)).toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Change the goal" }));
    await fireEvent.input(screen.getByRole("textbox"), { target: { value: "Only the oldest" } });
    await fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(changeGoal).toHaveBeenCalledWith({ runId: "run-1", objective: "Only the oldest" });
    view.unmount();
    render(() => <GoalCard run={run({ made, status: "completed" })} onOpen={() => undefined} />);
    await fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(keepMade).toHaveBeenCalledWith({ runId: "run-1", botId: "tara", keep: false });
  });
});
