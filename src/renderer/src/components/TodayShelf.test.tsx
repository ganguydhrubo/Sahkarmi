import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunEvent } from "../../../shared/ipc";
import { runsSince, TodayShelf } from "./TodayShelf";

function run(startedAt: string, outcome: RunEvent["outcome"], durationMs = 60_000): RunEvent {
  return {
    id: Math.random(),
    botId: "chief",
    botName: "Chief",
    provider: null,
    model: null,
    origin: "owner" as RunEvent["origin"],
    outcome,
    startedAt,
    durationMs,
    toolCount: 0,
    inputTokens: null,
    outputTokens: null,
  };
}

const LAST_LOOK = "2026-12-10T08:00:00.000Z";
const recent = [
  run("2026-12-10T07:00:00.000Z", "completed"), // before the last look
  run("2026-12-10T09:00:00.000Z", "completed"),
  run("2026-12-10T09:30:00.000Z", "completed"),
  run("2026-12-10T10:00:00.000Z", "failed"),
  run("2026-12-10T10:30:00.000Z", "cancelled"),
];

function mountShelf(children = <p class="today-card">Two approvals wait for you</p>) {
  const onOpenActivity = vi.fn();
  const view = render(() => <TodayShelf onOpenActivity={onOpenActivity}>{children}</TodayShelf>);
  return { onOpenActivity, ...view };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("sahkarmi", {
    orchestrator: { performance: vi.fn(async () => ({ recent })) },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("runsSince", () => {
  it("counts the turns that ended after the last look, completed and failed apart", () => {
    expect(runsSince(recent, LAST_LOOK)).toEqual({ done: 2, failed: 1 });
  });

  it("says nothing on a first look", () => {
    expect(runsSince(recent, null)).toEqual({ done: 0, failed: 0 });
  });
});

describe("the Today shelf", () => {
  it("is hidden when no card has anything to say", async () => {
    mountShelf(null);
    await Promise.resolve();
    expect(screen.queryByRole("heading", { name: "Today" })).toBeNull();
  });

  it("shows what finished since the last look and opens Activity from it", async () => {
    window.localStorage.setItem("sahkarmi:today-last-look", LAST_LOOK);
    const { onOpenActivity } = mountShelf();
    const card = await screen.findByRole("button", {
      name: /2 tasks finished and 1 did not since you last looked/,
    });
    expect(screen.getByRole("heading", { name: "Today" })).toBeVisible();
    await fireEvent.click(card);
    expect(onOpenActivity).toHaveBeenCalledOnce();
  });

  it("folds to one line when it holds exactly what was seen last time, and unfolds on click", async () => {
    window.localStorage.setItem("sahkarmi:today-seen", "Two approvals wait for you");
    mountShelf();
    const toggle = await screen.findByRole("button", { name: "Show (1)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Hide" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Two approvals wait for you")).toBeVisible();
  });

  it("counts leaving Home as having looked", async () => {
    const { unmount } = mountShelf();
    await screen.findByRole("heading", { name: "Today" });
    unmount();
    await waitFor(() =>
      expect(window.localStorage.getItem("sahkarmi:today-seen")).toBe("Two approvals wait for you"),
    );
    expect(window.localStorage.getItem("sahkarmi:today-last-look")).not.toBeNull();
  });
});
