/**
 * How many coworkers may work at once, and in which order waiting coworkers get a free slot. Pure functions: AgentService feeds them the live reading.
 */

/** Free memory Auto mode always leaves for Windows, the app window and the owner's other apps. */
export const AUTO_RESERVE_MB = 1_536;
/** A coworker with its own heavy process (a new one is ~450 MB). */
export const AUTO_HEAVY_COST_MB = 450;
/** A coworker on a shared engine process: its tools and helpers. */
export const AUTO_SHARED_COST_MB = 150;
/** Each awake browser page the coworker holds is its own renderer process. */
export const AUTO_PAGE_COST_MB = 150;

/** How full the PC's memory is, as an operating system looks at it (A16 point 14). */
export type MemoryStep = "free" | "tight" | "short" | "critical";
/** Share of memory in use (percent) from which each step begins, and the least free memory. */
export const MEMORY_STEPS = { tight: 75, short: 88, critical: 93, criticalFreeMb: 800 } as const;

export function memoryStep(reading: { freeMb: number; totalMb: number }): MemoryStep {
  const { freeMb, totalMb } = reading;
  if (!Number.isFinite(freeMb) || !(totalMb > 0)) return "free";
  const used = 100 - (freeMb / totalMb) * 100;
  // 800 MB is a tenth of an 8 GB PC; a smaller one keeps the share only.
  if (used >= MEMORY_STEPS.critical || freeMb < Math.min(MEMORY_STEPS.criticalFreeMb, totalMb / 10))
    return "critical";
  if (used >= MEMORY_STEPS.short) return "short";
  if (used >= MEMORY_STEPS.tight) return "tight";
  return "free";
}

/**
 * Who asked for a piece of work, in the order it is served: what the owner typed, the tasks of a
 * goal the owner started, routines and coworkers' own messages, and last the app's housekeeping.
 */
export const WORK_KINDS = ["owner", "goal", "background", "housekeeping"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

export interface SlotInput {
  /** The owner's number: the ceiling. */
  limit: number;
  /** Coworkers at work now; one that waits for the owner is not at work. */
  working: number;
  /** Of those, the ones doing work the owner did not type. */
  backgroundWorking: number;
  kind: WorkKind;
  step: MemoryStep;
  /** Memory that may still be used: free now, minus the reserve and what just started. */
  roomMb: number;
  /** What is left of the owner's own memory limit for Sahkarmi; no limit when not given. */
  limitRoomMb?: number;
  /** What this coworker adds: 0 when its program is already open. */
  costMb: number;
}

/**
 * Whether one more coworker may start. The owner's number is the ceiling; below it memory
 * decides. The memory of the ones at work is already gone from the free number, so only the new
 * one's own cost is compared. One coworker can always work, and what the owner types always
 * starts below the ceiling.
 */
export function slotFor(input: SlotInput): "free" | "busy" | "memory" {
  const pausable = input.kind === "housekeeping" && input.step !== "free";
  if (pausable) return "memory";
  if (input.working <= 0) return "free";
  if (input.working >= Math.max(1, input.limit)) return "busy";
  if (input.kind === "owner") return "free";
  if (input.step === "critical") return "memory";
  // One background task may always go beside the owner's work, within the owner's own limit.
  const underLimit = input.costMb <= Math.max(0, input.limitRoomMb ?? Number.POSITIVE_INFINITY);
  if (input.backgroundWorking === 0 && underLimit) return "free";
  if (input.step === "short") return "memory";
  return input.costMb <= Math.max(0, input.roomMb) ? "free" : "memory";
}

/** How many of these coworkers can work now: those at work, then the cheapest that still fit. */
export function canWorkNow(input: {
  limit: number;
  working: { heavy: number; shared: number };
  idle: { heavy: boolean; costMb: number }[];
  roomMb: number;
}): { heavy: number; shared: number } {
  const now = { ...input.working };
  let room = Math.max(0, input.roomMb);
  for (const next of [...input.idle].sort((a, b) => a.costMb - b.costMb)) {
    const total = now.heavy + now.shared;
    if (total >= Math.max(1, input.limit)) break;
    if (total > 0 && next.costMb > room) break;
    room -= next.costMb;
    if (next.heavy) now.heavy += 1;
    else now.shared += 1;
  }
  return now;
}

export interface WaitingCoworker {
  botId: string;
  /** Who asked for its next queued message; what the owner typed keeps going first. */
  kind: WorkKind;
  /** The owner has its chat open: first among equals. */
  onScreen?: boolean;
  /** When it last finished (or started) a turn, ms; undefined when never served. */
  lastServedAt: number | undefined;
}

/**
 * Round-robin across coworkers: owner-typed messages first, then goal tasks, other background
 * work and housekeeping; among equals the coworker served least recently. A coworker never served goes before any that was. Ties keep
 * arrival order, so with fair turns off and no history the order is the same as before.
 */
export function fairOrder(waiting: WaitingCoworker[]): string[] {
  return waiting
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => {
      const kinds = WORK_KINDS.indexOf(left.entry.kind) - WORK_KINDS.indexOf(right.entry.kind);
      if (kinds !== 0) return kinds;
      if (left.entry.onScreen !== right.entry.onScreen) return left.entry.onScreen ? -1 : 1;
      const a = left.entry.lastServedAt ?? Number.NEGATIVE_INFINITY;
      const b = right.entry.lastServedAt ?? Number.NEGATIVE_INFINITY;
      if (a !== b) return a < b ? -1 : 1;
      return left.index - right.index;
    })
    .map(({ entry }) => entry.botId);
}
