import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { Routine, RoutineRun, ScheduledTask } from "../../../shared/ipc";
import { calendarEntries, calendarRange, upcomingRuns } from "../calendar";
import { t } from "../i18n";
import { setLanguage } from "../preferences";
import { runNoteText } from "./RunNoteLine";
import { SchedulesView } from "./SchedulesView";

// Wednesday 21 Oct 2026, 08:00 local time.
const NOW = new Date(2026, 9, 21, 8, 0);

function task(id: string, time: string, overrides: Partial<ScheduledTask> = {}): ScheduledTask {
  const [hours, minutes] = time.split(":").map(Number) as [number, number];
  return {
    id,
    botId: "chief",
    text: `Task ${id}`,
    cadence: { kind: "daily", time },
    enabled: true,
    createdAt: new Date(2026, 9, 1).toISOString(),
    lastRunAt: null,
    nextRunAt: new Date(2026, 9, 21, hours, minutes).toISOString(),
    ...overrides,
  };
}

const ROUTINE: Routine = {
  id: "r1",
  name: "Evening growth run",
  steps: [{ id: "s1", botId: "chief", instruction: "Check sales" }],
  cadence: { kind: "daily", time: "18:00" },
  enabled: true,
  createdAt: new Date(2026, 9, 1).toISOString(),
  lastRunAt: new Date(2026, 9, 20, 18, 0).toISOString(),
  nextRunAt: new Date(2026, 9, 21, 18, 0).toISOString(),
};

const FAILED_RUN: RoutineRun = {
  id: "run1",
  routineId: "r1",
  routineName: "Evening growth run",
  trigger: "schedule",
  status: "failed",
  startedAt: new Date(2026, 9, 20, 18, 0).toISOString(),
  finishedAt: new Date(2026, 9, 20, 18, 5).toISOString(),
  steps: [],
};

describe("schedule calendar", () => {
  it("lists real upcoming runs in time order and never invents past ones", () => {
    const schedules = [
      task("a", "09:00"),
      task("b", "07:00", { nextRunAt: new Date(2026, 9, 22, 7, 0).toISOString() }),
    ];
    const next = upcomingRuns(schedules, [ROUTINE], NOW, 4);
    expect(
      next.map((entry) => `${entry.title}@${entry.at.getDate()}/${entry.at.getHours()}`),
    ).toEqual(["Task a@21/9", "Evening growth run@21/18", "Task b@22/7", "Task a@22/9"]);
    const { start, end } = calendarRange("week", NOW);
    const entries = calendarEntries(schedules, [ROUTINE], [FAILED_RUN], start, end, NOW);
    // Monday and Tuesday are past: only the real failed run appears there.
    const past = entries.filter((entry) => entry.at < NOW);
    expect(past.map((entry) => entry.state)).toEqual(["failed"]);
  });

  it('never calls a task that could not start today "Ran" (A20)', () => {
    const at = new Date(2026, 9, 21, 7, 0).toISOString();
    const { start, end } = calendarRange("week", NOW);
    const states = (lastNote: ScheduledTask["lastNote"]) =>
      calendarEntries([task("a", "07:00", { lastRunAt: at, lastNote })], [], [], start, end, NOW)
        .filter((entry) => entry.at < NOW)
        .map((entry) => entry.state);
    expect(states({ kind: "failed", at, detail: "The AI did not start." })).toEqual(["failed"]);
    expect(states(null)).toEqual(["ran"]);
  });

  it("says once, in the day's list, why a task could not start, with Run now (A20)", () => {
    const at = new Date(2026, 9, 21, 7, 0).toISOString();
    const failed = task("a", "07:00", {
      lastRunAt: at,
      lastNote: { kind: "failed", at, detail: "worker_start_failed", reason: "network" },
    });
    const onRunNow = vi.fn();
    render(() => (
      <SchedulesView
        schedules={[failed]}
        bots={[{ id: "chief", name: "Maya", role: "Orchestrator" } as never]}
        now={NOW}
        onToggle={vi.fn()}
        onDelete={vi.fn()}
        onRunNow={onRunNow}
        onOpenCoworker={vi.fn()}
      />
    ));
    const day = document.querySelector(".schedules-day") as HTMLElement;
    const notes = document.querySelectorAll(".run-note-failed");
    expect(notes).toHaveLength(1);
    expect(day).toContainElement(notes[0] as HTMLElement);
    expect(notes[0]?.textContent).toContain(t("failWhyNetwork"));
    expect(notes[0]?.querySelector("details")?.open).toBe(false);
    expect(within(day).queryByText(/Could not finish|Failed/)).toBeNull();
    fireEvent.click(within(day).getByRole("button", { name: "Run now" }));
    expect(onRunNow).toHaveBeenCalledWith(failed);
  });

  it("never puts the service's English sentence into a line of another language", () => {
    const note = { kind: "failed", at: NOW.toISOString(), detail: "Maya has no AI." } as const;
    expect(runNoteText(note)).toContain("Maya has no AI.");
    setLanguage("bn");
    try {
      expect(runNoteText(note)).not.toContain("Maya has no AI.");
      expect(runNoteText(note)).toContain(t("failInside"));
    } finally {
      setLanguage("en");
    }
  });

  it("a full day in the month opens as a whole day", () => {
    const busy = Array.from({ length: 9 }, (_, at) => task(`m${at}`, `1${at}:00`));
    const { container } = render(() => (
      <SchedulesView
        schedules={busy}
        {...{ routines: [], runs: [], bots: [], now: NOW, onToggle: vi.fn(), onDelete: vi.fn() }}
        {...{ onRunNow: vi.fn(), onOpenCoworker: vi.fn(), onCreate: vi.fn() }}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    fireEvent.click(container.querySelector(".calendar-more") as HTMLElement);
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".calendar-more")).toBeNull();
  });

  it("shows the week as days with a dot per run, lists the chosen day and switches a task", async () => {
    const busy = ["09:00", "10:00", "11:00", "12:00", "13:00"].map((time, index) =>
      task(`t${index}`, time),
    );
    const paused = task("p", "15:00", { enabled: false, text: "Paused one" });
    const onToggle = vi.fn();
    const onOpenCoworker = vi.fn();
    const onOpenRoutines = vi.fn();
    render(() => (
      <SchedulesView
        schedules={[...busy, paused]}
        routines={[ROUTINE]}
        runs={[FAILED_RUN]}
        bots={[
          {
            id: "chief",
            name: "Maya",
            role: "Orchestrator",
          } as never,
        ]}
        now={NOW}
        onToggle={onToggle}
        onDelete={vi.fn()}
        onRunNow={vi.fn()}
        onOpenCoworker={onOpenCoworker}
        onOpenRoutines={onOpenRoutines}
      />
    ));
    expect(screen.getByRole("heading", { name: "Upcoming runs" })).toBeInTheDocument();
    const today = document.querySelector(".calendar-day-today") as HTMLElement;
    expect(today).toHaveAttribute("aria-pressed", "true");
    // 5 tasks + the routine on Wednesday: 3 dots in the strip, all 6 in the day list.
    expect(today.querySelectorAll(".calendar-dot")).toHaveLength(3);
    const day = document.querySelector(".schedules-day") as HTMLElement;
    expect(within(day).getByRole("heading")).toHaveTextContent("Schedules");
    // 6 runs today, then the paused task so it can be switched back on.
    expect(day.querySelectorAll("li")).toHaveLength(7);
    expect(within(day).getByText("Paused one")).toBeInTheDocument();
    await fireEvent.click(within(day).getByRole("switch", { name: "Run Paused one on schedule" }));
    expect(onToggle).toHaveBeenCalledWith(paused);
    await fireEvent.click(
      within(day).getAllByRole("button", { name: "Change Maya's schedule" })[0],
    );
    expect(onOpenCoworker).toHaveBeenCalledWith("chief");
    await fireEvent.click(screen.getByRole("button", { name: /^Open/ }));
    expect(onOpenRoutines).toHaveBeenCalled();
    // Tuesday holds the real failed run.
    const tuesday = today.previousElementSibling as HTMLElement;
    await fireEvent.click(tuesday);
    expect(within(day).getByText(/Failed/)).toBeInTheDocument();
    // Day view still lists every run of the day.
    await fireEvent.click(screen.getByRole("button", { name: "Today" }));
    await fireEvent.click(screen.getByRole("button", { name: "Day" }));
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelectorAll(".calendar-day-today .calendar-entry")).toHaveLength(6);
  });
});

describe("New schedule", () => {
  const bots = [
    { id: "chief", name: "Maya", role: "Orchestrator" },
    { id: "sales", name: "Omar", role: "Sales" },
  ] as never[];

  function open(onCreate: (input: unknown) => Promise<void>) {
    render(() => (
      <SchedulesView
        schedules={[]}
        bots={bots}
        now={NOW}
        onToggle={vi.fn()}
        onDelete={vi.fn()}
        onRunNow={vi.fn()}
        onOpenCoworker={vi.fn()}
        onCreate={onCreate}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: /New schedule/ }));
    return screen.getByRole("dialog", { name: "New schedule" });
  }

  it("Cancel saves nothing", () => {
    const onCreate = vi.fn(async () => undefined);
    fireEvent.click(within(open(onCreate)).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("saves the task, repeat and coworker with the same call as the chat's clock", async () => {
    const onCreate = vi.fn(async () => undefined);
    const dialog = open(onCreate);
    const save = within(dialog).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    fireEvent.input(within(dialog).getByRole("textbox", { name: "Task" }), {
      target: { value: "Send me yesterday's sales" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Weekdays (Mon to Fri)" }));
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Coworker" }), {
      target: { value: "sales" },
    });
    fireEvent.click(save);
    await vi.waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        botId: "sales",
        text: "Send me yesterday's sales",
        cadence: { kind: "weekdays", time: "09:30" },
      }),
    );
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the dialog open with a plain note when saving fails; Esc closes it", async () => {
    const dialog = open(async () => {
      throw new Error("disk full");
    });
    fireEvent.input(within(dialog).getByRole("textbox", { name: "Task" }), {
      target: { value: "Check stock" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the schedule");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
