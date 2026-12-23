/**
 * Next-step offers (Part F1): the app brings a feature to the owner at the moment it would help,
 * as one quiet line with one action and "Not now". Rules run on this computer from what the app
 * already knows; nothing is sent anywhere (only the counts of Part E).
 *
 * Quiet rules: one offer at a time; at most one per task and three a day; never during Live,
 * typing, an approval or an error; "Not now" silences that offer for 14 days, a second "Not now"
 * for good; an accepted offer never comes back; Settings › General can switch them all off.
 */
export type OfferId =
  | "schedule-repeat"
  | "workflow-team"
  | "office-busy"
  | "library-file"
  | "board-results"
  | "phone-away"
  | "skill-repeat"
  // 0.43 (A19 point 7): every feature is offered at the moment it helps.
  | "chat-long"
  | "team-ai"
  | "rule-guard"
  | "money-leaks"
  | "mail-connect"
  | "goal-big"
  | "dashboard"
  | "dive-voice"
  | "checkin"
  | "share-coworker"
  | "value-page"
  | "performance";

export interface RequestNote {
  key: string;
  long: boolean;
  at: number;
  /** A big job by its length, and one about mail. Only the fact is kept, not the words. */
  big?: boolean;
  mail?: boolean;
}

/** What the app knows right now. Counts and short keys only; no message text is kept. */
export interface NextStepSignals {
  now: number;
  /** Keys of the owner's requests (first words, lower case) with when they were sent. */
  requests: RequestNote[];
  /** Tasks finished well since the app was first used here. */
  finished?: number;
  /** When the owner said no to an approval, and when an AI was changed because of a limit. */
  refused?: number[];
  switched?: number[];
  /** Places opened at least once. */
  opened?: Record<string, number>;
  /** Messages in this chat. */
  chatLength?: number;
  coworkers?: number;
  /** Team runs (a lead giving parts to others) seen this week. */
  teamRuns: number;
  /** Coworkers working right now. */
  working: number;
  /** File names attached by the owner, with when. */
  attachments: { name: string; at: number }[];
  /** Results finished and not opened yet. */
  waitingResults: number;
  boardOpened: boolean;
  officeOpened: boolean;
  /** A task has been running for a while with the window in the background. */
  longTaskAway: boolean;
  phonePaired: boolean;
  /** Never offer while any of these is true. */
  live: boolean;
  typing: boolean;
  approvalWaiting: boolean;
  errorShown: boolean;
  /** The task the offer would sit under; one offer per task at most. */
  taskId: string | null;
}

export interface OfferMemory {
  /** Per offer: silenced until (ms), how many "Not now", accepted. */
  offers: Partial<Record<OfferId, { until?: number; dismissed?: number; accepted?: boolean }>>;
  /** The same for "you usually do this next", by job. */
  usual?: Record<string, { until?: number; dismissed?: number }>;
  /** Offers shown today: the day (yyyy-mm-dd) and the count. */
  day: string;
  shownToday: number;
  /** Tasks that already had an offer. */
  tasks: string[];
}

export const MAX_A_DAY = 3;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
export const SILENCE_MS = 14 * DAY_MS;

export function emptyMemory(): OfferMemory {
  return { offers: {}, day: "", shownToday: 0, tasks: [] };
}

function dayOf(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** An address, or the word for mail in the app's languages. */
const MAIL =
  /[^\s@]+@[^\s@]+\.[a-z]{2,}|\be-?mails?\b|\bgmail\b|\boutlook\b|ईमेल|ই-?মেইল|ইমেল|بريد|correo|courriel|דוא"?ל|メール|이메일|почт|письм|邮件/iu;
const TABLE_FILE = /\.(xlsx?|xlsm|csv|tsv|ods)$/i;
const PAPER_FILE = /\.(xlsx?|xlsm|csv|tsv|ods|pdf)$/i;

/** The first words of a request, so the same kind of request is recognised without keeping it. */
export function requestKey(text: string): Omit<RequestNote, "at"> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  return {
    ...{ key: words.slice(0, 5).join(" "), long: words.length >= 12 },
    ...(words.length >= 60 ? { big: true } : {}),
    ...(MAIL.test(text) ? { mail: true } : {}),
  };
}

/** Each rule: whether its signal is real now. In order of how much it helps. */
const RULES: [OfferId, (s: NextStepSignals) => boolean][] = [
  [
    "schedule-repeat",
    (s) => {
      const week = s.requests.filter((request) => s.now - request.at < WEEK_MS && request.key);
      const counts = new Map<string, number>();
      for (const request of week) counts.set(request.key, (counts.get(request.key) ?? 0) + 1);
      return [...counts.values()].some((count) => count >= 3);
    },
  ],
  ["workflow-team", (s) => s.teamRuns >= 2],
  ["office-busy", (s) => s.working >= 3 && !s.officeOpened],
  [
    "library-file",
    (s) => {
      const seen = new Set<string>();
      return s.attachments.some((file) => {
        const name = file.name.toLowerCase();
        if (seen.has(name)) return true;
        seen.add(name);
        return false;
      });
    },
  ],
  ["board-results", (s) => s.waitingResults >= 3 && !s.boardOpened],
  ["phone-away", (s) => s.longTaskAway && !s.phonePaired],
  [
    "skill-repeat",
    (s) => {
      const long = s.requests.filter((request) => request.long && s.now - request.at < 2 * DAY_MS);
      return new Set(long.map((request) => request.key)).size < long.length;
    },
  ],
  ["chat-long", (s) => (s.chatLength ?? 0) >= 150],
  ["team-ai", (s) => lately(s, s.switched) >= 2 && (s.coworkers ?? 0) >= 2],
  ["rule-guard", (s) => lately(s, s.refused) >= 3 && !s.opened?.routines],
  [
    "money-leaks",
    (s) => !s.opened?.money && filesOf(s, PAPER_FILE) >= 3 && filesOf(s, TABLE_FILE) >= 1,
  ],
  ["goal-big", (s) => s.requests.some((one) => one.big && s.now - one.at < DAY_MS)],
  ["dashboard", (s) => filesOf(s, TABLE_FILE) >= 2],
  ["mail-connect", (s) => s.requests.filter((one) => one.mail).length >= 3],
  ["dive-voice", (s) => s.requests.filter((one) => one.long).length >= 6 && !s.opened?.live],
  ["checkin", (s) => (s.finished ?? 0) >= 10],
  ["share-coworker", (s) => (s.finished ?? 0) >= 25],
  ["value-page", (s) => (s.finished ?? 0) >= 40 && !s.opened?.money],
  [
    "performance",
    (s) => (s.finished ?? 0) >= 30 && (s.coworkers ?? 0) >= 3 && !s.opened?.performance,
  ],
];

const lately = (s: NextStepSignals, times: number[] = []) =>
  times.filter((at) => s.now - at < WEEK_MS).length;
const filesOf = (s: NextStepSignals, kind: RegExp) =>
  new Set(s.attachments.map((file) => file.name.toLowerCase()).filter((name) => kind.test(name)))
    .size;

function quiet(s: NextStepSignals, memory: OfferMemory): boolean {
  if (s.live || s.typing || s.approvalWaiting || s.errorShown) return true;
  if (memory.day === dayOf(s.now) && memory.shownToday >= MAX_A_DAY) return true;
  return Boolean(s.taskId && memory.tasks.includes(s.taskId));
}

const USUAL_SILENCE_MS = 30 * DAY_MS;

/** May "you usually do this next" show for this job? Closed twice: not for 30 days. */
export function mayOfferUsual(s: NextStepSignals, memory: OfferMemory, key: string): boolean {
  return !quiet(s, memory) && (memory.usual?.[key]?.until ?? 0) <= s.now;
}

/** A yes keeps it coming; the second "Not now" in a row silences it for 30 days. */
export function noteUsualAnswer(
  memory: OfferMemory,
  key: string,
  answer: "accepted" | "not-now",
  now: number,
): OfferMemory {
  const { [key]: state, ...others } = memory.usual ?? {};
  if (answer === "accepted") return { ...memory, usual: others };
  const dismissed = (state?.dismissed ?? 0) + 1;
  const next = dismissed >= 2 ? { until: now + USUAL_SILENCE_MS } : { dismissed };
  const kept = Object.entries(others).slice(-40);
  return { ...memory, usual: { ...Object.fromEntries(kept), [key]: next } };
}

/** The one offer to show now, or none. Pure: the caller records what was shown. */
export function chooseOffer(
  s: NextStepSignals,
  memory: OfferMemory,
  /** False for an offer whose feature is switched off here. */
  possible: (id: OfferId) => boolean = () => true,
): OfferId | null {
  if (quiet(s, memory)) return null;
  for (const [id, fires] of RULES) {
    const state = memory.offers[id];
    if (state?.accepted || (state?.dismissed ?? 0) >= 2) continue;
    if (state?.until && state.until > s.now) continue;
    if (fires(s) && possible(id)) return id;
  }
  return null;
}

export function noteShown(memory: OfferMemory, taskId: string | null, now: number): OfferMemory {
  const today = dayOf(now);
  return {
    ...memory,
    day: today,
    shownToday: (memory.day === today ? memory.shownToday : 0) + 1,
    tasks: taskId ? [...memory.tasks, taskId].slice(-50) : memory.tasks,
  };
}

export function noteAnswer(
  memory: OfferMemory,
  id: OfferId,
  answer: "accepted" | "not-now",
  now: number,
): OfferMemory {
  const state = memory.offers[id] ?? {};
  const next =
    answer === "accepted"
      ? { ...state, accepted: true }
      : { ...state, dismissed: (state.dismissed ?? 0) + 1, until: now + SILENCE_MS };
  return { ...memory, offers: { ...memory.offers, [id]: next } };
}

const MEMORY_KEY = "sahkarmi:next-steps";

export function readMemory(): OfferMemory {
  try {
    const value = JSON.parse(window.localStorage.getItem(MEMORY_KEY) ?? "null");
    return value && typeof value === "object" ? { ...emptyMemory(), ...value } : emptyMemory();
  } catch {
    return emptyMemory();
  }
}

export function writeMemory(memory: OfferMemory): void {
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Not kept: an offer may come back sooner, never more often than the daily limit.
  }
}

/**
 * What the app noticed lately (kept on this computer, short keys only): the owner's requests,
 * team runs, places opened, results finished since the Board was last opened.
 */
interface SignalLog {
  requests: RequestNote[];
  finished?: number;
  refused?: number[];
  switched?: number[];
  teamRuns: number[];
  /** Places opened (any view, "live" for a Call), with when; "board" and "office" feed rules. */
  opened: Record<string, number>;
  finishedSinceBoard: number;
}

const LOG_KEY = "sahkarmi:next-steps-log";

function readLog(): SignalLog {
  try {
    const value = JSON.parse(window.localStorage.getItem(LOG_KEY) ?? "null");
    if (value && typeof value === "object") {
      return { requests: [], teamRuns: [], opened: {}, finishedSinceBoard: 0, ...value };
    }
  } catch {
    // Start fresh.
  }
  return { requests: [], teamRuns: [], opened: {}, finishedSinceBoard: 0 };
}

function writeLog(log: SignalLog): void {
  const weekAgo = Date.now() - WEEK_MS;
  const kept = {
    ...log,
    requests: log.requests.filter((request) => request.at > weekAgo).slice(-60),
    teamRuns: log.teamRuns.filter((at) => at > weekAgo).slice(-20),
  };
  try {
    window.localStorage.setItem(LOG_KEY, JSON.stringify(kept));
  } catch {
    // Not kept: offers simply come later.
  }
}

export function noteRequest(text: string, now = Date.now()): void {
  const note = requestKey(text);
  if (!note.key) return;
  const log = readLog();
  writeLog({ ...log, requests: [...log.requests, { ...note, at: now }] });
}

/** The owner said no to an approval, or an AI was changed because of its limit. */
export function noteTimes(what: "refused" | "switched", now = Date.now()): void {
  const log = readLog();
  writeLog({ ...log, [what]: [...(log[what] ?? []), now].slice(-20) });
}

export function noteTeamRun(now = Date.now()): void {
  const log = readLog();
  writeLog({ ...log, teamRuns: [...log.teamRuns, now] });
}

export function noteOpened(place: string, now = Date.now()): void {
  const log = readLog();
  writeLog({
    ...log,
    opened: { ...log.opened, [place]: now },
    finishedSinceBoard: place === "board" ? 0 : log.finishedSinceBoard,
  });
}

export function noteFinished(): void {
  const log = readLog();
  writeLog({
    ...log,
    finishedSinceBoard: log.finishedSinceBoard + 1,
    finished: (log.finished ?? 0) + 1,
  });
}

/** The signals from the log plus what the window knows right now. */
export function currentSignals(
  now: Omit<
    NextStepSignals,
    "requests" | "teamRuns" | "waitingResults" | "boardOpened" | "officeOpened"
  >,
): NextStepSignals {
  const log = readLog();
  return {
    ...now,
    requests: log.requests,
    ...{ finished: log.finished ?? 0, refused: log.refused ?? [], switched: log.switched ?? [] },
    opened: log.opened,
    teamRuns: log.teamRuns.filter((at) => now.now - at < WEEK_MS).length,
    waitingResults: log.finishedSinceBoard,
    boardOpened: Boolean(log.opened.board),
    officeOpened: Boolean(log.opened.office),
  };
}

/** The eight abilities "Try this" and "You use 3 of 8" count (Part F6). */
export const ABILITIES = [
  "schedules",
  "routines",
  "workflows",
  "orchestrator",
  "board",
  "office",
  "knowledge",
  "live",
] as const;
export type Ability = (typeof ABILITIES)[number];

/** Abilities used so far, and this week's one to try (none when all are used or it was closed). */
export function tryThis(now = Date.now()): { used: number; next: Ability | null } {
  const opened = readLog().opened;
  const unused = ABILITIES.filter((ability) => !opened[ability]);
  const week = Math.floor(now / WEEK_MS);
  let closedWeek = -1;
  try {
    closedWeek = Number(window.localStorage.getItem(TRY_CLOSED_KEY) ?? -1);
  } catch {
    // Shown again.
  }
  const next = unused.length && closedWeek !== week ? (unused[week % unused.length] ?? null) : null;
  return { used: ABILITIES.length - unused.length, next };
}

const TRY_CLOSED_KEY = "sahkarmi:try-this-closed-week";

export function closeTryThis(now = Date.now()): void {
  try {
    window.localStorage.setItem(TRY_CLOSED_KEY, String(Math.floor(now / WEEK_MS)));
  } catch {
    // It comes back sooner.
  }
}
