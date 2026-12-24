import { createRequire } from "node:module";
import type { ProcessRow } from "./app-memory";
import { isEngineName } from "./leftover-processes";
import { readProcesses } from "./process-reader";

/**
 * Ties the AI programs to this app: when Sahkarmi ends in any way (Quit, a crash, Task Manager),
 * Windows ends them too. A Windows job object does it: its only handle belongs to this process,
 * and Windows closes that handle, and so the job, whatever way the process went.
 *
 * Only the AI programs are in the job. What they start is left out on purpose (silent breakaway):
 * a coworker may have opened the owner's Excel file, and that must not close with the app. The
 * AI's own workers (localharness and the like) are found by name and put in one by one. The
 * update installer is never a candidate.
 */

/** Which programs belong in the job: the started ones, what a .cmd wrapper runs, AI workers. */
export function enginesToTie(
  rows: ProcessRow[],
  selfPid: number,
  started: ReadonlySet<number>,
): number[] {
  const byPid = new Map(rows.map((row) => [row.pid, row]));
  /** The parent still running; a number Windows gave to a newer program is not the parent. */
  const parentOf = (row: ProcessRow): ProcessRow | null => {
    const parent = byPid.get(row.ppid);
    if (!parent || parent.pid === row.pid) return null;
    if (parent.startedTicks && row.startedTicks && parent.startedTicks > row.startedTicks)
      return null;
    return parent;
  };
  const ours = (row: ProcessRow): boolean => {
    let at: ProcessRow | null = row;
    for (let depth = 0; at && depth < 32; depth += 1) {
      at = parentOf(at);
      if (at?.pid === selfPid) return true;
    }
    return false;
  };
  return rows
    .filter((row) => {
      if (row.pid === selfPid || !ours(row)) return false;
      if (started.has(row.pid) || isEngineName(row.name)) return true;
      const parent = parentOf(row);
      return Boolean(parent && started.has(parent.pid) && parent.name.toLowerCase() === "cmd.exe");
    })
    .map((row) => row.pid);
}

interface Job {
  /** False when Windows refused (the program is gone, or belongs to somebody else). */
  add: (pid: number) => boolean;
  /** Ends every program in the job at once. */
  end: () => void;
}

const KILL_ON_CLOSE = 0x2000;
const SILENT_BREAKAWAY = 0x1000;
const EXTENDED_LIMITS = 9;
const SET_QUOTA_AND_TERMINATE = 0x0101;

/** A new job, or null where Windows or the library does not give one. */
export function createJob(): Job | null {
  if (process.platform !== "win32" || (process.arch !== "x64" && process.arch !== "arm64"))
    return null;
  try {
    const koffi = createRequire(import.meta.url)("koffi") as typeof import("koffi");
    const kernel = koffi.load("kernel32.dll");
    const create = kernel.func("void* __stdcall CreateJobObjectW(void* attributes, void* name)");
    const limit = kernel.func(
      "bool __stdcall SetInformationJobObject(void* job, int32 kind, void* info, uint32 size)",
    );
    const open = kernel.func(
      "void* __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)",
    );
    const assign = kernel.func("bool __stdcall AssignProcessToJobObject(void* job, void* process)");
    const close = kernel.func("bool __stdcall CloseHandle(void* handle)");
    const terminate = kernel.func("bool __stdcall TerminateJobObject(void* job, uint32 code)");
    const job = create(null, null);
    if (!job) return null;
    // JOBOBJECT_EXTENDED_LIMIT_INFORMATION, 64-bit: 144 bytes, LimitFlags at 16.
    const info = Buffer.alloc(144);
    info.writeUInt32LE(KILL_ON_CLOSE | SILENT_BREAKAWAY, 16);
    if (!limit(job, EXTENDED_LIMITS, info, info.length)) {
      close(job);
      return null;
    }
    return {
      add: (pid) => {
        const handle = open(SET_QUOTA_AND_TERMINATE, false, pid);
        if (!handle) return false;
        const ok = Boolean(assign(job, handle));
        close(handle);
        return ok;
      },
      end: () => void terminate(job, 1),
    };
  } catch {
    return null;
  }
}

const LOOK_EVERY_MS = 5_000;
/** An AI's workers come a moment after it: looked for soon after each start. */
const LOOK_SOON_MS = [1_000, 4_000];

export class EngineGuard {
  readonly #job: Job | null;
  readonly #list: () => ProcessRow[] | null;
  readonly #started = new Set<number>();
  #tied = new Set<number>();
  #timer: NodeJS.Timeout | null = null;

  constructor(job: Job | null = createJob(), list: () => ProcessRow[] | null = readProcesses) {
    this.#job = job;
    this.#list = list;
  }

  /** An AI program was just started (without its number, where a library starts it for us). */
  started(pid?: number): void {
    if (!this.#job) return;
    if (pid) {
      this.#started.add(pid);
      // A number Windows used before belongs to a new program now.
      this.#tied.delete(pid);
      if (this.#job.add(pid)) this.#tied.add(pid);
    }
    for (const wait of LOOK_SOON_MS) setTimeout(() => this.look(), wait).unref?.();
    this.#timer ??= setInterval(() => this.look(), LOOK_EVERY_MS);
    this.#timer.unref?.();
  }

  look(): void {
    if (!this.#job) return;
    const rows = this.#list();
    if (!rows) return;
    const alive = new Set(rows.map((row) => row.pid));
    for (const pid of this.#started) if (!alive.has(pid)) this.#started.delete(pid);
    const tied = new Set<number>();
    for (const pid of enginesToTie(rows, process.pid, this.#started)) {
      if (this.#tied.has(pid) || this.#job.add(pid)) tied.add(pid);
    }
    this.#tied = tied;
  }

  /** The app is closing: every AI program still running ends now, also one still starting. */
  endAll(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    this.look();
    this.#job?.end();
  }
}

let guard: EngineGuard | null = null;

/** Called wherever an AI program is started. */
export function engineStarted(pid?: number): void {
  guard ??= new EngineGuard();
  guard.started(pid);
}

/** Ends what is still running of them; safe to call twice, and when none ever ran. */
export function endEngines(): void {
  guard?.endAll();
}
