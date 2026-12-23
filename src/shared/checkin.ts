import { isQuietReply, NOTHING_TO_REPORT } from "./quiet-runs";

/**
 * C3, a coworker checks in on its own. A switch per coworker, off at the start. When it is on,
 * the coworker looks at its open work, schedules and approvals a few times a day, between 9 AM
 * and 9 PM, and writes only when something needs the person. It never sends, pays or deletes by
 * itself (the normal approvals still hold; the prompt also says so).
 */
export type CheckInLevel = "off" | "quiet" | "normal" | "active";

/** C3: what the check-ins of the last 30 days used. Tokens are null when the AI does not say. */
export interface CheckInUse {
  count: number;
  tokens: number | null;
}

/** Local hours a check-in may start at, per level (at most four a day). */
export const CHECKIN_HOURS: Record<Exclude<CheckInLevel, "off">, readonly number[]> = {
  quiet: [10],
  normal: [10, 16],
  active: [9, 12, 15, 18],
};

export const FIRST_CHECKIN_HOUR = 9;
export const LAST_CHECKIN_HOUR = 21;

/** The quiet-run marker (quiet-runs.ts): no "Finished working" notification, nothing shown. */
export const CHECKIN_NOTHING = NOTHING_TO_REPORT;

/** A local-time slot key ("2026-12-22T16"), so each slot runs once. */
export function slotKey(at: Date, hour: number): string {
  const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
  return `${day}T${String(hour).padStart(2, "0")}`;
}

/**
 * The slot due now, if any: its hour has come today, it has not run yet, and it is still inside
 * the day's window. A slot missed while the PC was off is not run late at night.
 */
export function dueCheckIn(
  level: CheckInLevel,
  now: Date,
  done: ReadonlySet<string>,
): string | null {
  if (level === "off") return null;
  const hour = now.getHours();
  if (hour < FIRST_CHECKIN_HOUR || hour >= LAST_CHECKIN_HOUR) return null;
  const hours = CHECKIN_HOURS[level].filter((slot) => slot <= hour);
  // Only the latest slot that has come counts: earlier missed ones are not run in a burst.
  const latest = hours.at(-1);
  if (latest === undefined) return null;
  const key = slotKey(now, latest);
  return done.has(key) ? null : key;
}

/** What the coworker is asked at a check-in. English: it is an instruction for the AI. */
export function checkInPrompt(): string {
  return [
    "[Check-in from Sahkarmi] Look at your open work, your schedules and anything waiting for the owner's approval.",
    "If something needs the owner now (a decision, something late, a problem), write it in two or three short lines with the one next step.",
    `If nothing needs the owner, reply only with ${CHECKIN_NOTHING}.`,
    "Do not send, pay, post, delete or install anything during a check-in.",
  ].join("\n");
}

/** True when a reply to a check-in has nothing for the person. */
export function isQuietCheckIn(reply: string): boolean {
  return isQuietReply(reply);
}
