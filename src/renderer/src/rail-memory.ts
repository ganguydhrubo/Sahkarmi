import { createSignal } from "solid-js";
import type { CoworkerStatus } from "../../shared/ipc";
import type { TeamWork } from "./team-work";

/**
 * What the team rail remembers between two looks (owner, 18–19 Dec): when a coworker last
 * finished ("Done 2 min ago"), the team timeline (who gave whom a part, and who finished it),
 * the lead's plan count, and the owner's own order of the rows. Only real state changes are
 * recorded; nothing is made up, and the timeline keeps a short list only.
 */
export interface TimelineEntry {
  at: number;
  kind: "gave" | "done";
  lead: string;
  botId: string;
  line: string;
}

const TIMELINE_MAX = 6;
/** "Done 2 min ago" shows for half an hour, then the row reads as resting again. */
export const DONE_FOR_MS = 30 * 60 * 1000;

const [doneAt, setDoneAt] = createSignal<ReadonlyMap<string, number>>(new Map());
const [timeline, setTimeline] = createSignal<readonly TimelineEntry[]>([]);
/** Parts of a lead's current plan: given and finished. */
const [plans, setPlans] = createSignal<ReadonlyMap<string, { parts: number; done: number }>>(
  new Map(),
);

export const railDoneAt = doneAt;
export const railTimeline = timeline;
export const railPlans = plans;

let last: Record<string, { status: CoworkerStatus; from?: string; line: string }> = {};
/** Coworkers already "working" at the first look: the app found that work, it did not see it start. */
const foundWorking = new Set<string>();

/** Called whenever the statuses or the work lines change; records only what changed. */
export function noteRailState(
  statuses: Record<string, CoworkerStatus | undefined>,
  work: Record<string, TeamWork | undefined>,
  now = Date.now(),
  /** When each chat last changed: work picked up at start and found finished ended then. */
  lastChange: Record<string, number> = {},
): void {
  const next: typeof last = {};
  const entries: TimelineEntry[] = [];
  const finished = new Map(doneAt());
  const planCounts = new Map(plans());
  for (const [botId, status] of Object.entries(statuses)) {
    if (!status) continue;
    const job = work[botId];
    const before = last[botId];
    // The task leaves the queue a moment before its turn ends: until the coworker rests, the
    // part is still the one its lead gave.
    const kept = !job?.from && status !== "idle" && before?.from ? before : undefined;
    next[botId] = {
      status,
      from: kept?.from ?? job?.from,
      line: kept?.line ?? job?.line ?? "",
    };
    if (!before && status === "working") foundWorking.add(botId);
    if (status === "working" && job?.from && before?.from !== job.from) {
      entries.push({ at: now, kind: "gave", lead: job.from, botId, line: job.line });
      const plan = planCounts.get(job.from) ?? { parts: 0, done: 0 };
      planCounts.set(job.from, { ...plan, parts: plan.parts + 1 });
    }
    if (before?.status === "working" && status === "idle") {
      const changed = foundWorking.has(botId) ? lastChange[botId] : undefined;
      finished.set(botId, changed && now - changed > 60_000 ? changed : now);
      if (before.from) {
        entries.push({ at: now, kind: "done", lead: before.from, botId, line: before.line });
        const plan = planCounts.get(before.from) ?? { parts: 1, done: 0 };
        planCounts.set(before.from, { ...plan, done: Math.min(plan.parts, plan.done + 1) });
      }
    }
    if (status === "working" && finished.has(botId)) finished.delete(botId);
    if (status === "idle") foundWorking.delete(botId);
  }
  // A lead whose parts are all done and nobody works for any more starts a fresh count next time.
  for (const [lead, plan] of planCounts) {
    const anyWorking = Object.values(next).some(
      (row) => row.status === "working" && row.from === lead,
    );
    if (!anyWorking && plan.done >= plan.parts) planCounts.delete(lead);
  }
  last = next;
  if (entries.length) setTimeline((list) => [...entries.reverse(), ...list].slice(0, TIMELINE_MAX));
  setDoneAt(finished);
  setPlans(planCounts);
}

/** The owner's own order of rows (drag to reorder), kept on this computer. */
const ORDER_KEY = "sahkarmi:team-order";

function readOrder(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(ORDER_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

const [order, setOrder] = createSignal<string[]>(readOrder());
export const railManualOrder = order;

/** Moves `dragged` to just before `target` in the given list order, and keeps it. */
export function moveRailRow(current: readonly string[], dragged: string, target: string): void {
  if (dragged === target) return;
  const ids = current.filter((id) => id !== dragged);
  const at = ids.indexOf(target);
  ids.splice(at < 0 ? ids.length : at, 0, dragged);
  setOrder(ids);
  try {
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
  } catch {
    // The order still holds until Sahkarmi closes.
  }
}

/** Move up / Move down (A12): one step, in the order the list shows now, and kept. */
export function moveRailRowBy(
  current: readonly string[],
  id: string,
  direction: "up" | "down",
): void {
  const at = current.indexOf(id);
  const to = direction === "up" ? at - 1 : at + 1;
  if (at < 0 || to < 0 || to >= current.length) return;
  const ids = [...current];
  ids.splice(at, 1);
  ids.splice(to, 0, id);
  setOrder(ids);
  try {
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
  } catch {
    // The order still holds until Sahkarmi closes.
  }
}

/** Tests only. */
export function resetRailMemory(): void {
  last = {};
  foundWorking.clear();
  setDoneAt(new Map());
  setTimeline([]);
  setPlans(new Map());
}
