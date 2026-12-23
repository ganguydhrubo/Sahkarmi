/**
 * Lessons a coworker gets before a task (C0c point 2): short advice against the errors it keeps
 * hitting. An error text may come from a web page or a file, so it is never passed on: it only
 * picks a sentence written here. Each lesson is on trial. When the error comes as often as before
 * over the next ten tasks, the lesson is dropped.
 */

export interface LessonAdvice {
  key: string;
  /** Matches a normalised error signature (error-signature.ts: lower case, no paths or ids). */
  pattern: RegExp;
  text: string;
}

export const LESSON_ADVICE: readonly LessonAdvice[] = [
  {
    key: "stale-page",
    pattern: /stale browser references|no longer on the page|fresh snapshot/,
    text: "A page changes after each action: take a fresh snapshot before the next click or entry.",
  },
  {
    key: "outside-folder",
    pattern: /outside (?:of )?(?:the |your )?(?:allowed |work(?:space)? )+(?:folders?|director)/,
    text: "Keep files in your own work folder or in Shared; other folders are refused.",
  },
  {
    key: "missing-file",
    pattern: /\benoent\b|no such file|cannot find (?:the )?(?:file|path|module)/,
    text: "List the folder first and use the exact name before you open or run a file.",
  },
  {
    key: "missing-program",
    pattern: /command not found|not recognized as (?:an internal|the name)/,
    text: "Check that a program is installed before you use it, or take another way.",
  },
  {
    key: "file-in-use",
    pattern:
      /\b(?:eacces|eperm|ebusy)\b|access is denied|permission denied|used by another process/,
    text: "A file may be open in another program: save under a new name instead of trying again.",
  },
  {
    key: "too-slow",
    pattern: /timed? ?out|deadline exceeded/,
    text: "Split long steps into smaller ones and wait for each to finish.",
  },
  {
    key: "wrong-fields",
    pattern: /invalid (?:arguments?|input|params?|parameters?)|missing required|is required\b/,
    text: "Read a tool's required fields before you call it.",
  },
];

/** Waiting for a yes is a state, not an error (59 of the owner's "errors" were this). */
export function isWaitingNotError(text: string | null | undefined): boolean {
  return /waiting for the owner(?:'s approval)?|still waiting for the owner|to confirm this step/i.test(
    text ?? "",
  );
}

export function adviceFor(signature: string | null | undefined): LessonAdvice | null {
  if (!signature) return null;
  return LESSON_ADVICE.find((advice) => advice.pattern.test(signature)) ?? null;
}

/** Tasks a lesson is on trial for, and how long a dropped one stays away. */
export const LESSON_TRIAL = 10;
const DROPPED_FOR_MS = 30 * 86_400_000;
/** At most this many lessons and characters before a task. */
export const LESSON_COUNT = 3;
export const LESSON_CHARS = 300;

export interface LessonTrial {
  /** Share of this coworker's recent tasks that hit the error before the lesson was given. */
  before: number;
  tasks: number;
  hits: number;
  /** Set when the lesson did not help, or the person deleted it. */
  droppedAt?: number;
}

export type LessonTrials = Record<string, LessonTrial>;

export const trialKey = (botId: string, key: string) => `${botId}|${key}`;

export function isDropped(trial: LessonTrial | undefined, now: number): boolean {
  return trial?.droppedAt !== undefined && now - trial.droppedAt < DROPPED_FOR_MS;
}

/** One more finished task with this lesson. At the end of a trial it stays or goes. */
export function afterTask(trial: LessonTrial, hit: boolean, now: number): LessonTrial {
  const tasks = trial.tasks + 1;
  const hits = trial.hits + (hit ? 1 : 0);
  if (tasks < LESSON_TRIAL) return { ...trial, tasks, hits };
  if (hits / tasks >= trial.before) return { ...trial, tasks, hits, droppedAt: now };
  // It helped: a new trial against the same starting point.
  return { before: trial.before, tasks: 0, hits: 0 };
}

export function parseTrials(value: unknown): LessonTrials {
  const trials: LessonTrials = {};
  if (typeof value !== "object" || value === null) return trials;
  for (const [key, raw] of Object.entries(value)) {
    const trial = raw as Partial<LessonTrial> | null;
    if (
      typeof trial?.before === "number" &&
      typeof trial.tasks === "number" &&
      typeof trial.hits === "number"
    ) {
      trials[key] = {
        before: trial.before,
        tasks: trial.tasks,
        hits: trial.hits,
        ...(typeof trial.droppedAt === "number" ? { droppedAt: trial.droppedAt } : {}),
      };
    }
  }
  return trials;
}

/** The lines put after the message. Fixed words around fixed or owner-written lessons. */
export function lessonLines(lessons: readonly string[]): string[] {
  if (lessons.length === 0) return [];
  return ["[Sahkarmi: what went wrong before in work like this]", ...lessons.map((l) => `- ${l}`)];
}
