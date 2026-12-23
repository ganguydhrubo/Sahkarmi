// Small hooks the main process uses to feed anonymous usage data (backend/usage-events.ts)
// from the places where things happen, without passing the recorder everywhere. Every value
// still goes through the sanitizer: anything that is not a fixed word or a number is dropped.
import type { DepthCounts } from "../backend/usage-depth";
import {
  USAGE_MODES,
  type USAGE_THING_FROM,
  type USAGE_THING_STATES,
  type USAGE_THINGS,
} from "../backend/usage-events";
import { type CountGroupName, countKey } from "../shared/usage-counts";

type Recorder = (name: string, fields?: Record<string, unknown>) => void;
let recorder: Recorder | null = null;
/**
 * What happened before the recorder was there (how the last update ended is known first). Held
 * in memory only; the recorder itself drops everything when usage data is off.
 */
let early: Array<[string, Record<string, unknown> | undefined]> | null = [];
const EARLY_MAX = 50;

/** The one place events go; null while usage data is off or not ready (events are dropped). */
export function setUsageRecorder(next: Recorder | null): void {
  recorder = next;
  const waiting = next ? early : null;
  early = null;
  for (const [name, fields] of waiting ?? []) noteUsage(name, fields);
}

/** Adds one event. Never throws, never blocks. */
export function noteUsage(name: string, fields?: Record<string, unknown>): void {
  try {
    if (!recorder && early && early.length < EARLY_MAX) early.push([name, fields]);
    recorder?.(name, fields);
  } catch {
    // Usage data never gets in the way of the app.
  }
}

/** Something the owner made, removed or switched off (thing_changed). */
export function thingChanged(
  thing: (typeof USAGE_THINGS)[number],
  state: (typeof USAGE_THING_STATES)[number],
  from?: (typeof USAGE_THING_FROM)[number] | null,
): void {
  noteUsage("thing_changed", { thing, state, ...(from ? { from } : {}) });
}

/** Records a removal or switch-off after the work itself succeeded. */
export async function afterThing<T>(
  work: Promise<T> | T,
  thing: (typeof USAGE_THINGS)[number],
  state: (typeof USAGE_THING_STATES)[number],
  from?: (typeof USAGE_THING_FROM)[number] | null,
): Promise<T> {
  const result = await work;
  thingChanged(thing, state, from);
  return result;
}

type Counter = (key: string | null) => void;
let counter: Counter | null = null;

/** Where usage counts go (backend/usage-tally.ts); null while usage data is off or not ready. */
export function setUsageCounter(next: Counter | null): void {
  counter = next;
}

/** Adds one to a usage count (shared/usage-counts.ts). Never throws; a part off the list is dropped. */
export function noteCount(group: CountGroupName, ...parts: string[]): void {
  try {
    counter?.(countKey(group, ...parts));
  } catch {
    // Usage data never gets in the way of the app.
  }
}

const sources: Partial<Record<keyof DepthCounts, () => unknown>> = {};

/** Registers where one number or yes/no of the daily picture comes from. */
export function depthSource<K extends keyof DepthCounts>(
  key: K,
  read: () => DepthCounts[K] | Promise<DepthCounts[K]>,
): void {
  sources[key] = read as () => unknown;
}

const DEPTH_DEFAULTS: DepthCounts = {
  coworkers: 0,
  customCoworkers: 0,
  schedulesOn: 0,
  routines: 0,
  workflows: 0,
  customSkills: 0,
  learnedSkills: 0,
  mcpServers: 0,
  connectors: 0,
  knowledgeFiles: 0,
  aisConnected: 0,
  phoneLinked: false,
  emailOn: false,
  briefOn: false,
  remoteOn: false,
  paidAi: false,
  ownKey: false,
  startsWithPc: false,
  defaultMode: null,
  screenWidth: 0,
  tasksByDay: [],
};

/** The daily picture's inputs, from every registered source; a source that fails counts as 0. */
export async function gatherDepth(): Promise<DepthCounts> {
  const out: DepthCounts = { ...DEPTH_DEFAULTS, tasksByDay: [] };
  await Promise.all(
    (Object.keys(sources) as Array<keyof DepthCounts>).map(async (key) => {
      try {
        const value = await sources[key]?.();
        if (value !== undefined) (out as unknown as Record<string, unknown>)[key] = value;
      } catch {
        // One missing number must not stop the picture.
      }
    }),
  );
  out.defaultMode = usagePrefs.mode;
  out.briefOn = usagePrefs.brief;
  return out;
}

/** What the window reports about its own preferences (fixed words only). */
export const usagePrefs: { mode: (typeof USAGE_MODES)[number] | null; brief: boolean } = {
  mode: null,
  brief: false,
};

export function setUsagePrefs(value: unknown): void {
  if (!value || typeof value !== "object") return;
  const given = value as Record<string, unknown>;
  if (typeof given.mode === "string" && (USAGE_MODES as readonly string[]).includes(given.mode)) {
    usagePrefs.mode = given.mode as (typeof USAGE_MODES)[number];
  }
  if (typeof given.brief === "boolean") usagePrefs.brief = given.brief;
}

/** A notification was clicked moments ago, so a window focus now is "by notification". */
let notificationClickAt = 0;
export function noteNotificationClick(): void {
  notificationClickAt = Date.now();
}
export function openedBy(): "self" | "notification" {
  return Date.now() - notificationClickAt < 10_000 ? "notification" : "self";
}

/** Events the window itself may name (the sanitizer still checks every field). */
export const PAGE_EVENT_NAMES = new Set([
  "setup_step",
  "provider_connected",
  "feature_used",
  "first_task_shown",
  "link_clicked",
  "share_clicked",
  "question_answered",
  "question_skipped",
  "pro_interest",
  "pro_vote",
  "pro_price",
  "pro_button",
  "note_seen",
  "note_clicked",
  "waitlist_joined",
  "notification",
]);
