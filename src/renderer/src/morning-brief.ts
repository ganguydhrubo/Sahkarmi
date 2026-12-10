import type { RoutineRun, ScheduledTask } from "../../shared/ipc";

/** What ran since yesterday and what waits for the owner, for the card on Home. */
export interface MorningBrief {
  ran: string[];
  failed: string[];
  waiting: number;
  next: { title: string; at: string } | null;
}

const DAY_MS = 24 * 60 * 60_000;
const DISMISS_KEY = "sahkarmi.morningBrief.dismissed";

function dayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function buildMorningBrief(input: {
  schedules: ScheduledTask[];
  runs: RoutineRun[];
  waiting: number;
  now?: Date;
}): MorningBrief {
  const now = (input.now ?? new Date()).getTime();
  const recent = (value: string | null | undefined) =>
    !!value && now - Date.parse(value) <= DAY_MS && Date.parse(value) <= now;
  const ran: string[] = [];
  const failed: string[] = [];
  for (const task of input.schedules) {
    if (task.lastNote?.kind === "failed" && recent(task.lastNote.at)) failed.push(task.text);
    else if (recent(task.lastRunAt)) ran.push(task.text);
  }
  for (const run of input.runs) {
    if (run.status === "running" || !recent(run.finishedAt ?? run.startedAt)) continue;
    (run.status === "failed" ? failed : ran).push(run.routineName);
  }
  const upcoming = input.schedules
    .filter((task) => task.enabled && task.nextRunAt && Date.parse(task.nextRunAt) > now)
    .sort((a, b) => Date.parse(a.nextRunAt ?? "") - Date.parse(b.nextRunAt ?? ""))[0];
  return {
    ran,
    failed,
    waiting: input.waiting,
    next: upcoming?.nextRunAt ? { title: upcoming.text, at: upcoming.nextRunAt } : null,
  };
}

/** The card shows only for an owner with something repeating or waiting, once a day. */
export function showMorningBrief(
  brief: MorningBrief,
  hasRepeatingWork: boolean,
  now = new Date(),
): boolean {
  if (!hasRepeatingWork && brief.waiting === 0) return false;
  try {
    return localStorage.getItem(DISMISS_KEY) !== dayKey(now);
  } catch {
    return true;
  }
}

export function dismissMorningBrief(now = new Date()): void {
  try {
    localStorage.setItem(DISMISS_KEY, dayKey(now));
  } catch {
    // Without storage the card simply shows again next time.
  }
}
