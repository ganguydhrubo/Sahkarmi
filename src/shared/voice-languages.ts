/**
 * Open Dive and dictation hear exactly the app's 17 languages, one model each (reviewer,
 * 20 Dec; Review_Pack VOICE_MODELS_TABLE.md). Whisper small is about 1 GB while it runs and about
 * as slow as speech on this laptop (VOICE_MEASURE.md), so the Light level uses Whisper base.
 */
export const APP_VOICE_LANGUAGES = [
  "en",
  "bn",
  "hi",
  "ar",
  "de",
  "es",
  "fr",
  "he",
  "it",
  "ja",
  "ko",
  "nl",
  "pl",
  "pt",
  "ru",
  "tr",
  "zh",
] as const;

const OWN_MODEL: Record<string, string> = {
  en: "english-fast",
  bn: "indic-bn",
  // Hindi is heard with English words mixed in (the owner's speech): Hinglish writes it.
  hi: "hinglish-swift",
  de: "german-fast",
  es: "spanish-fast",
  ru: "russian-fast",
  it: "whisper-base",
  pt: "whisper-base",
};

/** The model that hears an app language; "" for a language outside the 17. */
export function voiceModelForLanguage(code: string, light = false): string {
  const base = code.toLowerCase().split("-")[0] ?? "";
  if (OWN_MODEL[base]) return OWN_MODEL[base];
  if (!(APP_VOICE_LANGUAGES as readonly string[]).includes(base)) return "";
  return light ? "whisper-base" : "whisper-small";
}

/** Italian and Portuguese: Whisper small hears them better for a larger download. */
export function betterHearingFor(code: string, light = false): string | null {
  return !light && (code === "it" || code === "pt") ? "whisper-small" : null;
}

/** Languages heard in early support only: the card says to speak short sentences. */
export const EARLY_SUPPORT = ["he"];
