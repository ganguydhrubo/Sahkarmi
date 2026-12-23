import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { performanceReport } from "../../../shared/performance";
import { PERFORMANCE_KEYS, PERFORMANCE_WORDS } from "../performance-words";
import { PerformanceView } from "./PerformanceView";

it("has every word in 17 languages", () => {
  expect(Object.keys(PERFORMANCE_WORDS)).toHaveLength(17);
  for (const words of Object.values(PERFORMANCE_WORDS)) {
    expect(words.split("|")).toHaveLength(PERFORMANCE_KEYS.length);
  }
});

it("shows this workspace's results and asks again for another period", async () => {
  const ask = vi.fn(async (input: { workspaceId: string; from: string; to: string }) =>
    performanceReport(
      [
        {
          ...{ id: 1, botId: "maya", botName: "Maya", provider: "codex", model: null },
          ...{ origin: "owner", outcome: "completed", startedAt: `${input.to}T09:00:00Z` },
          ...{ durationMs: 60_000, toolCount: 1, inputTokens: null, outputTokens: null },
          kind: "writing",
        } as never,
      ],
      { endings: new Map(), ratings: new Map() },
      { ...input, beforeFrom: "2000-01-01" },
      (at) => at.slice(0, 10),
    ),
  );
  window.sahkarmi = { orchestrator: { performanceReport: ask } } as never;
  render(() => <PerformanceView page workspaceId="shop" />);
  expect(await screen.findByRole("rowheader", { name: /Maya.*Writing/ })).toBeTruthy();
  expect(screen.queryByRole("columnheader", { name: "AI tokens" })).toBeNull();
  expect(screen.getByText("Advice appears after 10 tasks of one kind.")).toBeTruthy();
  await fireEvent.click(screen.getByRole("button", { name: "Today" }));
  await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  const input = ask.mock.calls[1]?.[0];
  expect(input).toMatchObject({ workspaceId: "shop", from: input?.to });
});
