import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Keeps Sahkarmi open when the graphics driver resets (Windows TDR, driver updates, sleep).
 *
 * Chromium restarts its GPU process after a crash, but after a few crashes in a row it may give
 * up and close the whole app. So: the crash limit is lifted (the GPU process is always started
 * again), and when the GPU process keeps crashing, Sahkarmi notes it and starts without hardware
 * graphics for the next few days ("safe graphics"), then tries hardware graphics again.
 */

const FILE = "gpu-guard.json";
/** This many GPU crashes inside the window turn on safe graphics. */
export const CRASHES_FOR_SAFE_MODE = 3;
export const CRASH_WINDOW_MS = 10 * 60_000;
export const SAFE_MODE_DAYS = 3;

export interface GpuGuardState {
  v: 1;
  crashes: number[];
  safeUntil: number | null;
}

export function readGpuGuard(userData: string): GpuGuardState {
  try {
    const parsed = JSON.parse(readFileSync(join(userData, FILE), "utf8")) as Partial<GpuGuardState>;
    return {
      v: 1,
      crashes: Array.isArray(parsed.crashes)
        ? parsed.crashes.filter((at): at is number => Number.isFinite(at))
        : [],
      safeUntil: Number.isFinite(parsed.safeUntil) ? (parsed.safeUntil as number) : null,
    };
  } catch {
    return { v: 1, crashes: [], safeUntil: null };
  }
}

function writeGpuGuard(userData: string, state: GpuGuardState): void {
  const target = join(userData, FILE);
  try {
    writeFileSync(`${target}.tmp`, `${JSON.stringify(state)}\n`, "utf8");
    renameSync(`${target}.tmp`, target);
  } catch {
    // Not being able to note a crash must never cause another problem.
  }
}

/** True while safe graphics is on (hardware graphics off for this start). */
export function safeGraphicsActive(state: GpuGuardState, now = Date.now()): boolean {
  return state.safeUntil !== null && state.safeUntil > now;
}

/**
 * Notes one GPU crash. Returns the new state; safe graphics turns on (for the next start) when
 * the GPU process crashed CRASHES_FOR_SAFE_MODE times within CRASH_WINDOW_MS.
 */
export function noteGpuCrash(userData: string, now = Date.now()): GpuGuardState {
  const state = readGpuGuard(userData);
  state.crashes = [...state.crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
  if (state.crashes.length >= CRASHES_FOR_SAFE_MODE && !safeGraphicsActive(state, now)) {
    state.safeUntil = now + SAFE_MODE_DAYS * 24 * 60 * 60_000;
    state.crashes = [];
  }
  writeGpuGuard(userData, state);
  return state;
}

interface GuardedApp {
  commandLine: { appendSwitch: (name: string) => void };
  disableHardwareAcceleration: () => void;
  on: (
    event: "child-process-gone",
    listener: (event: unknown, details: { type: string; reason: string }) => void,
  ) => void;
}

/**
 * Call before the app is ready. Returns whether safe graphics is on for this start, so it can be
 * logged. `log` is told about each GPU crash.
 */
export function applyGpuGuard(
  app: GuardedApp,
  userData: string,
  log: (message: string, details?: unknown) => void,
): boolean {
  let safe = false;
  try {
    app.commandLine.appendSwitch("disable-gpu-process-crash-limit");
    const state = readGpuGuard(userData);
    safe = safeGraphicsActive(state);
    if (safe) app.disableHardwareAcceleration();
    else if (state.safeUntil !== null) {
      // The safe days are over: try hardware graphics again with a clean slate.
      writeGpuGuard(userData, { v: 1, crashes: [], safeUntil: null });
    }
  } catch {
    // Never stop the app from starting.
  }
  app.on("child-process-gone", (_event, details) => {
    if (details.type !== "GPU" || details.reason === "clean-exit") return;
    const state = noteGpuCrash(userData);
    log("graphics process stopped; Sahkarmi stays open", {
      reason: details.reason,
      safeGraphicsNextStart: state.safeUntil !== null,
    });
  });
  return safe;
}
