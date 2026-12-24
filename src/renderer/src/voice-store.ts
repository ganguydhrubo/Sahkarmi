import { createSignal } from "solid-js";
import type { VoiceSettings, VoiceState } from "../../shared/ipc";
import { errorText } from "./failure-note";
import { language } from "./preferences";

const [voiceState, setVoiceState] = createSignal<VoiceState | null>(null);
const [speakingId, setSpeakingId] = createSignal<string | null>(null);

export { speakingId, voiceState };

let subscribed = false;

/** Loads the voice state once and keeps it current from the main process. */
export function loadVoiceState(): void {
  if (subscribed || !window.sahkarmi?.voice) return;
  subscribed = true;
  window.sahkarmi.voice.onEvent(setVoiceState);
  void window.sahkarmi.voice
    .getState()
    .then(setVoiceState)
    .catch(() => undefined);
}

/** True when a downloaded model can turn speech into text on this PC. */
export function localDictationReady(): boolean {
  const state = voiceState();
  const id = state?.settings.dictationModel;
  return Boolean(id && state?.models.some((model) => model.id === id && model.installed));
}

/**
 * The owner's voice language, the same everywhere (Chat, Hands-on Live, Settings): the language
 * picked for the many-language model, else the chosen model's own language, else the app's.
 */
export function voiceLanguage(): string {
  const state = voiceState();
  const picked = state?.settings.dictationLanguage;
  if (picked) return picked;
  const model = state?.models.find((candidate) => candidate.id === state.settings.dictationModel);
  const own = model?.languages.length === 1 ? model.languages[0] : undefined;
  if (own && own !== "auto" && own !== "hi-en") return own;
  return language();
}

/** What went wrong with the voice, in plain words like every other error (failure-note.ts). */
export function cleanVoiceError(error: unknown): string {
  return errorText(error);
}

export async function updateVoiceSettings(patch: Partial<VoiceSettings>): Promise<void> {
  setVoiceState(await window.sahkarmi.voice.setSettings(patch));
}

let context: AudioContext | null = null;
let source: AudioBufferSourceNode | null = null;
let speakRequest = 0;

export function stopSpeaking(): void {
  speakRequest += 1;
  if (source) {
    source.onended = null;
    try {
      source.stop();
    } catch {
      // Already stopped.
    }
  }
  source = null;
  setSpeakingId(null);
}

/**
 * Reads text aloud with the downloaded voice for its language. Returns false when no voice fits,
 * so the caller can explain what to download. The WAV is decoded in memory and played through Web
 * Audio, so no media URL is needed under the app's content security policy.
 */
export async function speakText(id: string, text: string, whole = false): Promise<boolean> {
  stopSpeaking();
  const request = speakRequest;
  setSpeakingId(id);
  try {
    const wav = await window.sahkarmi.voice.speak(text, voiceLanguage(), whole);
    if (request !== speakRequest) return true;
    if (!wav) {
      setSpeakingId(null);
      return false;
    }
    context ??= new AudioContext();
    if (context.state === "suspended") await context.resume();
    const bytes = wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer;
    const audio = await context.decodeAudioData(bytes);
    if (request !== speakRequest) return true;
    const node = context.createBufferSource();
    node.buffer = audio;
    node.connect(context.destination);
    node.onended = () => {
      if (request === speakRequest) {
        source = null;
        setSpeakingId(null);
      }
    };
    source = node;
    node.start();
    return true;
  } catch (error) {
    if (request === speakRequest) setSpeakingId(null);
    throw new Error(cleanVoiceError(error));
  }
}
