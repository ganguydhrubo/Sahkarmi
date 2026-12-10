import { createSignal } from "solid-js";
import { JOB_DONE_EVENT } from "./job-done";

/**
 * Milestones: the first finished job, the 100th, the first routine that ran by itself, and
 * "working with you since". Each shows once, as one sentence on Home. No badges, no scores.
 */
export type Milestone = "first-job" | "hundred-jobs" | "first-routine";

interface State {
  jobs: number;
  since: string;
  shown: Milestone[];
  pending: Milestone | null;
}

const KEY = "sahkarmi.milestones";

function read(): State {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null;
    if (value && typeof value.jobs === "number" && Array.isArray(value.shown)) return value;
  } catch {
    // Unreadable: start again from today.
  }
  return { jobs: 0, since: new Date().toISOString(), shown: [], pending: null };
}

function write(state: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Without storage, milestones simply do not show.
  }
  setPending(state.pending);
}

const [pending, setPending] = createSignal<Milestone | null>(null);

function reach(state: State, milestone: Milestone): void {
  if (state.shown.includes(milestone)) return;
  state.shown.push(milestone);
  state.pending = milestone;
}

export function noteJobDone(): void {
  const state = read();
  state.jobs += 1;
  if (state.jobs === 1) reach(state, "first-job");
  if (state.jobs === 100) reach(state, "hundred-jobs");
  write(state);
}

/** A routine finished that the owner did not start (its schedule, a folder, a webhook). */
export function noteRoutineBySelf(): void {
  const state = read();
  if (state.shown.includes("first-routine")) return;
  reach(state, "first-routine");
  write(state);
}

/** The milestone waiting to be shown on Home, if any. */
export function pendingMilestone(): Milestone | null {
  if (pending() === null) {
    const stored = read().pending;
    if (stored) setPending(stored);
  }
  return pending();
}

export function clearMilestone(): void {
  const state = read();
  state.pending = null;
  write(state);
}

/** The first day Sahkarmi kept count on this PC (ISO). Writes it on first use. */
export function workingSince(): string {
  const state = read();
  try {
    if (!localStorage.getItem(KEY)) write(state);
  } catch {
    // Not stored: today is still the right answer for now.
  }
  return state.since;
}

/** Counts finished jobs from the same event the logo and the office watch. */
export function watchMilestones(): () => void {
  const onJob = () => noteJobDone();
  window.addEventListener(JOB_DONE_EVENT, onJob);
  return () => window.removeEventListener(JOB_DONE_EVENT, onJob);
}
