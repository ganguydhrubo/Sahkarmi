import { createEffect, createMemo, createSignal, on, onCleanup, Show } from "solid-js";
import { LANGUAGE_OPTIONS, t } from "../i18n";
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
  voiceState,
} from "../voice-store";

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

type LivePhase = "off" | "preparing" | "listening" | "hearing" | "thinking" | "speaking";

export interface HandsOnLiveProps {
  botName: string;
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

  const model = createMemo(() => {
    const state = voiceState();
    return state
      ? pickLiveDictation(state.models, state.settings.dictationModel, language())
      : null;
  });
  const ready = () => model()?.installed === true;
  const languageName = () =>
    LANGUAGE_OPTIONS.find((option) => option.code === language())?.label ?? language();
  const downloadPercent = () => {
    const current = model();
    if (!current || current.phase !== "downloading" || !current.sizeBytes) return null;
    return Math.min(99, Math.round((current.receivedBytes / current.sizeBytes) * 100));
  };

  async function download() {
    const current = model();
    if (!current) return;
    setProblem(null);
    try {
      await window.sahkarmi.voice.install(current.id);
    } catch (error) {
      setProblem(cleanVoiceError(error));
    }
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
      setPhase(props.busy ? "thinking" : "listening");
    } catch (error) {
      setProblem(t("lvMicProblem", { reason: cleanVoiceError(error) }));
      await stop();
    }
  }

  async function send(text: string) {
    const said = text.trim();
    if (!said) return;
    setPartial("");
    setHeard(said);
    const screen = await window.sahkarmi.live?.attachScreen().catch(() => null);
    const sent = await props.onSend(said, screen ? [screen.id] : []);
    if (sent) setPhase("thinking");
  }

  async function stop() {
    dictation?.cancel();
    dictation = null;
    stopSpeaking();
    await window.sahkarmi.live?.stop().catch(() => undefined);
    setPhase("off");
    setPartial("");
    setLevel(0);
  }

  // The coworker finished: read the reply aloud (once), then listen again.
  createEffect(
    on(
      () => [props.busy, props.latestReply?.id] as const,
      ([busy]) => {
        if (phase() === "off" || phase() === "preparing") return;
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
                        language: languageName(),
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
