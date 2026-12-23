import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import type { ScheduledTask } from "../../../shared/ipc";
import { lateJobs, MorningThree } from "./MorningThree";

const NOW = new Date(2026, 11, 10, 8, 0);
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const task = (over: Partial<ScheduledTask>): ScheduledTask => ({
  ...{ id: "s", botId: "maya", text: "Price list", enabled: true, createdAt: "" },
  ...{ cadence: { kind: "daily", time: "07:00" }, lastRunAt: null, nextRunAt: ago(-600) },
  ...over,
});
const show = (now = NOW, schedules = [task({ nextRunAt: ago(60) })], waiting = 2) => {
  const first = { key: "k", text: "Make the full report", title: "Make the report", botId: "dev" };
  window.sahkarmi = {
    schedules: { list: vi.fn(async () => schedules) },
    intelligence: { firstJob: vi.fn(async () => first) },
  } as never;
  const on = { onOpenCoworker: vi.fn(), onOpenApprovals: vi.fn(), onStart: vi.fn() };
  render(() => (
    <MorningThree workspaceId="w" botIds={["maya"]} waiting={waiting} now={() => now} {...on} />
  ));
  return on;
};

it("puts late first, then what waits, then the usual start, and never more than three", async () => {
  const late = [task({ nextRunAt: ago(60) }), task({ id: "t", nextRunAt: ago(90) })];
  const on = show(NOW, late);
  await screen.findByText("Late: Price list");
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
    "Late: Price listOpen",
    "Waiting for your yes: 2Open",
    "You usually start with: Make the reportStart",
  ]);
  await fireEvent.click(screen.getByText(/You usually start/));
  expect(on.onStart).toHaveBeenCalledWith("dev", "Make the full report");
});

it("is not there in the afternoon", async () => {
  show(new Date(2026, 11, 10, 15, 0));
  await Promise.resolve();
  expect(screen.queryByRole("button")).toBeNull();
});

it("counts as late only what should have run, or did not end well in the last day", () => {
  const list = [
    task({ id: "due", nextRunAt: ago(60) }),
    task({ id: "soon", nextRunAt: ago(5) }),
    task({ id: "off", enabled: false, nextRunAt: ago(60) }),
    task({ id: "failed", lastNote: { kind: "failed", at: ago(300) } }),
    task({ id: "old", lastNote: { kind: "failed", at: ago(3_000) } }),
  ];
  expect(lateJobs(list, NOW.getTime()).map((one) => one.id)).toEqual(["due", "failed"]);
});
