import type { OutcomeRow } from "./intelligence-db";

/**
 * Layer 1 of what the app learns (C0d): habits, by plain counting. What the person does after
 * what, and which job comes back on which days. No model, a few milliseconds, nothing stored
 * beyond the task record itself.
 */

const DAY_MS = 86_400_000;
/** What was not done for this long is no habit any more. */
const FADES_AFTER_MS = 60 * DAY_MS;
/** The next job counts as "next" when it starts within this time. */
const FOLLOWS_WITHIN_MS = 60 * 60_000;
const TIMES_NEEDED = 3;
const SHARE_NEEDED = 0.6;

type Job = Pick<OutcomeRow, "botId" | "summary" | "startedAt" | "endedAt" | "origin" | "status">;

/** The words that say what a job is: dates, numbers and case do not matter. */
export function jobWords(text: string): Set<string> {
  // Marks are part of a letter in Hindi and Bengali, so \p{M} belongs to the word.
  return new Set(
    text
      .toLowerCase()
      .match(/[\p{L}\p{M}]{3,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu) ?? [],
  );
}

export function alike(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared) >= 0.6;
}

/** A job of the person's own, not "ok" or "carry on". */
const isJob = (job: Job) => job.origin === "chat" && jobWords(job.summary).size >= 2;

/** The job the person nearly always starts after this one, or null. Newest example first. */
export function usualNext<T extends Job>(
  history: readonly T[],
  done: Job,
  now: number,
): { job: T; times: number } | null {
  const jobs = history
    .filter((job) => isJob(job) && now - job.startedAt < FADES_AFTER_MS)
    .sort((a, b) => b.startedAt - a.startedAt);
  const words = jobWords(done.summary);
  const followers: T[] = [];
  let seen = 0;
  for (const [index, job] of jobs.entries()) {
    if (job.startedAt >= done.startedAt || job.endedAt === null) continue;
    if (!alike(jobWords(job.summary), words)) continue;
    seen += 1;
    const next = jobs.slice(0, index).findLast((later) => later.startedAt >= (job.endedAt ?? 0));
    if (
      next &&
      next.startedAt - job.endedAt <= FOLLOWS_WITHIN_MS &&
      next.startedAt < done.startedAt
    )
      followers.push(next);
  }
  for (const candidate of followers) {
    const own = jobWords(candidate.summary);
    if (alike(own, words)) continue;
    const times = followers.filter((other) => alike(jobWords(other.summary), own)).length;
    if (times >= TIMES_NEEDED && times / seen >= SHARE_NEEDED) return { job: candidate, times };
  }
  return null;
}

/** The job the person usually starts the day with, over the last 14 days, or null. */
export function usualFirst<T extends Job>(
  history: readonly T[],
  now: number,
): { job: T; times: number } | null {
  const firsts = new Map<string, T>();
  const today = new Date(now).toDateString();
  for (const job of [...history].sort((a, b) => a.startedAt - b.startedAt)) {
    const day = new Date(job.startedAt).toDateString();
    if (!isJob(job) || now - job.startedAt > 14 * DAY_MS) continue;
    if (!firsts.has(day)) firsts.set(day, job);
  }
  // Already begun today: there is nothing to put in front of the person.
  const begun = firsts.get(today);
  firsts.delete(today);
  const jobs = [...firsts.values()].reverse();
  for (const job of jobs) {
    const words = jobWords(job.summary);
    const times = jobs.filter((other) => alike(jobWords(other.summary), words)).length;
    if (times < TIMES_NEEDED || times / jobs.length < SHARE_NEEDED) continue;
    return begun && alike(jobWords(begun.summary), words) ? null : { job, times };
  }
  return null;
}

/** On how many different days in the last 30 the person asked for this job by hand. */
export function repeatDays(history: readonly Job[], text: string, now: number): number {
  const words = jobWords(text);
  const days = new Set<string>();
  for (const job of history) {
    if (!isJob(job) || now - job.startedAt > 30 * DAY_MS) continue;
    if (alike(jobWords(job.summary), words)) days.add(new Date(job.startedAt).toDateString());
  }
  return days.size;
}
