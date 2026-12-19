// App health signals: part of "Send anonymous usage data" (on unless the person switched it off,
// or said no to app health when an earlier version asked). The daily note (usage-ping.ts) carries
// the small summary built here, so the maker can see crashes by version, slow starts and screens
// nobody opens.
//
// Only numbers and words from fixed lists are kept. There is no place in this file where free
// text, a name, a path, a web address, a chat or a file could be stored: a value that is not on
// its list is dropped. Saying no (or switching it off later) wipes what was counted so far.
import { join } from "node:path";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/** The app's own screens (renderer CenterView); nothing else can be counted as "opened". */
export const SIGNAL_SCREENS = [
  "home",
  "coworker",
  "tasks",
  "board",
  "orchestrator",
  "memory",
  "knowledge",
  "files",
  "approvals",
  "schedules",
  "routines",
  "workflows",
  "usage",
  "business",
  "marketplace",
  "activity",
  "office",
  "settings",
  "features",
] as const;
export const SIGNAL_CRASHES = ["window", "gpu", "helper", "update"] as const;
export const SIGNAL_LANGUAGES = [
  "en",
  "hi",
  "bn",
  "ar",
  "de",
  "es",
  "fr",
  "he",
  "it",
  "ja",
  "ko",
  "nl",
  "pl",
  "pt",
  "ru",
  "tr",
  "zh",
] as const;

export type SignalKind = "screen" | "crash" | "language" | "startMs" | "readyToShowMs";
export type SignalsChoice = "ask" | "on" | "off";

/** What this PC is, in bands: never a device name, serial or exact size. */
export interface SignalDevice {
  platform: string;
  osVersion: string;
  ramBand: string;
}

interface SignalState {
  v: 1;
  /** null: never answered (counts as on). false: the person said no, and it stays no. */
  enabled: boolean | null;
  opens: number;
  startMs: number | null;
  readyToShowMs: number | null;
  crashes: Record<string, number>;
  screens: Record<string, number>;
  language: string | null;
  lastVersion: string | null;
  updatedFrom: string | null;
}

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const MOST = 9999;

function counts(value: unknown, allowed: readonly string[]): Record<string, number> {
  const clean: Record<string, number> = {};
  if (!isRecord(value)) return clean;
  for (const key of allowed) {
    const count = value[key];
    if (typeof count === "number" && Number.isInteger(count) && count > 0) {
      clean[key] = Math.min(count, MOST);
    }
  }
  return clean;
}

function empty(enabled: boolean | null, lastVersion: string | null): SignalState {
  return {
    v: 1,
    enabled,
    opens: 0,
    startMs: null,
    readyToShowMs: null,
    crashes: {},
    screens: {},
    language: null,
    lastVersion,
    updatedFrom: null,
  };
}

/** Reads a saved state and keeps only what is still allowed today. */
function cleaned(value: unknown): SignalState {
  if (!isRecord(value) || value.v !== 1) return empty(null, null);
  const version = (candidate: unknown) =>
    typeof candidate === "string" && VERSION.test(candidate) ? candidate : null;
  return {
    v: 1,
    enabled: typeof value.enabled === "boolean" ? value.enabled : null,
    opens:
      typeof value.opens === "number" && Number.isInteger(value.opens) && value.opens > 0
        ? Math.min(value.opens, MOST)
        : 0,
    startMs:
      typeof value.startMs === "number" && Number.isFinite(value.startMs) && value.startMs > 0
        ? value.startMs
        : null,
    readyToShowMs:
      typeof value.readyToShowMs === "number" &&
      Number.isFinite(value.readyToShowMs) &&
      value.readyToShowMs > 0
        ? value.readyToShowMs
        : null,
    crashes: counts(value.crashes, SIGNAL_CRASHES),
    screens: counts(value.screens, SIGNAL_SCREENS),
    language:
      typeof value.language === "string" &&
      (SIGNAL_LANGUAGES as readonly string[]).includes(value.language)
        ? value.language
        : null,
    lastVersion: version(value.lastVersion),
    updatedFrom: version(value.updatedFrom),
  };
}

/** Total memory as a band, so two PCs of the same class look the same. */
export function ramBand(totalBytes: number): string {
  const gb = totalBytes / 1024 ** 3;
  if (!Number.isFinite(gb) || gb <= 0) return "unknown";
  if (gb <= 4.5) return "4 GB or less";
  if (gb <= 8.5) return "8 GB";
  if (gb <= 16.5) return "16 GB";
  if (gb <= 32.5) return "32 GB";
  return "more than 32 GB";
}

export class UsageSignals {
  readonly #file: JsonFile<SignalState>;
  readonly #device: SignalDevice;
  #state: SignalState | null = null;
  #saving: ReturnType<typeof setTimeout> | null = null;

  constructor(userDataPath: string, device: SignalDevice) {
    this.#file = new JsonFile(join(userDataPath, "usage-signals.json"), { recoverCorrupt: true });
    this.#device = device;
  }

  /** Call once per app start, with the running version. */
  async initialize(version: string): Promise<void> {
    const state = cleaned(
      await this.#file.read(
        () => empty(null, null),
        (value): value is SignalState => isRecord(value),
      ),
    );
    const running = VERSION.test(version) ? version : null;
    if (state.enabled !== false) {
      state.opens = Math.min(state.opens + 1, MOST);
      if (running && state.lastVersion && state.lastVersion !== running) {
        state.updatedFrom = state.lastVersion;
      }
    }
    state.lastVersion = running;
    this.#state = state;
    await this.#file.write(state);
  }

  choice(): SignalsChoice {
    return this.#state?.enabled === false ? "off" : "on";
  }

  async setEnabled(enabled: boolean): Promise<SignalsChoice> {
    if (!this.#state) throw new Error("App health sharing is not ready yet.");
    // A new yes starts from zero, and a no throws away what was counted.
    this.#state = { ...empty(enabled, this.#state.lastVersion), opens: enabled ? 1 : 0 };
    await this.flush();
    return this.choice();
  }

  /** Counts one thing. Anything that is not on a fixed list is dropped without a trace. */
  note(kind: SignalKind, value: unknown): void {
    const state = this.#state;
    if (!state || state.enabled === false) return;
    if (kind === "screen" || kind === "crash") {
      const allowed: readonly string[] = kind === "screen" ? SIGNAL_SCREENS : SIGNAL_CRASHES;
      if (typeof value !== "string" || !allowed.includes(value)) return;
      const bag = kind === "screen" ? state.screens : state.crashes;
      bag[value] = Math.min((bag[value] ?? 0) + 1, MOST);
    } else if (kind === "language") {
      if (typeof value !== "string" || !(SIGNAL_LANGUAGES as readonly string[]).includes(value)) {
        return;
      }
      if (state.language === value) return;
      state.language = value;
    } else {
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return;
      // To the nearest tenth of a second, and never more than ten minutes.
      state[kind] = Math.min(Math.round(value / 100) * 100, 600_000);
    }
    this.#saveSoon();
  }

  /** What goes out with the next daily note; null unless the person said yes. */
  summary(): Record<string, unknown> | null {
    const state = this.#state;
    if (!state || state.enabled === false) return null;
    return {
      ...this.#device,
      language: state.language,
      opens: state.opens,
      startMs: state.startMs,
      readyToShowMs: state.readyToShowMs,
      crashes: { ...state.crashes },
      screens: { ...state.screens },
      updatedFrom: state.updatedFrom,
    };
  }

  /** The daily note went out: counting starts again from zero. */
  async sent(): Promise<void> {
    const state = this.#state;
    if (!state) return;
    this.#state = {
      ...state,
      opens: 0,
      crashes: {},
      screens: {},
      updatedFrom: null,
    };
    await this.flush();
  }

  async flush(): Promise<void> {
    if (this.#saving) clearTimeout(this.#saving);
    this.#saving = null;
    if (this.#state) await this.#file.write(this.#state).catch(() => undefined);
  }

  #saveSoon(): void {
    if (this.#saving) return;
    this.#saving = setTimeout(() => {
      this.#saving = null;
      void this.flush();
    }, 5_000);
    this.#saving.unref?.();
  }
}
