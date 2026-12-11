// The daily usage picture and the "coming in" signals, part of "Send anonymous usage data".
// Everything here is counted on this PC and sent through usage-events.ts, which allows only
// bands, yes/no and words from fixed lists. Nothing a person typed or named is read here.
//
// - app_active: once per local day, how deep this copy is in use (bands only).
// - app_closed: minutes the window was in front today, on a normal close.
// - came_back: the first open after three or more quiet days.
// - install_source: how this copy was found (the website's sahkarmi:// link, the store, or
//   nothing known). A link can only carry short tags; it never starts a task or changes a setting.
// - The share link: sahkarmi.site/?ref=<code>, a random code made once (not the install id).
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";
import { cleanSlug, countBand, dayBand, isoWeek, minuteBand } from "./usage-events";
import { type InstallChannel, localDay } from "./usage-ping";

export const SHARE_LINK_BASE = "https://sahkarmi.site/?ref=";
/** The first open after this many quiet days counts as "came back". */
export const CAME_BACK_AFTER_DAYS = 3;
/** Focus after this long away starts a new session. */
const SESSION_GAP_MS = 30 * 60_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What the app counts for the daily picture. Exact numbers stay here; only bands go out. */
export interface DepthCounts {
  coworkers: number;
  customCoworkers: number;
  schedulesOn: number;
  routines: number;
  workflows: number;
  customSkills: number;
  learnedSkills: number;
  mcpServers: number;
  connectors: number;
  knowledgeFiles: number;
  aisConnected: number;
  phoneLinked: boolean;
  emailOn: boolean;
  briefOn: boolean;
  remoteOn: boolean;
  paidAi: boolean;
  ownKey: boolean;
  startsWithPc: boolean;
  defaultMode: "quick" | "careful" | "free" | null;
  screenWidth: number;
  /** Finished tasks per local day, oldest first, today last (run-events.ts dailyCounts). */
  tasksByDay: Array<{ day: string; done: number; auto: number }>;
}

export interface InstallLink {
  src: string | null;
  medium: string | null;
  campaign: string | null;
  ref: string | null;
}

interface DepthState {
  v: 1;
  /** The local day this copy first ran with usage data (YYYY-MM-DD). */
  installDay: string | null;
  /** The last local day an app_active went out. */
  pictureDay: string | null;
  /** The last local day the window was opened. */
  openDay: string | null;
  /** Minutes in front, today and the day before. */
  day: string;
  activeMs: number;
  prevDay: string | null;
  prevActiveMs: number;
  sessions: number;
  prevSessions: number;
  /** The share code, made once. */
  shareCode: string;
  /** install_source went out (from the channel); a link may still add one more. */
  sourceSent: boolean;
  linkSeen: boolean;
}

export interface UsageDepthOptions {
  record: (name: string, fields?: Record<string, unknown>) => void;
  channel: InstallChannel;
  now?: () => Date;
}

function newShareCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

function daysBetween(fromDay: string, toDay: string): number {
  const from = new Date(`${fromDay}T12:00:00`);
  const to = new Date(`${toDay}T12:00:00`);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

function dayBefore(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() - 1);
  return localDay(date);
}

/** The tags of a sahkarmi:// link, cleaned; null when it is not the app's own open link. */
export function parseInstallLink(url: string): InstallLink | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "sahkarmi:") return null;
  const host = parsed.hostname || parsed.pathname.replace(/^\/+/, "").split(/[/?]/)[0];
  if (host !== "open") return null;
  const tag = (name: string) => cleanSlug(parsed.searchParams.get(name));
  return { src: tag("src"), medium: tag("medium"), campaign: tag("campaign"), ref: tag("ref") };
}

/** Days in a row with a finished task, ending today or yesterday. */
export function streakDays(tasksByDay: DepthCounts["tasksByDay"]): number {
  const days = [...tasksByDay].reverse();
  let start = 0;
  if (days[0] && days[0].done === 0) start = 1;
  let streak = 0;
  for (const entry of days.slice(start)) {
    if (entry.done === 0) break;
    streak += 1;
  }
  return streak;
}

export function screenBand(width: number): "small" | "medium" | "large" {
  if (!Number.isFinite(width) || width < 1366) return "small";
  return width < 1920 ? "medium" : "large";
}

export class UsageDepth {
  readonly #file: JsonFile<DepthState>;
  readonly #options: UsageDepthOptions;
  #state: DepthState | null = null;
  #focusedSince: number | null = null;
  #lastBlurAt: number | null = null;
  #saving: ReturnType<typeof setTimeout> | null = null;

  constructor(userDataPath: string, options: UsageDepthOptions) {
    this.#file = new JsonFile(join(userDataPath, "usage-depth.json"), { recoverCorrupt: true });
    this.#options = options;
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  #today(): string {
    return localDay(this.#now());
  }

  /** Call once per start, with the first day usage-count.json knows (null on a brand-new copy). */
  async initialize(firstDay: string | null): Promise<void> {
    const today = this.#today();
    const saved = (await this.#file.read(
      () => ({ v: 0 }) as unknown as DepthState,
      (value): value is DepthState => isRecord(value) && (value.v === 1 || value.v === 0),
    )) as DepthState | { v: 0 };
    const state: DepthState =
      saved.v === 1
        ? saved
        : {
            v: 1,
            installDay: firstDay && DAY.test(firstDay) ? firstDay : today,
            pictureDay: null,
            openDay: null,
            day: today,
            activeMs: 0,
            prevDay: null,
            prevActiveMs: 0,
            sessions: 0,
            prevSessions: 0,
            shareCode: newShareCode(),
            sourceSent: false,
            linkSeen: false,
          };
    if (!state.installDay || !DAY.test(state.installDay)) state.installDay = today;
    if (!state.shareCode) state.shareCode = newShareCode();
    this.#state = state;
    this.#rollDay();
    if (!state.sourceSent) {
      const channel = this.#options.channel;
      this.#options.record("install_source", {
        via: channel === "store" ? "store" : channel === "installer" ? "installer" : "unknown",
      });
      state.sourceSent = true;
    }
    await this.#flush();
  }

  /** The window came to the front. `by` says what brought the owner back, when known. */
  noteOpened(by: "self" | "notification" | "phone" | "schedule" = "self"): void {
    const state = this.#state;
    if (!state) return;
    const today = this.#today();
    if (state.openDay && state.openDay !== today) {
      const gap = daysBetween(state.openDay, today);
      if (gap >= CAME_BACK_AFTER_DAYS) {
        this.#options.record("came_back", { after_days: dayBand(gap), by });
      }
    }
    state.openDay = today;
    this.#saveSoon();
  }

  /** The window gained or lost focus: minutes in front and sessions are counted from this. */
  noteFocus(focused: boolean): void {
    const state = this.#state;
    if (!state) return;
    const now = this.#now().getTime();
    this.#rollDay();
    if (focused) {
      if (this.#focusedSince !== null) return;
      this.#focusedSince = now;
      if (this.#lastBlurAt === null || now - this.#lastBlurAt >= SESSION_GAP_MS) {
        state.sessions += 1;
      }
      return;
    }
    if (this.#focusedSince === null) return;
    state.activeMs += Math.max(0, now - this.#focusedSince);
    this.#focusedSince = null;
    this.#lastBlurAt = now;
    this.#saveSoon();
  }

  /** Minutes the window was in front today, counting the current stretch. */
  minutesToday(): number {
    const state = this.#state;
    if (!state) return 0;
    this.#rollDay();
    const live = this.#focusedSince === null ? 0 : this.#now().getTime() - this.#focusedSince;
    return Math.round((state.activeMs + live) / 60_000);
  }

  /** True when today's picture has not gone out yet (so the counting can be skipped otherwise). */
  pictureDue(): boolean {
    return Boolean(this.#state) && this.#state?.pictureDay !== this.#today();
  }

  /** Once per local day: the picture of how deep this copy is in use. Call often; it decides. */
  picture(counts: DepthCounts | (() => DepthCounts)): void {
    const state = this.#state;
    if (!state) return;
    const today = this.#today();
    this.#rollDay();
    if (state.pictureDay === today) return;
    let c: DepthCounts;
    try {
      c = typeof counts === "function" ? counts() : counts;
    } catch {
      return;
    }
    const yesterday = dayBefore(today);
    const yesterdayTasks = c.tasksByDay.find((entry) => entry.day === yesterday);
    this.#options.record("app_active", {
      days_since_install: dayBand(daysBetween(state.installDay ?? today, today)),
      install_week: isoWeek(new Date(`${state.installDay ?? today}T12:00:00`)),
      active_minutes: minuteBand(
        Math.round((state.prevDay === yesterday ? state.prevActiveMs : 0) / 60_000),
      ),
      sessions: countBand(state.prevDay === yesterday ? state.prevSessions : 0),
      coworkers: countBand(c.coworkers),
      custom_coworkers: countBand(c.customCoworkers),
      schedules_on: countBand(c.schedulesOn),
      routines: countBand(c.routines),
      workflows: countBand(c.workflows),
      custom_skills: countBand(c.customSkills),
      learned_skills: countBand(c.learnedSkills),
      mcp_servers: countBand(c.mcpServers),
      connectors: countBand(c.connectors),
      knowledge_files: countBand(c.knowledgeFiles),
      ais_connected: countBand(c.aisConnected),
      phone_linked: c.phoneLinked,
      email_on: c.emailOn,
      brief_on: c.briefOn,
      remote_on: c.remoteOn,
      paid_ai: c.paidAi,
      own_key: c.ownKey,
      starts_with_pc: c.startsWithPc,
      default_mode: c.defaultMode,
      screen: screenBand(c.screenWidth),
      streak_days: dayBand(streakDays(c.tasksByDay)),
      tasks_yesterday: countBand(yesterdayTasks?.done ?? 0),
      auto_tasks_yesterday: countBand(yesterdayTasks?.auto ?? 0),
    });
    state.pictureDay = today;
    this.#saveSoon();
  }

  /** The app's own link was opened. Only the tags are read; nothing else happens. */
  installLink(url: string): InstallLink | null {
    const link = parseInstallLink(url);
    const state = this.#state;
    if (!link || !state) return link;
    if (!state.linkSeen) {
      state.linkSeen = true;
      this.#options.record("install_source", { via: "link", ...link });
      this.#saveSoon();
    }
    return link;
  }

  /** The link the owner shares; its code is random and made once for this copy. */
  shareLink(): string {
    return `${SHARE_LINK_BASE}${this.#state?.shareCode ?? ""}`;
  }

  /** The app is closing normally. */
  async close(): Promise<void> {
    const state = this.#state;
    if (!state) return;
    this.noteFocus(false);
    this.#options.record("app_closed", {
      minutes: minuteBand(Math.round(state.activeMs / 60_000)),
    });
    await this.#flush();
  }

  /** A new local day: today's minutes become yesterday's. */
  #rollDay(): void {
    const state = this.#state;
    if (!state) return;
    const today = this.#today();
    if (state.day === today) return;
    // Close the open stretch on the old day so a long night does not count for tomorrow.
    if (this.#focusedSince !== null) {
      state.activeMs += Math.max(0, this.#now().getTime() - this.#focusedSince);
      this.#focusedSince = this.#now().getTime();
    }
    state.prevDay = state.day;
    state.prevActiveMs = state.activeMs;
    state.prevSessions = state.sessions;
    state.day = today;
    state.activeMs = 0;
    state.sessions = this.#focusedSince === null ? 0 : 1;
    this.#saveSoon();
  }

  #saveSoon(): void {
    if (this.#saving) return;
    this.#saving = setTimeout(() => {
      this.#saving = null;
      void this.#flush();
    }, 5_000);
    this.#saving.unref?.();
  }

  async #flush(): Promise<void> {
    if (this.#saving) clearTimeout(this.#saving);
    this.#saving = null;
    if (this.#state) await this.#file.write(this.#state).catch(() => undefined);
  }
}
