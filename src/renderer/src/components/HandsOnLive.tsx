import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import type { VoiceModelInfo } from "../../../shared/ipc";
import "./handson-live.css";
import { LANGUAGE_OPTIONS, t } from "../i18n";
import { liveIntent } from "../live-intent";
import { pickLiveDictation, sizeLabel } from "../live-voice";
import { LocalDictation } from "../local-dictation";
import { language } from "../preferences";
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

export interface HandsOnLiveProps {
  botId: string;
  botName: string;
  /** Stops the coworker's current task (spoken "stop", "cancel", "wait"…). */
  onStopTask: () => void;
  /** The coworker is working on a task now. */
  busy: boolean;
  /** The coworker's latest finished reply, to read aloud. */
  latestReply: { id: string; body: string } | null;
  onSend: (text: string, attachmentIds: string[]) => Promise<boolean>;
  onClose: () => void;
}

export function HandsOnLive(props: HandsOnLiveProps) {
  loadVoiceState();
  const [phase, setPhase] = createSignal<LivePhase>("off");
  const [partial, setPartial] = createSignal("");
  const [heard, setHeard] = createSignal("");
  const [level, setLevel] = createSignal(0);
  const [problem, setProblem] = createSignal<string | null>(null);
  const [speakReplies, setSpeakReplies] = createSignal(true);
  let dictation: LocalDictation | null = null;
  let spokenReplyId: string | null = null;

  // The owner's pick in the "Listen in" list; until then the chosen or best-fitting model.
  const [choice, setChoice] = createSignal<string | null>(null);
  // Downloaded first, then alphabetical in the app's language: no region comes first by design.
  const dictationModels = createMemo(() =>
    (voiceState()?.models.filter((candidate) => candidate.type === "dictation") ?? [])
      .map((candidate) => ({ candidate, label: modelLabel(candidate) }))
      .sort(
        (left, right) =>
          Number(right.candidate.installed) - Number(left.candidate.installed) ||
          left.label.localeCompare(right.label, language()),
      )
      .map(({ candidate }) => candidate),
  );
  const model = createMemo(() => {
    const state = voiceState();
    if (!state) return null;
    const picked = choice();
    return (
      (picked && state.models.find((candidate) => candidate.id === picked)) ||
      pickLiveDictation(state.models, state.settings.dictationModel, language())
    );
  });
  const ready = () => model()?.installed === true;
  const languageName = (code = voiceLanguage()) => languageLabel(code);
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

  async function download(id = model()?.id) {
    if (!id) return;
    setProblem(null);
    try {
      await window.sahkarmi.voice.install(id);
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

  /** A model's line in the list: its language in the app's language, its size, ✓ when here. */
  function modelLabel(candidate: VoiceModelInfo): string {
    const [code] = candidate.languages;
    const name =
      code === "auto"
        ? t("lvManyLanguages")
        : code === "hi-en"
          ? "Hinglish"
          : languageLabel(code ?? "");
    // A language the system has no name for (Bodo…) keeps the catalog's own language name.
    const shown = name === code ? candidate.name.replace(/\s*\(.*\)\s*$/, "") : name;
    return `${shown} · ${sizeLabel(candidate.sizeBytes)}${candidate.installed ? " ✓" : ""}`;
  }

  async function start() {
    const current = model();
    if (!current?.installed) return;
    setProblem(null);
    setPhase("preparing");
    try {
      if (voiceState()?.settings.dictationModel !== current.id) {
        await updateVoiceSettings({ dictationModel: current.id });
      }
      await window.sahkarmi.live?.start();
      dictation = new LocalDictation(
        {
          onSpeechStart: () => {
            // Talking over a reply stops it, like talking over a person.
            if (speakingId()) stopSpeaking();
            setPhase("hearing");
          },
          onPartial: (text) => setPartial(text),
          onText: (text) => void send(text),
          onLevel: setLevel,
          onError: (message) => setProblem(message),
        },
        { pauseMs: 900, partialEveryMs: 1_100 },
      );
      await dictation.start();
    } catch (error) {
      setProblem(t("lvMicProblem", { reason: cleanVoiceError(error) }));
      await stop();
      return;
    }
    // One OK for the whole session; the microphone already listens, so "yes" answers it.
    setPhase("authorizing");
    const authority = await window.sahkarmi.live
      ?.authorize(props.botId)
      .catch((error: unknown) => ({ allowed: false, reason: cleanVoiceError(error) }));
    if (phase() === "off") return;
    if (authority && !authority.allowed) {
      setProblem(authority.reason);
      await stop();
      return;
    }
    setPhase(props.busy ? "thinking" : "listening");
  }

  /** A spoken phrase: a command (stop, yes, no, end Live) or words for the coworker. */
  async function send(text: string) {
    const said = text.trim();
    if (!said) return;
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
    if (intent.kind === "yes" || intent.kind === "no") {
      const decided = await decideByVoice(intent.kind === "yes");
      if (decided) {
        setHeard(`${said} — ${t(intent.kind === "yes" ? "lvApprovedVoice" : "lvDeclinedVoice")}`);
        return;
      }
    }
    setHeard(said);
    const screen = (await window.sahkarmi.live?.attachScreen().catch(() => [])) ?? [];
    const sent = await props.onSend(
      said,
      screen.map((attachment) => attachment.id),
    );
    if (sent && phase() !== "authorizing") setPhase("thinking");
  }

  /** "Yes"/"No" answers this coworker's newest waiting approval, if there is one. */
  async function decideByVoice(approve: boolean): Promise<boolean> {
    const approvals = await window.sahkarmi.approvals?.list().catch(() => []);
    const waiting = (approvals ?? [])
      .filter((approval) => approval.botId === props.botId && approval.status === "pending")
      .sort((left, right) => (left.createdAt < right.createdAt ? 1 : -1))[0];
    if (!waiting) return false;
    await window.sahkarmi.approvals.decide({
      approvalId: waiting.id,
      decision: approve ? "approved" : "rejected",
      note: approve ? null : "Declined by voice in Hands-on Live.",
      decidedBy: "desktop:voice",
    });
    return true;
  }

  async function stop() {
    dictation?.cancel();
    dictation = null;
    stopSpeaking();
    // Live ends: the session's authority over this PC goes with it.
    await window.sahkarmi.live?.stop(props.botId).catch(() => undefined);
    setPhase("off");
    setPartial("");
    setLevel(0);
  }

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
    if (phase() === "speaking" && speakingId() === null) setPhase("listening");
  });
  onCleanup(() => void stop());

  const phaseText = () =>
    ({
      off: "",
      preparing: t("lvPreparing"),
      authorizing: t("lvPreparing"),
      listening: t("lvListening"),
      hearing: t("lvHearing"),
      thinking: t("lvThinking"),
      speaking: t("lvSpeaking"),
    })[phase()];

  return (
    <section
      class="handson-live"
      classList={{ "handson-live-active": phase() !== "off" }}
      aria-label={t("lvTitle")}
    >
      <header class="handson-live-head">
        <strong>{t("lvTitle")}</strong>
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
          aria-label={t("lvClose")}
          title={t("lvClose")}
          onClick={() => {
            void stop();
            props.onClose();
          }}
        >
          ×
        </button>
      </header>

      <Show when={phase() === "off"}>
        <p class="handson-live-hint">{t("lvHint", { name: props.botName })}</p>
      </Show>
      <Show when={phase() !== "off"}>
        <p class="handson-live-screen">{t("lvScreen", { name: props.botName })}</p>
      </Show>
      <Show when={phase() === "authorizing"}>
        <p class="handson-live-hint" role="status">
          {t("lvAuthorizing")}
        </p>
      </Show>
      <Show when={problem()}>
        {(text) => (
          <p class="handson-live-problem" role="alert">
            {text()}
          </p>
        )}
      </Show>
      <Show when={partial() || heard()}>
        <p class="handson-live-heard" aria-live="polite">
          {partial() || heard()}
        </p>
      </Show>

      {/* Language and voice: the same choice Chat voice typing and Settings › Voice use. */}
      <Show when={phase() === "off"}>
        <div class="handson-live-row">
          <label class="handson-live-field">
            <span>{t("lvListenIn")}</span>
            <select
              value={model()?.id ?? ""}
              onChange={(event) => void pick(event.currentTarget.value)}
            >
              <For each={dictationModels()}>
                {(candidate) => <option value={candidate.id}>{modelLabel(candidate)}</option>}
              </For>
            </select>
          </label>
          <Show when={model()?.languages.includes("auto")}>
            <label class="handson-live-field">
              <span>{t("lvSpeechLanguage")}</span>
              <select
                value={voiceState()?.settings.dictationLanguage ?? ""}
                onChange={(event) =>
                  void updateVoiceSettings({ dictationLanguage: event.currentTarget.value }).catch(
                    () => undefined,
                  )
                }
              >
                <option value="">{t("lvDetect")}</option>
                <For each={LANGUAGE_OPTIONS}>
                  {(option) => <option value={option.code}>{option.label}</option>}
                </For>
              </select>
            </label>
          </Show>
        </div>
        <Show when={speakReplies() && !systemSpeaks()}>
          <Show
            when={replyVoice()}
            fallback={
              <p class="handson-live-hint">{t("lvReplyNone", { language: languageName() })}</p>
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
                      ? t("lvDownloading", { percent: String(percentOf(voice())) })
                      : t("lvReplyGet", {
                          language: languageName(),
                          size: sizeLabel(voice().sizeBytes),
                        })}
                  </button>
                </span>
              </Show>
            )}
          </Show>
        </Show>
      </Show>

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
          {t("lvSpeakReplies")}
        </label>
        <Show
          when={phase() === "off"}
          fallback={
            <button type="button" class="handson-live-stop" onClick={() => void stop()}>
              {t("lvStop")}
            </button>
          }
        >
          <Show
            when={ready()}
            fallback={
              <Show when={model()}>
                {(current) => (
                  <span class="handson-live-need">
                    <span>
                      {t("lvNeedVoice", {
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
                        ? t("lvDownloading", { percent: String(downloadPercent()) })
                        : t("lvDownload")}
                    </button>
                  </span>
                )}
              </Show>
            }
          >
            <button type="button" class="button-primary" onClick={() => void start()}>
              {t("lvStart")}
            </button>
          </Show>
        </Show>
      </div>
    </section>
  );
}
