import type { ScheduleCadence, ScheduledTask, Weekday } from "../../shared/ipc";

/**
 * "Do this every day?" after a job done by hand on three days (C0c point 3). One offer per coworker per day at most, never
 * for a job that already repeats, and never again once the owner says "Don't offer again".
 */
const NEVER_KEY = "sahkarmi.routineOffer.never";
const SHOWN_KEY = "sahkarmi.routineOffer.shown";

export interface RoutineOfferState {
  botId: string;
  text: string;
}

export type OfferRepeat = "daily" | "weekdays" | "weekly";

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function dayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function shownToday(_now?: Date): Record<string, string> {
  try {
    const value = JSON.parse(storage()?.getItem(SHOWN_KEY) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function routineOfferOff(): boolean {
  return storage()?.getItem(NEVER_KEY) === "1";
}

export function turnRoutineOfferOff(): void {
  storage()?.setItem(NEVER_KEY, "1");
}

/** Remembers that this coworker got its offer today. */
export function noteRoutineOfferShown(botId: string, now = new Date()): void {
  const day = dayKey(now);
  const shown = Object.fromEntries(
    Object.entries(shownToday(now)).filter(([, value]) => value === day),
  );
  shown[botId] = day;
  storage()?.setItem(SHOWN_KEY, JSON.stringify(shown));
}

/** True while the owner has finished fewer than three jobs (read from the milestones count). */
function earlyJobs(): boolean {
  try {
    const raw = storage()?.getItem("sahkarmi.milestones");
    if (!raw) return false;
    const jobs = (JSON.parse(raw) as { jobs?: unknown }).jobs;
    return typeof jobs === "number" && jobs < 3;
  } catch {
    return false;
  }
}

const same = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/** Whether a finished task the owner asked for should get the offer. */
export function shouldOfferRoutine(input: {
  botId: string;
  text: string;
  schedules: ScheduledTask[];
  /** On how many days the person asked for this by hand; the third makes it a habit. */
  days: number;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  const text = input.text.trim();
  if (routineOfferOff() || input.days < 3) return false;
  // Not on the first jobs ever: a new owner should see the result, not three cards under it.
  if (earlyJobs()) return false;
  // A real job, not "ok" or "thanks", and not a pasted document.
  if (text.split(/\s+/).filter(Boolean).length < 4 || text.length > 600) return false;
  if (text.startsWith("[Scheduled task]")) return false;
  if (input.schedules.some((task) => task.botId === input.botId && same(task.text, text))) {
    return false;
  }
  return shownToday(now)[input.botId] !== dayKey(now);
}

/** "HH:MM" for the next full quarter hour, so a new routine starts at a tidy time. */
export function offerDefaultTime(now = new Date()): string {
  const minutes = Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 15) * 15;
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function offerCadence(repeat: OfferRepeat, time: string, now = new Date()): ScheduleCadence {
  if (repeat === "weekly") return { kind: "weekly", day: now.getDay() as Weekday, time };
  return { kind: repeat, time };
}
