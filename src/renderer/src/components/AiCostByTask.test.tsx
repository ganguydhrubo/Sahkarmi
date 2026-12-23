import { render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import type { PerformanceLine } from "../../../shared/performance";
import { AiCostByTask } from "./AiCostByTask";

const line = (more: Partial<PerformanceLine>) =>
  ({
    ...{ kind: "writing", provider: "codex", given: 2, checked: 1, covered: 0 },
    ...{ tokens: 1_000, lostTokens: 200, cachedTokens: 0 },
    ...more,
  }) as PerformanceLine;

it("shows use by kind of task, what failed and the cost of each checked result", async () => {
  const lines = [
    line({}),
    line({ given: 1, checked: 1, covered: 1 }),
    line({ kind: "code", checked: 0, tokens: 50 }),
    line({ kind: "data", tokens: null }),
  ];
  window.sahkarmi = { orchestrator: { performanceReport: async () => ({ lines }) } } as never;
  render(() => <AiCostByTask workspaceId="shop" />);
  const writing = (await screen.findByRole("rowheader", { name: /Writing/ })).closest("tr");
  expect(writing).toHaveTextContent("Your choice · Took over from another AI");
  expect([...(writing?.querySelectorAll("td") ?? [])].map((cell) => cell.textContent)).toEqual([
    "3",
    "2,000",
    "1,000",
    "400",
    "",
  ]);
  // No checked result: no made-up cost. No report from the AI: no row.
  expect(screen.getByRole("rowheader", { name: /^Code/ }).closest("tr")).toHaveTextContent("50");
  expect(screen.queryByRole("rowheader", { name: /Figures/ })).toBeNull();
});
