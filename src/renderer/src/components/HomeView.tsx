import {
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  lazy,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
} from "solid-js";
import type {
  AgentProviderStatus,
  ApprovalRequest,
  DraftAttachment,
  HomeUnderstanding,
  QueueSnapshot,
  ScheduledTask,
} from "../../../shared/ipc";
import type { ReadyJob } from "../../../shared/ready-jobs";
import { looksBig } from "../big-job";
import type { BotProfile } from "../data";
import { previewLine } from "../empty-coworkers";
import { errorText } from "../failure-note";
import { featureOn } from "../features";
import type { HeadsUpKind } from "../heads-up";
import { notePick, preferredPick } from "../home-picks";
import { type MessageKey, t } from "../i18n";
import { clearMilestone, type Milestone, pendingMilestone, workingSince } from "../milestones";
import type { MoneyTab } from "./MoneyView";

const MILESTONE_TEXT: Record<Milestone, MessageKey> = {
  "first-job": "milestoneFirstJob",
  "hundred-jobs": "milestoneHundred",
  "first-routine": "milestoneFirstRoutine",
};

const sinceText = () =>
  new Intl.DateTimeFormat(language(), { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(workingSince()),
  );

import { firstJobDone, markFirstJobDone } from "../first-job";
import { homeReader, language, setTrade, trade } from "../preferences";
import { TRADES, type TradeId, tradeName } from "../trade-names";
import {
  type JobRole,
  noteStarterUsed,
  powerJobs,
  type StarterJob,
  starterJobs,
  starterUseCounts,
} from "../trades";
import { noteUsageEvent } from "../usage-count";
import { AgentAvatar } from "./AgentAvatar";
import { HeadsUp } from "./HeadsUp";
import { HomeBoardSummary } from "./HomeBoardSummary";
import { ShareLine, SiteNotesCard } from "./SiteNotesCard";
import { TodayShelf } from "./TodayShelf";

const MorningThree = lazy(() =>
  import("./MorningThree").then((module) => ({ default: module.MorningThree })),
);

/** The count beside "Show ready jobs"; the list itself loads when it opens (a test compares). */
export const READY_JOB_COUNT = 24;

const FIRST_TASK_SHOWN_KEY = "sahkarmi:first-task-shown";

/** Words that point to a kind of work, in English, Hindi and Bengali. */
const ROLE_WORDS: Record<JobRole, RegExp> = {
  accounts:
    /gst|bill|invoice|payment|tds|tax|ledger|account|fee|rent|बिल|भुगतान|बकाया|फ़ीस|टैक्स|হিসাব|বিল|বকেয়া|ফি|ট্যাক্স/i,
  content:
    /post|caption|instagram|facebook|poster|write|letter|email|notice|circular|पोस्ट|लिख|पत्र|सूचना|পোস্ট|লিখ|চিঠি|নোটিস/i,
  sales: /lead|quotation|quote|buyer|follow.?up|order|ग्राहक|कोटेशन|ख़रीदार|ক্রেতা|কোটেশন|লিড/i,
  support: /reply|customer|complaint|patient|parent|enquir|जवाब|शिकायत|मरीज़|উত্তর|অভিযোগ|রোগী/i,
  research: /compare|find|research|summar|rate|supplier|तुलना|खोज|सार|তুলনা|খুঁজ|সারাংশ/i,
  ops: /plan|list|stock|timetable|schedule|sheet|excel|योजना|सूची|स्टॉक|পরিকল্পনা|তালিকা|স্টক|রুটিন/i,
};

/** How a coworker's role reads for each kind of work ("Team · Accounts", "Sales & outreach"). */
const ROLE_NAMES: Record<JobRole, RegExp> = {
  accounts: /account|financ|gst|tax|book.?keep|हिसाब|लेखा|হিসাব/i,
  content: /content|market|writ|social|copy|publish|कंटेंट|লেখা/i,
  sales: /sales|outreach|business dev|सेल्स|বিক্রি/i,
  support: /support|service|customer|help.?desk|सपोर्ट/i,
  research: /research|analy|रिसर्च|গবেষণা/i,
  ops: /\bops\b|operation|admin|office/i,
};
/** The coworker that shares out work: a CEO, a team lead, an orchestrator. */
const LEAD_ROLE = /\blead\b|ceo|chief|orchestrat|manager/i;

/** The app language in English ("Bengali"), for the AI that reads the job. */
function languageInEnglish(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** The owner must stop typing this long before the AI reads the words. */
const READ_AFTER_MS = 1_000;
/** Shorter words say too little to be worth a read. */
const READ_MIN_LETTERS = 12;
/** A few more letters on words already read (an answer to a question) are not read again. */
const REREAD_MIN_NEW_LETTERS = 8;

function roleFor(text: string): JobRole | null {
  let best: JobRole | null = null;
  let bestAt = Number.POSITIVE_INFINITY;
  for (const role of Object.keys(ROLE_WORDS) as JobRole[]) {
    const at = text.search(ROLE_WORDS[role]);
    if (at !== -1 && at < bestAt) {
      best = role;
      bestAt = at;
    }
  }
  return best;
}

/**
 * Home: one box for "what do you want done today?", a big microphone, and ready starter jobs
 * for the owner's trade. Sahkarmi suggests who should do the job and says why; the owner can
 * change it. Nothing is sent until Start is pressed.
 */
const JOBS_CHOICE_KEY = "sahkarmi:home-jobs";
function storedJobsChoice(): boolean | null {
  try {
    const saved = window.localStorage.getItem(JOBS_CHOICE_KEY);
    return saved === "open" ? true : saved === "closed" ? false : null;
  } catch {
    return null;
  }
}

/** Recent work reads the Board's cards; it loads with Home on its own, off the first script. */
// Not needed for the first paint: each loads right after it, in its own place.
const SponsoredPlace = lazy(() =>
  import("./SponsoredPlace").then((module) => ({ default: module.SponsoredPlace })),
);
const LearnedWeek = lazy(() => import("./LearnedWeek"));
const VoiceRecorder = lazy(() =>
  import("./VoiceRecorder").then((module) => ({ default: module.VoiceRecorder })),
);
const RecoveryLine = lazy(() => import("./RecoveryLine"));
const LapsedApprovals = lazy(() => import("./LapsedApprovals"));
const GoalOnHome = lazy(() => import("./GoalOnHome"));
const MoneyOnHome = lazy(() => import("./MoneyOnHome"));
const HomeRecentWork = lazy(() => import("./HomeRecentWork"));
const FirstHomeIntro = lazy(() => import("./FirstHomeIntro"));
const ReadyJobs = lazy(() => import("./ReadyJobs"));
const TeamFromLine = lazy(() => import("./TeamFromLine"));

/** The release notes load on their own (they are not part of the first script). */
const WhatsNewCard = lazy(() =>
  import("./WhatsNewDialog").then((module) => ({ default: module.WhatsNewCard })),
);

/** The season banner loads only in its season: here just the date and the closed mark. */
const SeasonMount = lazy(() => import("../moments/season/SeasonMount"));
const [seasonLook, setSeasonLook] = createSignal(0);
/** Looked at again when the window comes back (a window left open across the start date). */
function seasonOn(): boolean {
  seasonLook();
  const now = new Date();
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (day < 20261219 || day >= 20270105) return false;
  try {
    return localStorage.getItem("sahkarmi:season:2026-27:closed") !== "1";
  } catch {
    return true;
  }
}

export function HomeView(props: {
  workspaceName?: string;
  /** C1: makes a team from one line and starts its first job (a new person's Home only). */
  onCreateTeam?: (
    team: import("../../../shared/agent-catalog/types").AgentTemplate[],
    line: string,
  ) => Promise<void>;
  onStartTour?: () => void;
  bots: BotProfile[];
  /** The workspace's CEO, when there is one: jobs with no clear owner go to it. */
  ceoBotId: string | null;
  pendingApprovals: number;
  /** Opens where finished runs are listed (Insights › Activity); the Today shelf links to it. */
  onOpenActivity?: () => void;
  /** The app version, for the What's new card in the Today shelf. */
  whatsNewVersion?: string;
  /** Coworkers that are working right now; the AI preview prefers a free one. */
  busyBotIds?: string[];
  onSend: (
    botId: string,
    text: string,
    attachmentDraftIds: string[],
    /** Words the owner typed or spoke (not an untouched ready job): the AI reads them first. */
    options?: { understandFirst: boolean; start?: "starter" | "typed" | "voice" },
  ) => void | Promise<void>;
  onOpenCoworker: (botId: string) => void;
  onOpenTeamProject: (goal: string) => void;
  /** The page of one goal. */
  onOpenGoal?: (runId: string) => void;
  /** Opens the Money page at one of its lists; not given while the feature is off. */
  onOpenMoney?: (tab: MoneyTab) => void;
  workspaceId?: string;
  /** Starts a team project with this goal at once (feature "auto-team"). */
  onStartTeam?: (goal: string) => void | Promise<void>;
  onOpenApprovals: () => void;
  /** The morning brief card, shown under the approvals line. */
  brief?: JSX.Element;
  /** Opens the Board; given, Home shows the morning summary line. */
  onOpenBoard?: () => void;
  /** Heads-up: opens the place where the owner can act on a warning. */
  onOpenHeadsUp?: (kind: HeadsUpKind) => void;
  /** First result: runs the job on the sample sales sheet with this coworker (App owns it). */
  onTrySample?: (botId: string) => void;
  /** Runs a ready job on its sample data (C1b); left out: the ready jobs are not shown. */
  onRunReadyJob?: (job: ReadyJob) => void;
  /** An AI is connected, so the sample can run now. */
  sampleReady?: boolean;
  sampleBusy?: boolean;
  /** Why the sample did not start; it can be tried again. */
  sampleError?: string | null;
  /** For Recent work (the Board's cards) and Needs you. */
  queues?: Record<string, QueueSnapshot | undefined>;
  approvals?: ApprovalRequest[];
  /** Saved schedules: Up next shows the next runs that are switched on. */
  schedules?: ScheduledTask[];
  onOpenSchedules?: () => void;
  /** The AI a coworker uses, as a short name ("Free AI"); shown beside Auto-assign. */
  modelLabel?: (botId: string) => string | null;
  /** The AIs and their state, for "AIs ready: 2 · Checking: 1…". */
  providers?: AgentProviderStatus[];
  /** Why coworkers wait when the PC is full (A16 point 13), given by App. */
  memoryLine?: JSX.Element;
  /** A small live Office, given while any coworker works (Part F4). */
  officeStrip?: JSX.Element;
  /** "Try this" (Part F6), given by App. */
  tryThis?: JSX.Element;
}) {
  const [text, setText] = createSignal("");
  /** Voice notes (and any other files) recorded here; they go with the job when it starts. */
  const [files, setFiles] = createSignal<DraftAttachment[]>([]);
  const [jobRole, setJobRole] = createSignal<JobRole | null>(null);
  const [jobId, setJobId] = createSignal<string | null>(null);
  const [chosen, setChosen] = createSignal<string | null>(null);
  const [advice, setAdvice] = createSignal<{
    botId: string;
    why: string;
    /** Clearly better on the evidence than the coworker the words point to. */
    better: boolean;
  } | null>(null);
  const [choosingTrade, setChoosingTrade] = createSignal(false);
  /** The owner's own choice to keep the ready jobs open or closed; null until they choose. */
  const [jobsChoice, setJobsChoice] = createSignal<boolean | null>(storedJobsChoice());
  const [sending, setSending] = createSignal(false);
  /**
   * The first job, done together: shown until the owner has started one job from Home, and
   * only while no coworker has worked yet (an owner with chats already knows the way).
   */
  const [firstDone, setFirstDone] = createSignal(firstJobDone());
  // C1: the "your work in one line" card, until the person used it or said Not now.
  const [teamLineDone, setTeamLineDone] = createSignal(
    (() => {
      try {
        return window.localStorage.getItem("sahkarmi:team-from-line-done") === "1";
      } catch {
        return false;
      }
    })(),
  );
  const closeTeamLine = () => {
    setTeamLineDone(true);
    try {
      window.localStorage.setItem("sahkarmi:team-from-line-done", "1");
    } catch {
      // A convenience: without it the card shows again next time.
    }
  };
  const guiding = () =>
    !firstDone() && props.bots.length > 0 && !props.bots.some((bot) => bot.threadId);
  const guideStep = () => (text().trim() ? 3 : 1);
  /** An owner whose coworkers have worked: Home welcomes them back with what happened. */
  const returning = () => !guiding() && props.bots.some((bot) => Boolean(bot.threadId));
  const todayText = () =>
    new Intl.DateTimeFormat(language(), {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date());
  const [finished, setFinished] = createSignal(0);
  onMount(() => {
    const look = () => setSeasonLook((n) => n + 1);
    window.addEventListener("focus", look);
    onCleanup(() => window.removeEventListener("focus", look));
  });
  onMount(() => {
    void window.sahkarmi?.board
      ?.summary?.()
      .then((summary) => setFinished(summary.finishedYesterday))
      .catch(() => undefined);
  });
  const summaryLine = () =>
    finished() > 0 || props.pendingApprovals > 0
      ? t("homeSummary", { done: String(finished()), waiting: String(props.pendingApprovals) })
      : t("homeSummaryCalm");
  /** The first request waiting for the owner (Needs you). */
  const waitingRequest = () =>
    (props.approvals ?? []).find((approval) => approval.status === "pending") ?? null;
  /** The next three runs that are switched on, soonest first. */
  const upNext = createMemo(() =>
    (props.schedules ?? [])
      .filter((item) => item.enabled && item.nextRunAt)
      .sort((a, b) => (a.nextRunAt ?? "").localeCompare(b.nextRunAt ?? ""))
      .slice(0, 3)
      .map((item) => ({
        id: item.id,
        at: item.nextRunAt ?? "",
        time: new Intl.DateTimeFormat(language(), { hour: "numeric", minute: "2-digit" }).format(
          new Date(item.nextRunAt ?? ""),
        ),
        text: item.text.split("\n")[0].slice(0, 80),
        botId: item.botId,
      })),
  );
  /** Files from the paperclip go with the job, like a voice note. */
  const [attaching, setAttaching] = createSignal(false);
  async function attach() {
    if (attaching()) return;
    setAttaching(true);
    try {
      const picked = await window.sahkarmi.agent.chooseAttachments();
      if (picked.length > 0) setFiles((current) => [...current, ...picked]);
      box?.focus();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setAttaching(false);
    }
  }
  /** The owner said "use one coworker" for the big job in the box. */
  const [oneOnly, setOneOnly] = createSignal(false);
  /**
   * A big job goes to a team by itself, unless the owner chose a coworker, asked for one
   * coworker, or attached a voice note (a team project takes words only).
   */
  const autoTeam = () =>
    featureOn("auto-team") &&
    Boolean(props.onStartTeam) &&
    looksBig(text()) &&
    files().length === 0 &&
    !oneOnly() &&
    !chosen();
  const [error, setError] = createSignal("");
  const [micRequest, setMicRequest] = createSignal(0);
  const [useCounts, setUseCounts] = createSignal(starterUseCounts());
  const [voiceUsed, setVoiceUsed] = createSignal(false);
  // The owner reached a place where a task can be given: once per install (usage data).
  onMount(() => {
    try {
      if (!window.localStorage.getItem(FIRST_TASK_SHOWN_KEY)) {
        window.localStorage.setItem(FIRST_TASK_SHOWN_KEY, "1");
        noteUsageEvent({ name: "first_task_shown", fields: {} });
      }
    } catch {
      // Storage may be unavailable; the signal is only a count.
    }
  });
  let box: HTMLTextAreaElement | undefined;
  let focusedFirst = false;
  createEffect(
    on(guiding, (active) => {
      if (active && !focusedFirst) {
        focusedFirst = true;
        requestAnimationFrame(() => box?.focus());
      }
    }),
  );

  const jobs = createMemo(() => starterJobs(trade() ?? "other", language(), useCounts()));
  /** Work only Sahkarmi does: in the browser, on the PC, from the owner's files. */
  const power = createMemo(() => powerJobs(language(), useCounts()));

  const fallbackBot = createMemo(() => {
    const byId = (id: string | null) => props.bots.find((bot) => bot.id === id);
    return (
      byId(props.ceoBotId) ?? props.bots.find((bot) => LEAD_ROLE.test(bot.role)) ?? props.bots[0]
    );
  });

  /** Who should do it, from the kind of work the words point to. */
  const byRole = createMemo(() => {
    const role = jobRole() ?? roleFor(text());
    if (!role) return null;
    // The coworker the owner keeps choosing for this kind of work comes first.
    const picked = preferredPick(role);
    return (
      props.bots.find((bot) => bot.id === picked) ??
      props.bots.find((bot) => ROLE_NAMES[role].test(bot.role)) ??
      null
    );
  });

  // The AI preview: a free AI reads the words before Start and says what it understood.
  // It only helps; Start never waits for it, and any failure leaves Home as it was.
  const [understanding, setUnderstanding] = createSignal<HomeUnderstanding | null>(null);
  const [reading, setReading] = createSignal(false);
  let readTimer: ReturnType<typeof setTimeout> | undefined;
  let readToken = 0;
  let lastRead = "";
  createEffect(
    on(text, (value) => {
      clearTimeout(readTimer);
      const ask = value.trim();
      if (ask.length < READ_MIN_LETTERS) {
        readToken += 1;
        lastRead = "";
        setReading(false);
        setUnderstanding(null);
        return;
      }
      readTimer = setTimeout(() => {
        const read = window.sahkarmi?.home?.understand;
        if (!read || homeReader() !== "free" || jobId() || text().trim() !== ask) return;
        if (ask === lastRead) return;
        if (
          understanding() &&
          ask.startsWith(lastRead) &&
          ask.length - lastRead.length < REREAD_MIN_NEW_LETTERS
        ) {
          return;
        }
        lastRead = ask;
        readToken += 1;
        const token = readToken;
        const busy = new Set(props.busyBotIds ?? []);
        setReading(true);
        void read({
          text: ask,
          language: languageInEnglish(language()),
          team: props.bots.map((bot) => ({
            id: bot.id,
            name: bot.name,
            role: bot.role,
            busy: busy.has(bot.id),
          })),
        })
          .then((result) => {
            if (token !== readToken) return;
            setReading(false);
            if (result) setUnderstanding(result);
          })
          .catch(() => {
            if (token === readToken) setReading(false);
          });
      }, READ_AFTER_MS);
    }),
  );
  onCleanup(() => clearTimeout(readTimer));
  const aiBot = createMemo(() => {
    const id = understanding()?.coworkerIds[0];
    return id ? props.bots.find((bot) => bot.id === id) : undefined;
  });
  /** How far the brain strip has come: 0 not started, 1 reading, 4 understood. */
  const brainStep = () => (understanding() ? 4 : reading() ? 1 : 0);

  /** A question was tapped: it goes into the box, ready for the owner's answer. */
  function answer(question: string) {
    setUnderstanding((current) =>
      current
        ? { ...current, questions: current.questions.filter((item) => item !== question) }
        : current,
    );
    setText((current) => `${current.trimEnd()}\n${question} `);
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length);
  }

  // The Intelligence Core knows which coworker did this kind of work well before.
  let adviceTimer: ReturnType<typeof setTimeout> | undefined;
  createEffect(
    on(text, (value) => {
      clearTimeout(adviceTimer);
      setAdvice(null);
      const ask = value.trim();
      if (ask.length < 12 || !featureOn("intelligence-core")) return;
      adviceTimer = setTimeout(() => {
        void window.sahkarmi?.intelligence
          ?.recommend?.({ text: ask, defaultBotId: (byRole() ?? fallbackBot())?.id ?? null })
          .then((result) => {
            if (text().trim() !== ask || !result.chosenBotId) return;
            if (result.confidence !== "high" && result.confidence !== "medium") return;
            if (!props.bots.some((bot) => bot.id === result.chosenBotId)) return;
            const name = props.bots.find((bot) => bot.id === result.chosenBotId)?.name ?? "";
            setAdvice({
              botId: result.chosenBotId,
              why: result.record
                ? t("homeWhyRecord", {
                    name,
                    good: String(result.record.good),
                    total: String(result.record.total),
                  })
                : "",
              better: result.wouldApply,
            });
          })
          .catch(() => undefined);
      }, 700);
    }),
  );
  onCleanup(() => clearTimeout(adviceTimer));

  const suggested = createMemo(() => {
    const learned = advice();
    const fromAdvice = learned ? props.bots.find((bot) => bot.id === learned.botId) : undefined;
    // What a coworker really did well says more than its title (C0c point 4).
    if (learned?.better && fromAdvice) return fromAdvice;
    return aiBot() ?? fromAdvice ?? byRole() ?? fallbackBot();
  });
  /** The coworker it would have been without the record; offered as Undo. */
  const usualBot = createMemo(() => {
    const usual = aiBot() ?? byRole() ?? fallbackBot();
    const learned = advice();
    return !chosen() && learned?.better && usual && usual.id !== learned.botId ? usual : null;
  });
  const target = createMemo(
    () => props.bots.find((bot) => bot.id === chosen()) ?? suggested() ?? null,
  );
  const why = createMemo(() => {
    const bot = target();
    if (!bot || chosen()) return "";
    if (advice()?.better && advice()?.botId === bot.id) return advice()?.why ?? "";
    if (aiBot()?.id === bot.id) return understanding()?.why ?? "";
    if (advice()?.botId === bot.id && advice()?.why) return advice()?.why ?? "";
    if (byRole()?.id === bot.id) return t("homeWhyRole", { role: bot.role });
    const lead = bot.id === props.ceoBotId ? t("homeWhyCeo") : t("homeWhyLead");
    // Words the rules could not place: the coworker's AI reads them and decides.
    if (!text().trim() || jobId()) return lead;
    // The CEO line says why it is the CEO; the general lead line already says the AI reads it.
    return bot.id === props.ceoBotId ? `${lead} ${t("homeAiReads")}` : t("homeAiReads");
  });

  const recent = createMemo(() =>
    [...props.bots]
      .filter((bot) => bot.threadId && bot.preview.trim())
      .sort((left, right) => (right.updatedAt ?? "").localeCompare(left.updatedAt ?? ""))
      .slice(0, 3),
  );

  /** Something is in the box: only then is it worth saying who will do it and how. */
  const asking = () => text().trim().length > 0 || files().length > 0;
  /**
   * Ready jobs stay open for a new owner. Once there is work to carry on, Home shows that first
   * and keeps the ready jobs one click away, unless the owner chose otherwise.
   */
  const jobsOpen = () => jobsChoice() ?? false;
  function toggleJobs() {
    const next = !jobsOpen();
    setJobsChoice(next);
    try {
      window.localStorage.setItem(JOBS_CHOICE_KEY, next ? "open" : "closed");
    } catch {
      // The choice still holds until the app closes.
    }
  }

  const readyJobs = () => (
    <Suspense>
      <ReadyJobs
        busy={Boolean(props.sampleBusy)}
        error={props.sampleError ?? null}
        onRun={(job) => props.onRunReadyJob?.(job)}
      />
    </Suspense>
  );

  function pick(job: StarterJob) {
    setText(job.prompt);
    setJobRole(job.role);
    setJobId(job.id);
    setChosen(null);
    setUnderstanding(null);
    box?.focus();
  }

  async function start() {
    const ask = text().trim();
    const bot = target();
    if (autoTeam()) {
      if (sending()) return;
      setSending(true);
      setError("");
      try {
        await props.onStartTeam?.(ask);
        setText("");
        setJobRole(null);
        setJobId(null);
      } catch (cause) {
        setError(errorText(cause));
      } finally {
        setSending(false);
      }
      return;
    }
    if ((!ask && files().length === 0) || !bot || sending()) return;
    setSending(true);
    setError("");
    // The owner chose someone else than suggested: remember it for this kind of work.
    const role = jobRole() ?? roleFor(ask);
    if (role && chosen() === bot.id && suggested()?.id !== bot.id) notePick(role, bot.id);
    try {
      await props.onSend(
        bot.id,
        ask,
        files().map((file) => file.id),
        {
          understandFirst: Boolean(ask) && !jobId(),
          start: jobId() ? "starter" : voiceUsed() ? "voice" : "typed",
        },
      );
      setVoiceUsed(false);
      setFiles([]);
      const started = jobId();
      if (started) setUseCounts(noteStarterUsed(started));
      markFirstJobDone();
      setFirstDone(true);
      setText("");
      setJobRole(null);
      setJobId(null);
      props.onOpenCoworker(bot.id);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSending(false);
    }
  }

  /** "Needs you": what waits for the owner, with one way to it (both visits). */
  const needsYou = () => (
    <Show when={props.pendingApprovals > 0}>
      <section class="home-needs" aria-labelledby="home-needs-title">
        <header>
          <h2 id="home-needs-title">{t("homeNeedsYou")}</h2>
          <span class="home-needs-count">{props.pendingApprovals}</span>
        </header>
        <Show
          when={waitingRequest()}
          fallback={
            <p class="home-needs-item">
              {props.pendingApprovals === 1
                ? t("homeApprovalOne")
                : t("homeApprovals", { count: String(props.pendingApprovals) })}
            </p>
          }
        >
          {(request) => (
            <>
              <Show when={props.bots.find((bot) => bot.id === request().botId)}>
                {(owner) => (
                  <p class="home-needs-who">
                    <AgentAvatar bot={owner()} />
                    <span>
                      <strong>{owner().name}</strong>
                      <small>{owner().role}</small>
                    </span>
                  </p>
                )}
              </Show>
              <p class="home-needs-item">{request().title}</p>
            </>
          )}
        </Show>
        <button type="button" class="home-needs-review" onClick={props.onOpenApprovals}>
          {t("homeReviewRequest")}
          <span aria-hidden="true">→</span>
        </button>
      </section>
    </Show>
  );

  /** A start in plain sight: which AIs can work now, which are still being checked (A14 row 6). */
  const aiLine = () => {
    const rows = props.providers ?? [];
    const ready = rows.filter((item) => item.state === "available").length;
    // An AI nobody uses is not looked at until the list of AIs is opened: that is no check (53).
    const checking = rows.filter((item) => item.state === "checking" && item.startingSince).length;
    return [
      ready && t("homeAisReady", { count: String(ready) }),
      checking && t("homeAisChecking", { count: String(checking) }),
    ]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <section class="home-view" aria-labelledby="home-title">
      <div class="home-column">
        <Show when={!guiding()}>
          <Suspense>
            <SponsoredPlace place="home" />
          </Suspense>
        </Show>
        <header class="home-header">
          <p class="home-date">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2Zm3-3v6m10-6v6M3 11h18" />
            </svg>
            {todayText()}
          </p>
          <h1 id="home-title">{returning() ? t("homeWelcomeBack") : t("homeTitle")}</h1>
          <Show
            when={guiding()}
            fallback={<p>{returning() ? summaryLine() : t("homeSubtitle")}</p>}
          >
            <FirstHomeIntro
              workspaceName={props.workspaceName ?? "Sahkarmi"}
              onStartTour={() => props.onStartTour?.()}
            />
            <Show when={props.onCreateTeam && !teamLineDone()}>
              <TeamFromLine
                onCreate={async (team, line) => {
                  await props.onCreateTeam?.(team, line);
                  closeTeamLine();
                }}
                onDismiss={closeTeamLine}
              />
            </Show>
          </Show>
          {/* The season lies over this header: a new owner's welcome and first steps go before it. */}
          <Show when={seasonOn() && !guiding()}>
            <Suspense>
              <SeasonMount lang={language()} note={returning() ? summaryLine() : undefined} />
            </Suspense>
          </Show>
        </header>

        <form
          class="home-ask"
          onSubmit={(event) => {
            event.preventDefault();
            void start();
          }}
        >
          <label class="sr-only" for="home-ask-box">
            {t("homeTitle")}
          </label>
          <textarea
            id="home-ask-box"
            ref={box}
            rows={2}
            value={text()}
            placeholder={t("homeAsk")}
            onInput={(event) => {
              if (!event.currentTarget.value.trim()) setOneOnly(false);
              setText(event.currentTarget.value);
              setJobRole(null);
              setJobId(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                void start();
              }
            }}
          />
          <Show when={files().length > 0}>
            <ul class="home-files">
              <For each={files()}>
                {(file) => (
                  <li class="home-file">
                    <span class="home-file-name">{file.name}</span>
                    <button
                      type="button"
                      class="home-file-remove"
                      aria-label={t("homeRemoveFile", { name: file.name })}
                      onClick={() => {
                        setFiles((current) => current.filter((item) => item.id !== file.id));
                        void window.sahkarmi?.agent
                          ?.discardDraftAttachment?.(file.id)
                          ?.catch(() => undefined);
                      }}
                    >
                      ×
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
          <div class="home-ask-bar">
            <button
              type="button"
              class="home-tool"
              aria-label={t("homeAttach")}
              title={t("homeAttach")}
              disabled={attaching()}
              onClick={() => void attach()}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m21 11-8.6 8.6a5 5 0 0 1-7-7l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.3-2.3l8-8" />
              </svg>
            </button>
            <div class="home-mic">
              <button
                type="button"
                class="home-mic-button"
                aria-label={t("homeMic")}
                onClick={() => setMicRequest((count) => count + 1)}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path
                    d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-12 0M12 17.5V21m-3.5 0h7"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <span class="sr-only">{t("homeMic")}</span>
              </button>
              <Suspense>
                <VoiceRecorder
                  startRequest={micRequest()}
                  onAttach={(attachments, transcript) => {
                    // A voice note is a file: keep it, or the recording is lost.
                    if (attachments.length > 0) setFiles((current) => [...current, ...attachments]);
                    if (transcript.trim()) {
                      setVoiceUsed(true);
                      noteUsageEvent({
                        name: "feature_used",
                        fields: { feature: "voice", action: "finished" },
                      });
                      setText(
                        (current) => `${current}${current.trim() ? " " : ""}${transcript.trim()}`,
                      );
                    }
                    box?.focus();
                  }}
                  onError={setError}
                />
              </Suspense>
            </div>
            <span class="home-ask-divider" aria-hidden="true" />
            <Show when={props.bots.length > 0}>
              <label class="home-assign">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3q.6 4 3 6t6 3q-4 .6-6 3t-3 6q-.6-4-3-6t-6-3q4-.6 6-3t3-6Z" />
                </svg>
                <span class="sr-only">{t("homeWhoDoes")}</span>
                <select
                  value={chosen() ?? ""}
                  onChange={(event) => setChosen(event.currentTarget.value)}
                >
                  <option value="">{t("homeAutoAssign")}</option>
                  <For each={props.bots}>
                    {(option) => (
                      <option value={option.id}>
                        {option.name}
                        {option.role ? ` · ${option.role}` : ""}
                      </option>
                    )}
                  </For>
                </select>
              </label>
            </Show>
            <Show when={target() && props.modelLabel?.(target()?.id ?? "")}>
              {(label) => <span class="home-ai-chip">{label()}</span>}
            </Show>
            <button
              type="button"
              class="home-tool"
              aria-label={t("homeAsTeam")}
              title={t("homeAsTeam")}
              onClick={() => props.onOpenTeamProject(text().trim())}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 8 12 3 22 8 12 13ZM2 12l10 5 10-5M2 16l10 5 10-5" />
              </svg>
            </button>
            <span class="home-ask-spacer" />
            <button
              type="submit"
              class="button-primary home-start"
              disabled={(!text().trim() && files().length === 0) || !target() || sending()}
            >
              {sending() ? t("homeStarting") : autoTeam() ? t("homeStartTeam") : t("homeStart")}
            </button>
          </div>
        </form>
        {props.memoryLine}
        <Show when={aiLine()}>{(line) => <p class="home-power-hint home-ais">{line()}</p>}</Show>

        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>

        <Show when={!autoTeam() && (understanding() || reading())}>
          <div
            class="home-understood"
            classList={{ "home-understood-reading": reading() }}
            role="status"
          >
            <Show when={understanding()} fallback={<p>{t("homeReading")}</p>}>
              {(read) => (
                <>
                  <p>
                    <strong>{t("homeUnderstood")}</strong> {read().understood}
                  </p>
                  <Show when={read().questions.length > 0}>
                    <p class="home-questions">
                      <span>{t("homeQuestionsTitle")}</span>
                      <For each={read().questions}>
                        {(question) => (
                          <button
                            type="button"
                            class="chip-button"
                            onClick={() => answer(question)}
                          >
                            {question}
                          </button>
                        )}
                      </For>
                    </p>
                  </Show>
                </>
              )}
            </Show>
          </div>
        </Show>

        <Show
          when={autoTeam() || !asking() ? null : target()}
          fallback={
            <Show when={!autoTeam() && !target()}>
              <p class="home-who home-who-none">{t("homeNoCoworker")}</p>
            </Show>
          }
        >
          {(bot) => (
            <div class="home-who" role="status">
              <AgentAvatar bot={bot()} />
              <p>
                <strong>
                  {chosen()
                    ? t("homeWillDo", { name: bot().name })
                    : t("homeSuggests", { name: bot().name })}
                </strong>
                <Show when={why()}>
                  <span> {why()}</span>
                </Show>
                <Show when={usualBot()}>
                  {(usual) => (
                    <button type="button" class="chip-button" onClick={() => setChosen(usual().id)}>
                      {t("undo")}
                    </button>
                  )}
                </Show>
              </p>
            </div>
          )}
        </Show>

        <Show when={!autoTeam() && asking() && target()}>
          <ol
            class="home-brain"
            classList={{ "home-brain-reading": text().trim().length > 0 && brainStep() === 0 }}
            aria-label={t("homeBrainTitle")}
          >
            <li classList={{ "home-brain-on": brainStep() >= 1 }}>
              <span aria-hidden="true">🧠</span>
              {t("homeBrain1")}
            </li>
            <li classList={{ "home-brain-on": brainStep() >= 2 }}>
              <span aria-hidden="true">💬</span>
              {t("homeBrain2")}
            </li>
            <li classList={{ "home-brain-on": brainStep() >= 3 }}>
              <span aria-hidden="true">👥</span>
              {t("homeBrain3")}
            </li>
            <li classList={{ "home-brain-on": brainStep() >= 4 }}>
              <span aria-hidden="true">✅</span>
              {t("homeBrain4")}
            </li>
          </ol>
        </Show>

        <Show when={looksBig(text())}>
          <div class="home-big" role="status">
            <Show
              when={autoTeam()}
              fallback={
                <>
                  <p>
                    <strong>{t("homeBigJob")}</strong> {t("homeBigJobWhy")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (featureOn("auto-team") && props.onStartTeam && files().length === 0) {
                        setOneOnly(false);
                        setChosen(null);
                      } else {
                        props.onOpenTeamProject(text().trim());
                      }
                    }}
                  >
                    {t("homeBigJobAction")}
                  </button>
                </>
              }
            >
              <p>
                <strong>{t("homeBigAuto")}</strong> {t("homeBigJobWhy")}
              </p>
              <button type="button" onClick={() => setOneOnly(true)}>
                {t("homeBigOne")}
              </button>
            </Show>
          </div>
        </Show>

        <Show when={guiding()}>
          <div class="home-split">
            <div class="home-split-main">
              <Show when={props.sampleReady && props.onRunReadyJob}>{readyJobs()}</Show>
              <Show
                when={
                  guiding() &&
                  props.onTrySample &&
                  !props.onRunReadyJob &&
                  props.sampleReady &&
                  fallbackBot()
                }
              >
                {(bot) => (
                  <section class="home-sample" aria-labelledby="home-sample-title">
                    <p class="home-sample-file">
                      <span class="home-sample-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 4h16v16H4ZM4 10h16M4 15h16M10 4v16" />
                        </svg>
                      </span>
                      <span>sample-sales.csv</span>
                    </p>
                    <h2 id="home-sample-title">{t("homeSampleTitle")}</h2>
                    <p class="home-sample-line">{t("homeSampleLine", { name: bot().name })}</p>
                    <Show when={props.sampleError}>
                      {(message) => (
                        <p class="home-sample-error" role="alert">
                          {message()}
                        </p>
                      )}
                    </Show>
                    <button
                      type="button"
                      class="button-primary home-sample-run"
                      disabled={props.sampleBusy}
                      aria-busy={props.sampleBusy ? "true" : undefined}
                      onClick={() => props.onTrySample?.(bot().id)}
                    >
                      {props.sampleBusy ? t("homeSampleRunning") : t("homeSampleRun")}
                    </button>
                  </section>
                )}
              </Show>
              <Show when={!(props.onTrySample && props.sampleReady)}>
                <section class="home-guide" aria-label={t("guideTitle")}>
                  <strong>{t("guideTitle")}</strong>
                  <ol>
                    <li classList={{ "home-guide-done": guideStep() > 1 }}>{t("guideStep1")}</li>
                    <li classList={{ "home-guide-now": guideStep() === 3 }}>{t("guideStep2")}</li>
                    <li classList={{ "home-guide-now": guideStep() === 3 }}>{t("guideStep3")}</li>
                  </ol>
                  <Show when={guideStep() === 1 && jobs()[0]}>
                    {(job) => (
                      <button type="button" class="home-guide-try" onClick={() => pick(job())}>
                        {t("guideTry", { job: job().title })}
                      </button>
                    )}
                  </Show>
                </section>
              </Show>
            </div>
            <div class="home-side">
              {needsYou()}
              <section class="home-meet" aria-labelledby="home-meet-title">
                <h2 id="home-meet-title">{t("homeMeetTeam")}</h2>
                <ul>
                  <For each={props.bots.slice(0, 3)}>
                    {(bot) => (
                      <li>
                        <button type="button" onClick={() => props.onOpenCoworker(bot.id)}>
                          <AgentAvatar bot={bot} />
                          <span>
                            <strong>{bot.name}</strong>
                            <small>{bot.role}</small>
                          </span>
                          <span class="home-meet-chevron" aria-hidden="true">
                            ›
                          </span>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            </div>
          </div>
        </Show>

        {/* During the first-job guide the heads-up notices and release news stay reachable
            (they were hidden with the rest of Home's side column). */}
        <Show when={guiding() && (props.onOpenHeadsUp || props.whatsNewVersion)}>
          <aside class="home-side home-side-guide">
            <Show when={props.whatsNewVersion}>
              {(version) => <WhatsNewCard version={version()} />}
            </Show>
            <Show when={props.onOpenHeadsUp}>{(open) => <HeadsUp onOpen={open()} />}</Show>
          </aside>
        </Show>
        <Show when={!guiding()}>
          <div class="paper-return home-split">
            <div class="home-split-main">
              <Suspense>
                <RecoveryLine
                  nameOf={(id) => props.bots.find((bot) => bot.id === id)?.name}
                  onOpen={props.onOpenCoworker}
                />
              </Suspense>
              <Show when={props.approvals?.some((one) => one.status === "expired")}>
                <Suspense>
                  <LapsedApprovals
                    approvals={props.approvals ?? []}
                    bots={props.bots}
                    most={1}
                    onAskAgain={(botId, text) => props.onSend(botId, text, [])}
                  />
                </Suspense>
              </Show>
              {/* Part F4: the Office while work goes on (App gives it only then). */}
              {props.officeStrip}
              <Show when={props.onOpenGoal}>
                {(open) => (
                  <Suspense>
                    <GoalOnHome workspaceId={props.workspaceId} onOpen={(id) => open()(id)} />
                  </Suspense>
                )}
              </Show>
              <Show when={props.onOpenMoney && props.workspaceId}>
                {(workspaceId) => (
                  <Suspense>
                    <MoneyOnHome
                      workspaceId={workspaceId()}
                      onOpen={(tab) => props.onOpenMoney?.(tab)}
                    />
                  </Suspense>
                )}
              </Show>
              <Suspense>
                <HomeRecentWork
                  bots={props.bots}
                  queues={props.queues ?? {}}
                  approvals={props.approvals ?? []}
                  onOpenCoworker={props.onOpenCoworker}
                  onOpenBoard={props.onOpenBoard}
                />
              </Suspense>
              {/* Part F6: one feature to try this week (under Recent work, so the side column stays short). */}
              {props.tryThis}
              <Show when={recent().length > 0}>
                <section class="home-recent" aria-labelledby="home-recent-title">
                  <h2 id="home-recent-title">{t("homeRecentTitle")}</h2>
                  <ul>
                    <For each={recent()}>
                      {(bot) => (
                        <li>
                          <button
                            type="button"
                            class="home-recent-row"
                            onClick={() => props.onOpenCoworker(bot.id)}
                          >
                            <AgentAvatar bot={bot} />
                            <span class="home-recent-text">
                              <strong>{bot.name}</strong>
                              <small>{previewLine(bot.preview)}</small>
                            </span>
                            <span class="home-recent-open">{t("homeRecentOpen")}</span>
                          </button>
                        </li>
                      )}
                    </For>
                  </ul>
                </section>
              </Show>
            </div>
            <aside class="home-side">
              {/* Release news first, so it is seen without scrolling (owner, 18 Dec). */}
              <Show when={props.whatsNewVersion}>
                {(version) => <WhatsNewCard version={version()} />}
              </Show>
              {needsYou()}
              <Show when={upNext().length > 0}>
                <section class="home-next" aria-labelledby="home-next-title">
                  <header>
                    <h2 id="home-next-title">{t("homeUpNext")}</h2>
                    <Show when={props.onOpenSchedules}>
                      <button
                        type="button"
                        class="home-next-open"
                        aria-label={t("homeOpenSchedules")}
                        title={t("homeOpenSchedules")}
                        onClick={() => props.onOpenSchedules?.()}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2Zm3-3v6m10-6v6M3 11h18" />
                        </svg>
                      </button>
                    </Show>
                  </header>
                  <ul>
                    <For each={upNext()}>
                      {(item) => (
                        <li>
                          <time datetime={item.at}>{item.time}</time>
                          <span class="home-next-text" title={item.text}>
                            {item.text}
                          </span>
                          <Show when={props.bots.find((bot) => bot.id === item.botId)}>
                            {(owner) => <AgentAvatar bot={owner()} />}
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                </section>
              </Show>
              {/* One quiet line at a time: a milestone goes first. */}
              <Show when={!pendingMilestone()}>
                <Suspense>
                  <LearnedWeek />
                </Suspense>
              </Show>
              <TodayShelf onOpenActivity={() => (props.onOpenActivity ?? props.onOpenBoard)?.()}>
                {props.brief}
                <Suspense>
                  <MorningThree
                    workspaceId={props.bots[0]?.workspaceId ?? ""}
                    botIds={props.bots.map((bot) => bot.id)}
                    waiting={props.pendingApprovals}
                    onOpenCoworker={props.onOpenCoworker}
                    onOpenApprovals={props.onOpenApprovals}
                    onStart={(botId, text) => void props.onSend(botId, text, [])}
                  />
                </Suspense>
                <SiteNotesCard screen="home" />
                <Show when={props.onOpenBoard}>
                  {(open) => <HomeBoardSummary onOpen={() => open()()} />}
                </Show>
                <Show when={pendingMilestone()}>
                  {(milestone) => (
                    <p class="milestone-line" role="status">
                      <span>{t(MILESTONE_TEXT[milestone()], { since: sinceText() })}</span>
                      <button
                        type="button"
                        class="heads-up-hide"
                        aria-label={t("milestoneClose")}
                        onClick={() => clearMilestone()}
                      >
                        ×
                      </button>
                    </p>
                  )}
                </Show>
                <Show when={props.onOpenHeadsUp}>{(open) => <HeadsUp onOpen={open()} />}</Show>
                <ShareLine place="home" />
              </TodayShelf>
            </aside>
          </div>
        </Show>
        <Show when={props.bots.length > 0}>
          <button
            type="button"
            class="link-button home-jobs-toggle"
            aria-expanded={jobsOpen()}
            onClick={() => toggleJobs()}
          >
            {jobsOpen() ? t("homeJobsHide") : t("homeJobsShow")}
            {!jobsOpen() && props.sampleReady && props.onRunReadyJob ? ` · ${READY_JOB_COUNT}` : ""}
          </button>
        </Show>

        <Show when={jobsOpen()}>
          <Show when={!guiding() && props.sampleReady && props.onRunReadyJob}>{readyJobs()}</Show>
          <section class="home-starters home-power" aria-labelledby="home-power-title">
            <div class="home-starters-head">
              <h2 id="home-power-title">{t("homePowerTitle")}</h2>
            </div>
            <p class="home-power-hint">{t("homePowerHint")}</p>
            <ul class="home-starter-grid">
              <For each={power()}>
                {(job) => (
                  <li>
                    <button
                      type="button"
                      class="home-starter home-power-tile"
                      classList={{ "home-starter-on": jobId() === job.id }}
                      onClick={() => pick(job)}
                    >
                      <span
                        class={`home-starter-mark home-starter-${job.role}`}
                        aria-hidden="true"
                      />
                      <span class="home-power-text">
                        <span class="home-starter-title">{job.title}</span>
                        <span class={`home-power-where home-power-${job.where}`}>
                          {t(
                            job.where === "browser"
                              ? "homePowerBrowser"
                              : job.where === "pc"
                                ? "homePowerPc"
                                : "homePowerFiles",
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>

          <section class="home-starters" aria-labelledby="home-starters-title">
            <div class="home-starters-head">
              <h2 id="home-starters-title">
                <Show when={trade()} fallback={t("homeStartersGeneral")}>
                  {(chosenTrade) =>
                    t("homeStartersTitle", { trade: tradeName(chosenTrade(), language()) })
                  }
                </Show>
              </h2>
              <button
                type="button"
                class="link-button"
                aria-expanded={choosingTrade()}
                onClick={() => setChoosingTrade((open) => !open)}
              >
                {trade() ? t("homeChangeTrade") : t("homeChooseTrade")}
              </button>
            </div>
            <Show when={choosingTrade()}>
              <fieldset class="home-trades">
                <legend class="sr-only">{t("homeChangeTrade")}</legend>
                <For each={TRADES}>
                  {(id: TradeId) => (
                    <button
                      type="button"
                      class="chip-button"
                      classList={{ "chip-button-on": (trade() ?? "other") === id }}
                      aria-pressed={(trade() ?? "other") === id}
                      onClick={() => {
                        setTrade(id);
                        setChoosingTrade(false);
                      }}
                    >
                      {tradeName(id, language())}
                    </button>
                  )}
                </For>
              </fieldset>
            </Show>
            <ul class="home-starter-grid">
              <For each={jobs()}>
                {(job) => (
                  <li>
                    <button
                      type="button"
                      class="home-starter"
                      classList={{ "home-starter-on": jobId() === job.id }}
                      onClick={() => pick(job)}
                    >
                      <span
                        class={`home-starter-mark home-starter-${job.role}`}
                        aria-hidden="true"
                      />
                      <span class="home-starter-title">{job.title}</span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>
      </div>
    </section>
  );
}
