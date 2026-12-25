import type { RoutineRun, ScheduledTask } from "../../shared/ipc";
import { t, tCount } from "./i18n";

/** What ran since yesterday and what waits for the owner, for the card on Home. */
export interface MorningBrief {
  ran: string[];
  failed: string[];
  waiting: number;
  next: { title: string; at: string } | null;
  /** Some of the unfinished work is the person's own task: the Board shows it. */
  stuckTask?: boolean;
  lines?: BriefLine[];
  title?: string;
  business?: string[];
}

/** The person's own tasks of the last day (work-brief.ts). */
export interface WorkBrief {
  done: string[];
  stuck: string[];
  /** The day in lines, from the records (F6); it stands for `done` and `stuck`. */
  lines?: BriefLine[];
  title?: string;
  /** The warnings and chances of today (F4, F12). */
  business?: string[];
}

const DAY_MS = 24 * 60 * 60_000;
const DISMISS_KEY = "sahkarmi.morningBrief.dismissed";

/** From here on the card on Home sums up the day; until then it is the morning report. */
export const isEvening = (now: Date): boolean => now.getHours() >= 17;

function dayKey(now: Date): string {
  return `${isEvening(now) ? "evening " : ""}${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function buildMorningBrief(input: {
  schedules: ScheduledTask[];
  runs: RoutineRun[];
  waiting: number;
  now?: Date;
  work?: WorkBrief | null;
}): MorningBrief {
  const now = (input.now ?? new Date()).getTime();
  const recent = (value: string | null | undefined) =>
    !!value && now - Date.parse(value) <= DAY_MS && Date.parse(value) <= now;
  const day = input.work?.lines;
  const ran: string[] = day ? [] : [...(input.work?.done ?? [])];
  const failed: string[] = day ? [] : [...(input.work?.stuck ?? [])];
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
    ...(input.work?.stuck.length ? { stuckTask: true } : {}),
    ...(day ? { lines: day, title: input.work?.title } : {}),
    ...(input.work?.business?.length ? { business: input.work.business } : {}),
    next: upcoming?.nextRunAt ? { title: upcoming.text, at: upcoming.nextRunAt } : null,
  };
}

/** The card shows only for an owner with something repeating or waiting, once a day. */
export function showMorningBrief(
  brief: MorningBrief,
  hasRepeatingWork: boolean,
  now = new Date(),
): boolean {
  const evening = isEvening(now) && (brief.lines?.length ?? 0) > 0;
  if (!hasRepeatingWork && brief.waiting === 0 && !brief.stuckTask && !evening) return false;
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

/** One line of the brief: the same words on Home, in Telegram and in the email. */
export interface BriefLine {
  mark: string;
  text: string;
  detail?: string;
  tone?: "failed" | "waiting";
  /** Where the line leads on Home: the place that shows it. */
  open?: BriefPlace;
}

export type BriefPlace = "activity" | "schedules" | "approvals" | "board";

/** Up to three things for the owner to do today, each one tap away. */
export function morningBriefToday(
  brief: MorningBrief,
  _time?: (iso: string) => string,
  _now = new Date(),
): BriefLine[] {
  const today: BriefLine[] = [];
  if (brief.waiting > 0) {
    today.push({
      mark: "•",
      text: tCount("briefTodoAnswer", brief.waiting),
      open: "approvals",
    });
  }
  const failed = brief.failed[0];
  if (failed) {
    today.push({
      mark: "!",
      text: t("briefTodoFix", { name: names([failed]) }),
      open: brief.stuckTask ? "board" : "schedules",
    });
  }
  // The next run is the card's "Next" line already: it is not repeated under For today (B3).
  return today.slice(0, 3);
}

export function names(list: string[]): string {
  return list
    .slice(0, 3)
    .map((name) => (name.length > 60 ? `${name.slice(0, 57)}…` : name))
    .join(" · ");
}

/** The four lines: what ran, what did not finish, what waits, what comes next. */
export function morningBriefLines(brief: MorningBrief, time: (iso: string) => string): BriefLine[] {
  const lines: BriefLine[] = [];
  if (brief.lines) lines.push(...brief.lines);
  if (brief.ran.length + brief.failed.length + lines.length === 0)
    lines.push({ mark: "", text: t("briefNothing") });
  if (brief.ran.length > 0)
    lines.push({
      mark: "✓",
      text: t("briefRan", { count: String(brief.ran.length) }),
      detail: names(brief.ran),
      open: "activity",
    });
  if (brief.failed.length > 0)
    lines.push({
      mark: "!",
      text: t("briefFailed", { count: String(brief.failed.length) }),
      detail: names(brief.failed),
      tone: "failed",
      open: brief.stuckTask ? "board" : "schedules",
    });
  if (brief.waiting > 0)
    lines.push({
      mark: "•",
      text: t("briefWaiting", { count: String(brief.waiting) }),
      tone: "waiting",
      open: "approvals",
    });
  if (brief.business) lines.push({ mark: "•", text: t("navMoney"), detail: names(brief.business) });
  if (brief.next)
    lines.push({
      mark: "→",
      // The task's own end punctuation goes before the time is joined on ("sheet., Sun").
      text: t("briefNext", {
        title: names([brief.next.title]).replace(/[.!?。]+$/u, ""),
        time: time(brief.next.at),
      }),
      open: "schedules",
    });
  return lines;
}

/** The brief as plain text for the phone: the card's title and its lines, nothing more. */
export function morningBriefText(
  brief: MorningBrief,
  time: (iso: string) => string,
  now = new Date(),
): string {
  const title = brief.title ?? (now.getHours() < 12 ? t("briefMorning") : t("briefDay"));
  const lines = morningBriefLines(brief, time).map((line) =>
    [line.mark, line.text, line.detail ? `(${line.detail})` : ""].filter(Boolean).join(" "),
  );
  return [title, ...lines].join("\n");
}

/** Sending the brief to the phone: off until the owner turns it on, at their time. */
export interface BriefPhoneSettings {
  on: boolean;
  /** "08:00", the owner's clock. */
  time: string;
}

const PHONE_KEY = "sahkarmi.morningBrief.phone";
const SENT_KEY = "sahkarmi.morningBrief.sent";

export function readBriefPhone(): BriefPhoneSettings {
  try {
    const value = JSON.parse(localStorage.getItem(PHONE_KEY) ?? "null");
    if (value && typeof value.on === "boolean" && /^\d{2}:\d{2}$/.test(value.time)) return value;
  } catch {
    // Unreadable: the default below.
  }
  return { on: false, time: "08:00" };
}

export function saveBriefPhone(settings: BriefPhoneSettings): void {
  try {
    localStorage.setItem(PHONE_KEY, JSON.stringify(settings));
  } catch {
    // Without storage the setting lasts until the app closes.
  }
}

/** Due once a day, at or after the owner's time (a PC asleep at 8 sends it on waking). */
export function briefPhoneDue(settings: BriefPhoneSettings, now = new Date()): boolean {
  if (!settings.on) return false;
  const [hours, minutes] = settings.time.split(":").map(Number);
  const at = new Date(now);
  at.setHours(hours ?? 8, minutes ?? 0, 0, 0);
  // Not more than 12 hours late: a brief at night is no longer a morning brief.
  if (now < at || now.getTime() - at.getTime() > 12 * 60 * 60_000) return false;
  try {
    return localStorage.getItem(SENT_KEY) !== dayKey(now);
  } catch {
    return false;
  }
}

export function markBriefSent(now = new Date()): void {
  try {
    localStorage.setItem(SENT_KEY, dayKey(now));
  } catch {
    // Without storage nothing more is sent (briefPhoneDue reads false).
  }
}

let briefSending = false;
let briefNext = 0;
let briefWait = 5 * 60_000;

/**
 * Asked every minute. The day counts as sent only when a channel took it (F17); after a failure
 * the next try is 5 minutes away, then 10, then 20.
 */
export async function sendBriefWhenDue(
  send: () => Promise<readonly string[]>,
  settings = readBriefPhone(),
  now = new Date(),
): Promise<void> {
  if (briefSending || now.getTime() < briefNext || !briefPhoneDue(settings, now)) return;
  briefSending = true;
  const took = await send().catch(() => []);
  briefSending = false;
  if (took.length > 0) markBriefSent(now);
  briefNext = took.length > 0 ? 0 : now.getTime() + briefWait;
  briefWait = took.length > 0 ? 5 * 60_000 : briefWait * 2;
}
