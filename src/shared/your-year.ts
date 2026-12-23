import type { RunEvent } from "./ipc";

/** C7: one private card at the end of the year, counted on this PC. */
export interface YourYear {
  year: number;
  tasks: number;
  /** Hours of finished work that schedules and routines started by themselves. */
  hours: number;
  /** Who finished the most tasks; null when two are equal. */
  best: { name: string; tasks: number } | null;
  /** The record keeps the newest turns only: the first day it knows, when that is after 1 January. */
  since: string | null;
}

/** The year the card is about: shown from 15 December to the end of January. */
export function yearToShow(today: string): number | null {
  const [year = 0, month = 0, day = 0] = today.split("-").map(Number);
  if (month === 12 && day >= 15) return year;
  return month === 1 ? year - 1 : null;
}

export function yourYear(
  events: readonly RunEvent[],
  year: number,
  dayOf: (at: string) => string,
): YourYear {
  const mine = events.filter((event) => dayOf(event.startedAt).startsWith(`${year}-`));
  const done = mine.filter((event) => event.outcome === "completed");
  // One task may take several turns; it counts once, for the coworker that finished it.
  const tasks = new Map<string, RunEvent>();
  for (const event of done) tasks.set(event.taskId ?? `turn:${event.id}`, event);
  const byBot = new Map<string, { name: string; tasks: number }>();
  for (const event of tasks.values()) {
    const line = byBot.get(event.botId) ?? { name: "", tasks: 0 };
    byBot.set(event.botId, { name: event.botName || line.name, tasks: line.tasks + 1 });
  }
  const [first, second] = [...byBot.values()]
    .filter((line) => line.name)
    .sort((left, right) => right.tasks - left.tasks);
  const auto = done.filter((event) => event.origin === "schedule" || event.origin === "routine");
  const oldest = mine.map((event) => dayOf(event.startedAt)).sort()[0] ?? null;
  return {
    year,
    tasks: tasks.size,
    hours: Math.round((auto.reduce((all, one) => all + one.durationMs, 0) / 3_600_000) * 10) / 10,
    best: first && first.tasks !== second?.tasks ? first : null,
    since: oldest && oldest > `${year}-01-07` ? oldest : null,
  };
}
