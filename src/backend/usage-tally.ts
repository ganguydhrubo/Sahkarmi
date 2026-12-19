// Usage counts, added up on this computer (the list is shared/usage-counts.ts). Once an hour the
// usage batch (usage-events.ts) takes what was counted and sends it as one "usage_counts" event;
// what was taken starts again from zero. Off with the same switch as all usage data: nothing is
// counted while it is off, and switching it off throws away what was waiting.
//
// Also turns the usage events the app already records into counts (countsFromEvent), so the
// funnel, jobs, approvals, updates, crashes and money signals need no second set of hooks.
import { join } from "node:path";
import {
  COUNT_GROUPS,
  type CountGroupName,
  cleanCounts,
  countGroupOf,
  countKey,
  isCountKey,
  jobAiKind,
  jobFailCode,
  MAX_COUNT_KEYS,
  MAX_COUNT_VALUE,
  timeBand,
} from "../shared/usage-counts";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

interface TallyState {
  v: 1;
  counts: Record<string, number>;
  /** The local day `today` belongs to, and the once-a-day counts already made on it. */
  day: string;
  today: string[];
  /** Once-ever counts already made (the first-run funnel). Kept when usage data goes off. */
  ever: string[];
  /** When this copy first counted, for "time to first result"; null for copies from before. */
  bornAt: number | null;
}

export interface UsageTallyOptions {
  enabled: () => boolean;
  now?: () => Date;
  /** Milliseconds to wait before saving after a change (default 5 s). */
  saveAfterMs?: number;
}

function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isTallyState(value: unknown): value is TallyState {
  return (
    isRecord(value) &&
    value.v === 1 &&
    isRecord(value.counts) &&
    typeof value.day === "string" &&
    Array.isArray(value.today) &&
    Array.isArray(value.ever) &&
    (value.bornAt === null || typeof value.bornAt === "number")
  );
}

export class UsageTally {
  readonly #file: JsonFile<TallyState>;
  readonly #options: UsageTallyOptions;
  #state: TallyState;
  #saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(userDataPath: string, options: UsageTallyOptions) {
    this.#file = new JsonFile(join(userDataPath, "usage-tally.json"), { recoverCorrupt: true });
    this.#options = options;
    this.#state = this.#fresh(null);
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  #fresh(bornAt: number | null): TallyState {
    return { v: 1, counts: {}, day: localDay(this.#now()), today: [], ever: [], bornAt };
  }

  /** `newCopy`: this copy started for the first time today, so "time to first result" can count. */
  async initialize(newCopy = false): Promise<void> {
    const saved = await this.#file.read(
      () => this.#fresh(newCopy ? this.#now().getTime() : null),
      isTallyState,
    );
    this.#state = {
      ...saved,
      counts: cleanCounts(saved.counts),
      today: saved.today.filter(isCountKey),
      ever: saved.ever.filter(isCountKey),
    };
  }

  /** Adds one to a count (or `by`). Never throws; a name not on the list is ignored. */
  add(key: string | null, by = 1): void {
    try {
      if (!key || !isCountKey(key) || !this.#options.enabled()) return;
      const group = countGroupOf(key);
      if (!group) return;
      const once: string | undefined = (COUNT_GROUPS[group] as { once?: string }).once;
      const state = this.#state;
      const today = localDay(this.#now());
      if (state.day !== today) {
        state.day = today;
        state.today = [];
      }
      if (once === "day") {
        if (state.today.includes(key)) return;
        state.today.push(key);
      } else if (once === "ever") {
        if (state.ever.includes(key)) return;
        state.ever.push(key);
      }
      const step = once ? 1 : Math.max(1, Math.floor(by));
      state.counts[key] = Math.min((state.counts[key] ?? 0) + step, MAX_COUNT_VALUE);
      this.#saveSoon();
    } catch {
      // Usage counts never get in the way of the app.
    }
  }

  /** Adds one to a group's count from its parts; nothing when a part is not on the list. */
  count(group: CountGroupName, ...parts: string[]): void {
    this.add(countKey(group, ...parts));
  }

  /** The app is in use on this local day: "open.day", and "second-day" after the first day. */
  noteDayOpen(firstDay: string | null): void {
    this.count("open", "day");
    if (firstDay && firstDay !== localDay(this.#now())) this.count("funnel", "second-day");
  }

  /** The first finished job of a new copy: how long it took from the first start. */
  noteFirstResult(): void {
    const bornAt = this.#state.bornAt;
    if (bornAt === null || this.#state.ever.includes("funnel.own-job-finished")) return;
    this.count("first-result", timeBand(this.#now().getTime() - bornAt));
  }

  /** What waits for the next packet (for tests and the size check). */
  peek(): Record<string, number> {
    return { ...this.#state.counts };
  }

  /** Takes up to `max` counts for one packet; they start again from zero. Null when none. */
  take(max = MAX_COUNT_KEYS): Record<string, number> | null {
    if (!this.#options.enabled()) {
      this.clear();
      return null;
    }
    const keys = Object.keys(this.#state.counts).slice(0, max);
    if (keys.length === 0) return null;
    const out: Record<string, number> = {};
    for (const key of keys) {
      out[key] = this.#state.counts[key] ?? 0;
      delete this.#state.counts[key];
    }
    this.#saveSoon();
    return cleanCounts(out);
  }

  /** Usage data was switched off: everything counted so far is thrown away. */
  clear(): void {
    this.#state.counts = {};
    this.#state.today = [];
    this.#saveSoon();
  }

  #saveSoon(): void {
    if (this.#saveTimer) return;
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      void this.save();
    }, this.#options.saveAfterMs ?? 5_000);
    this.#saveTimer.unref?.();
  }

  /** Writes the counts to disk now (also on a normal close). */
  async save(): Promise<void> {
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = null;
    await this.#file.write(this.#state).catch(() => undefined);
  }

  /** Counts that follow from a usage event the app already records (already checked). */
  fromEvent(name: string, fields: Record<string, unknown>): void {
    for (const key of countsFromEvent(name, fields)) {
      if (key === "funnel.own-job-finished") this.noteFirstResult();
      this.add(key);
    }
  }
}

const PROVIDER_FEATURES: Record<string, string> = {
  codex: "provider-codex",
  claude: "provider-claude",
  antigravity: "provider-antigravity",
  opencode: "provider-opencode",
  openmodel: "engine-open-model",
};

/**
 * The counts a checked usage event stands for. Pure: the same event always gives the same names,
 * and every name is on the list (or dropped by countKey).
 */
export function countsFromEvent(name: string, fields: Record<string, unknown>): string[] {
  const out: Array<string | null> = [];
  const f = (key: string) => (typeof fields[key] === "string" ? (fields[key] as string) : "");
  switch (name) {
    case "setup_step":
      if (f("step") === "language" && f("state") === "shown") {
        out.push(countKey("funnel", "setup-opened"));
      }
      if (f("step") === "language" && f("state") === "finished") {
        out.push(countKey("funnel", "language-chosen"));
      }
      break;
    case "provider_connected":
      if (f("place") === "settings") break;
      if (f("plan") === "free") out.push(countKey("funnel", "free-ai-chosen"));
      else out.push(countKey("funnel", "ai-connected"));
      break;
    case "feature_used":
      if (f("feature") === "first-result" && f("action") === "started") {
        out.push(countKey("funnel", "sample-started"));
      }
      if (f("feature") === "first-result" && f("action") === "finished") {
        out.push(countKey("funnel", "sample-finished"));
      }
      break;
    case "message_sent":
      out.push(countKey("funnel", "own-job-started"));
      break;
    case "turn_completed": {
      const ok = f("outcome") === "success";
      out.push(countKey("job", ok ? "finished" : "failed"));
      if (!ok) out.push(countKey("job-fail", jobFailCode(f("reason") || null)));
      if (typeof fields.totalMs === "number")
        out.push(countKey("job-time", timeBand(fields.totalMs)));
      const kind = jobAiKind(f("provider") || null);
      if (kind) out.push(countKey("job-ai", kind));
      const feature = PROVIDER_FEATURES[f("provider")];
      if (feature) out.push(countKey("used", feature));
      if (ok && (f("source") === "user" || f("source") === "")) {
        out.push(countKey("funnel", "own-job-finished"));
      }
      break;
    }
    case "limit_reached":
      out.push(countKey("money", "plan-limit"));
      if (f("next") === "retried") out.push(countKey("job", "retried"));
      break;
    case "approval_decided":
      out.push(countKey("used", "approvals"));
      break;
    case "update_step":
      if (f("step") === "found") out.push(countKey("update", "offered"));
      if (f("step") === "install-started") out.push(countKey("update", "installed"));
      if (f("step") === "rolled-back") out.push(countKey("update", "rolled-back"));
      break;
    case "crash":
      out.push(countKey("crash", f("process")));
      break;
    case "link_clicked":
      if (f("which") === "support") out.push(countKey("money", "support"));
      if (f("which") === "sponsor") out.push(countKey("money", "sponsor"));
      break;
    case "pro_interest":
      out.push(countKey("money", "pro-waitlist"));
      break;
    case "handson_opened":
      out.push(countKey("live", "started"));
      break;
  }
  return out.filter((key): key is string => key !== null);
}
