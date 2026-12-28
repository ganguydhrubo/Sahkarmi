import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";
import type { LiveRealtimeEvent, LiveRealtimeOption, VoiceModelInfo } from "../../../shared/ipc";
import { pressFailed } from "../press-failed";
import "./handson-live.css";
import {
  betterHearingFor,
  EARLY_SUPPORT,
  voiceModelForLanguage,
} from "../../../shared/voice-languages";
import type { BotProfile } from "../data";
import { LANGUAGE_OPTIONS, t } from "../i18n";
import { learnWord } from "../learn-words";
import { lightLook } from "../light-way";
import { instantCommand } from "../live-instant";
import { liveIntent } from "../live-intent";
import { RealtimeAudio } from "../live-realtime-audio";
import {
  earlierVoiceChoice,
  pickLiveDictation,
  setSpokenLanguage,
  sizeLabel,
  spokenLanguage,
  voiceLanguageRows,
} from "../live-voice";
import { LocalDictation, warmDictation } from "../local-dictation";
import { language } from "../preferences";
import type { SpokenBot } from "../spoken-request";
import {
  cleanVoiceError,
  loadVoiceState,
  speakingId,
  speakText,
  stopSpeaking,
  updateVoiceSettings,
  voiceLanguage,
  voiceState,
} from "../voice-store";
import { AgentAvatar } from "./AgentAvatar";
import DiveHelperOffer from "./DiveHelperOffer";
import { lt } from "./live-text";

const CALL_TRIED = "sahkarmi.callTried";
/** Whether this person has spoken in a call before (the first-Call card shows until then). */
function callTried(): boolean {
  try {
    return localStorage.getItem(CALL_TRIED) === "1";
  } catch {
    return false;
  }
}
function markCallTried() {
  try {
    localStorage.setItem(CALL_TRIED, "1");
  } catch {
    // Shown again next call: harmless.
  }
}

/** A language's name in the app's own language (Deutsch, বাংলা…), from the browser's data. */
function languageLabel(code: string): string {
  try {
    return new Intl.DisplayNames([language()], { type: "language" }).of(code) ?? code;
  } catch {
    return LANGUAGE_OPTIONS.find((option) => option.code === code)?.label ?? code;
  }
}

/**
 * Sahkarmi Hands-on Live in a coworker's chat. The owner talks (or types) while the coworker sees
 * the screen; everything that hears the owner runs on this computer:
 *
 * - The microphone stays open and the local voice model turns each phrase into text, with text
 *   appearing while the owner is still speaking.
 * - The moment the owner starts speaking, a spoken reply stops (interrupting works like talking
 *   over someone). A phrase said while the coworker works goes in as a correction (steer).
 * - Each phrase goes to the coworker with the current screen when it changed. Models that read
 *   images see it; for others it is a file. The coworker can then point (desktop_show) or act.
 * - Replies are read aloud with the local voice when "Speak replies" is on.
 *
 * Nothing runs until Start; Stop (or leaving the chat) closes the microphone, the screen watcher
 * and any voice playing.
 */

type LivePhase =
  | "off"
  | "preparing"
  | "authorizing"
  | "listening"
  | "hearing"
  | "thinking"
  | "speaking";

/** The app's own commands, run where the app is: in this window, or asked of the main one. */
export interface AppByVoice {
  place: (said: string) => Promise<{ id: string; place: string } | null>;
  find: (query: string) => Promise<unknown>;
  describe: () => Promise<string>;
  run: (
    id: string,
    args?: Record<string, string>,
    sessionId?: string,
  ) => Promise<{ done: boolean; line: string; undo?: () => unknown }>;
}

export interface HandsOnLiveProps {
  /** Shown in the pop-up window (B0): it fills the window and belongs to no coworker. */
  popup?: boolean;
  /** The person chose this coworker; else the session has none and this one does work on the PC. */
  chosen?: boolean;
  app?: AppByVoice;
  /** The answer of a command that waited for the owner's OK (from the main window). */
  appLine?: { id: number; text: string; undo?: () => unknown } | null;
  /** Shows the coworker's chat; without it the message box here takes the focus. */
  onOpenChat?: () => void;
  /** "Learn this process" (F8): opens its card in the main window. */
  onLearn?: () => void;
  botId: string;
  botName: string;
  /** Stops the coworker's current task (spoken "stop", "cancel", "wait"…). */
  onStopTask: () => void;
  /** The team, so Open Dive can give work to any coworker by name (B0). */
  team?: SpokenBot[];
  /** Sends words to another coworker; true when it was accepted. */
  onGiveWork?: (botId: string, text: string) => Promise<boolean>;
  /** Stops what another coworker is doing. */
  /** False when nothing was running. */
  onStopCoworker?: (botId: string) => Promise<boolean>;
  /** The coworker is working on a task now. */
  busy: boolean;
  /** The coworker's latest finished reply, to read aloud. */
  latestReply: { id: string; body: string } | null;
  /** What the coworker said since the person's last words, also while its job goes on. */
  answer?: { id: string; body: string; whole: boolean } | null;
  /** The chat's messages and running turn: what the coworker is doing now, for the panel. */
  messages?: readonly { turnId?: string; tool?: { name: string } }[];
  turnId?: string | null;
  /** Set (a new number each time) when the Hands-on shortcut asks Live to start here. */
  autostart?: number;
  onSend: (text: string, attachmentIds: string[]) => Promise<boolean>;
  onClose: () => void;
  /** The coworker, for the card's portrait. */
  bot?: BotProfile;
  /** An approval card is showing under the call: "Try saying" folds to one line. */
  approvalShowing?: boolean;
  /** The person is needed elsewhere (a request, a sign-in field, a question): one line only. */
  folded?: boolean;
  /**
   * A coworker waits for a typed value (a sign-in field). Nothing heard is shown, sent, queued
   * or streamed meanwhile: a spoken address or password must never reach a task, the chat or a
   * log (owner, 19 Dec).
   */
  secureWaiting?: boolean;
  /** Whether "Try saying" shows, so the chat holds its own tip back (one tip at a time). */
  onTryShowing?: (showing: boolean) => void;
}

/** Instant commands that are safe to run from half a phrase (each is undone just as easily). */
const EARLY = new Set(["scroll", "show", "tab"]);

export function HandsOnLive(props: HandsOnLiveProps) {
  loadVoiceState();
  const [phase, setPhase] = createSignal<LivePhase>("off");
  const [partial, setPartial] = createSignal("");
  const [heard, setHeard] = createSignal("");
  /** The last app command's one line ("Opened Settings › Phone"), with Undo for 8 seconds. */
  /** A short phrase held for "Did you mean …?" instead of becoming a task. */
  const [held, setHeld] = createSignal<string | null>(null);
  const [appLine, setAppLine] = createSignal<{ text: string; undo?: () => unknown } | null>(null);
  /** Ask-when-unsure: "open Settings" names a Sahkarmi place and a control in the app in front. */
  const [asking, setAsking] = createSignal<{ id: string; place: string; app: string } | null>(null);
  /** The first-Call card: three things to say, until the first phrase of the first call. */
  const [firstCall, setFirstCall] = createSignal(!callTried());
  // With an approval waiting or a short window, "Try saying" is one line; More opens the three.
  const [short, setShort] = createSignal(window.innerHeight <= 800);
  const [tryOpen, setTryOpen] = createSignal(false);
  const onResize = () => setShort(window.innerHeight <= 800);
  window.addEventListener("resize", onResize);
  onCleanup(() => window.removeEventListener("resize", onResize));
  const tryShowing = () => firstCall() && !heard() && !partial() && phase() !== "authorizing";
  const tryCompact = () => (props.approvalShowing || short()) && !tryOpen();
  // One tip at a time: while "Try saying" shows, the chat holds its own tip back.
  createEffect(() => props.onTryShowing?.(tryShowing()));
  onCleanup(() => props.onTryShowing?.(false));
  let appLineTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(appLineTimer));
  /** The owner's OK for a spoken command above level 1: the normal card, bound to this session. */
  const askOwner = async (title: string, critical: boolean): Promise<boolean> => {
    const answer = await liveApi()
      .askCommand?.({
        sessionId,
        title,
        details: `Asked by voice during a call: ${title}`,
        critical,
      })
      .catch(() => null);
    return answer?.approved === true;
  };
  function showAppLine(outcome: { done: boolean; line: string; undo?: () => unknown }) {
    clearTimeout(appLineTimer);
    setAppLine({ text: outcome.line, undo: outcome.undo });
    appLineTimer = setTimeout(
      () => setAppLine((line) => (line ? { text: line.text } : null)),
      8_000,
    );
  }
  const appByVoice = async (): Promise<AppByVoice> => {
    if (props.app) return props.app;
    const voice = await import("../app-voice");
    return {
      place: voice.spokenPlace,
      find: (query) => voice.findAppCommands(query),
      describe: async () => voice.describeAppState(),
      run: (id, args = {}, session) =>
        voice.runAppCommand(id, args, session ? askOwner : undefined, showAppLine),
    };
  };
  createEffect(
    on(
      () => props.appLine?.id,
      () => {
        const line = props.appLine;
        if (line) showAppLine({ done: true, line: line.text, undo: line.undo });
      },
    ),
  );
  const chosen = () => props.chosen !== false;
  /** Whose name the session carries: the chosen coworker, else Open Dive itself. */
  const title = () => (chosen() ? props.botName : t("lvTitle"));
  /** The coworker this session may use the PC through now; null until the first work on it. */
  let heldFor: string | null = null;
  /** Work on this PC began in this session: the faster helper may be offered now. */
  const [pcWork, setPcWork] = createSignal(false);
  /** One app command of the live model: found, run or described here, answered to main. */
  async function answerApp(event: Extract<LiveRealtimeEvent, { type: "app" }>) {
    const app = await appByVoice();
    let text: string;
    try {
      if (event.tool === "find_commands") {
        const query = typeof event.args.query === "string" ? event.args.query : "";
        text = JSON.stringify(await app.find(query));
      } else if (event.tool === "describe_app_state") {
        text = await app.describe();
      } else {
        const id = typeof event.args.id === "string" ? event.args.id : "";
        let args: Record<string, string> = {};
        try {
          const parsed: unknown = JSON.parse(String(event.args.args_json ?? "{}"));
          if (parsed && typeof parsed === "object") {
            args = Object.fromEntries(
              Object.entries(parsed).map(([key, value]) => [key, String(value)]),
            );
          }
        } catch {
          // No words given: a command that needs some says so.
        }
        const outcome = await app.run(id, args, sessionId);
        if (outcome.done) {
          clearTimeout(appLineTimer);
          setAppLine({ text: outcome.line, undo: outcome.undo });
          appLineTimer = setTimeout(
            () => setAppLine((line) => (line ? { text: line.text } : null)),
            8_000,
          );
        }
        text = `${outcome.done ? "Done" : "Not done"}: ${outcome.line}`;
      }
    } catch (error) {
      text = `Failed: ${error instanceof Error ? error.message : String(error)}`;
    }
    await liveApi()
      .appReply?.(event.requestId, text)
      .catch(() => undefined);
  }
  const [level, setLevel] = createSignal(0);
  const [problem, setProblem] = createSignal<string | null>(null);
  const [speakReplies, setSpeakReplies] = createSignal(true);
  let dictation: LocalDictation | null = null;
  let spokenReplyId: string | null = null;
  // This Live session's name, and when the owner began the phrase being handled.
  let sessionId = "";
  // An instant command already run from the words so far (start early), and when the last
  // phrase for the coworker ended (to time its first step).
  let earlyCommand = "";
  let firstStepFrom = 0;
  // The microphone is muted from the panel or the chat: nothing is heard or sent.
  const [micPaused, setMicPaused] = createSignal(false);
  let speechStartedAt = 0;

  // The AI that runs Live: this computer (free), or a provider's realtime model on the owner's
  // own saved key, which hears the owner and sees the screen live and talks back.
  const [realtimeChoices, setRealtimeChoices] = createSignal<LiveRealtimeOption[]>([]);
  const [engine, setEngine] = createSignal("local");
  const [modelSaid, setModelSaid] = createSignal("");
  let realtimeAudio: RealtimeAudio | null = null;
  let stopRealtimeEvents: (() => void) | null = null;
  let ownerWords = "";
  let ownerTimer: ReturnType<typeof setTimeout> | undefined;
  let speakingTimer: ReturnType<typeof setInterval> | undefined;
  let modelTurnDone = true;
  /** The model handed a task to the coworker; its finished reply goes back to the model. */
  let awaitingTask = false;
  /** The coworker's latest reply when the task was handed over: older replies are not its result. */
  let replyBeforeTask: string | null = null;
  void window.sahkarmi.live
    ?.realtimeOptions?.()
    .then(setRealtimeChoices)
    .catch(() => undefined);
  const usingRealtime = () => engine() !== "local";
  const liveApi = () => {
    const api = window.sahkarmi.live;
    if (!api) throw new Error("Calls are not available.");
    return api;
  };
  const engineLabel = (option: LiveRealtimeOption) =>
    lt("lvEngineKey", {
      provider: option.provider === "gemini" ? "Gemini Live" : "OpenAI Realtime",
      name: option.name,
    });

  // The owner's pick in the "Listen in" list; until then the chosen or best-fitting model.
  const [choice, setChoice] = createSignal<string | null>(null);
  // The app's 17 languages, alphabetical in the app's language (no region first), each with the
  // one model that hears it; a 0.41 choice outside them stays as one extra row (reviewer, 20 Dec).
  const languageRows = createMemo(() =>
    voiceLanguageRows(voiceState()?.models ?? [], lightLook())
      .map((row) => ({ ...row, label: rowLabel(row.code, row.model) }))
      .sort((left, right) => left.label.localeCompare(right.label, language())),
  );
  const earlierChoice = createMemo(() =>
    earlierVoiceChoice(
      voiceState()?.models ?? [],
      voiceState()?.settings.dictationModel,
      lightLook(),
    ),
  );
  const model = createMemo(() => {
    const state = voiceState();
    if (!state) return null;
    const picked = choice();
    return (
      (picked && state.models.find((candidate) => candidate.id === picked)) ||
      pickLiveDictation(state.models, state.settings.dictationModel, language(), lightLook())
    );
  });
  const ready = () => model()?.installed === true;
  const languageName = (code = voiceLanguage()) => languageLabel(code);
  /** What the Call's model hears: its one language, or the chosen language for a many-language model. */
  const heardLanguage = () => {
    const languages = model()?.languages ?? [];
    const only = languages.length === 1 ? languages[0] : undefined;
    if (only === "hi-en") return `${languageLabel("hi")} + ${languageLabel("en")}`;
    return languageLabel(only && only !== "auto" ? only : voiceLanguage());
  };
  const percentOf = (current: VoiceModelInfo | null | undefined) => {
    if (!current || current.phase !== "downloading" || !current.sizeBytes) return null;
    return Math.min(99, Math.round((current.receivedBytes / current.sizeBytes) * 100));
  };
  const downloadPercent = () => percentOf(model());
  // The computer's own voice speaks this language: replies need nothing downloaded.
  const systemSpeaks = () => voiceState()?.systemVoiceLanguages?.includes(voiceLanguage()) === true;
  // The spoken-reply voice for the voice language, if one exists.
  const replyVoice = createMemo(() => {
    const code = voiceLanguage();
    return (
      voiceState()?.models.find(
        (candidate) => candidate.type === "speech" && candidate.languages.includes(code),
      ) ?? null
    );
  });

  /** No voice model on this computer yet: the first Call asks what the person will speak. */
  const firstVoice = () =>
    !voiceState()?.models.some(
      (candidate) => candidate.type === "dictation" && candidate.installed,
    );
  /** The first Call's choices: the app language's own model, and English beside it. */
  const speakChoices = createMemo(() => {
    const all = voiceState()?.models.filter((candidate) => candidate.type === "dictation") ?? [];
    const ids = [voiceModelForLanguage(language(), lightLook()), "english-fast"];
    return ids
      .filter((id, index) => id && ids.indexOf(id) === index)
      .map((id) => all.find((candidate) => candidate.id === id))
      .filter((candidate): candidate is VoiceModelInfo => Boolean(candidate));
  });
  /**
   * The model on this computer cannot hear the language the person speaks (their own answer,
   * else the app's language): the one that can. The app's language is only a guess, so the
   * Call asks once instead of warning (owner's screenshot, 22 Dec: Bangla voice, English app).
   */
  const betterVoice = createMemo(() => {
    const current = model();
    const state = voiceState();
    if (!current?.installed || !state) return null;
    const code = (spokenLanguage() ?? language()).toLowerCase().split("-")[0] ?? "";
    const hears = (candidate: VoiceModelInfo) =>
      candidate.languages.some(
        (heard) => heard === "auto" || heard === code || (heard === "hi-en" && code === "hi"),
      );
    if (hears(current)) return null;
    const better = pickLiveDictation(state.models, null, code, lightLook());
    return better && better.id !== current.id ? better : null;
  });
  /** The language a model hears, to remember as the person's answer. */
  const languageOf = (candidate: VoiceModelInfo) => {
    const [code] = candidate.languages;
    if (code === "hi-en") return "hi";
    return code && code !== "auto" ? code : voiceLanguage();
  };
  /** The once-asked question: the voice on this computer, or the one for the app's language. */
  const speakAgain = createMemo(() => {
    const better = betterVoice();
    const current = model();
    if (!better || !current || spokenLanguage()) return [];
    return [current, better];
  });
  /** The person's answer to "What will you speak?": remembered, and that voice is used. */
  async function answerSpeak(candidate: VoiceModelInfo) {
    setSpokenLanguage(languageOf(candidate));
    await pick(candidate.id);
  }

  async function download(id = model()?.id) {
    if (!id) return;
    setProblem(null);
    try {
      const size = voiceState()?.models.find((candidate) => candidate.id === id)?.sizeBytes ?? 0;
      const ask = await (await import("../voice-download")).installVoiceModel(id, size);
      if (ask) setProblem(ask);
    } catch (error) {
      setProblem(cleanVoiceError(error));
    }
  }

  /** Picking a model in the list makes it the voice everywhere once it is on this computer. */
  async function pick(id: string) {
    setChoice(id);
    const picked = voiceState()?.models.find((candidate) => candidate.id === id);
    if (picked?.installed) await updateVoiceSettings({ dictationModel: id }).catch(() => undefined);
  }

  // A picked model that finishes downloading becomes the voice everywhere (Chat, Live, Settings).
  createEffect(() => {
    const current = model();
    if (current?.installed && choice() === current.id) {
      if (voiceState()?.settings.dictationModel !== current.id) {
        void updateVoiceSettings({ dictationModel: current.id }).catch(() => undefined);
      }
    }
  });

  /** A language row: the language in the app's language, its model's size, ✓ when here. */
  function rowLabel(code: string, candidate: VoiceModelInfo): string {
    return `${languageLabel(code)} · ${sizeLabel(candidate.sizeBytes)}${candidate.installed ? " ✓" : ""}`;
  }

  /** The row the list shows as chosen: the language the model is told, or the one it hears. */
  const chosenRow = () => {
    const current = model();
    if (!current) return "";
    if (earlierChoice()?.id === current.id) return `model:${current.id}`;
    const told = voiceState()?.settings.dictationLanguage ?? "";
    // The language it is told, when it hears it (Italian on Whisper small after Better hearing).
    if (told && current.languages.includes(told)) return told;
    const app = language().split("-")[0] ?? "";
    if (voiceModelForLanguage(app, lightLook()) === current.id) return app;
    return languageRows().find((row) => row.model.id === current.id)?.code ?? "";
  };

  /** Picking a language row: its model, told which language to expect (shared Whisper). */
  async function pickRow(value: string) {
    if (value.startsWith("model:")) return pick(value.slice("model:".length));
    const id = voiceModelForLanguage(value, lightLook());
    if (!id) return;
    await updateVoiceSettings({ dictationLanguage: value }).catch(() => undefined);
    setSpokenLanguage(value);
    await pick(id);
  }

  /** A model's line in the list: its language in the app's language, its size, ✓ when here. */
  function modelLabel(candidate: VoiceModelInfo): string {
    const [code] = candidate.languages;
    const name =
      code === "auto"
        ? lt("lvManyLanguages")
        : code === "hi-en"
          ? "Hinglish"
          : languageLabel(code ?? "");
    // A language the system has no name for (Bodo…) keeps the catalog's own language name.
    const shown = name === code ? candidate.name.replace(/\s*\(.*\)\s*$/, "") : name;
    return `${shown} · ${sizeLabel(candidate.sizeBytes)}${candidate.installed ? " ✓" : ""}`;
  }

  /**
   * Each start gets a number; Stop moves it on. A start still waiting (on the voice model, the
   * main process or the microphone) when Stop comes sees its number is old and undoes what it
   * opened, so nothing turns back on after Stop.
   */
  let startRun = 0;
  /** When this Call started, for the length count; 0 when none is on. */
  let callStartedAt = 0;
  const stale = (run: number) => run !== startRun;
  /** A start Stop overtook: close what it opened since, and tell the main process again. */
  async function abandon() {
    dictation?.cancel();
    dictation = null;
    realtimeAudio?.stop();
    realtimeAudio = null;
    stopRealtimeEvents?.();
    stopRealtimeEvents = null;
    clearInterval(speakingTimer);
    await window.sahkarmi.live?.stop(props.botId).catch(() => undefined);
  }

  async function start() {
    const run = ++startRun;
    sessionId = crypto.randomUUID();
    callStartedAt = performance.now();
    if (usingRealtime()) return startRealtime(run);
    const current = model();
    if (!current?.installed) return;
    setProblem(null);
    setPhase("preparing");
    try {
      if (voiceState()?.settings.dictationModel !== current.id) {
        await updateVoiceSettings({ dictationModel: current.id });
      }
      if (stale(run)) return;
      void warmDictation();
      await window.sahkarmi.live?.start();
      if (stale(run)) return abandon();
      dictation = new LocalDictation(
        {
          onSpeechStart: () => {
            speechStartedAt = Date.now();
            earlyCommand = "";
            // Talking over a reply stops it, like talking over a person.
            if (speakingId()) stopSpeaking();
            setPhase("hearing");
          },
          onPartial: (text) => {
            if (props.secureWaiting) return false;
            setPartial(text);
            void runEarly(text);
            // "Stop", "open approvals": whole already, so it need not wait out the long pause.
            return liveIntent(text).kind !== "say" || instantCommand(text) !== null;
          },
          onText: (text, endedAt) => void send(text, endedAt),
          onLevel: setLevel,
          onError: (message) => setProblem(message),
        },
        { pauseMs: 1_500, partialEveryMs: 700 },
      );
      await dictation.start();
      if (stale(run)) return abandon();
    } catch (error) {
      if (stale(run)) return abandon();
      setProblem(micFault(error));
      await stop();
      return;
    }
    await authorizeSession(run);
  }

  /** No microphone, or not allowed: the app's own words. The browser's are English and raw. */
  function micFault(error: unknown): string {
    const name = (error as { name?: string } | null)?.name;
    if (name === "NotFoundError") return t("voiceNoMic");
    if (name === "NotAllowedError" || name === "SecurityError") return t("voiceMicDenied");
    return lt("lvMicProblem", { reason: cleanVoiceError(error) });
  }

  async function startRealtime(run: number) {
    setProblem(null);
    setModelSaid("");
    setPhase("preparing");
    try {
      await liveApi().start();
      if (stale(run)) return abandon();
      stopRealtimeEvents = liveApi().onRealtimeEvent(onRealtime);
      const { inputRate } = await liveApi().realtimeStart(engine(), props.botName);
      if (stale(run)) return abandon();
      realtimeAudio = new RealtimeAudio();
      await realtimeAudio.startMic(
        inputRate,
        (pcm16) => {
          if (!micPaused() && !props.secureWaiting)
            void liveApi()
              .realtimeAudio(pcm16)
              .catch(() => undefined);
        },
        setLevel,
      );
      if (stale(run)) return abandon();
      speakingTimer = setInterval(() => {
        if (realtimeAudio?.playing) {
          if (phase() === "listening" || phase() === "thinking") setPhase("speaking");
        } else if (phase() === "speaking") {
          setPhase(props.busy ? "thinking" : "listening");
        }
      }, 250);
    } catch (error) {
      if (stale(run)) return abandon();
      setProblem(micFault(error));
      await stop();
      return;
    }
    await authorizeSession(run);
  }

  function onRealtime(event: LiveRealtimeEvent) {
    if (phase() === "off") return;
    switch (event.type) {
      case "state":
        if (event.state === "closed" || event.state === "error") {
          setProblem(event.detail ? `${event.state}: ${event.detail}` : event.state);
          void stop();
        }
        return;
      case "audio":
        if (speakReplies()) realtimeAudio?.play(event.pcm16, event.rate);
        return;
      case "interrupted":
        realtimeAudio?.interrupt();
        // The cut-off turn is over: the model's next words start a new line.
        modelTurnDone = true;
        setPhase("hearing");
        return;
      case "transcript":
        if (event.role === "owner") {
          ownerHeard(event.text, event.final);
          return;
        }
        if (event.text) {
          if (ownerWords) settleOwnerWords();
          setModelSaid((said) => (modelTurnDone ? event.text : said + event.text));
          modelTurnDone = false;
        } else if (event.final) {
          modelTurnDone = true;
        }
        return;
      case "app":
        void answerApp(event);
        return;
      case "task":
        awaitingTask = true;
        replyBeforeTask = props.latestReply?.id ?? null;
        void (async () => {
          const screen =
            (await liveApi()
              .attachScreen(true)
              .catch(() => [])) ?? [];
          await props.onSend(
            event.task,
            screen.map((attachment) => attachment.id),
          );
        })();
        return;
    }
  }

  /** The owner's words as the provider transcribes them; a short pause ends a phrase. */
  function ownerHeard(text: string, final: boolean) {
    if (!ownerWords) speechStartedAt = Date.now();
    ownerWords = final ? text : ownerWords + text;
    setPartial(ownerWords.trim());
    clearTimeout(ownerTimer);
    if (final) settleOwnerWords();
    else ownerTimer = setTimeout(settleOwnerWords, 700);
  }

  function settleOwnerWords() {
    clearTimeout(ownerTimer);
    const said = ownerWords.trim();
    ownerWords = "";
    setPartial("");
    // The owner finished a phrase: back to listening (or working) until the model answers.
    if (phase() === "hearing") setPhase(props.busy ? "thinking" : "listening");
    if (!said) return;
    setHeard(said);
    if (firstCall()) {
      setFirstCall(false);
      markCallTried();
    }
    void ownerCommand(said);
  }

  /** Stop, yes, no and end Live work the same with a provider's model as on this computer. */
  async function ownerCommand(said: string) {
    const intent = liveIntent(said);
    if (intent.kind === "end-live") {
      await stop();
      return;
    }
    if (intent.kind === "stop") {
      realtimeAudio?.interrupt();
      if (props.busy) props.onStopTask();
      return;
    }
    if (intent.kind === "wait") {
      realtimeAudio?.interrupt();
      return;
    }
    if (intent.kind === "yes" || intent.kind === "no") {
      if (await decideByVoice(intent.kind === "yes")) {
        setHeard(`${said} — ${lt(intent.kind === "yes" ? "lvApprovedVoice" : "lvDeclinedVoice")}`);
      }
    }
  }

  async function authorizeSession(run: number) {
    // One OK for the whole session; the microphone already listens, so "yes" answers it. With no
    // coworker chosen nothing is asked: the app's own commands need no hold on this PC. A
    // provider's live model sees and acts itself, so it always needs one.
    const botId = chosen() || usingRealtime() ? props.botId : "";
    if (botId) setPhase("authorizing");
    const authority = await window.sahkarmi.live
      ?.authorize(botId, sessionId)
      .catch((error: unknown) => ({ allowed: false, reason: cleanVoiceError(error) }));
    if (stale(run) || phase() === "off") return;
    heldFor = authority?.allowed && botId ? botId : null;
    if (authority && !authority.allowed) {
      setProblem(authority.reason);
      await stop();
      return;
    }
    setPhase(props.busy ? "thinking" : "listening");
  }

  /**
   * The first work on this PC in a session without a coworker, or after the person turned to
   * another one: asks for that coworker's hold on the PC, once.
   */
  async function holdPc(): Promise<boolean> {
    setPcWork(true);
    if (heldFor === props.botId || !sessionId) return true;
    const run = startRun;
    const botId = props.botId;
    setPhase("authorizing");
    const authority = await window.sahkarmi.live
      ?.authorize(botId, sessionId)
      .catch((error: unknown) => ({ allowed: false, reason: cleanVoiceError(error) }));
    if (stale(run) || phase() === "off") return false;
    setPhase(props.busy ? "thinking" : "listening");
    if (authority && !authority.allowed) {
      setProblem(authority.reason);
      return false;
    }
    heldFor = botId;
    return true;
  }

  /** A spoken phrase: a command (stop, yes, no, end Live) or words for the coworker. */
  async function send(text: string, endedAt = performance.now()) {
    const spoken = text.trim();
    if (!spoken) return;
    // A sign-in field is waiting: nothing heard is used, shown or kept.
    if (props.secureWaiting) {
      setPartial("");
      setHeard("");
      setHeld(null);
      return;
    }
    // A held scrap and what follows it are one request.
    const said = held() ? `${held()} ${spoken}` : spoken;
    setPartial("");
    const intent = liveIntent(said);
    if (intent.kind === "end-live") {
      setHeard(said);
      await stop();
      return;
    }
    if (intent.kind === "stop") {
      setHeard(said);
      stopSpeaking();
      if (props.busy) props.onStopTask();
      setPhase("listening");
      return;
    }
    if (intent.kind === "wait") {
      // The voice stops and listens; the task goes on. Only "stop" or "cancel" ends a task.
      stopSpeaking();
      setHeard(props.busy ? `${said} — ${lt("lvStillWorking")}` : said);
      setPhase(props.busy ? "thinking" : "listening");
      return;
    }
    if (intent.kind === "yes" || intent.kind === "no") {
      const decided = await decideByVoice(intent.kind === "yes");
      if (decided) {
        setHeard(`${said} — ${lt(intent.kind === "yes" ? "lvApprovedVoice" : "lvDeclinedVoice")}`);
        return;
      }
      // Nothing waits and the coworker asked nothing: a lone yes or no is not a task.
      if (!props.busy && !props.latestReply?.body.trim().endsWith("?")) {
        setHeard(`${said} — ${lt("lvNothingWaiting")}`);
        return;
      }
    }
    if (firstCall()) {
      setFirstCall(false);
      markCallTried();
    }
    // An answer to "in Sahkarmi or in Excel?": the app's name or "Sahkarmi", in any language.
    const question = asking();
    if (question) {
      setAsking(null);
      const words = said.toLocaleLowerCase();
      if (words.includes("sahkarmi")) {
        await answerAsk(question, "sahkarmi", said);
        return;
      }
      const appWord = question.app.toLocaleLowerCase().split(/\s+/)[0] ?? "";
      if (appWord.length > 1 && words.includes(appWord)) {
        await answerAsk(question, "app", said);
        return;
      }
      // Anything else is a new phrase: the question is dropped and the phrase handled as usual.
    }
    // "Tell Riya to make the sales report", "stop Amit's task": work for another coworker, by
    // name in any of the three scripts. Two Riyas: a question, never a guess (B0).
    if (props.team?.length && props.onGiveWork) {
      const { understandSpoken } = await import("../spoken-request");
      const request = await understandSpoken(said, props.team).catch(() => null);
      const nameOf = (id: string) => props.team?.find((bot) => bot.id === id)?.name ?? "";
      if (request?.kind === "work") {
        const sent = await props.onGiveWork(request.botId, request.text).catch(() => false);
        setHeard(
          `${said} — ${lt(sent ? "lvSentTo" : "lvNotSent", { name: nameOf(request.botId) })}`,
        );
        setPhase("listening");
        return;
      }
      if (request?.kind === "open-bot") {
        const shown = await (await appByVoice()).run(`bot:${request.botId}`).catch(() => null);
        setHeard(shown?.done ? `${said} — ${shown.line}` : said);
        setPhase("listening");
        return;
      }
      if (request?.kind === "stop-task") {
        const stopped = await props.onStopCoworker?.(request.botId).catch(() => false);
        setHeard(
          `${said} — ${lt(stopped ? "lvStoppedFor" : "lvNotStopped", { name: nameOf(request.botId) })}`,
        );
        setPhase("listening");
        return;
      }
      if (request?.kind === "which") {
        const choices = request.choices
          .map((bot) => (bot.role ? `${bot.name} (${bot.role})` : bot.name))
          .join(" / ");
        setHeard(`${said} — ${lt("lvWhichOne", { choices })}`);
        setPhase("listening");
        return;
      }
      if (request?.kind === "no-such-coworker") {
        setHeard(`${said} — ${lt("lvNoSuchCoworker", { name: request.name })}`);
        setPhase("listening");
        return;
      }
    }
    // "Open Settings", "go to the Board": Sahkarmi's own places open at once, by command (never a
    // click inside Sahkarmi), and the card says where it went. When the app in front has a control
    // by the same name, the card asks which one is meant instead of guessing.
    const voice = await appByVoice();
    const place = await voice.place(said).catch(() => null);
    if (place && place.id !== "nav:back" && sessionId) {
      const front = await window.sahkarmi.live
        ?.frontControl?.(sessionId, place.place)
        .catch(() => null);
      if (front?.found) {
        setHeard(said);
        setAsking({ id: place.id, place: place.place, app: front.app });
        setPhase("listening");
        return;
      }
    }
    const opened = place ? await voice.run(place.id).catch(() => null) : null;
    if (opened?.done && place) {
      setHeard(`${said} — ${opened.line}`);
      if (place.id === "go:approvals") await tellWaiting(said);
      setPhase("listening");
      return;
    }
    // An instant command runs at once, without an AI; with no single match it goes to the
    // coworker as words. One already run early from the words so far is not run twice.
    const instant = instantCommand(said);
    if (instant && sessionId) {
      if (!(await holdPc())) return;
      const key = JSON.stringify(instant);
      const done =
        key === earlyCommand ||
        (await window.sahkarmi.live
          ?.instant?.(sessionId, instant)
          .then((result) => result.done)
          .catch(() => false));
      if (done) {
        setHeard(`${said} ✓`);
        if (key !== earlyCommand) note(`instant-${instant.kind}`, endedAt);
        earlyCommand = "";
        return;
      }
    }
    // A scrap ("Now, login with") is not a task: two words or fewer that are not a command are
    // asked about first; the person sends it or lets it go.
    if (said.split(/\s+/).length <= 2) {
      setHeard("");
      setHeld(said);
      return;
    }
    setHeld(null);
    setHeard(said);
    if (!(await holdPc())) return;
    firstStepFrom = endedAt;
    startedFrom = endedAt;
    wordsFrom = endedAt;
    setAnswerBefore(props.answer?.id ?? null);
    const screen = (await window.sahkarmi.live?.attachScreen().catch(() => [])) ?? [];
    const sent = await props.onSend(
      said,
      screen.map((attachment) => attachment.id),
    );
    if (sent && phase() !== "authorizing") setPhase("thinking");
  }

  /**
   * Start early: an undoable instant command (scroll, show, switch tab) runs as soon as the words
   * so far say it, before the pause that ends the phrase. Nothing that clicks, opens, types or
   * navigates away runs early.
   */
  async function runEarly(words: string) {
    const instant = instantCommand(words);
    if (!instant || !EARLY.has(instant.kind) || !sessionId || !heldFor) return;
    const key = JSON.stringify(instant);
    if (earlyCommand === key) return;
    earlyCommand = key;
    const started = performance.now();
    const result = await window.sahkarmi.live?.instant?.(sessionId, instant).catch(() => null);
    if (result?.done) note(`early-${instant.kind}`, started);
    else if (earlyCommand === key) earlyCommand = "";
  }

  /** The person's answer to the ask-when-unsure question (a button or spoken). */
  /** "Show approvals": also says who asks and for what. Deciding stays as it was (B0). */
  async function tellWaiting(said: string) {
    const list = await window.sahkarmi.approvals?.list().catch(() => null);
    if (!list) return;
    const { waitingLine } = await import("../waiting-line");
    const nameOf = (id: string) =>
      props.team?.find((bot) => bot.id === id)?.name ?? (id === props.botId ? props.botName : "");
    const line = waitingLine(list, nameOf) || lt("lvNothingWaiting");
    setHeard(`${said} — ${line}`);
    if (speakReplies()) void speakText(`waiting-${Date.now()}`, line).catch(() => undefined);
  }

  async function answerAsk(
    question: { id: string; place: string; app: string },
    where: "sahkarmi" | "app",
    said = "",
  ) {
    setAsking(null);
    if (where === "sahkarmi") {
      const opened = await (await appByVoice()).run(question.id).catch(() => null);
      setHeard(
        opened?.done ? `${said || question.place} — ${opened.line}` : said || question.place,
      );
      if (opened?.done && question.id === "go:approvals") {
        await tellWaiting(said || question.place);
      }
    } else if (sessionId && (await holdPc())) {
      // Through the same desktop checks as any coworker step (an approval when it matters).
      const result = await window.sahkarmi.live
        ?.instant?.(sessionId, { kind: "click", name: question.place })
        .catch(() => null);
      setHeard(`${said || question.place}${result?.done ? " ✓" : ""}`);
    }
    setPhase("listening");
  }

  /** Measured latency (end of speech, or of the words that triggered it, to the action). */
  function note(kind: string, from: number) {
    void window.sahkarmi.live?.timing?.(kind, performance.now() - from).catch(() => undefined);
  }

  /** "Yes"/"No" answers this coworker's newest waiting approval, if there is one. */
  async function decideByVoice(approve: boolean): Promise<boolean> {
    // Bound to this session and to the moment the owner began speaking (see voice-approval.ts).
    const result = await window.sahkarmi.live
      ?.decideByVoice({ sessionId, approve, heardAt: speechStartedAt || Date.now() })
      .catch(() => null);
    if (result?.reason === "several") setProblem(lt("lvSeveral"));
    // A critical card takes no spoken yes: the owner answers on the phone or with Allow.
    if (result?.reason === "phone-or-button") setProblem(t("lvConfirmPhoneOrButton"));
    return result?.decided === true;
  }

  async function stop() {
    // Part E: how long the Call lasted and that the owner ended it (counts only).
    if (callStartedAt) {
      const lasted = performance.now() - callStartedAt;
      callStartedAt = 0;
      void import("../usage-counts").then((counts) => counts.countLiveEnded(lasted, "stopped"));
    }
    // A start still on its way is now out of date (see startRun).
    startRun += 1;
    dictation?.cancel();
    dictation = null;
    clearTimeout(ownerTimer);
    clearInterval(speakingTimer);
    realtimeAudio?.stop();
    realtimeAudio = null;
    stopRealtimeEvents?.();
    stopRealtimeEvents = null;
    awaitingTask = false;
    ownerWords = "";
    setModelSaid("");
    stopSpeaking();
    if (sessionId) {
      void window.sahkarmi.live?.report?.(sessionId, { phase: "off" })?.catch(() => undefined);
    }
    setMicPaused(false);
    heldFor = null;
    // Live ends: the session's authority over this PC goes with it.
    await window.sahkarmi.live?.stop(props.botId).catch(() => undefined);
    setPhase("off");
    setPartial("");
    setLevel(0);
  }

  // Turned to another coworker: its earlier reply is not news, and is not read out.
  createEffect(
    on(
      () => props.botId,
      () => {
        spokenReplyId = props.latestReply?.id ?? null;
        replyBeforeTask = spokenReplyId;
      },
      { defer: true },
    ),
  );
  // The answer to what was said in this call: shown as text at once, and read aloud when it is
  // whole. The job itself may go on for an hour (31 steps); the person waits for an answer now.
  const [answerBefore, setAnswerBefore] = createSignal<string | null | undefined>(undefined);
  const answerNow = () => {
    const answer = props.answer;
    return answer && answerBefore() !== undefined && answer.id !== answerBefore() ? answer : null;
  };
  createEffect(
    on(
      () => props.botId,
      () => setAnswerBefore(undefined),
      { defer: true },
    ),
  );
  createEffect(
    on(
      () => [answerNow()?.id, answerNow()?.whole, props.busy] as const,
      ([id, whole, busy]) => {
        const answer = answerNow();
        // With the job over, the finished reply below is read; this is for one that goes on.
        if (!answer || !id || !whole || !busy || usingRealtime() || !speakReplies()) return;
        if (phase() !== "thinking" || spokenReplyId === id) return;
        spokenReplyId = id;
        setPhase("speaking");
        void speakText(id, answer.body).then((spoken) => {
          if (!spoken && phase() === "speaking") setPhase(props.busy ? "thinking" : "listening");
        });
      },
      { defer: true },
    ),
  );
  // The coworker finished: read the reply aloud (once), then listen again.
  createEffect(
    on(
      () => [props.busy, props.latestReply?.id] as const,
      ([busy]) => {
        if (phase() === "off" || phase() === "preparing" || phase() === "authorizing") return;
        if (busy) {
          if (phase() !== "hearing") setPhase("thinking");
          return;
        }
        const reply = props.latestReply;
        if (usingRealtime()) {
          // The coworker finished a task the model handed over: the model tells the owner.
          if (
            awaitingTask &&
            reply &&
            reply.id !== replyBeforeTask &&
            reply.id !== spokenReplyId &&
            reply.body.trim()
          ) {
            awaitingTask = false;
            spokenReplyId = reply.id;
            void window.sahkarmi.live
              ?.realtimeText(
                `${props.botName} finished the task. Their report:\n${reply.body.slice(0, 4_000)}\nTell the owner the result briefly.`,
              )
              .catch(() => undefined);
          }
          if (phase() === "thinking") setPhase("listening");
          return;
        }
        if (speakReplies() && reply && reply.id !== spokenReplyId && reply.body.trim()) {
          spokenReplyId = reply.id;
          setPhase("speaking");
          void speakText(reply.id, reply.body).then((spoken) => {
            if (!spoken) setPhase("listening");
          });
          return;
        }
        if (phase() !== "hearing") setPhase("listening");
      },
      { defer: true },
    ),
  );
  createEffect(() => {
    if (!usingRealtime() && phase() === "speaking" && speakingId() === null) {
      setPhase(untrack(() => props.busy) ? "thinking" : "listening");
    }
  });
  // What the coworker is doing now, in a few words: its latest step in the running turn.
  const doingNow = () => {
    const messages = props.messages ?? [];
    if (!props.turnId) return "";
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (!message || message.turnId !== props.turnId || !message.tool) continue;
      const name = message.tool.name
        .replace(/^mcp__[^_]+__/, "")
        .replace(/[_-]+/g, " ")
        .trim();
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
    return "";
  };
  // The coworker's first step after a spoken phrase: how long it took from the end of speech.
  createEffect(() => {
    // Read the reactive values first, so each effect runs again when they change.
    const doing = doingNow();
    if (firstStepFrom && doing) {
      note("coworker-first-step", firstStepFrom);
      firstStepFrom = 0;
    }
  });
  // How long from the end of speech until the task started, and until its first words.
  let startedFrom = 0;
  let wordsFrom = 0;
  createEffect(() => {
    const busy = props.busy;
    if (startedFrom && busy) {
      note("coworker-started", startedFrom);
      startedFrom = 0;
    }
  });
  createEffect(() => {
    const turnId = props.turnId;
    const messages = props.messages ?? [];
    if (!wordsFrom || !turnId) return;
    const said = messages.some(
      (message) =>
        message.turnId === turnId &&
        !message.tool &&
        "author" in message &&
        (message as { author?: string; body?: string }).author === "bot" &&
        Boolean((message as { body?: string }).body?.trim()),
    );
    if (said) {
      note("coworker-first-words", wordsFrom);
      wordsFrom = 0;
    }
  });
  // The main process owns Live's state: every change goes there, and the chat, the small panel
  // and anything else show it from there. Commands from any window come back here once.
  createEffect(() => {
    const current = phase();
    const change = {
      phase: current,
      botId: props.botId,
      botName: title(),
      heard: partial() || heard(),
      doing: current === "speaking" ? modelSaid().slice(0, 120) : doingNow(),
      micPaused: micPaused(),
      problem: problem(),
    };
    if (sessionId) void window.sahkarmi.live?.report?.(sessionId, change)?.catch(() => undefined);
  });
  const stopCommands = window.sahkarmi.live?.onCommand?.((command) => {
    if (command.type === "start") return;
    if (phase() === "off") return;
    if (command.type === "end") void stop();
    else if (command.type === "stop") {
      stopSpeaking();
      realtimeAudio?.interrupt();
      if (props.busy) props.onStopTask();
    } else if (command.type === "mute") {
      setMicPaused(true);
      dictation?.pause();
    } else if (command.type === "unmute") {
      setMicPaused(false);
      dictation?.resume();
    }
  });
  onCleanup(() => stopCommands?.());
  // Opened with one press: it listens at once, as soon as the voice on this computer is known
  // to be ready. Without a voice yet, the setup shows and starting is the person's own press.
  let startedNonce = 0;
  createEffect(() => {
    const nonce = props.autostart ?? 0;
    if (!nonce || nonce === startedNonce || !voiceState()) return;
    startedNonce = nonce;
    if (untrack(phase) === "off" && untrack(ready)) void untrack(start);
  });
  onCleanup(() => void stop());

  // A session that was on and has ended shows "Session ended" until Restart or Close.
  const [ended, setEnded] = createSignal(false);
  let before = "off";
  createEffect(() => {
    const now = phase();
    // A start that failed says why (no microphone); "Session ended" would hide it (A20).
    const failedToStart = before === "preparing" && untrack(problem) !== null;
    if (now !== "off") setEnded(false);
    else if (before !== "off" && !failedToStart) setEnded(true);
    before = now;
  });
  const [gearOpen, setGearOpen] = createSignal(false);
  const [stopKeys, setStopKeys] = createSignal<string | null>(null);
  onMount(() => {
    void window.sahkarmi.live
      ?.shortcut?.()
      .then((state) =>
        setStopKeys(state.enabled && state.registered ? state.stopAccelerator : null),
      )
      .catch(() => undefined);
  });
  const keysText = (accelerator: string) => {
    const mac = document.documentElement.dataset.platform === "darwin";
    return accelerator
      .replace("Control", "Ctrl")
      .replace("Command", mac ? "\u2318" : "Cmd")
      .replace("Alt", mac ? "\u2325" : "Alt");
  };
  const statePill = () =>
    micPaused() && phase() !== "off" ? lt("lvMuted") : phaseText() || lt("lvStopped");
  const sendLiveCommand = (type: "mute" | "unmute") =>
    void window.sahkarmi.live?.command?.({ id: crypto.randomUUID(), type }).catch(() => undefined);
  const focusChat = () =>
    props.onOpenChat
      ? props.onOpenChat()
      : document.querySelector<HTMLElement>(".composer-editor-surface")?.focus();

  /** Replies are to be spoken, and no voice here speaks this language: said, with the way out. */
  const NoReplyVoice = () => (
    <Show when={speakReplies() && !systemSpeaks()}>
      <Show
        when={replyVoice()}
        fallback={
          <p class="handson-live-hint">{lt("lvReplyNone", { language: languageName() })}</p>
        }
      >
        {(voice) => (
          <Show when={!voice().installed}>
            <span class="handson-live-need">
              <button
                type="button"
                disabled={percentOf(voice()) !== null}
                onClick={() => void download(voice().id)}
              >
                {percentOf(voice()) !== null
                  ? lt("lvDownloading", { percent: String(percentOf(voice())) })
                  : lt("lvReplyGet", {
                      language: languageName(),
                      size: sizeLabel(voice().sizeBytes),
                    })}
              </button>
            </span>
          </Show>
        )}
      </Show>
    </Show>
  );

  /**
   * Live is on (the design's floating card): portrait, name and one state pill with End Live;
   * one tinted line for what was heard or what it waits for; the snapshot line; Show me, Mute
   * and Open chat; Stop task with its key and the gear (Speak replies). While an approval waits,
   * the approval card in the chat is the one place that asks: this card only points to it.
   */
  const ActiveCard = () => (
    <div class="handson-card">
      <header class="handson-card-head">
        <Show when={chosen()}>
          <AgentAvatar bot={props.bot} />
        </Show>
        <strong class="handson-card-name">{title()}</strong>
        <span class="handson-card-pill" role="status" data-state={phase()}>
          <span
            class="handson-live-meter"
            style={{ "--live-level": String(level()) }}
            aria-hidden="true"
          />
          {statePill()}
        </span>
        <button type="button" class="handson-card-end own-look" onClick={() => void stop()}>
          {lt("lvEnd")}
        </button>
      </header>
      <Show
        when={phase() === "authorizing"}
        fallback={
          <Show
            when={problem()}
            fallback={
              <Show when={partial() || heard() || (usingRealtime() && modelSaid())}>
                <p class="handson-card-line" aria-live="polite">
                  <span class="handson-card-wave" aria-hidden="true" />
                  {partial() || heard() ? `\u201c${partial() || heard()}\u201d` : modelSaid()}
                </p>
              </Show>
            }
          >
            {(text) => (
              <p class="handson-card-line handson-card-problem" role="alert">
                {text()}
              </p>
            )}
          </Show>
        }
      >
        <p class="handson-card-line" role="status">
          <span class="handson-card-wave" aria-hidden="true" />
          {lt("lvWaitingOk")}
        </p>
      </Show>
      <Show when={!usingRealtime() && !props.secureWaiting && answerNow()}>
        {(answer) => (
          <p class="handson-card-said handson-card-answer" aria-live="polite">
            {answer().body}
          </p>
        )}
      </Show>
      <Show when={appLine()}>
        {(line) => (
          <p class="handson-card-said handson-card-app" role="status">
            {line().text.replace(/ · Undo$/, "")}
            <Show when={line().undo}>
              {(undo) => (
                <button
                  type="button"
                  class="handson-card-undo own-look"
                  onClick={() => {
                    void undo()();
                    setAppLine(null);
                  }}
                >
                  {t("undo")}
                </button>
              )}
            </Show>
          </p>
        )}
      </Show>
      {/* A sign-in field waits: nothing heard is shown or used (owner, 19 Dec). */}
      <Show when={props.secureWaiting && phase() !== "off"}>
        <p class="handson-card-line handson-card-secure" role="status">
          {lt("lvVoiceSecure")}
        </p>
      </Show>
      <Show when={!usingRealtime() && !props.secureWaiting}>
        <NoReplyVoice />
      </Show>
      {/* Which language the call listens in, with one click to change it. */}
      <Show when={!usingRealtime() && phase() !== "off" && !props.secureWaiting}>
        <p class="handson-card-quiet handson-card-listening">
          {lt("lvListeningIn", { language: heardLanguage() })}{" "}
          <button type="button" class="link-button" onClick={() => setGearOpen(true)}>
            {lt("lvChange")}
          </button>
        </p>
      </Show>
      {/* A short scrap is not a task: ask first. */}
      <Show when={held()}>
        {(text) => (
          <div class="handson-card-ask" aria-live="polite">
            <p>{lt("lvDidYouMean", { text: text() })}</p>
            <div>
              <button
                type="button"
                class="handson-card-button own-look"
                onClick={() => {
                  const value = text();
                  setHeld(null);
                  setHeard(value);
                  setAnswerBefore(props.answer?.id ?? null);
                  void props.onSend(value, []);
                }}
              >
                {lt("lvSendIt")}
              </button>
              <button
                type="button"
                class="handson-card-button own-look"
                onClick={() => setHeld(null)}
              >
                {lt("lvDiscard")}
              </button>
            </div>
          </div>
        )}
      </Show>
      <Show when={pcWork()}>
        <DiveHelperOffer />
      </Show>
      <Show when={asking()}>
        {(question) => (
          <div class="handson-card-ask" aria-live="polite">
            <p>
              {lt("lvAskWhich", {
                place: question().place.charAt(0).toLocaleUpperCase() + question().place.slice(1),
                app: question().app,
              })}
            </p>
            <div>
              <button
                type="button"
                class="handson-card-button own-look"
                onClick={() => void answerAsk(question(), "sahkarmi")}
              >
                {lt("lvInSahkarmi")}
              </button>
              <button
                type="button"
                class="handson-card-button own-look"
                onClick={() => void answerAsk(question(), "app")}
              >
                {lt("lvInApp", { app: question().app })}
              </button>
            </div>
          </div>
        )}
      </Show>
      <Show when={tryShowing() && tryCompact()}>
        <p class="handson-card-try handson-card-try-line">
          <span class="handson-card-try-title">{lt("lvTryTitle")}</span> <b>{lt("lvTryApp")}</b>{" "}
          <button type="button" class="link-button" onClick={() => setTryOpen(true)}>
            {t("navMore")}
          </button>
        </p>
      </Show>
      <Show when={tryShowing() && !tryCompact()}>
        <div class="handson-card-try">
          <p class="handson-card-try-title">{lt("lvTryTitle")}</p>
          <ul>
            <li>
              <b>{lt("lvTryApp")}</b> {lt("lvTryAppKind")}
            </li>
            <li>
              <b>{lt("lvTryLook")}</b> {lt("lvTryLookKind")}
            </li>
            <li>
              <b>{lt("lvTryAct")}</b> {lt("lvTryActKind")}
            </li>
          </ul>
        </div>
      </Show>
      <Show when={usingRealtime() && modelSaid() && (partial() || heard())}>
        <p class="handson-card-said" aria-live="polite">
          {modelSaid()}
        </p>
      </Show>
      <p class="handson-card-quiet">
        <Show when={chosen()} fallback={lt("lvPcBy", { name: props.botName })}>
          {lt("lvScreen", { name: props.botName })}. {lt("lvSnapshots")}
        </Show>
      </p>
      <div class="handson-card-actions">
        <button
          type="button"
          class="handson-card-primary own-look"
          disabled={phase() === "authorizing"}
          onClick={() => props.onSend(lt("lvShowMeAsk"), [])}
        >
          {lt("lvShowMe")}
        </button>
        <button
          type="button"
          class="handson-card-button own-look"
          aria-pressed={micPaused()}
          onClick={() => sendLiveCommand(micPaused() ? "unmute" : "mute")}
        >
          {micPaused() ? lt("lvUnmute") : lt("lvMute")}
        </button>
        <button type="button" class="handson-card-link own-look" onClick={focusChat}>
          {lt("lvOpenChat")}
        </button>
      </div>
      <footer class="handson-card-foot">
        <button
          type="button"
          class="handson-card-link own-look"
          disabled={!props.busy}
          onClick={() => props.onStopTask()}
        >
          {lt("lvStopTask")}
        </button>
        <Show when={stopKeys()}>
          {(keys) => <kbd class="handson-card-keys">{keysText(keys())}</kbd>}
        </Show>
        <span class="handson-card-spacer" />
        <div class="handson-card-gear-wrap">
          <button
            type="button"
            class="handson-card-gear own-look"
            aria-label={lt("lvSettings")}
            title={lt("lvSettings")}
            aria-expanded={gearOpen()}
            onClick={() => setGearOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7.3 7.3 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.3 7.3 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />
            </svg>
          </button>
          <Show when={gearOpen()}>
            <div class="handson-card-menu">
              <label class="handson-live-voice">
                <input
                  type="checkbox"
                  checked={speakReplies()}
                  onChange={(event) => {
                    setSpeakReplies(event.currentTarget.checked);
                    if (!event.currentTarget.checked) stopSpeaking();
                  }}
                />
                {lt("lvSpeakReplies")}
              </label>
            </div>
          </Show>
        </div>
      </footer>
    </div>
  );

  /** Live has ended: what was released, and Restart. */
  const EndedCard = () => (
    <div class="handson-card">
      <header class="handson-card-head">
        <Show when={chosen()}>
          <AgentAvatar bot={props.bot} />
        </Show>
        <strong class="handson-card-name">{title()}</strong>
        {/* The talk ended, not the task: say the same as the chat's header (owner, 22 Dec). */}
        <span class="handson-card-pill" data-state={props.busy ? "thinking" : "off"}>
          {props.busy ? lt("lvThinking") : lt("lvStopped")}
        </span>
        <button
          type="button"
          class="handson-card-close own-look"
          aria-label={lt("lvClose")}
          title={lt("lvClose")}
          onClick={() => {
            setEnded(false);
            props.onClose();
          }}
        >
          ×
        </button>
      </header>
      <p class="handson-card-line">
        <span class="handson-card-wave" aria-hidden="true" />
        {props.busy ? lt("lvEndedBusy") : lt("lvEnded")}
      </p>
      <p class="handson-card-quiet">{lt("lvEndedLine")}</p>
      <div class="handson-card-actions">
        <button type="button" class="handson-card-primary own-look" onClick={() => void start()}>
          {lt("lvRestart")}
        </button>
        <Show when={props.busy}>
          <button
            type="button"
            class="handson-card-link own-look"
            onClick={() => props.onStopTask()}
          >
            {lt("lvStopTask")}
          </button>
        </Show>
        <button type="button" class="handson-card-link own-look" onClick={focusChat}>
          {lt("lvOpenChat")}
        </button>
      </div>
    </div>
  );

  const phaseText = () =>
    ({
      off: "",
      preparing: lt("lvPreparing"),
      authorizing: lt("lvPreparing"),
      listening: lt("lvListening"),
      hearing: lt("lvHearing"),
      thinking: lt("lvThinking"),
      speaking: lt("lvSpeaking"),
    })[phase()];

  return (
    <section
      class="handson-live"
      classList={{
        "handson-live-active": phase() !== "off",
        "handson-live-popup": props.popup === true,
      }}
      aria-label={t("lvTitle")}
    >
      <Show when={phase() !== "off"}>
        <ActiveCard />
      </Show>
      <Show when={phase() === "off" && ended()}>
        <EndedCard />
      </Show>
      <Show when={phase() === "off" && !ended()}>
        <header class="handson-live-head">
          <strong>{t("lvTitle")}</strong>
          {/* The name is the owner's (never translated); this line says what it does. */}
          <span class="handson-live-what">{t("topHandsOnHint")}</span>
          <Show when={phase() !== "off"}>
            <span class="handson-live-state" role="status" data-state={phase()}>
              <span
                class="handson-live-meter"
                style={{ "--live-level": String(level()) }}
                aria-hidden="true"
              />
              {phaseText()}
            </span>
          </Show>
          <button
            type="button"
            class="handson-live-close"
            aria-label={lt("lvClose")}
            title={lt("lvClose")}
            onClick={() => {
              void stop();
              props.onClose();
            }}
          >
            ×
          </button>
        </header>
      </Show>

      <Show when={phase() === "off"}>
        <p class="handson-live-hint">
          {chosen() ? lt("lvHint", { name: props.botName }) : lt("lvHintApp")}
        </p>
        <Show when={props.onLearn}>
          <button type="button" class="link-button" onClick={() => props.onLearn?.()}>
            {learnWord("learn")}
          </button>
        </Show>
      </Show>
      <Show when={phase() === "off" && !ended() && problem()}>
        {(text) => (
          <p class="handson-live-problem" role="alert">
            {text()}
          </p>
        )}
      </Show>

      {/* Language and voice: the same choice Chat voice typing and Settings › Voice use. */}
      <Show when={phase() === "off" && realtimeChoices().length > 0}>
        <div class="handson-live-row">
          <label class="handson-live-field">
            <span>{lt("lvEngine")}</span>
            <select value={engine()} onChange={(event) => setEngine(event.currentTarget.value)}>
              <option value="local">{lt("lvEngineLocal")}</option>
              <For each={realtimeChoices()}>
                {(option) => <option value={option.connectionId}>{engineLabel(option)}</option>}
              </For>
            </select>
          </label>
        </div>
      </Show>
      {/* Plain words on what it sees, and what a provider's key means. */}
      <Show when={phase() === "off"}>
        <p class="handson-live-hint">
          {usingRealtime() ? lt("lvKeyLive") : lt("lvLocalLook")}
          <Show
            when={
              realtimeChoices().find((option) => option.connectionId === engine())?.provider ===
              "gemini"
            }
          >
            {" "}
            {lt("lvKeyGoogleFree")}
          </Show>
        </p>
      </Show>
      <Show
        when={
          phase() === "off" &&
          !usingRealtime() &&
          (firstVoice() ? speakChoices() : speakAgain()).length
        }
      >
        <fieldset class="handson-live-speak">
          <legend>{lt("lvWhatSpeak")}</legend>
          <For each={firstVoice() ? speakChoices() : speakAgain()}>
            {(candidate) => (
              <label>
                <input
                  type="radio"
                  name="call-speak"
                  checked={!firstVoice() ? false : model()?.id === candidate.id}
                  onChange={() => void answerSpeak(candidate)}
                />
                {/* The name only: the size has its own place beside it (it showed twice). */}
                <span>{modelLabel(candidate).split(" · ")[0]}</span>
                <span class="handson-live-size">{sizeLabel(candidate.sizeBytes)}</span>
              </label>
            )}
          </For>
        </fieldset>
      </Show>
      <Show when={phase() === "off" && !usingRealtime() && !firstVoice()}>
        <div class="handson-live-row">
          <label class="handson-live-field">
            <span>{lt("lvListenIn")}</span>
            <select
              value={chosenRow()}
              onChange={(event) => void pickRow(event.currentTarget.value)}
            >
              <Show when={earlierChoice()}>
                {(earlier) => (
                  <option value={`model:${earlier().id}`}>
                    {lt("lvCurrentChoice", { name: modelLabel(earlier()) })}
                  </option>
                )}
              </Show>
              <For each={languageRows()}>
                {(row) => <option value={row.code}>{row.label}</option>}
              </For>
            </select>
          </label>
          <Show when={model()?.languages.includes("auto")}>
            <label class="handson-live-field">
              <span>{lt("lvSpeechLanguage")}</span>
              <select
                value={voiceState()?.settings.dictationLanguage ?? ""}
                onChange={(event) =>
                  void updateVoiceSettings({ dictationLanguage: event.currentTarget.value }).catch(
                    () => undefined,
                  )
                }
              >
                <option value="">{lt("lvDetect")}</option>
                <For each={LANGUAGE_OPTIONS}>
                  {(option) => <option value={option.code}>{option.label}</option>}
                </For>
              </select>
            </label>
          </Show>
        </div>
        <Show when={EARLY_SUPPORT.includes(chosenRow())}>
          <p class="handson-live-hint">{lt("lvHebrewEarly")}</p>
        </Show>
        <Show
          when={voiceState()?.models.find(
            (candidate) =>
              candidate.id === betterHearingFor(chosenRow(), lightLook()) &&
              candidate.id !== model()?.id,
          )}
        >
          {(better) => (
            <p class="handson-live-hint">
              <button type="button" class="link-button" onClick={() => void pick(better().id)}>
                {lt("lvBetterHearing", { size: sizeLabel(better().sizeBytes) })}
              </button>
            </p>
          )}
        </Show>
        <NoReplyVoice />
      </Show>

      <Show when={phase() === "off" && !ended()}>
        <div class="handson-live-row">
          <label class="handson-live-voice">
            <input
              type="checkbox"
              checked={speakReplies()}
              onChange={(event) => {
                setSpeakReplies(event.currentTarget.checked);
                if (!event.currentTarget.checked) stopSpeaking();
              }}
            />
            {lt("lvSpeakReplies")}
          </label>
          <Show
            when={phase() === "off"}
            fallback={
              <>
                {/* The same command the small panel sends: one path, one state everywhere. */}
                <button
                  type="button"
                  aria-pressed={micPaused()}
                  onClick={() =>
                    void window.sahkarmi.live
                      ?.command?.({
                        id: crypto.randomUUID(),
                        type: micPaused() ? "unmute" : "mute",
                      })
                      .catch(pressFailed)
                  }
                >
                  {micPaused() ? lt("lvUnmute") : lt("lvMute")}
                </button>
                <button type="button" class="handson-live-stop" onClick={() => void stop()}>
                  {lt("lvStop")}
                </button>
              </>
            }
          >
            <Show
              when={usingRealtime() || ready()}
              fallback={
                <Show when={model()}>
                  {(current) => (
                    <span class="handson-live-need">
                      <span>
                        {lt("lvNeedVoice", {
                          language: modelLabel(current()).split(" · ")[0] ?? "",
                          size: sizeLabel(current().sizeBytes),
                        })}
                      </span>
                      <button
                        type="button"
                        class="button-primary"
                        disabled={downloadPercent() !== null}
                        onClick={() => void download()}
                      >
                        {downloadPercent() !== null
                          ? lt("lvDownloading", { percent: String(downloadPercent()) })
                          : lt("lvDownload")}
                      </button>
                    </span>
                  )}
                </Show>
              }
            >
              <button type="button" class="button-primary" onClick={() => void start()}>
                {lt("lvStart")}
              </button>
            </Show>
          </Show>
        </div>
      </Show>
    </section>
  );
}
