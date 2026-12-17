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
} from "solid-js";
import type { DraftAttachment, HomeUnderstanding } from "../../../shared/ipc";
import { looksBig } from "../big-job";
import type { BotProfile } from "../data";
import { featureOn } from "../features";
import type { HeadsUpKind } from "../heads-up";
import { notePick, preferredPick } from "../home-picks";
import { type MessageKey, t } from "../i18n";
import { clearMilestone, type Milestone, pendingMilestone, workingSince } from "../milestones";

const MILESTONE_TEXT: Record<Milestone, MessageKey> = {
  "first-job": "milestoneFirstJob",
  "hundred-jobs": "milestoneHundred",
  "first-routine": "milestoneFirstRoutine",
};

const sinceText = () =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(workingSince()),
  );

import { homeReader, language, setTrade, trade } from "../preferences";
import { TRADES, type TradeId, tradeName } from "../trade-names";
import {
  firstJobDone,
  type JobRole,
  markFirstJobDone,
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
import { VoiceRecorder } from "./VoiceRecorder";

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

/** The release notes load on their own (they are not part of the first script). */
const WhatsNewCard = lazy(() =>
  import("./WhatsNewDialog").then((module) => ({ default: module.WhatsNewCard })),
);

export function HomeView(props: {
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
  /** An AI is connected, so the sample can run now. */
  sampleReady?: boolean;
  sampleBusy?: boolean;
  /** Why the sample did not start; it can be tried again. */
  sampleError?: string | null;
}) {
  const [rosterOpen, setRosterOpen] = createSignal(false);
  const [text, setText] = createSignal("");
  /** Voice notes (and any other files) recorded here; they go with the job when it starts. */
  const [files, setFiles] = createSignal<DraftAttachment[]>([]);
  const [jobRole, setJobRole] = createSignal<JobRole | null>(null);
  const [jobId, setJobId] = createSignal<string | null>(null);
  const [chosen, setChosen] = createSignal<string | null>(null);
  const [advice, setAdvice] = createSignal<{ botId: string; why: string } | null>(null);
  const [choosingTrade, setChoosingTrade] = createSignal(false);
  /** The owner's own choice to keep the ready jobs open or closed; null until they choose. */
  const [jobsChoice, setJobsChoice] = createSignal<boolean | null>(storedJobsChoice());
  const [sending, setSending] = createSignal(false);
  /**
   * The first job, done together: shown until the owner has started one job from Home, and
   * only while no coworker has worked yet (an owner with chats already knows the way).
   */
  const [firstDone, setFirstDone] = createSignal(firstJobDone());
  const guiding = () =>
    !firstDone() && props.bots.length > 0 && !props.bots.some((bot) => bot.threadId);
  const guideStep = () => (text().trim() ? 3 : 1);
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
            setAdvice({ botId: result.chosenBotId, why: result.explanation });
          })
          .catch(() => undefined);
      }, 700);
    }),
  );
  onCleanup(() => clearTimeout(adviceTimer));

  const suggested = createMemo(() => {
    const learned = advice();
    const fromAdvice = learned ? props.bots.find((bot) => bot.id === learned.botId) : undefined;
    return aiBot() ?? fromAdvice ?? byRole() ?? fallbackBot();
  });
  const target = createMemo(
    () => props.bots.find((bot) => bot.id === chosen()) ?? suggested() ?? null,
  );
  const why = createMemo(() => {
    const bot = target();
    if (!bot || chosen()) return "";
    if (aiBot()?.id === bot.id) return understanding()?.why ?? "";
    if (advice()?.botId === bot.id) return advice()?.why ?? "";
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
  const jobsOpen = () => guiding() || (jobsChoice() ?? recent().length === 0);
  function toggleJobs() {
    const next = !jobsOpen();
    setJobsChoice(next);
    try {
      window.localStorage.setItem(JOBS_CHOICE_KEY, next ? "open" : "closed");
    } catch {
      // The choice still holds until the app closes.
    }
  }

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
        setError(cause instanceof Error ? cause.message : String(cause));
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
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSending(false);
    }
  }

  return (
    <section class="home-view" aria-labelledby="home-title">
      <div class="home-column">
        <header class="home-header">
          <h1 id="home-title">{t("homeTitle")}</h1>
          <p>{t("homeSubtitle")}</p>
        </header>

        <Show when={guiding() && props.onTrySample && props.sampleReady && fallbackBot()}>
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

        <Show when={guiding()}>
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
            rows={3}
            value={text()}
            placeholder={t("homePlaceholder")}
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
                <span>{t("homeMic")}</span>
              </button>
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
            </div>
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
              </p>
              <Show when={props.bots.length > 1}>
                <label class="home-who-change">
                  <span class="sr-only">{t("homeChange")}</span>
                  <select
                    value={bot().id}
                    onChange={(event) => setChosen(event.currentTarget.value)}
                  >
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

        <div class="paper-return">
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
                          <small>{bot.preview}</small>
                        </span>
                        <span class="home-recent-open">{t("homeRecentOpen")}</span>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          </Show>
          <TodayShelf onOpenActivity={() => (props.onOpenActivity ?? props.onOpenBoard)?.()}>
            <Show when={props.pendingApprovals > 0}>
              <button type="button" class="home-needs-you" onClick={props.onOpenApprovals}>
                <span class="home-needs-dot" aria-hidden="true" />
                {props.pendingApprovals === 1
                  ? t("homeApprovalOne")
                  : t("homeApprovals", { count: String(props.pendingApprovals) })}
                <span class="home-needs-open">{t("homeApprovalsOpen")}</span>
              </button>
            </Show>
            {props.brief}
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
            <Show when={props.whatsNewVersion}>
              {(version) => <WhatsNewCard version={version()} />}
            </Show>
            <ShareLine place="home" />
          </TodayShelf>
        </div>

        <Show when={props.bots.length > 0 && !guiding()}>
          <details
            class="paper-people"
            onToggle={(event) => setRosterOpen(event.currentTarget.open)}
          >
            <summary>
              {t("navCoworkers")} ({props.bots.length})
            </summary>
            <Show when={rosterOpen()}>
              <div class="paper-people-grid">
                <For each={props.bots}>
                  {(bot) => (
                    <button type="button" onClick={() => props.onOpenCoworker(bot.id)}>
                      <span class="paper-portrait">
                        <AgentAvatar bot={bot} />
                      </span>
                      <strong>{bot.name}</strong>
                      <small>{bot.role}</small>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </details>
        </Show>

        <Show when={recent().length > 0 && !guiding()}>
          <button
            type="button"
            class="link-button home-jobs-toggle"
            aria-expanded={jobsOpen()}
            onClick={() => toggleJobs()}
          >
            {jobsOpen() ? t("homeJobsHide") : t("homeJobsShow")}
          </button>
        </Show>

        <Show when={jobsOpen()}>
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
