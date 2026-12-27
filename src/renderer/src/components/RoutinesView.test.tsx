import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { RoutinesState } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { RoutinesView } from "./RoutinesView";

const bots = [
  { id: "asha", name: "Asha", role: "Accountant" },
  { id: "ravi", name: "Ravi", role: "Writer" },
] as BotProfile[];

const state = {
  routines: [
    {
      id: "r1",
      name: "Daily sales",
      steps: [
        { id: "s1", kind: "agent", botId: "asha", instruction: "Add up today's sales" },
        { id: "s2", kind: "agent", botId: "ravi", instruction: "Write a short note" },
      ],
      cadence: null,
      enabled: true,
      createdAt: "2026-12-10T08:00:00.000Z",
      lastRunAt: null,
      nextRunAt: null,
    },
  ],
  runs: [],
} as unknown as RoutinesState;

describe("routine step panel", () => {
  it("click a step, change who and what, save just that step", async () => {
    (window as unknown as { sahkarmi: unknown }).sahkarmi = { routines: {} };
    const onSave = vi.fn(async () => undefined);
    render(() => (
      <RoutinesView
        state={state}
        bots={bots}
        onSave={onSave}
        onDelete={async () => undefined}
        onSetEnabled={async () => undefined}
        onRunNow={async () => undefined}
        onRerunFrom={async () => undefined}
      />
    ));
    const routine = screen.queryAllByText("Daily sales")[0];
    if (routine) fireEvent.click(routine);
    const nodes = document.querySelectorAll(".routine-node");
    fireEvent.click(nodes[nodes.length - 1]?.querySelector(".routine-node-edit") as HTMLElement);
    const panel = document.querySelector(".routine-step-panel") as HTMLElement;
    expect(panel).toBeTruthy();
    fireEvent.input(panel.querySelector("textarea") as HTMLTextAreaElement, {
      target: { value: "Write a two-line note" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = (
      onSave.mock.calls[0] as unknown as [{ steps: Array<{ instruction: string }> }]
    )[0];
    expect(saved.steps.map((step) => step.instruction)).toEqual([
      "Add up today's sales",
      "Write a two-line note",
    ]);
  });

  it("typed words go along into the full editor (27 Dec)", () => {
    (window as unknown as { sahkarmi: unknown }).sahkarmi = { routines: {} };
    const none = async () => undefined;
    render(() => (
      <RoutinesView
        {...{ state, bots, onSave: none, onDelete: none, onSetEnabled: none }}
        onRunNow={none}
        onRerunFrom={none}
      />
    ));
    const nodes = document.querySelectorAll(".routine-node");
    fireEvent.click(nodes[nodes.length - 1]?.querySelector(".routine-node-edit") as HTMLElement);
    const panel = document.querySelector(".routine-step-panel") as HTMLElement;
    fireEvent.input(panel.querySelector("textarea") as HTMLTextAreaElement, {
      target: { value: "Write it in Hindi" },
    });
    fireEvent.click(panel.querySelector(".link-button") as HTMLElement);
    const boxes = [...document.querySelectorAll("textarea")].map((box) => box.value);
    expect(boxes).toContain("Write it in Hindi");
  });
});
