// Anonymous usage events. On unless the person switched "Send anonymous usage data" off (or said
// no to counting in an earlier version). Events go to the same relay as the daily count
// (usage-ping.ts), in small batches, in the background; a batch that cannot be sent is dropped.
//
// Nothing a person typed, named or opened can leave through this file. Every event has a fixed
// list of fields, and every field is one of: a whole number within a limit, true/false, a version
// number, or a word from a fixed list. A value that does not fit is dropped; an event with a field
// that is not on its list is dropped whole. There is no field that takes free text.
import { join } from "node:path";
import { AGENT_PROVIDERS } from "../shared/ipc";
import { TURN_FAIL_REASONS } from "../shared/turn-failure";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";
import { USAGE_RELAY_URL } from "./usage-ping";
import { SIGNAL_LANGUAGES, SIGNAL_SCREENS } from "./usage-signals";

type Rule =
  | { kind: "int"; max: number; optional?: boolean }
  | { kind: "bool" }
  | { kind: "version" }
  | { kind: "word"; of: readonly string[]; optional?: boolean }
  | { kind: "model"; optional?: boolean };

const int = (max: number, optional = false): Rule => ({ kind: "int", max, optional });
const word = (of: readonly string[], optional = false): Rule => ({ kind: "word", of, optional });

const DAY_MS = 24 * 60 * 60 * 1000;
const TOKENS_MAX = 2_000_000_000;

export const USAGE_PROVIDERS: readonly string[] = [...AGENT_PROVIDERS, "own-ai", "other"];
export const USAGE_FEATURES: readonly string[] = [
  ...SIGNAL_SCREENS,
  "voice",
  "browser",
  "connectors",
  "workflows",
  "file-making",
];
export const USAGE_ACTIONS: readonly string[] = [
  "opened",
  "started",
  "finished",
  "pdf",
  "excel",
  "word",
  "pptx",
  "card-created",
  "card-moved",
  "reviewed",
];
export const USAGE_TOOL_KINDS: readonly string[] = [
  "command",
  "file",
  "browser",
  "web",
  "coworker",
  "approval",
  "tool",
];
export const USAGE_PROCESSES: readonly string[] = ["app", "window", "gpu", "helper"];
export const USAGE_EXIT_REASONS: readonly string[] = [
  "abnormal-exit",
  "crashed",
  "oom",
  "launch-failed",
  "integrity-failure",
  "memory-eviction",
  "not-closed-properly",
  "other",
];

/** Every event the app may send, and every field each one may carry. */
export const USAGE_EVENT_RULES = {
  app_opened: {},
  app_updated: { from: { kind: "version" }, to: { kind: "version" } },
  setup_step: {
    step: word(["language", "provider", "permissions"]),
    state: word(["shown", "finished", "skipped", "abandoned"]),
  },
  provider_connected: {
    provider: word(USAGE_PROVIDERS),
    plan: word(["free", "plan", "own-key"]),
  },
  message_sent: {
    count: int(1000),
    image: int(1000),
    document: int(1000),
    spreadsheet: int(1000),
    other: int(1000),
  },
  turn_completed: {
    outcome: word(["success", "failed"]),
    failureCode: word(["failed", "interrupted", "cancelled"], true),
    /** One word for why it did not finish (shared/turn-failure.ts); never the error text. */
    reason: word(TURN_FAIL_REASONS, true),
    totalMs: int(DAY_MS),
    firstOutputMs: int(DAY_MS, true),
    tools: int(10_000),
    provider: word(USAGE_PROVIDERS, true),
    model: { kind: "model", optional: true },
  },
  token_usage: {
    provider: word(USAGE_PROVIDERS, true),
    model: { kind: "model", optional: true },
    input: int(TOKENS_MAX),
    cached: int(TOKENS_MAX, true),
    output: int(TOKENS_MAX),
  },
  feature_used: { feature: word(USAGE_FEATURES), action: word(USAGE_ACTIONS) },
  tool_used: { tool: word(USAGE_TOOL_KINDS), ok: { kind: "bool" } },
  limit_reached: {
    limit: word(["usage", "credits"]),
    next: word(["retried", "switched-ai", "none"]),
  },
  unclean_exit: { process: word(USAGE_PROCESSES), reason: word(USAGE_EXIT_REASONS) },
  crash: { process: word(USAGE_PROCESSES), reason: word(USAGE_EXIT_REASONS) },
  resources: {
    cpuAvg: int(6400),
    cpuPeak: int(6400),
    ramAvgMb: int(1_048_576),
    ramPeakMb: int(1_048_576),
    startMs: int(600_000, true),
  },
} as const satisfies Record<string, Record<string, Rule>>;

export type UsageEventName = keyof typeof USAGE_EVENT_RULES;
export type UsageEventFields = Record<string, string | number | boolean | null>;
export interface UsageEvent extends UsageEventFields {
  name: UsageEventName;
  /** When it happened, to the minute (UTC). */
  at: string;
}

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
/** Model ids as the AI makers publish them: letters, digits and . _ : / - only, no spaces. */
const MODEL = /^[a-z0-9][a-z0-9._:/-]{0,63}$/i;
/** Says whether a model id is one from the app's own model list (never one a person typed). */
export type KnownModel = (model: string) => boolean;

/**
 * A model name is sent only when it is on the app's own model list for a built-in engine.
 * Everything else (a model on the person's own AI server, a name they typed) goes out as "custom".
 */
export function usageModelName(
  provider: string | null,
  model: string | null,
  known: KnownModel = () => false,
): string | null {
  if (!model) return null;
  if (!provider || !(AGENT_PROVIDERS as readonly string[]).includes(provider)) return "custom";
  return MODEL.test(model) && known(model) ? model.toLowerCase() : "custom";
}

/** A provider id from the fixed list; anything else (a person's own AI) is "own-ai". */
export function usageProviderName(provider: string | null): string | null {
  if (!provider) return null;
  return (AGENT_PROVIDERS as readonly string[]).includes(provider) ? provider : "own-ai";
}

function clean(
  rule: Rule,
  value: unknown,
  known: KnownModel,
): string | number | boolean | null | undefined {
  if (value === null || value === undefined) {
    return "optional" in rule && rule.optional ? null : undefined;
  }
  switch (rule.kind) {
    case "int":
      return typeof value === "number" && Number.isFinite(value) && value >= 0
        ? Math.min(Math.round(value), rule.max)
        : undefined;
    case "bool":
      return typeof value === "boolean" ? value : undefined;
    case "version":
      return typeof value === "string" && VERSION.test(value) ? value : undefined;
    case "word":
      return typeof value === "string" && rule.of.includes(value) ? value : undefined;
    case "model":
      if (typeof value !== "string") return undefined;
      return MODEL.test(value) && known(value) ? value.toLowerCase() : "custom";
  }
}

/** The event as it may be sent, or null when its name or any field is not allowed. */
export function sanitizeUsageEvent(
  name: unknown,
  fields: unknown,
  now: Date,
  known: KnownModel = () => false,
): UsageEvent | null {
  if (typeof name !== "string" || !Object.hasOwn(USAGE_EVENT_RULES, name)) return null;
  const rules: Record<string, Rule> = USAGE_EVENT_RULES[name as UsageEventName];
  const given = fields === undefined || fields === null ? {} : fields;
  if (!isRecord(given)) return null;
  if (Object.keys(given).some((key) => !Object.hasOwn(rules, key))) return null;
  const event: UsageEvent = {
    name: name as UsageEventName,
    at: `${now.toISOString().slice(0, 16)}Z`,
  };
  for (const [key, rule] of Object.entries(rules)) {
    const value = clean(rule, given[key], known);
    if (value === undefined) return null;
    event[key] = value;
  }
  return event;
}

/** Fields that go with every batch. All come from fixed lists or the operating system. */
export interface UsageCommon {
  version: string;
  os: string;
  osBuild: string;
  ramBand: string;
  channel: string;
}

interface EventState {
  v: 1;
  /** The version that ran last time, to tell an update from a normal start. */
  lastVersion: string | null;
  /** True while the app is open; still true at the next start means it did not close properly. */
  running: boolean;
  /** The local day the last resources event went out. */
  resourcesDay: string | null;
}

export interface UsageEventsOptions {
  /** The install id of usage-count.json; no batch is sent without it. */
  installId: () => string | null;
  /** False once the person switched usage data off (or said no earlier). */
  enabled: () => boolean;
  /** True for model ids on the app's own list; any other model is sent as "custom". */
  knownModel?: KnownModel;
  common: UsageCommon;
  url?: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => Date;
  timeZone?: () => string;
  /** Milliseconds between batches (default one minute). */
  flushEveryMs?: number;
}

const MAX_QUEUE = 500;
const MAX_BATCH = 100;
const OS_BUILD = /^[0-9][0-9.]{0,31}$/;

export class UsageEvents {
  readonly #file: JsonFile<EventState>;
  readonly #options: UsageEventsOptions;
  #state: EventState | null = null;
  #queue: UsageEvent[] = [];
  #language: string | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;
  #sending: Promise<void> | null = null;
  #samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };

  constructor(userDataPath: string, options: UsageEventsOptions) {
    this.#file = new JsonFile(join(userDataPath, "usage-events.json"), { recoverCorrupt: true });
    this.#options = options;
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  /** Call once per app start: notes the open, an update and a start after an unclean close. */
  async initialize(): Promise<void> {
    const saved = await this.#file.read(
      () => ({ v: 1, lastVersion: null, running: false, resourcesDay: null }),
      (value): value is EventState => isRecord(value) && value.v === 1,
    );
    const version = VERSION.test(this.#options.common.version)
      ? this.#options.common.version
      : null;
    const last =
      typeof saved.lastVersion === "string" && VERSION.test(saved.lastVersion)
        ? saved.lastVersion
        : null;
    this.#state = {
      v: 1,
      lastVersion: version,
      running: true,
      resourcesDay: typeof saved.resourcesDay === "string" ? saved.resourcesDay : null,
    };
    await this.#file.write(this.#state).catch(() => undefined);
    this.record("app_opened");
    if (version && last && last !== version)
      this.record("app_updated", { from: last, to: version });
    if (saved.running === true) {
      this.record("unclean_exit", { process: "app", reason: "not-closed-properly" });
    }
    this.#timer = setInterval(() => void this.flush(), this.#options.flushEveryMs ?? 60_000);
    this.#timer.unref?.();
  }

  /** The app language (from the fixed list of 17); sent with every batch. */
  setLanguage(code: unknown): void {
    if (typeof code === "string" && (SIGNAL_LANGUAGES as readonly string[]).includes(code)) {
      this.#language = code;
    }
  }

  /** Adds one event. Never throws; an event that is not allowed, or sent while off, is dropped. */
  record(name: UsageEventName | string, fields?: unknown): void {
    try {
      if (!this.#options.enabled()) return;
      const event = sanitizeUsageEvent(name, fields, this.#now(), this.#options.knownModel);
      if (!event) return;
      if (this.#queue.length >= MAX_QUEUE) this.#queue.shift();
      this.#queue.push(event);
    } catch {
      // Usage data must never get in the way of the app.
    }
  }

  /** One reading of the app's own processor and memory use; rolled into a daily "resources". */
  sample(cpuPercent: number, ramMb: number, startMs: number | null): void {
    if (!this.#options.enabled()) return;
    if (!Number.isFinite(cpuPercent) || !Number.isFinite(ramMb) || cpuPercent < 0 || ramMb < 0) {
      return;
    }
    const samples = this.#samples;
    samples.count += 1;
    samples.cpuSum += cpuPercent;
    samples.cpuPeak = Math.max(samples.cpuPeak, cpuPercent);
    samples.ramSum += ramMb;
    samples.ramPeak = Math.max(samples.ramPeak, ramMb);
    const state = this.#state;
    if (!state) return;
    const today = this.#now().toISOString().slice(0, 10);
    // Once a day, and only after a fair number of readings.
    if (state.resourcesDay === today || samples.count < 3) return;
    this.record("resources", {
      cpuAvg: samples.cpuSum / samples.count,
      cpuPeak: samples.cpuPeak,
      ramAvgMb: samples.ramSum / samples.count,
      ramPeakMb: samples.ramPeak,
      startMs: startMs === null ? null : Math.round(startMs / 100) * 100,
    });
    this.#samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };
    this.#state = { ...state, resourcesDay: today };
    void this.#file.write(this.#state).catch(() => undefined);
  }

  /** The switch went off: what was waiting is thrown away at once. */
  clear(): void {
    this.#queue = [];
    this.#samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };
  }

  /** How many events wait for the next batch (for tests). */
  pending(): number {
    return this.#queue.length;
  }

  /** Sends what is waiting. Never throws; a batch that fails is dropped, not retried. */
  flush(): Promise<void> {
    this.#sending ??= this.#send().finally(() => {
      this.#sending = null;
    });
    return this.#sending;
  }

  async #send(): Promise<void> {
    if (!this.#options.enabled()) {
      this.clear();
      return;
    }
    const install = this.#options.installId();
    if (!install || this.#queue.length === 0) return;
    const events = this.#queue.splice(0, MAX_BATCH);
    let timeZone = "";
    try {
      timeZone = this.#options.timeZone?.() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      // An unknown zone only costs the country estimate.
    }
    const common = this.#options.common;
    const body = {
      v: 1,
      event: "usage_events",
      install,
      version: common.version,
      os: common.os,
      osBuild: OS_BUILD.test(common.osBuild) ? common.osBuild : "",
      ramBand: common.ramBand,
      language: this.#language,
      timeZone,
      channel: common.channel,
      events,
    };
    try {
      const send = this.#options.fetch ?? fetch;
      const response = await send(this.#options.url ?? USAGE_RELAY_URL, {
        method: "POST",
        headers: { "content-type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      void response.body?.cancel().catch(() => undefined);
    } catch {
      // Dropped: usage data is never worth a retry loop.
    }
  }

  /** The app is closing normally: remember that, and try once to send what is waiting. */
  async close(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    if (this.#state) {
      this.#state = { ...this.#state, running: false };
      await this.#file.write(this.#state).catch(() => undefined);
    }
    await this.flush().catch(() => undefined);
  }
}

/** Attachment kinds by file ending; the name itself is never kept. */
export function attachmentKind(fileName: string): "image" | "document" | "spreadsheet" | "other" {
  const ending = /\.([a-z0-9]{1,6})$/i.exec(fileName)?.[1]?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "heic"].includes(ending)) return "image";
  if (["xls", "xlsx", "xlsm", "csv", "tsv", "ods"].includes(ending)) return "spreadsheet";
  if (["pdf", "doc", "docx", "txt", "md", "rtf", "odt", "ppt", "pptx"].includes(ending)) {
    return "document";
  }
  return "other";
}

/** True when an error reads like a usage or credit limit. The text is only matched, never kept. */
export function isLimitText(text: string | null | undefined): boolean {
  return /usage limit|free limit|rate limit|quota|limit reached|too many requests|out of credits|insufficient credit|\b429\b/i.test(
    text ?? "",
  );
}
