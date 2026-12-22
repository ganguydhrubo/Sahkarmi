import { createSignal } from "solid-js";
import type { VoiceModelInfo } from "../../shared/ipc";
import { APP_VOICE_LANGUAGES, voiceModelForLanguage } from "../../shared/voice-languages";

/**
 * Which local voice-typing model Open Dive uses. The one already chosen wins when it is
 * installed (a 0.41 choice keeps working); otherwise the one model for the app language
 * (APP_VOICE_LANGUAGES). Nothing is downloaded until the person presses Download.
 */
export function pickLiveDictation(
  models: VoiceModelInfo[],
  chosen: string | null,
  language: string,
  light = false,
): VoiceModelInfo | null {
  const dictation = models.filter((model) => model.type === "dictation");
  const current = dictation.find((model) => model.id === chosen && model.installed);
  if (current) return current;
  const mapped = dictation.find((model) => model.id === voiceModelForLanguage(language, light));
  return mapped ?? dictation.find((model) => model.id === "english-fast") ?? null;
}

/** One row per app language in every "what will you speak" list, and the 0.41 choice if any. */
export interface VoiceLanguageRow {
  code: string;
  model: VoiceModelInfo;
}

export function voiceLanguageRows(models: VoiceModelInfo[], light = false): VoiceLanguageRow[] {
  return APP_VOICE_LANGUAGES.flatMap((code) => {
    const model = models.find((candidate) => candidate.id === voiceModelForLanguage(code, light));
    return model ? [{ code, model }] : [];
  });
}

/** The model in use when it is none of the 17 rows' models (a 0.41 Tamil or many-language one). */
export function earlierVoiceChoice(
  models: VoiceModelInfo[],
  chosen: string | null | undefined,
  light = false,
): VoiceModelInfo | null {
  const current = models.find((model) => model.id === chosen && model.installed);
  if (!current || current.type !== "dictation") return null;
  const rowModels = new Set(APP_VOICE_LANGUAGES.map((code) => voiceModelForLanguage(code, light)));
  // Whisper small or base chosen on another level still hears its languages: not "earlier".
  return rowModels.has(current.id) ||
    (current.id.startsWith("whisper-") && current.id !== "whisper-turbo")
    ? null
    : current;
}

/** Sizes in MB of 1,000,000 bytes, as the download pages count them (reviewer, 20 Dec). */
export function sizeLabel(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

const SPOKEN_LANGUAGE_KEY = "sahkarmi:spoken-language";

function storedSpokenLanguage(): string | null {
  try {
    return window.localStorage.getItem(SPOKEN_LANGUAGE_KEY) || null;
  } catch {
    return null;
  }
}

/** The language the person said they speak to the voice (asked once); null until asked. */
const [spokenLanguage, setSpokenLanguageSignal] = createSignal<string | null>(
  storedSpokenLanguage(),
);

export { spokenLanguage };

/** null forgets the answer, so the next Call asks again. */
export function setSpokenLanguage(code: string | null): void {
  setSpokenLanguageSignal(code);
  try {
    window.localStorage.setItem(SPOKEN_LANGUAGE_KEY, code ?? "");
  } catch {
    // A convenience; without it the Call asks again.
  }
}
