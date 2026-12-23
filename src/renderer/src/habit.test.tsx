import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineRun, ScheduledTask } from "../../shared/ipc";
import { MorningBriefCard, RoutineOfferCard } from "./components/HabitCards";
import { buildMorningBrief, dismissMorningBrief, showMorningBrief } from "./morning-brief";
import {
  noteRoutineOfferShown,
  offerCadence,
  offerDefaultTime,
  shouldOfferRoutine,
  turnRoutineOfferOff,
} from "./routine-offer";

const now = new Date(2026, 11, 10, 9, 5);
const task = (over: Partial<ScheduledTask>): ScheduledTask => ({
  id: "s1",
  botId: "emma",
  text: "Make the sales summary",
  cadence: { kind: "daily", time: "09:00" },
  enabled: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  lastRunAt: null,
  nextRunAt: null,
  ...over,
});

beforeEach(() => localStorage.clear());

describe("routine offer rules", () => {
  const ask = "Make a sales summary from today's orders";

  it("offers after a real job, once per coworker per day", () => {
    expect(shouldOfferRoutine({ botId: "emma", text: ask, schedules: [], days: 3, now })).toBe(
      true,
    );
    noteRoutineOfferShown("emma", now);
    expect(shouldOfferRoutine({ botId: "emma", text: ask, schedules: [], days: 3, now })).toBe(
      false,
    );
    expect(shouldOfferRoutine({ botId: "omar", text: ask, schedules: [], days: 3, now })).toBe(
      true,
    );
    const tomorrow = new Date(2026, 11, 11, 9, 0);
    expect(
      shouldOfferRoutine({ botId: "emma", text: ask, schedules: [], days: 3, now: tomorrow }),
    ).toBe(true);
  });

  it("not for short words, scheduled runs, jobs that already repeat, or after Don't offer again", () => {
    expect(
      shouldOfferRoutine({ botId: "emma", text: "ok thanks", schedules: [], days: 3, now }),
    ).toBe(false);
    expect(
      shouldOfferRoutine({
        botId: "emma",
        text: `[Scheduled task] ${ask}`,
        schedules: [],
        days: 3,
        now,
      }),
    ).toBe(false);
    expect(
      shouldOfferRoutine({
        botId: "emma",
        text: ask,
        schedules: [task({ text: ask })],
        days: 3,
        now,
      }),
    ).toBe(false);
    turnRoutineOfferOff();
    expect(shouldOfferRoutine({ botId: "emma", text: ask, schedules: [], days: 3, now })).toBe(
      false,
    );
  });

  it("waits for the third day the job is asked for by hand", () => {
    expect(shouldOfferRoutine({ botId: "emma", text: ask, schedules: [], days: 2, now })).toBe(
      false,
    );
  });

  it("starts at the next quarter hour, weekly on today's weekday", () => {
    expect(offerDefaultTime(now)).toBe("09:15");
    expect(offerDefaultTime(new Date(2026, 11, 10, 23, 50))).toBe("00:00");
    expect(offerCadence("weekly", "09:15", now)).toEqual({ kind: "weekly", day: 4, time: "09:15" });
    expect(offerCadence("weekdays", "08:00", now)).toEqual({ kind: "weekdays", time: "08:00" });
  });
});

describe("routine offer card", () => {
  it("saves the chosen repeat and time, with the result to the phone", async () => {
    const onSave = vi.fn(async () => ({
      id: "s1",
      nextRunAt: new Date(2026, 11, 18, 9, 0).toISOString(),
    }));
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady
        onSave={onSave}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Weekdays (Mon to Fri)" }));
    const time = screen.getByLabelText("Time");
    fireEvent.input(time, { target: { value: "8:30 AM" } });
    fireEvent.blur(time);
    fireEvent.click(screen.getByRole("button", { name: "Repeat it" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ kind: "weekdays", time: "08:30" }, true),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Done. Emma will repeat this");
  });

  it("one tap makes a switched-on daily schedule and shows when it first runs", async () => {
    const first = new Date(2026, 11, 18, 9, 0).toISOString();
    const onSave = vi.fn(async () => ({ id: "s1", nextRunAt: first }));
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady={false}
        onSave={onSave}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    // Every day is chosen already: one tap saves it.
    fireEvent.click(screen.getByRole("button", { name: "Repeat it" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: "daily" }), false),
    );
    expect(await screen.findByText(/^First run: /)).toBeInTheDocument();
  });

  it("without a phone it says how to connect one, and never asks to send there", async () => {
    const onSave = vi.fn(async () => ({
      id: "s1",
      nextRunAt: new Date(2026, 11, 18, 9, 0).toISOString(),
    }));
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady={false}
        onSave={onSave}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    expect(screen.getByText(/Connect Telegram in Settings/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Repeat it" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.anything(), false));
  });

  it("a failed save says so with the next step", async () => {
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady={false}
        onSave={async () => {
          throw new Error("disk full");
        }}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Repeat it" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save it");
  });

  it("never says done for a schedule that is not really on, and points to Schedules", async () => {
    const onOpenSchedules = vi.fn();
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady={false}
        onSave={async () => false}
        onOpenSchedules={onOpenSchedules}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Repeat it" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save it");
    expect(screen.queryByText(/^Done\./)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open in Schedules" }));
    expect(onOpenSchedules).toHaveBeenCalled();
  });

  it("says the time zone before saving, saves once, and can pause what it saved", async () => {
    const onSave = vi.fn(async () => ({ id: "s9", nextRunAt: "2026-12-18T03:30:00.000Z" }));
    const onPause = vi.fn(async () => undefined);
    render(() => (
      <RoutineOfferCard
        botName="Emma"
        phoneReady={false}
        onSave={onSave}
        onPause={onPause}
        onNotNow={() => undefined}
        onNever={() => undefined}
      />
    ));
    expect(screen.getByText(/time zone/)).toBeInTheDocument();
    const repeat = screen.getByRole("button", { name: "Repeat it" });
    fireEvent.click(repeat);
    fireEvent.click(repeat);
    await screen.findByText(/^First run: /);
    expect(onSave).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(onPause).toHaveBeenCalledWith("s9"));
    expect(await screen.findByRole("status")).toHaveTextContent("Paused.");
  });
});

describe("morning brief", () => {
  const runs: RoutineRun[] = [
    {
      id: "r1",
      routineId: "x",
      routineName: "Stock check",
      trigger: "schedule",
      status: "failed",
      startedAt: "2026-12-10T02:00:00.000Z",
      finishedAt: "2026-12-10T02:01:00.000Z",
    } as RoutineRun,
  ];

  it("lists what ran, what did not finish, what waits and what comes next", () => {
    const brief = buildMorningBrief({
      schedules: [
        task({
          lastRunAt: new Date(2026, 11, 10, 9, 0).toISOString(),
          nextRunAt: new Date(2026, 11, 11, 9, 0).toISOString(),
        }),
        task({ id: "s2", text: "Old job", lastRunAt: new Date(2026, 11, 5).toISOString() }),
      ],
      runs,
      waiting: 2,
      now,
    });
    expect(brief.ran).toEqual(["Make the sales summary"]);
    expect(brief.failed).toEqual(["Stock check"]);
    expect(brief.waiting).toBe(2);
    expect(brief.next?.title).toBe("Make the sales summary");
  });

  it("shows only for an owner with repeating work or waiting approvals, until Got it", () => {
    const empty = buildMorningBrief({ schedules: [], runs: [], waiting: 0, now });
    expect(showMorningBrief(empty, false, now)).toBe(false);
    expect(showMorningBrief(empty, true, now)).toBe(true);
    dismissMorningBrief(now);
    expect(showMorningBrief(empty, true, now)).toBe(false);
    expect(showMorningBrief(empty, true, new Date(2026, 11, 11, 8, 0))).toBe(true);
  });

  it("card: answer now opens approvals; morning title before noon", () => {
    const onOpenApprovals = vi.fn();
    render(() => (
      <MorningBriefCard
        brief={{ ran: ["Make the sales summary"], failed: [], waiting: 1, next: null }}
        now={now}
        onOpenApprovals={onOpenApprovals}
        onOpenSchedules={() => undefined}
        onDismiss={() => undefined}
      />
    ));
    expect(screen.getByText("Good morning. Here is your brief.")).toBeInTheDocument();
    expect(screen.getByText("Finished since yesterday: 1")).toBeInTheDocument();
    expect(screen.getByText("Waiting for your OK: 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Answer now" }));
    expect(onOpenApprovals).toHaveBeenCalled();
  });
});

describe("the day card's lines (upgrade check, 19 Dec)", () => {
  it("puts every line's text in its own wide column, mark or not", () => {
    render(() => (
      <MorningBriefCard
        brief={{ ran: ["Make the sales summary"], failed: [], waiting: 1, next: null }}
        now={new Date(2026, 11, 19, 9)}
        onOpenApprovals={() => undefined}
        onOpenSchedules={() => undefined}
        onDismiss={() => undefined}
      />
    ));
    const items = Array.from(document.querySelectorAll(".morning-brief-lines li"));
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      // Never a bare text node in the grid: the text sits in .morning-brief-text (column 2).
      expect(item.querySelector(".morning-brief-text")).not.toBeNull();
    }
  });
});
