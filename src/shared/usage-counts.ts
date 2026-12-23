// Usage counts: the one list of everything the app may count for the owner's usage picture.
//
// A count is a name built from fixed parts ("view.board", "job-fail.no-network") and a whole
// number. Counts are added up on this computer and go out once an hour, inside the usage batch
// the app already sends (backend/usage-events.ts), as one "usage_counts" event. The switch
// "Send anonymous usage data" turns them off with everything else.
//
// Nothing a person typed, named or opened can become a count: every part of a name is a word
// from a list below, or (for two parts only) an id the app itself defines: an app command id
// from the command table, and a moment id from the owner's moments file. Both ids are short
// lower-case words with dashes, never a sentence, path, address or name a person typed.

/** Every screen of the app (renderer CenterView, including the four Simple rail hubs). */
export const COUNT_VIEWS = [
  "home",
  "coworker",
  "tasks",
  "board",
  "workflows",
  "orchestrator",
  "memory",
  "knowledge",
  "files",
  "approvals",
  "schedules",
  "routines",
  "usage",
  "business",
  "marketplace",
  "activity",
  "office",
  "intelligence",
  "settings",
  "features",
  "work",
  "automate",
  "library",
  "insights",
] as const;

/** Every Settings section (renderer settings-section.ts). */
export const COUNT_SETTINGS = [
  "general",
  "ai",
  "permissions",
  "skills",
  "mcp",
  "assignments",
  "intelligence",
  "voice",
  "telegram",
  "mychrome",
  "vault",
  "profiles",
  "devices",
  "ownai",
  "host",
  "features",
  "updates",
  "data",
  "storage",
  "pro",
  "about",
] as const;

/** The built-in feature registry (backend/feature-registry.ts); a test keeps the two equal. */
export const COUNT_FEATURES = [
  "approvals",
  "permissions",
  "task-queue",
  "taint-guard",
  "budget-stop",
  "approval-provenance",
  "shared-files",
  "auto-continue",
  "simple-home",
  "auto-team",
  "lean-repeat-runs",
  "knowledge-base",
  "knowledge-auto-context",
  "memory-auto-context",
  "schedules",
  "team-run-ai-planning",
  "cross-model-review",
  "team-run-sqlite-checkpoints",
  "background-tray",
  "browser",
  "browser-hide-secrets",
  "browser-action-memory",
  "provider-codex",
  "provider-claude",
  "provider-antigravity",
  "provider-opencode",
  "engine-open-model",
  "model-usage",
  "rich-replies",
  "voice-recorder",
  "live-dictation",
  "model-suggestions",
  "app-suggestions",
  "lean-runtime",
  "intelligence-core",
  "intelligence-adaptive",
  "fair-turns",
  "page-budget",
  "page-crash-guard",
  "leftover-cleanup",
  "live-meter-detail",
  "chat-delta-updates",
  "mcp-fresh-path",
  "mcp-test-first",
  "mcp-shared-mode",
  "mcp-guided-install",
  "mcp-smart-import",
  "mcp-connector-gallery",
  "marketplace",
  "skill-packs",
  "devices",
  "skill-linked-files",
  "business-targets",
  "integrations",
  "business-warnings",
  "money-leaks",
  "proof-of-work",
  "sales-chances",
  "value-page",
] as const;

/** The first-run steps, each counted once per copy, ever. */
export const FUNNEL_STEPS = [
  "setup-opened",
  "language-chosen",
  "ai-connected",
  "free-ai-chosen",
  "sample-started",
  "sample-finished",
  "own-job-started",
  "own-job-finished",
  "second-day",
] as const;

/** Why a job did not finish, in six words (mapped from shared/turn-failure.ts). */
export const JOB_FAIL_CODES = [
  "no-answer",
  "limit-reached",
  "no-network",
  "stopped-by-user",
  "tool-error",
  "other",
] as const;
export const JOB_STATES = ["started", "finished", "failed", "retried"] as const;
/** Which kind of AI did the job: the free built-in one, the person's own key, or a signed-in app. */
export const JOB_AI_KINDS = ["free", "own-key", "signed-in"] as const;

/** Durations (jobs, Live sessions, time to first result, time on a screen). */
export const TIME_BANDS = [
  "under-10s",
  "10s-1m",
  "1-5m",
  "5-15m",
  "15-60m",
  "1-3h",
  "over-3h",
] as const;
const TIME_BAND_LIMITS_MS = [10_000, 60_000, 300_000, 900_000, 3_600_000, 10_800_000];

/** Screens whose time is counted (one count per visit, in TIME_BANDS). */
export const TIMED_SCREENS = ["home", "chat", "board"] as const;

/** Preview pane, by file kind (never the name). */
export const PREVIEW_KINDS = [
  "image",
  "pdf",
  "excel",
  "csv",
  "word",
  "powerpoint",
  "markdown",
  "text",
  "html",
  "code",
  "local-site",
  "other",
] as const;
/** The side ("Details") pane's tabs. */
export const PANE_TABS = ["browser", "coworker", "files", "schedule", "preview"] as const;
/** Voice app-command risk levels (voice plan 5.3): 0 look, 1 reversible, 2 hard to undo, 3 critical. */
export const VOICE_RISKS = ["look", "reversible", "hard-undo", "critical"] as const;
export const VOICE_OUTCOMES = ["done", "asked", "refused"] as const;
export const APPROVAL_WAYS = ["voice", "phone", "button"] as const;
export const APPROVAL_RESULTS = ["allowed", "denied"] as const;
export const LIVE_ENDS = [
  "stopped",
  "finished",
  "timed-out",
  "error",
  "app-closed",
  "other",
] as const;
export const MOMENT_ACTIONS = ["shown", "closed", "clicked"] as const;
/** Part F1: the next-step offers (kind words only) and what the owner did with one. */
export const OFFER_KINDS = [
  "schedule-repeat",
  "workflow-team",
  "office-busy",
  "library-file",
  "board-results",
  "phone-away",
  "skill-repeat",
  "chat-long",
  "team-ai",
  "rule-guard",
  "money-leaks",
  "mail-connect",
  "goal-big",
  "dashboard",
  "dive-voice",
  "checkin",
  "share-coworker",
  "value-page",
  "performance",
] as const;
export const OFFER_ANSWERS = ["shown", "yes", "not-now"] as const;

/** Start-up time (first window ready). */
export const START_BANDS = ["under-2s", "2-5s", "5-10s", "10-30s", "over-30s"] as const;
const START_LIMITS_MS = [2_000, 5_000, 10_000, 30_000];
/** Memory of all the app's processes together, five minutes after start. */
export const MEMORY_BANDS = [
  "under-300mb",
  "300-600mb",
  "600mb-1gb",
  "1-2gb",
  "2-4gb",
  "over-4gb",
] as const;
const MEMORY_LIMITS_MB = [300, 600, 1024, 2048, 4096];
export const CRASH_CODES = ["window", "gpu", "helper", "app"] as const;
export const RELOAD_CODES = ["after-crash", "after-hang", "other"] as const;
export const UPDATE_STEPS = ["offered", "installed", "rolled-back"] as const;
export const MONEY_SIGNALS = ["support", "sponsor", "pro-waitlist", "plan-limit"] as const;

/** An id the app itself defines (an app command, a moment): lower case, digits and dashes. */
export const APP_ID = /^[a-z][a-z0-9-]{0,39}$/;
type IdPart = "app-id";
type Part = readonly string[] | IdPart;

export interface CountGroup {
  /** The parts after the group name, in order. */
  parts: readonly Part[];
  /** "day": at most one per local day; "ever": at most one per copy. Otherwise every time. */
  once?: "day" | "ever";
  /** One line for TELEMETRY_EVENTS.md: when it is counted. */
  when: string;
}

/** Every count group. The relay allow-list and the dashboard read this list (TELEMETRY_EVENTS.md). */
export const COUNT_GROUPS = {
  open: {
    parts: [["day"]],
    once: "day",
    when: "The app ran on this local day (once a day, even idle).",
  },
  funnel: { parts: [FUNNEL_STEPS], once: "ever", when: "A first-run step, the first time only." },
  "first-result": {
    parts: [TIME_BANDS],
    once: "ever",
    when: "Time from first start to the first finished job, once.",
  },
  view: { parts: [COUNT_VIEWS], when: "A screen was opened." },
  settings: { parts: [COUNT_SETTINGS], when: "A Settings section was opened." },
  time: {
    parts: [TIMED_SCREENS, TIME_BANDS],
    when: "Time spent on Home, a chat or the Board, per visit.",
  },
  job: {
    parts: [JOB_STATES],
    when: "A job started, finished, failed, or was tried again after a limit.",
  },
  "job-fail": { parts: [JOB_FAIL_CODES], when: "Why a job failed or stopped." },
  "job-time": { parts: [TIME_BANDS], when: "How long a job took (finished or failed)." },
  "job-ai": { parts: [JOB_AI_KINDS], when: "Which kind of AI ran a job." },
  used: {
    parts: [COUNT_FEATURES],
    once: "day",
    when: "A registry feature was used today (yes/no).",
  },
  switch: {
    parts: [COUNT_FEATURES, ["on", "off"]],
    when: "A registry feature was switched on or off.",
  },
  preview: { parts: [PREVIEW_KINDS], when: "The Preview pane opened a file, by kind." },
  pane: { parts: [PANE_TABS], when: "A side pane tab was chosen." },
  voice: {
    parts: ["app-id", VOICE_RISKS, VOICE_OUTCOMES],
    when: "A voice app-command: command id, risk level, and done / asked / refused.",
  },
  approval: { parts: [APPROVAL_WAYS, APPROVAL_RESULTS], when: "An approval answered, and how." },
  live: { parts: [["started"]], when: "A call started." },
  "live-time": { parts: [TIME_BANDS], when: "How long a call lasted." },
  "live-end": { parts: [LIVE_ENDS], when: "How a call ended." },
  moment: {
    parts: ["app-id", MOMENT_ACTIONS],
    when: "A Moment was shown, closed or clicked (moment id).",
  },
  steps: { parts: [["show-all"]], when: '"Show all steps" was used.' },
  offer: {
    parts: [OFFER_KINDS, OFFER_ANSWERS],
    when: "A next-step offer was shown, taken (yes) or put off (not now), by its kind.",
  },
  "offers-setting": {
    parts: [["on", "off"]],
    when: 'Settings > General "Suggest next steps" was switched on or off.',
  },
  start: { parts: [START_BANDS], when: "Start-up time of this run (first window ready)." },
  memory: { parts: [MEMORY_BANDS], when: "Memory of all processes five minutes after start." },
  crash: { parts: [CRASH_CODES], when: "A process of the app crashed." },
  reload: { parts: [RELOAD_CODES], when: "The window page was loaded again by the app." },
  update: { parts: [UPDATE_STEPS], when: "An update was offered, installed, or rolled back." },
  money: {
    parts: [MONEY_SIGNALS],
    when: "Support or sponsor link, Pro waiting list opened, or a plan-limit screen seen.",
  },
} as const satisfies Record<string, CountGroup>;

export type CountGroupName = keyof typeof COUNT_GROUPS;

/** At most this many different counts in one packet; the rest waits for the next hour. */
export const MAX_COUNT_KEYS = 120;
/** A single count never goes above this in one packet. */
export const MAX_COUNT_VALUE = 100_000;

function partOk(part: Part, value: string): boolean {
  return part === "app-id" ? APP_ID.test(value) : part.includes(value);
}

/** The count name for a group and its parts, or null when any part is not allowed. */
export function countKey(group: CountGroupName | string, ...parts: string[]): string | null {
  if (typeof group !== "string" || !Object.hasOwn(COUNT_GROUPS, group)) return null;
  const spec: CountGroup = COUNT_GROUPS[group as CountGroupName];
  if (parts.length !== spec.parts.length) return null;
  for (let i = 0; i < parts.length; i++) {
    const value = parts[i];
    const part = spec.parts[i];
    if (typeof value !== "string" || part === undefined || !partOk(part, value)) return null;
  }
  return [group, ...parts].join(".");
}

/** True when a whole count name is on the list. */
export function isCountKey(key: unknown): key is string {
  if (typeof key !== "string" || key.length > 80) return false;
  const [group, ...parts] = key.split(".");
  return group !== undefined && countKey(group, ...parts) === key;
}

/** The group of a count name ("view.board" -> "view"). */
export function countGroupOf(key: string): CountGroupName | null {
  const group = key.split(".")[0] ?? "";
  return Object.hasOwn(COUNT_GROUPS, group) ? (group as CountGroupName) : null;
}

/** Only allowed names with whole numbers from 1 to MAX_COUNT_VALUE, at most MAX_COUNT_KEYS. */
export function cleanCounts(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  let kept = 0;
  for (const [key, n] of Object.entries(value as Record<string, unknown>)) {
    if (kept >= MAX_COUNT_KEYS) break;
    if (!isCountKey(key) || typeof n !== "number" || !Number.isFinite(n)) continue;
    const whole = Math.min(Math.floor(n), MAX_COUNT_VALUE);
    if (whole < 1) continue;
    out[key] = whole;
    kept += 1;
  }
  return out;
}

function band<T extends readonly string[]>(value: number, limits: number[], bands: T): T[number] {
  const n = Number.isFinite(value) && value > 0 ? value : 0;
  const index = limits.findIndex((limit) => n < limit);
  return bands[index === -1 ? bands.length - 1 : index] as T[number];
}

export const timeBand = (ms: number) => band(ms, TIME_BAND_LIMITS_MS, TIME_BANDS);
export const startBand = (ms: number) => band(ms, START_LIMITS_MS, START_BANDS);
export const memoryBand = (mb: number) => band(mb, MEMORY_LIMITS_MB, MEMORY_BANDS);

/** The six fail codes from the app's own reasons (shared/turn-failure.ts). */
export function jobFailCode(reason: string | null | undefined): (typeof JOB_FAIL_CODES)[number] {
  switch (reason) {
    case "ai-silent":
    case "model-gone":
      return "no-answer";
    case "free-limit":
    case "usage-limit":
    case "plan-too-small":
      return "limit-reached";
    case "network":
      return "no-network";
    case "stopped-by-you":
    case "stop-all":
    case "new-message":
      return "stopped-by-user";
    case "tool-server":
      return "tool-error";
    default:
      return "other";
  }
}

/** The kind of AI from the usage provider word (usage-events.ts); null when not known. */
export function jobAiKind(
  provider: string | null | undefined,
): (typeof JOB_AI_KINDS)[number] | null {
  if (!provider || provider === "other") return null;
  if (provider === "own-ai") return "own-key";
  if (provider === "opencode") return "free";
  return "signed-in";
}

/** File kind for the Preview pane from a file name's ending; the name itself is never kept. */
export function previewKindOf(fileName: string): (typeof PREVIEW_KINDS)[number] {
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(fileName)) return "local-site";
  const ending = /\.([a-z0-9]{1,6})$/i.exec(fileName)?.[1]?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "heic", "avif"].includes(ending)) {
    return "image";
  }
  if (ending === "pdf") return "pdf";
  if (["xlsx", "xls", "xlsm", "ods"].includes(ending)) return "excel";
  if (["csv", "tsv"].includes(ending)) return "csv";
  if (["docx", "doc", "odt", "rtf"].includes(ending)) return "word";
  if (["pptx", "ppt", "odp"].includes(ending)) return "powerpoint";
  if (["md", "markdown"].includes(ending)) return "markdown";
  if (["txt", "log"].includes(ending)) return "text";
  if (["html", "htm"].includes(ending)) return "html";
  if (
    ["js", "ts", "tsx", "jsx", "py", "json", "css", "java", "go", "rs", "c", "cpp", "sh"].includes(
      ending,
    )
  ) {
    return "code";
  }
  return "other";
}
