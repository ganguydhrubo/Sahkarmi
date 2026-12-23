// Anonymous usage events. On unless the person switched "Send anonymous usage data" off (or said
// no to counting in an earlier version). Events go to the same relay as the daily count
// (usage-ping.ts), in small batches, in the background; a batch that cannot be sent is dropped.
//
// Nothing a person typed, named or opened can leave through this file. Every event has a fixed
// list of fields, and every field is one of: a whole number within a limit, true/false, a version
// number, or a word from a fixed list. A value that does not fit is dropped; an event with a field
// that is not on its list is dropped whole. There is no field that takes free text.

import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AGENT_PROVIDERS } from "../shared/ipc";
import { OWN_AI_PRESETS } from "../shared/own-ai-presets";
import { SPONSOR_PLACES } from "../shared/sponsor";
import { TURN_FAIL_REASONS } from "../shared/turn-failure";
import { cleanCounts, MAX_COUNT_KEYS } from "../shared/usage-counts";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";
import { USAGE_RELAY_URL } from "./usage-ping";
import { SIGNAL_LANGUAGES, SIGNAL_SCREENS } from "./usage-signals";

type Rule =
  | { kind: "int"; max: number; optional?: boolean }
  | { kind: "bool"; optional?: boolean }
  | { kind: "version" }
  | { kind: "word"; of: readonly string[]; optional?: boolean }
  | { kind: "model"; optional?: boolean }
  /**
   * A short tag the website put in a link (a campaign name such as "yt-dec" or a share code):
   * lower-case letters, digits and dashes, at most 40. Nobody types it in the app; anything
   * else in the link is dropped. Only install_source may carry one.
   */
  | { kind: "slug"; optional?: boolean }
  /** An ISO week such as "2026-W50" (the week the app was first run, for cohorts). */
  | { kind: "week" };

const int = (max: number, optional = false): Rule => ({ kind: "int", max, optional });
const word = (of: readonly string[], optional = false): Rule => ({ kind: "word", of, optional });
const bool = (optional = false): Rule => ({ kind: "bool", optional });
const slug = (): Rule => ({ kind: "slug", optional: true });

const DAY_MS = 24 * 60 * 60 * 1000;

/** Short names for the Windows exit codes a crash usually has. */
const CRASH_CODES: Record<number, string> = {
  3221225477: "access-violation",
  3221225725: "stack-overflow",
  3221226356: "heap-corruption",
  3221225501: "illegal-instruction",
  3221226505: "buffer-overrun",
  3758096392: "out-of-memory",
  2147483651: "breakpoint",
};
export const CRASH_SIGNATURES = [...new Set(Object.values(CRASH_CODES)), "signal", "other"];

/** The crash event's code and signature from a process's exit code; nothing when unknown. */
export function crashCode(exitCode: unknown): { code?: number; sig?: string } {
  if (typeof exitCode !== "number" || !Number.isInteger(exitCode) || exitCode === 0) return {};
  const code = exitCode >>> 0;
  // On a Mac a crash is a small signal number (SIGSEGV 11, SIGABRT 6…).
  const sig = CRASH_CODES[code] ?? (code < 128 ? "signal" : "other");
  return { code, sig };
}
const TOKENS_MAX = 2_000_000_000;

export const USAGE_PROVIDERS: readonly string[] = [...AGENT_PROVIDERS, "own-ai", "other"];
export const USAGE_FEATURES: readonly string[] = [
  ...SIGNAL_SCREENS,
  "voice",
  "browser",
  "connectors",
  "workflows",
  "file-making",
  "meeting-notes",
  "share",
  /** The first result on the sample file: tried, finished, and its next step taken. */
  "first-result",
];

/**
 * Bands, never exact counts, for anything about the person's own things (how many coworkers,
 * schedules, files…). Two people with 7 and 9 coworkers look the same.
 */
export const COUNT_BANDS = ["0", "1", "2-3", "4-10", "11-30", "31-100", "100+"] as const;
export const DAY_BANDS = ["0", "1", "2-3", "4-7", "8-14", "15-30", "31-90", "90+"] as const;
export const MINUTE_BANDS = ["0", "1-5", "6-15", "16-60", "61-180", "180+"] as const;

function bandOf(value: unknown, bands: readonly string[]): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const n = Math.floor(value);
  for (const band of bands) {
    if (band.endsWith("+")) return band;
    const [low, high] = band.split("-").map(Number);
    if (n <= (high ?? low ?? 0)) return band;
  }
  return bands[bands.length - 1] ?? null;
}
/** A count as one of COUNT_BANDS ("4-10"); null for anything that is not a count. */
export const countBand = (value: unknown): string | null => bandOf(value, COUNT_BANDS);
/** Days as one of DAY_BANDS. */
export const dayBand = (value: unknown): string | null => bandOf(value, DAY_BANDS);
/** Minutes as one of MINUTE_BANDS. */
export const minuteBand = (value: unknown): string | null => bandOf(value, MINUTE_BANDS);

/** The kind of work a coworker does, from its built-in role or template; a custom one is "other". */
export const USAGE_WORK_KINDS = [
  "accounts",
  "sales",
  "support",
  "content",
  "research",
  "coding",
  "office",
  "study",
  "personal",
  "other",
] as const;
export type UsageWorkKind = (typeof USAGE_WORK_KINDS)[number];

/**
 * A coworker's kind of work from the words of its role or marketplace category. Only the fixed
 * list comes out; the role text itself never leaves the app.
 */
export function workKindOf(
  role: string | null | undefined,
  category?: string | null,
): UsageWorkKind {
  const text = `${category ?? ""} ${role ?? ""}`.toLowerCase();
  if (!text.trim()) return "other";
  if (/account|finance|gst|tax|invoice|bookkeep|payroll|billing/.test(text)) return "accounts";
  if (/sales|lead|crm|ecommerce|e-commerce|shop|store|marketing|growth|seo|ads?\b/.test(text)) {
    return "sales";
  }
  if (/support|helpdesk|customer|service desk|complaint/.test(text)) return "support";
  if (/content|writ|copy|social|design|video|creative|blog|brand/.test(text)) return "content";
  if (/research|analy|data|insight|market study|survey/.test(text)) return "research";
  if (/cod|develop|engineer|software|devops|security|qa\b|test|web\b|it\b|tech/.test(text)) {
    return "coding";
  }
  if (
    /orchestrat|lead\b|ceo|ops|operation|admin|office|hr\b|recruit|legal|productiv|assistant|manager/.test(
      text,
    )
  ) {
    return "office";
  }
  if (/educat|teach|school|student|tutor|course|exam|study|learn/.test(text)) return "study";
  if (/personal|health|fitness|travel|family|home\b|cook|budget/.test(text)) return "personal";
  return "other";
}

/** Where a message or a run came from (turn_completed.source, auto_run.what). */
export const USAGE_SOURCES = [
  "user",
  "schedule",
  "routine",
  "workflow",
  "phone",
  "email",
  "team",
] as const;
export const USAGE_MESSAGE_STARTS = ["starter", "typed", "suggestion", "voice", "phone"] as const;
export const USAGE_MODES = ["quick", "careful", "free"] as const;
export const USAGE_THINGS = [
  "coworker",
  "schedule",
  "routine",
  "workflow",
  "skill",
  "mcp-server",
  "connector",
  "knowledge-file",
  "marketplace-item",
  "phone-link",
  "email-channel",
  "remote-access",
] as const;
export const USAGE_THING_STATES = ["added", "removed", "switched-off"] as const;
export const USAGE_THING_FROM = ["template", "custom", "offer", "paste", "marketplace"] as const;
export const USAGE_NOTIFICATION_KINDS = [
  "task-done",
  "approval",
  "schedule",
  "brief",
  "stuck",
  "update",
] as const;
export const USAGE_UPDATE_STEPS = [
  "found",
  "downloaded",
  "install-started",
  "installed",
  "install-failed",
  "failed",
  "rolled-back",
] as const;
export const USAGE_UPDATE_WHERE = ["check", "download", "install"] as const;
/** The error's class: an HTTP status or a code, from this list only (never a text). */
export const USAGE_UPDATE_KINDS = [
  ...[400, 401, 403, 404, 407, 408, 429, 500, 502, 503, 504].map((status) => `http-${status}`),
  "enotfound",
  "eai-again",
  "econnreset",
  "econnrefused",
  "econnaborted",
  "etimedout",
  "eproto",
  "eacces",
  "eperm",
  "ebusy",
  "enoent",
  "enospc",
  "cert-has-expired",
  "depth-zero-self-signed-cert",
  "self-signed-cert-in-chain",
  "unable-to-verify-leaf-signature",
  "unable-to-get-issuer-cert-locally",
  "err-checksum-mismatch",
  "err-updater-channel-file-not-found",
  "err-updater-invalid-release-feed",
  "err-updater-invalid-signature",
  "err-updater-invalid-update-info",
  "err-updater-latest-version-not-found",
  "err-updater-no-checksum",
  "err-updater-no-published-versions",
  "other-code",
];
export const USAGE_UPDATE_WAYS = ["on-quit", "on-start", "restart-button"] as const;
export const USAGE_UPDATE_REASONS = [
  "no-internet",
  "timeout",
  "server-busy",
  "rate-limit",
  "not-found",
  "checksum",
  "signature",
  "file-in-use",
  "disk-full",
  "install-did-not-start",
  "installer-code",
  "network",
  "install-failed",
  "cancelled",
  "unsupported",
  "other",
] as const;
export const USAGE_LINKS = [
  "support",
  "sponsor",
  "star",
  "share",
  "help",
  "website",
  "discord",
  "telegram",
  "github",
  "agency",
  "privacy",
] as const;
export const USAGE_APPROVAL_TOOLS = [
  "payment",
  "message",
  "submission",
  "data",
  "command",
  "browser",
  "other",
] as const;
/** The questions and notes the website file may define (its ids are fixed in advance). */
export const USAGE_QUESTION_IDS = Array.from({ length: 30 }, (_, i) => `q${i + 1}`);
export const USAGE_NOTE_IDS = Array.from({ length: 30 }, (_, i) => `n${i + 1}`);
export const USAGE_PRO_BUTTON_IDS = Array.from({ length: 9 }, (_, i) => `b${i + 1}`);
/** Own-AI companies from the app's own preset list; anything typed by hand is "custom". */
export const USAGE_OWN_AI_COMPANIES = [...OWN_AI_PRESETS.map((preset) => preset.id), "custom"];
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
  "next-step",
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
    /** Where it happened and what changed (0.41+; older copies send only provider and plan). */
    place: word(["setup", "settings", "limit"], true),
    state: word(["added", "removed", "made-default"], true),
    company: word(USAGE_OWN_AI_COMPANIES, true),
  },
  message_sent: {
    count: int(1000),
    image: int(1000),
    document: int(1000),
    spreadsheet: int(1000),
    other: int(1000),
    /** How the message began: a ready job, typing, the Tab suggestion, the mic, or the phone. */
    start: word(USAGE_MESSAGE_STARTS, true),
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
    kind: word(USAGE_WORK_KINDS, true),
    source: word(USAGE_SOURCES, true),
    coworker: word(["template", "custom", "ceo"], true),
    mode: word(USAGE_MODES, true),
    files_made: int(1000, true),
    approvals: int(1000, true),
  },
  /** Once per app run: from sending the first message to the first words of its answer. */
  first_answer: { seconds: int(86_400), provider: word(USAGE_PROVIDERS, true) },
  task_rated: { good: bool(), kind: word(USAGE_WORK_KINDS, true) },
  auto_run: {
    what: word(["schedule", "routine", "brief", "phone-message", "email-in"]),
    ok: bool(),
  },
  thing_changed: {
    thing: word(USAGE_THINGS),
    state: word(USAGE_THING_STATES),
    from: word(USAGE_THING_FROM, true),
  },
  approval_decided: {
    decision: word(["allow", "deny", "always"]),
    tool: word(USAGE_APPROVAL_TOOLS),
  },
  update_step: {
    step: word(USAGE_UPDATE_STEPS),
    reason: word(USAGE_UPDATE_REASONS, true),
    where: word(USAGE_UPDATE_WHERE, true),
    kind: word(USAGE_UPDATE_KINDS, true),
    code: int(4_294_967_295, true),
    way: word(USAGE_UPDATE_WAYS, true),
    hours: int(24 * 365, true),
  },
  /** Hands-on Live started (its one approval given), and how it was opened. */
  handson_opened: { via: word(["chat", "shortcut"]), mode: word(["local", "own-key"]) },
  /** The first action a Live session did on screen: an instant command or a coworker step. */
  handson_first_action: { kind: word(["instant", "coworker"]) },
  /** How this copy was found: the website's link, the store, or nothing known. */
  install_source: {
    via: word(["link", "store", "installer", "unknown"]),
    src: slug(),
    medium: slug(),
    campaign: slug(),
    ref: slug(),
  },
  first_task_shown: {},
  share_clicked: { place: word(["home", "settings", "about"]) },
  // The id is one of the signed sponsor list on our own site; never anything typed (A14).
  sponsor_shown: { sponsor: { kind: "slug" }, place: word(SPONSOR_PLACES) },
  sponsor_clicked: { sponsor: { kind: "slug" }, place: word(SPONSOR_PLACES) },
  sponsor_closed: { sponsor: { kind: "slug" }, place: word(SPONSOR_PLACES) },
  link_clicked: { which: word(USAGE_LINKS) },
  notification: { kind: word(USAGE_NOTIFICATION_KINDS), state: word(["shown", "clicked"]) },
  came_back: {
    after_days: word(DAY_BANDS),
    by: word(["self", "notification", "phone", "schedule"]),
  },
  /** Once a local day: how deep this copy is in use, all in bands and yes/no. */
  app_active: {
    days_since_install: word(DAY_BANDS),
    install_week: { kind: "week" },
    active_minutes: word(MINUTE_BANDS),
    sessions: word(COUNT_BANDS),
    coworkers: word(COUNT_BANDS),
    custom_coworkers: word(COUNT_BANDS),
    schedules_on: word(COUNT_BANDS),
    routines: word(COUNT_BANDS),
    workflows: word(COUNT_BANDS),
    custom_skills: word(COUNT_BANDS),
    learned_skills: word(COUNT_BANDS),
    mcp_servers: word(COUNT_BANDS),
    connectors: word(COUNT_BANDS),
    knowledge_files: word(COUNT_BANDS),
    ais_connected: word(COUNT_BANDS),
    phone_linked: bool(),
    email_on: bool(),
    brief_on: bool(),
    remote_on: bool(),
    paid_ai: bool(),
    own_key: bool(),
    starts_with_pc: bool(),
    default_mode: word(USAGE_MODES, true),
    screen: word(["small", "medium", "large"]),
    streak_days: word(DAY_BANDS),
    tasks_yesterday: word(COUNT_BANDS),
    auto_tasks_yesterday: word(COUNT_BANDS),
  },
  app_closed: { minutes: word(MINUTE_BANDS) },
  /** Answers to the website's questions: the choice number only, never the text. */
  question_answered: { id: word(USAGE_QUESTION_IDS), choice: int(9) },
  question_skipped: { id: word(USAGE_QUESTION_IDS) },
  pro_interest: { from: word(["settings", "limit", "feature", "note"]) },
  pro_vote: { choice: int(9) },
  pro_price: { choice: int(9) },
  pro_button: { id: word(USAGE_PRO_BUTTON_IDS) },
  note_seen: { id: word(USAGE_NOTE_IDS) },
  note_clicked: { id: word(USAGE_NOTE_IDS) },
  waitlist_joined: {},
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
  crash: {
    process: word(USAGE_PROCESSES),
    reason: word(USAGE_EXIT_REASONS),
    /** The process's exit code (unsigned) and a short name for the well-known ones (A4). */
    code: int(4_294_967_295, true),
    sig: word(CRASH_SIGNATURES, true),
  },
  /** The main process or the window did not answer (A2): how long, and how many tasks ran. */
  freeze: { process: word(["main", "window"]), seconds: int(3600), tasks: int(1000) },
  resources: {
    cpuAvg: int(6400),
    cpuPeak: int(6400),
    ramAvgMb: int(1_048_576),
    ramPeakMb: int(1_048_576),
    startMs: int(600_000, true),
    readyToShowMs: int(600_000, true),
  },
} as const satisfies Record<string, Record<string, Rule>>;

export type UsageEventName = keyof typeof USAGE_EVENT_RULES;
/**
 * The hour's usage counts (shared/usage-counts.ts) travel as one more event with this name: every
 * field is a count name from that list and a whole number, checked by cleanCounts.
 */
export const USAGE_COUNTS_EVENT = "usage_counts";
export type UsageEventFields = Record<string, string | number | boolean | null>;
export interface UsageEvent extends UsageEventFields {
  name: UsageEventName | typeof USAGE_COUNTS_EVENT;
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
    case "slug":
      return typeof value === "string" && SLUG.test(value) ? value : undefined;
    case "week":
      return typeof value === "string" && WEEK.test(value) ? value : undefined;
  }
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const WEEK = /^20\d{2}-W(0[1-9]|[1-4]\d|5[0-3])$/;

/** A link tag as the app may keep it: lower-case letters, digits and dashes only, or null. */
export function cleanSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  return SLUG.test(text) ? text : null;
}

/** The ISO week of a date, as "2026-W50". */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** The event as it may be sent, or null when its name or any field is not allowed. */
export function sanitizeUsageEvent(
  name: unknown,
  fields: unknown,
  now: Date,
  known: KnownModel = () => false,
): UsageEvent | null {
  if (name === USAGE_COUNTS_EVENT) {
    const counts = cleanCounts(fields);
    if (Object.keys(counts).length === 0) return null;
    return { ...counts, name: USAGE_COUNTS_EVENT, at: `${now.toISOString().slice(0, 16)}Z` };
  }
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
  /** Milliseconds between sends (default one minute; the app uses one hour). */
  flushEveryMs?: number;
  /** Usage counts added up on this computer (usage-tally.ts); sent as one event per batch. */
  counts?: UsageCountsSource;
}

/** The part of usage-tally.ts the batch needs. */
export interface UsageCountsSource {
  take(max?: number): Record<string, number> | null;
  fromEvent(name: string, fields: Record<string, unknown>): void;
  clear(): void;
}

const MAX_QUEUE = 500;
const MAX_BATCH = 100;
const OS_BUILD = /^[0-9][0-9.]{0,31}$/;

export class UsageEvents {
  readonly #path: string;
  readonly #file: JsonFile<EventState>;
  readonly #options: UsageEventsOptions;
  #state: EventState | null = null;
  #queue: UsageEvent[] = [];
  #language: string | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;
  #sending: Promise<void> | null = null;
  #samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };

  constructor(userDataPath: string, options: UsageEventsOptions) {
    this.#path = join(userDataPath, "usage-events.json");
    this.#file = new JsonFile(this.#path, { recoverCorrupt: true });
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

  /** The app language as last reported by the window ("en" until then). */
  language(): string {
    return this.#language ?? "en";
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
      if (event.name !== USAGE_COUNTS_EVENT) this.#options.counts?.fromEvent(event.name, event);
    } catch {
      // Usage data must never get in the way of the app.
    }
  }

  /** One reading of the app's own processor and memory use; rolled into a daily "resources". */
  sample(
    cpuPercent: number,
    ramMb: number,
    startMs: number | null,
    readyToShowMs: number | null = null,
  ): void {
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
      readyToShowMs: readyToShowMs === null ? null : Math.round(readyToShowMs / 100) * 100,
    });
    this.#samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };
    this.#state = { ...state, resourcesDay: today };
    void this.#file.write(this.#state).catch(() => undefined);
  }

  /** The switch went off: what was waiting is thrown away at once. */
  clear(): void {
    this.#queue = [];
    this.#options.counts?.clear();
    this.#samples = { count: 0, cpuSum: 0, cpuPeak: 0, ramSum: 0, ramPeak: 0 };
  }

  /** How many events wait for the next batch (for tests). */
  pending(): number {
    return this.#queue.length;
  }

  /**
   * Sends everything that is waiting, in batches of at most MAX_BATCH (one relay call each).
   * Never throws; a batch that fails is dropped, not retried.
   */
  flush(): Promise<void> {
    this.#sending ??= this.#sendAll().finally(() => {
      this.#sending = null;
    });
    return this.#sending;
  }

  async #sendAll(): Promise<void> {
    // The hour's counts ride in the batch as one event; what is taken starts again from zero.
    try {
      if (this.#options.enabled() && this.#options.installId()) {
        const counts = this.#options.counts?.take(MAX_COUNT_KEYS);
        if (counts) this.record(USAGE_COUNTS_EVENT, counts);
      }
    } catch {
      // Counts are an extra; the batch goes without them.
    }
    // The queue holds at most MAX_QUEUE events, so this is at most MAX_QUEUE / MAX_BATCH calls.
    for (
      let round = 0;
      round < Math.ceil(MAX_QUEUE / MAX_BATCH) && this.#queue.length > 0;
      round++
    ) {
      const before = this.#queue.length;
      await this.#send();
      if (this.#queue.length >= before) return; // nothing left the queue (off, or no install id yet)
    }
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

  /**
   * Windows is signing out or shutting down (session-end): there is no time for an async write,
   * so the proper close is saved at once. 11 of 19 "unclean exits" from one owner's laptop were
   * shutdowns where the async write never ran.
   */
  closedNowSync(): void {
    if (!this.#state) return;
    this.#state = { ...this.#state, running: false };
    try {
      // A temporary file, then a rename: a process ended mid-write never leaves half a file.
      const temporary = `${this.#path}.${process.pid}.closing.tmp`;
      writeFileSync(temporary, `${JSON.stringify(this.#state, null, 2)}\n`);
      renameSync(temporary, this.#path);
    } catch {
      // Usage data must never get in the way of a shutdown.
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
