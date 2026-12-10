/**
 * How long each startup step took, written once to the app log (and so to Export diagnostics).
 * A slow start then names its slowest step instead of being a guess.
 *
 * Steps are sequential (each one is the time since the previous mark). Moments are absolute
 * times since start for things that happen in parallel: the first paint of the window and the
 * first screen with its data.
 */
export interface StartupSummary {
  totalMs: number;
  steps: Array<{ step: string; ms: number }>;
  slowest: string | null;
  /** Milliseconds from start to each named moment ("first paint", "first screen"). */
  moments: Record<string, number>;
  slow: boolean;
}

/** The first screen (or, failing that, the whole start) above this is logged as a warning. */
export const SLOW_STARTUP_MS = 3_000;

export class StartupTimings {
  readonly #now: () => number;
  readonly #started: number;
  #last: number;
  readonly #steps: Array<{ step: string; ms: number }> = [];
  readonly #moments: Record<string, number> = {};

  constructor(now: () => number = () => performance.now()) {
    this.#now = now;
    this.#started = now();
    this.#last = this.#started;
  }

  mark(step: string): void {
    const now = this.#now();
    this.#steps.push({ step, ms: Math.round(now - this.#last) });
    this.#last = now;
  }

  /** Records when something happened, as time since start; the first call per name wins. */
  moment(name: string): void {
    if (name in this.#moments) return;
    this.#moments[name] = Math.round(this.#now() - this.#started);
  }

  summary(): StartupSummary {
    const totalMs = Math.round(this.#last - this.#started);
    const slowest = this.#steps.reduce<{ step: string; ms: number } | null>(
      (worst, entry) => (!worst || entry.ms > worst.ms ? entry : worst),
      null,
    );
    const firstScreen = this.#moments["first screen"] ?? this.#moments["first paint"] ?? totalMs;
    return {
      totalMs,
      steps: [...this.#steps],
      slowest: slowest?.step ?? null,
      moments: { ...this.#moments },
      slow: firstScreen > SLOW_STARTUP_MS,
    };
  }
}
