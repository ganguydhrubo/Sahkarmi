import type { RunNote } from "./ipc";

/** A run that starts more than this after its time counts as late (the timer ticks every 30 s). */
export const LATE_AFTER_MS = 5 * 60_000;

/** The note for a run starting now that was due at `dueAt`: late, or null when on time. */
export function lateNote(dueAt: string | null, now: Date): RunNote | null {
  if (!dueAt) return null;
  const due = Date.parse(dueAt);
  if (Number.isNaN(due) || now.getTime() - due <= LATE_AFTER_MS) return null;
  return { kind: "late", at: now.toISOString(), dueAt };
}

/** After this long, or on another day, a message to somebody else is too late to send by itself. */
const TOO_LATE_MS = 6 * 3_600_000;
const LATE = "[Late run]";
const TOO_LATE = "It is too late for messages to other people:";

const clock = (at: Date) => {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`;
};

/** What a coworker is told when its run starts long after its time (F13 point 3), or "". */
export function lateLine(note: RunNote | null | undefined, now: Date): string {
  if (note?.kind !== "late" || !note.dueAt) return "";
  const due = new Date(note.dueAt);
  const tooLate =
    now.getTime() - due.getTime() > TOO_LATE_MS || due.toDateString() !== now.toDateString();
  return [
    `\n\n${LATE} This run was due at ${clock(due)} and starts now, at ${clock(now)}, because the PC or the app was off. Runs missed in between are this one run. Give the real times and never say that work went on in between.`,
    ...(tooLate
      ? [
          `${TOO_LATE} do not send any. Show the owner the text and the receiver with sahkarmi.request_approval; it goes out only after that yes.`,
        ]
      : []),
  ].join(" ");
}

export const isTooLateRun = (text: string): boolean =>
  text.includes(`\n\n${LATE} `) && text.includes(TOO_LATE);

/** Told to every coworker of a goal, and kept by the app (F2 point 5). */
export const DRAFTS_ONLY =
  "Drafts only: send nothing to anyone outside. Save each message as a draft file; it goes out only after the owner's yes.";

export const isDraftsOnlyRun = (text: string): boolean => text.includes(`\n${DRAFTS_ONLY}\n`);

/** The job's own text, the same on a late day as on any other. */
export function withoutLateLine(text: string): string {
  const at = text.indexOf(`\n\n${LATE} `);
  if (at < 0) return text;
  const end = text.indexOf("\n\n", at + 2);
  return text.slice(0, at) + (end < 0 ? "" : text.slice(end));
}

/** Sets a waiting note once (keeps the first time it started waiting). True when it changed. */
export function noteWaiting(
  target: { lastNote?: RunNote | null; nextRunAt: string | null },
  kind: "paused" | "busy",
  now: Date,
): boolean {
  if (target.lastNote?.kind === kind) return false;
  target.lastNote = {
    kind,
    at: now.toISOString(),
    ...(target.nextRunAt ? { dueAt: target.nextRunAt } : {}),
  };
  return true;
}
