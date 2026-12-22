import { Worker } from "node:worker_threads";

/*
 * Notices when the main process stops answering (Windows recorded four "app hang" freezes on
 * the owner's laptop, 11 to 20 Dec, cause unknown) and what it was doing then. The main process
 * ticks a shared counter; a small worker thread, which keeps running while the main process is
 * stuck, sees the counter stand still. "What it was doing" is only a fixed label (an IPC channel
 * name or a named job), never anything a person typed or opened.
 */

export interface StallReport {
  /** How long the main process did not answer. */
  ms: number;
  /** The label set when it stopped, or "unknown". */
  doing: string;
}

export interface StallWatchOptions {
  /** A stall this long is reported. */
  stallMs?: number;
  /** How often the main process ticks. */
  beatMs?: number;
  /** After the main process answers again. */
  onStall: (report: StallReport) => void;
  /** Written by the worker while the main process is still stuck (a freeze that never ends). */
  logFile?: string;
}

const LABEL_BYTES = 64;

// The worker's code, run with eval so the build needs no second entry file.
const WORKER_CODE = `
const { parentPort, workerData } = require("node:worker_threads");
const { appendFileSync } = require("node:fs");
const beat = new Int32Array(workerData.beat);
const label = new Uint8Array(workerData.label);
const read = () => {
  let text = "";
  for (const byte of label) { if (byte === 0) break; text += String.fromCharCode(byte); }
  return text || "unknown";
};
let last = Atomics.load(beat, 0);
let lastAt = Date.now();
let stuck = null;
setInterval(() => {
  const now = Date.now();
  const value = Atomics.load(beat, 0);
  if (value !== last) {
    if (stuck) parentPort.postMessage({ ms: now - stuck.at, doing: stuck.doing });
    stuck = null;
    last = value;
    lastAt = now;
    return;
  }
  if (!stuck && now - lastAt >= workerData.stallMs) {
    stuck = { at: lastAt, doing: read() };
    if (workerData.logFile) {
      try {
        appendFileSync(workerData.logFile, new Date(now).toISOString() + " [warn] main process not answering for " + (now - lastAt) + " ms while " + stuck.doing + "\\n");
      } catch {}
    }
  }
}, Math.max(50, Math.floor(workerData.stallMs / 4)));
`;

export class StallWatch {
  readonly #beat = new Int32Array(new SharedArrayBuffer(4));
  readonly #label = new Uint8Array(new SharedArrayBuffer(LABEL_BYTES));
  readonly #options: StallWatchOptions;
  #timer: NodeJS.Timeout | null = null;
  #worker: Worker | null = null;

  constructor(options: StallWatchOptions) {
    this.#options = options;
  }

  start(): void {
    if (this.#worker) return;
    const stallMs = this.#options.stallMs ?? 1_000;
    this.#worker = new Worker(WORKER_CODE, {
      eval: true,
      workerData: {
        beat: this.#beat.buffer,
        label: this.#label.buffer,
        stallMs,
        logFile: this.#options.logFile ?? null,
      },
    });
    this.#worker.unref();
    this.#worker.on("message", (report: StallReport) => {
      try {
        this.#options.onStall(report);
      } catch {
        // A report must never break the app.
      }
    });
    this.#worker.on("error", () => undefined);
    this.#timer = setInterval(() => Atomics.add(this.#beat, 0, 1), this.#options.beatMs ?? 200);
    this.#timer.unref?.();
  }

  /** Names what the main process does now; the returned function puts the earlier name back. */
  doing(label: string): () => void {
    const before = this.#read();
    this.#write(label);
    return () => this.#write(before);
  }

  async stop(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    const worker = this.#worker;
    this.#worker = null;
    await worker?.terminate();
  }

  #read(): string {
    let text = "";
    for (const byte of this.#label) {
      if (byte === 0) break;
      text += String.fromCharCode(byte);
    }
    return text;
  }

  #write(label: string): void {
    // Labels are fixed ASCII names; anything else is cut out, never stored.
    const clean = label.replace(/[^\x20-\x7e]/g, "").slice(0, LABEL_BYTES - 1);
    this.#label.fill(0);
    for (let index = 0; index < clean.length; index += 1) {
      this.#label[index] = clean.charCodeAt(index);
    }
  }
}

/** The one watch of the app; trusted IPC names each call with it. */
let current: StallWatch | null = null;

export function setStallWatch(watch: StallWatch | null): void {
  current = watch;
}

/** Runs `work` named `label`, so a stall inside it says so. */
export function watchDoing<T>(label: string, work: () => T): T {
  const restore = current?.doing(label);
  try {
    return work();
  } finally {
    restore?.();
  }
}
