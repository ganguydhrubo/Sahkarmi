// The website's small notes file (sahkarmi.site/app/notes.json): questions to ask the owner,
// the Pro offer and a line for Home. The app is frozen after a release; this file is not, so the
// owner can change the questions, the offer and its words without an update.
//
// Strict by design: the file is text and choices only, in a fixed shape, at most 32 KB. If it is
// missing or anything in it is wrong, the app shows nothing. What goes back out is a choice
// number or an id (usage-events.ts), never the text; the waiting-list email goes to its own relay
// action and never through usage events.
import { join } from "node:path";
import type { SiteNotesView } from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";
import { USAGE_RELAY_URL } from "./usage-ping";
import { SIGNAL_LANGUAGES, SIGNAL_SCREENS } from "./usage-signals";

export const SITE_NOTES_URL = "https://sahkarmi.site/app/notes.json";
export const SITE_NOTES_MAX_BYTES = 32 * 1024;
/** How often the file is read again while the app runs. */
export const SITE_NOTES_REFRESH_MS = 24 * 60 * 60_000;
/** At most this many questions on screen at once. */
export const MAX_QUESTIONS_SHOWN = 3;
const MAX_TEXT = 200;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const QUESTION_ID = /^q([1-9]|[12]\d|30)$/;
const NOTE_ID = /^n([1-9]|[12]\d|30)$/;
const BUTTON_ID = /^b[1-9]$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const LANGS = new Set<string>(SIGNAL_LANGUAGES);
const SCREENS = new Set<string>(SIGNAL_SCREENS);

/** One text in up to 17 languages; English is always there. */
export type LangMap = { en: string } & Partial<Record<string, string>>;

export interface SiteQuestion {
  id: string;
  afterTasks: number;
  afterDays: number;
  screen: string | null;
  /** Shown together with that question. */
  withId: string | null;
  once: boolean;
  text: LangMap;
  choices: LangMap[];
}

export interface SiteProButton {
  id: string;
  text: LangMap;
  link: string;
}

export interface SitePro {
  on: boolean;
  title: LangMap;
  lines: LangMap[];
  features: LangMap[];
  prices: LangMap[];
  buttons: SiteProButton[];
  waitlist: boolean;
}

export interface SiteNote {
  id: string;
  text: LangMap;
  link: string | null;
  from: string | null;
  until: string | null;
}

export interface SiteNotes {
  v: 1;
  questions: SiteQuestion[];
  pro: SitePro | null;
  notes: SiteNote[];
}

export type { SiteNotesView } from "../shared/ipc";

function langMap(value: unknown): LangMap | null {
  if (!isRecord(value)) return null;
  const en = value.en;
  if (typeof en !== "string" || !en.trim() || en.length > MAX_TEXT) return null;
  const out: LangMap = { en: en.trim() };
  for (const [code, text] of Object.entries(value)) {
    if (!LANGS.has(code)) return null;
    if (typeof text !== "string" || text.length > MAX_TEXT) return null;
    if (text.trim()) out[code] = text.trim();
  }
  return out;
}

function langMaps(value: unknown, max: number, min = 0): LangMap[] | null {
  if (value === undefined) return min === 0 ? [] : null;
  if (!Array.isArray(value) || value.length > max || value.length < min) return null;
  const out: LangMap[] = [];
  for (const entry of value) {
    const map = langMap(entry);
    if (!map) return null;
    out.push(map);
  }
  return out;
}

function httpsLink(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.length > 300) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function count(value: unknown, max: number): number | null {
  if (value === undefined) return 0;
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max
    ? value
    : null;
}

function day(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  return typeof value === "string" && DAY.test(value) ? value : undefined;
}

/** The file as the app may use it, or null when anything in it is not as expected. */
export function parseSiteNotes(text: string): SiteNotes | null {
  if (Buffer.byteLength(text, "utf8") > SITE_NOTES_MAX_BYTES) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== 1) return null;
  for (const key of Object.keys(parsed)) {
    if (!["v", "questions", "pro", "notes"].includes(key)) return null;
  }

  const questions: SiteQuestion[] = [];
  const rawQuestions = parsed.questions ?? [];
  if (!Array.isArray(rawQuestions) || rawQuestions.length > 30) return null;
  const ids = new Set<string>();
  for (const raw of rawQuestions) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !QUESTION_ID.test(raw.id)) return null;
    if (ids.has(raw.id)) return null;
    ids.add(raw.id);
    const afterTasks = count(raw.after_tasks, 10_000);
    const afterDays = count(raw.after_days, 3_650);
    const text = langMap(raw.text);
    const choices = langMaps(raw.choices, 8, 2);
    if (afterTasks === null || afterDays === null || !text || !choices) return null;
    if (raw.screen !== undefined && raw.screen !== null) {
      if (typeof raw.screen !== "string" || !SCREENS.has(raw.screen)) return null;
    }
    if (raw.with !== undefined && raw.with !== null) {
      if (typeof raw.with !== "string" || !QUESTION_ID.test(raw.with)) return null;
    }
    if (raw.once !== undefined && typeof raw.once !== "boolean") return null;
    questions.push({
      id: raw.id,
      afterTasks,
      afterDays,
      screen: typeof raw.screen === "string" ? raw.screen : null,
      withId: typeof raw.with === "string" ? raw.with : null,
      once: raw.once !== false,
      text,
      choices,
    });
  }
  for (const question of questions) {
    if (question.withId && (question.withId === question.id || !ids.has(question.withId))) {
      return null;
    }
  }

  let pro: SitePro | null = null;
  if (parsed.pro !== undefined && parsed.pro !== null) {
    const raw = parsed.pro;
    if (!isRecord(raw) || typeof raw.on !== "boolean") return null;
    const title = langMap(raw.title);
    const lines = langMaps(raw.lines, 6);
    const features = langMaps(raw.features, 8);
    const prices = langMaps(raw.prices, 6);
    if (!title || !lines || !features || !prices) return null;
    const buttons: SiteProButton[] = [];
    const rawButtons = raw.buttons ?? [];
    if (!Array.isArray(rawButtons) || rawButtons.length > 3) return null;
    for (const button of rawButtons) {
      if (!isRecord(button) || typeof button.id !== "string" || !BUTTON_ID.test(button.id)) {
        return null;
      }
      const text = langMap(button.text);
      const link = httpsLink(button.link);
      if (!text || !link) return null;
      buttons.push({ id: button.id, text, link });
    }
    if (raw.waitlist !== undefined && typeof raw.waitlist !== "boolean") return null;
    pro = { on: raw.on, title, lines, features, prices, buttons, waitlist: raw.waitlist === true };
  }

  const notes: SiteNote[] = [];
  const rawNotes = parsed.notes ?? [];
  if (!Array.isArray(rawNotes) || rawNotes.length > 30) return null;
  for (const raw of rawNotes) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !NOTE_ID.test(raw.id)) return null;
    const text = langMap(raw.text);
    const link = httpsLink(raw.link);
    const from = day(raw.from);
    const until = day(raw.until);
    if (!text || link === undefined || from === undefined || until === undefined) return null;
    notes.push({ id: raw.id, text, link, from, until });
  }
  return { v: 1, questions, pro, notes };
}

/** The text in the app's language, else English. */
export function pickText(map: LangMap, language: string): string {
  return map[language] ?? map.en;
}

interface CacheFile {
  v: 1;
  fetchedAt: string | null;
  text: string | null;
}

interface StateFile {
  v: 1;
  answered: Record<string, number>;
  skipped: string[];
  hiddenNotes: string[];
  seenNotes: string[];
}

export interface SiteNotesOptions {
  /** Where the file is (a test copy or a dev override may name another address). */
  url?: string;
  relayUrl?: string;
  fetch?: typeof fetch;
  now?: () => Date;
  version: string;
  language: () => string;
  /** Finished tasks ever (run-events.ts finishedCount). */
  finishedTasks: () => number;
  /** The local day the app was first used (YYYY-MM-DD), for "after N days". */
  installDay: () => string | null;
  /** Usage events (choice numbers and ids only). */
  record: (name: string, fields?: Record<string, unknown>) => void;
}

export class SiteNotesService {
  readonly #cache: JsonFile<CacheFile>;
  readonly #stateFile: JsonFile<StateFile>;
  readonly #options: SiteNotesOptions;
  #notes: SiteNotes | null = null;
  #state: StateFile = { v: 1, answered: {}, skipped: [], hiddenNotes: [], seenNotes: [] };
  #fetchedAt: number | null = null;

  constructor(userDataPath: string, options: SiteNotesOptions) {
    this.#cache = new JsonFile(join(userDataPath, "site-notes.json"), { recoverCorrupt: true });
    this.#stateFile = new JsonFile(join(userDataPath, "site-notes-state.json"), {
      recoverCorrupt: true,
    });
    this.#options = options;
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  /** Loads the last good copy and what the owner already answered. Call once per start. */
  async initialize(): Promise<void> {
    const cached = await this.#cache.read(
      () => ({ v: 1, fetchedAt: null, text: null }) as CacheFile,
      (value): value is CacheFile => isRecord(value) && value.v === 1,
    );
    if (typeof cached.text === "string") this.#notes = parseSiteNotes(cached.text);
    if (typeof cached.fetchedAt === "string") {
      const at = Date.parse(cached.fetchedAt);
      this.#fetchedAt = Number.isFinite(at) ? at : null;
    }
    const state = await this.#stateFile.read(
      () => this.#state,
      (value): value is StateFile => isRecord(value) && value.v === 1,
    );
    this.#state = {
      v: 1,
      answered: isRecord(state.answered)
        ? Object.fromEntries(
            Object.entries(state.answered).filter(
              (entry): entry is [string, number] =>
                QUESTION_ID.test(entry[0]) && typeof entry[1] === "number",
            ),
          )
        : {},
      skipped: Array.isArray(state.skipped)
        ? state.skipped.filter((id) => QUESTION_ID.test(String(id)))
        : [],
      hiddenNotes: Array.isArray(state.hiddenNotes)
        ? state.hiddenNotes.filter((id) => NOTE_ID.test(String(id)))
        : [],
      seenNotes: Array.isArray(state.seenNotes)
        ? state.seenNotes.filter((id) => NOTE_ID.test(String(id)))
        : [],
    };
  }

  /** True when the file was never read, or not today. */
  refreshDue(): boolean {
    return (
      this.#fetchedAt === null || this.#now().getTime() - this.#fetchedAt >= SITE_NOTES_REFRESH_MS
    );
  }

  /**
   * Reads the file from the website. A file that is gone (404) or wrong clears what is shown;
   * a network fault keeps the last good copy.
   */
  async refresh(): Promise<"updated" | "cleared" | "kept"> {
    const send = this.#options.fetch ?? fetch;
    let response: Response;
    try {
      response = await send(this.#options.url ?? SITE_NOTES_URL, {
        signal: AbortSignal.timeout(10_000),
        headers: { accept: "application/json" },
      });
    } catch {
      return "kept";
    }
    this.#fetchedAt = this.#now().getTime();
    if (!response.ok) {
      if (response.status >= 500) return "kept";
      await this.#store(null);
      return "cleared";
    }
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > SITE_NOTES_MAX_BYTES) {
      void response.body?.cancel().catch(() => undefined);
      await this.#store(null);
      return "cleared";
    }
    const text = await response.text().catch(() => "");
    const parsed = parseSiteNotes(text);
    await this.#store(parsed ? text : null);
    return parsed ? "updated" : "cleared";
  }

  async #store(text: string | null): Promise<void> {
    this.#notes = text === null ? null : parseSiteNotes(text);
    await this.#cache
      .write({ v: 1, fetchedAt: this.#now().toISOString(), text })
      .catch(() => undefined);
  }

  /** The whole parsed file (tests and diagnostics). */
  notes(): SiteNotes | null {
    return this.#notes;
  }

  #daysSinceInstall(): number {
    const first = this.#options.installDay();
    if (!first || !DAY.test(first)) return 0;
    const from = new Date(`${first}T12:00:00`).getTime();
    return Math.max(0, Math.floor((this.#now().getTime() - from) / 86_400_000));
  }

  /** What to show now, in the app's language. `screen` is the open screen, when known. */
  view(screen: string | null = null): SiteNotesView {
    const notes = this.#notes;
    const language = this.#options.language();
    if (!notes) return { questions: [], pro: null, notes: [] };
    const done = (id: string) => id in this.#state.answered || this.#state.skipped.includes(id);
    const tasks = this.#options.finishedTasks();
    const days = this.#daysSinceInstall();
    const due = notes.questions.filter(
      (question) =>
        !done(question.id) &&
        !question.withId &&
        tasks >= question.afterTasks &&
        days >= question.afterDays &&
        (question.screen === null || question.screen === screen),
    );
    const dueIds = new Set(due.map((question) => question.id));
    const together = notes.questions.filter(
      (question) => !done(question.id) && question.withId !== null && dueIds.has(question.withId),
    );
    const questions = [...due, ...together].slice(0, MAX_QUESTIONS_SHOWN).map((question) => ({
      id: question.id,
      text: pickText(question.text, language),
      choices: question.choices.map((choice) => pickText(choice, language)),
    }));
    const today = this.#now().toISOString().slice(0, 10);
    const activeNotes = notes.notes
      .filter(
        (note) =>
          !this.#state.hiddenNotes.includes(note.id) &&
          (!note.from || note.from <= today) &&
          (!note.until || note.until >= today),
      )
      .slice(0, 1)
      .map((note) => ({ id: note.id, text: pickText(note.text, language), link: note.link }));
    const pro =
      notes.pro?.on === true
        ? {
            title: pickText(notes.pro.title, language),
            lines: notes.pro.lines.map((line) => pickText(line, language)),
            features: notes.pro.features.map((line) => pickText(line, language)),
            prices: notes.pro.prices.map((line) => pickText(line, language)),
            buttons: notes.pro.buttons.map((button) => ({
              id: button.id,
              text: pickText(button.text, language),
              link: button.link,
            })),
            waitlist: notes.pro.waitlist,
          }
        : null;
    return { questions, pro, notes: activeNotes };
  }

  /** The owner picked a choice: only its number goes out. */
  async answer(id: string, choice: number): Promise<void> {
    const question = this.#notes?.questions.find((entry) => entry.id === id);
    if (!question || !Number.isInteger(choice) || choice < 0 || choice >= question.choices.length) {
      return;
    }
    this.#state.answered[id] = choice;
    await this.#saveState();
    this.#options.record("question_answered", { id, choice });
  }

  async skip(id: string): Promise<void> {
    if (!this.#notes?.questions.some((entry) => entry.id === id)) return;
    if (!this.#state.skipped.includes(id)) this.#state.skipped.push(id);
    await this.#saveState();
    this.#options.record("question_skipped", { id });
  }

  async note(id: string, state: "seen" | "clicked" | "hidden"): Promise<void> {
    if (!this.#notes?.notes.some((entry) => entry.id === id)) return;
    if (state === "seen") {
      if (this.#state.seenNotes.includes(id)) return;
      this.#state.seenNotes.push(id);
      this.#options.record("note_seen", { id });
    } else if (state === "clicked") {
      this.#options.record("note_clicked", { id });
    } else if (!this.#state.hiddenNotes.includes(id)) {
      this.#state.hiddenNotes.push(id);
    }
    await this.#saveState();
  }

  /** Interest in Pro: where it came from, a vote, a price band or a button, as ids only. */
  pro(kind: "interest" | "vote" | "price" | "button", value: string | number): void {
    if (!this.#notes?.pro?.on) return;
    if (kind === "interest") {
      if (["settings", "limit", "feature", "note"].includes(String(value))) {
        this.#options.record("pro_interest", { from: value });
      }
      return;
    }
    if (kind === "button") {
      if (this.#notes.pro.buttons.some((button) => button.id === value)) {
        this.#options.record("pro_button", { id: value });
      }
      return;
    }
    const list = kind === "vote" ? this.#notes.pro.features : this.#notes.pro.prices;
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < list.length) {
      this.#options.record(kind === "vote" ? "pro_vote" : "pro_price", { choice: value });
    }
  }

  /**
   * The waiting list: the email goes to the relay's own action (a private sheet) and nowhere
   * else. Usage data only learns that someone joined.
   */
  async waitlist(email: unknown): Promise<{ ok: boolean; error?: string }> {
    const address = typeof email === "string" ? email.trim() : "";
    if (!EMAIL.test(address)) return { ok: false, error: "bad-email" };
    const send = this.#options.fetch ?? fetch;
    try {
      const response = await send(this.#options.relayUrl ?? USAGE_RELAY_URL, {
        method: "POST",
        headers: { "content-type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          v: 1,
          event: "waitlist",
          email: address,
          language: this.#options.language(),
          version: this.#options.version,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await response.json().catch(() => null)) as { ok?: unknown } | null;
      if (!response.ok || body?.ok !== true) return { ok: false, error: "relay" };
    } catch {
      return { ok: false, error: "network" };
    }
    this.#options.record("waitlist_joined");
    return { ok: true };
  }

  async #saveState(): Promise<void> {
    await this.#stateFile.write(this.#state).catch(() => undefined);
  }
}
