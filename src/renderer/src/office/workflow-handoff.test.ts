import { describe, expect, it } from "vitest";
import type { WorkflowGraphsState, WorkflowRunStep } from "../../../shared/workflow-graph";
import { workflowHandoffs } from "./workflow-handoff";

const step = (nodeId: string, type: WorkflowRunStep["type"], status: WorkflowRunStep["status"]) =>
  ({
    nodeId,
    type,
    label: nodeId,
    status,
    startedAt: "",
    finishedAt: null,
    result: null,
  }) as WorkflowRunStep;

function state(
  steps: WorkflowRunStep[],
  status: "running" | "done" = "running",
): WorkflowGraphsState {
  return {
    workflows: [
      {
        id: "w1",
        name: "Flow",
        nodes: [
          { id: "start", type: "start", x: 0, y: 0 },
          { id: "a", type: "coworker", x: 0, y: 0, botId: "bot-a", text: "x" },
          { id: "ask", type: "ask", x: 0, y: 0, text: "ok?" },
          { id: "b", type: "coworker", x: 0, y: 0, botId: "bot-b", text: "y" },
          { id: "a2", type: "coworker", x: 0, y: 0, botId: "bot-a", text: "z" },
        ],
        edges: [],
        start: { mode: "manual" },
        enabled: true,
        createdAt: "",
        updatedAt: "",
        lastRunAt: null,
        nextRunAt: null,
      },
    ],
    runs: [
      {
        id: "r1",
        workflowId: "w1",
        workflowName: "Flow",
        trigger: "manual",
        status,
        startedAt: "",
        finishedAt: null,
        steps,
      },
    ],
  } as WorkflowGraphsState;
}

describe("workflowHandoffs", () => {
  it("walks from one coworker to the next, past an Ask me box, once per pass", () => {
    const first = workflowHandoffs(
      new Set(),
      state([step("start", "start", "done"), step("a", "coworker", "running")]),
    );
    expect(first.passes).toEqual([]);
    const second = workflowHandoffs(
      first.seen,
      state([
        step("start", "start", "done"),
        step("a", "coworker", "done"),
        step("ask", "ask", "done"),
        step("b", "coworker", "running"),
      ]),
    );
    expect(second.passes).toEqual([{ from: "bot-a", to: "bot-b" }]);
    const again = workflowHandoffs(
      second.seen,
      state([
        step("start", "start", "done"),
        step("a", "coworker", "done"),
        step("ask", "ask", "done"),
        step("b", "coworker", "running"),
      ]),
    );
    expect(again.passes).toEqual([]);
  });

  it("shows nothing for the same coworker twice in a row or for finished runs", () => {
    expect(
      workflowHandoffs(
        new Set(),
        state([step("a", "coworker", "done"), step("a2", "coworker", "running")]),
      ).passes,
    ).toEqual([]);
    expect(
      workflowHandoffs(
        new Set(),
        state([step("a", "coworker", "done"), step("b", "coworker", "done")], "done"),
      ).passes,
    ).toEqual([]);
  });
});
