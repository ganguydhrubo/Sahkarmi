import { createSignal } from "solid-js";
import { isTrade, type TradeId } from "./trade-names";

export type ThemePreference = "system" | "light" | "dark";
export type LanguageCode =
  | "en"
  | "hi"
  | "bn"
  | "ar"
  | "de"
  | "es"
  | "fr"
  | "he"
  | "it"
  | "ja"
  | "ko"
  | "nl"
  | "pl"
  | "pt"
  | "ru"
  | "tr"
  | "zh";

export const SUPPORTED_LANGUAGES: LanguageCode[] = [
  "en",
  "hi",
  "bn",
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
];

const THEME_KEY = "sahkarmi:theme";
const TRADE_KEY = "sahkarmi:trade";

export const LANGUAGE_KEY = "sahkarmi:language";
const UI_SIZE_KEY = "sahkarmi:ui-size";
const SEND_KEY_KEY = "sahkarmi:send-key";
const HOME_READER_KEY = "sahkarmi:home-reader";
const FINISH_SOUND_KEY = "sahkarmi:finish-sound";
const KEEP_AWAKE_KEY = "sahkarmi:keep-awake";
const NEXT_SUGGESTION_KEY = "sahkarmi:next-suggestion";
const SHOW_OFFICE_KEY = "sahkarmi:show-office";
const OFFICE_CALM_KEY = "sahkarmi:office-calm";
const NEXT_STEPS_KEY = "sahkarmi:next-steps-on";

/** Large was removed (26 Nov 2026): text was cut in many places. A stored "large" opens as normal. */
export type UiSize = "compact" | "normal";
/** enter: Enter sends, Ctrl/Cmd+Enter adds a line · ctrl-enter: the other way round. */
export type SendKey = "enter" | "ctrl-enter";
const UI_ZOOM: Record<UiSize, number> = { compact: 0.9, normal: 1 };

/** free: a free AI reads the job on Home before Start · coworker: the coworker's own AI reads it after Start. */
export type HomeReader = "free" | "coworker";

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Preferences are a convenience; the UI still works with defaults.
  }
}

/**
 * One look only, the warm paper one (owner's call, 4 Dec 2026: in the dark look parts of the
 * screen could not be seen). There is no theme choice in Settings any more; an old stored
 * "dark" or "system", and a Windows set to dark, all show the same light look.
 */
function parseTheme(_value: string | null): ThemePreference {
  return "light";
}

function parseLanguage(value: string | null): LanguageCode {
  return value && SUPPORTED_LANGUAGES.includes(value as LanguageCode)
    ? (value as LanguageCode)
    : "en";
}

const [theme] = createSignal<ThemePreference>(parseTheme(readStored(THEME_KEY)));
const [language, setLanguageSignal] = createSignal<LanguageCode>(
  parseLanguage(readStored(LANGUAGE_KEY)),
);

/**
 * Status lines are plain English in every app language (owner's rule, December 2026). An old
 * stored "activity style" choice is ignored.
 */
function activityStyle(): "english" {
  return "english";
}

const [uiSize, setUiSizeSignal] = createSignal<UiSize>(parseUiSize(readStored(UI_SIZE_KEY)));
const [homeReader, setHomeReaderSignal] = createSignal<HomeReader>(
  readStored(HOME_READER_KEY) === "coworker" ? "coworker" : "free",
);
/** A soft chime when a coworker finishes. On unless the owner switched it off. */
const [finishSound, setFinishSoundSignal] = createSignal(readStored(FINISH_SOUND_KEY) !== "off");
/** Keep the PC from sleeping while Sahkarmi is open, so scheduled work runs. Off by default. */
const [keepAwake, setKeepAwakeSignal] = createSignal(readStored(KEEP_AWAKE_KEY) === "on");
/** A suggested next message in the chat box, accepted with Tab. On unless switched off. */
const [nextSuggestion, setNextSuggestionSignal] = createSignal(
  readStored(NEXT_SUGGESTION_KEY) !== "off",
);
/** The pixel Office in the menu and in search. On unless the owner switched it off. */
const [showOffice, setShowOfficeSignal] = createSignal(readStored(SHOW_OFFICE_KEY) !== "off");
/** Office with less movement: nobody walks, small signs only. Off unless switched on. */
const [officeCalm, setOfficeCalmSignal] = createSignal(readStored(OFFICE_CALM_KEY) === "on");
const [sendKey, setSendKeySignal] = createSignal<SendKey>(
  readStored(SEND_KEY_KEY) === "ctrl-enter" ? "ctrl-enter" : "enter",
);

function parseUiSize(value: string | null): UiSize {
  return value === "compact" ? value : "normal";
}

/** The owner's line of work, asked on first open; null until they have chosen. */
const [trade, setTradeSignal] = createSignal<TradeId | null>(
  (() => {
    const stored = readStored(TRADE_KEY);
    return isTrade(stored) ? stored : null;
  })(),
);

export function setTrade(next: TradeId): void {
  setTradeSignal(next);
  writeStored(TRADE_KEY, next);
}

export {
  activityStyle,
  finishSound,
  homeReader,
  keepAwake,
  language,
  nextSuggestion,
  officeCalm,
  sendKey,
  showOffice,
  theme,
  trade,
  uiSize,
};

export function setNextSuggestion(on: boolean): void {
  setNextSuggestionSignal(on);
  writeStored(NEXT_SUGGESTION_KEY, on ? "on" : "off");
}

export function setShowOffice(on: boolean): void {
  setShowOfficeSignal(on);
  writeStored(SHOW_OFFICE_KEY, on ? "on" : "off");
}

export function setOfficeCalm(on: boolean): void {
  setOfficeCalmSignal(on);
  writeStored(OFFICE_CALM_KEY, on ? "on" : "off");
}

export function setFinishSound(on: boolean): void {
  setFinishSoundSignal(on);
  writeStored(FINISH_SOUND_KEY, on ? "on" : "off");
}

export function setKeepAwake(on: boolean): void {
  setKeepAwakeSignal(on);
  writeStored(KEEP_AWAKE_KEY, on ? "on" : "off");
  window.sahkarmi?.setKeepAwake?.(on);
}

export function setHomeReader(next: HomeReader): void {
  setHomeReaderSignal(next);
  writeStored(HOME_READER_KEY, next);
}

export function setUiSize(next: UiSize): void {
  setUiSizeSignal(next);
  writeStored(UI_SIZE_KEY, next);
  applyUiSize(next);
}

export function setSendKey(next: SendKey): void {
  setSendKeySignal(next);
  writeStored(SEND_KEY_KEY, next);
}

/**
 * UI size is Electron's own page zoom, never CSS zoom: CSS zoom left media queries, popover
 * positions, panel dragging and the canvas measuring in different pixels, so boxes broke.
 */
function applyUiSize(next: UiSize): void {
  const style = document.documentElement.style as CSSStyleDeclaration & { zoom: string };
  if (window.sahkarmi?.setUiZoom) {
    style.zoom = "";
    window.sahkarmi.setUiZoom(UI_ZOOM[next]);
  } else {
    // Tests and a plain browser have no Electron bridge.
    style.zoom = next === "normal" ? "" : String(UI_ZOOM[next]);
  }
}

/** Arabic and Hebrew read right to left. */
export function isRtl(code: LanguageCode): boolean {
  return code === "ar" || code === "he";
}

function applyLanguage(code: LanguageCode): void {
  document.documentElement.lang = code;
  document.documentElement.dir = isRtl(code) ? "rtl" : "ltr";
}

/** True once a language was saved: the first-open wheel is only for an owner who never chose. */
export function hasChosenLanguage(): boolean {
  return readStored(LANGUAGE_KEY) !== null;
}

export function setLanguage(next: LanguageCode): void {
  setLanguageSignal(next);
  writeStored(LANGUAGE_KEY, next);
  applyLanguage(next);
}

function applyTheme(next: ThemePreference): void {
  if (next === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = next;
}

export function applyStoredPreferences(): void {
  applyTheme(theme());
  applyUiSize(uiSize());
  applyLanguage(language());
  // The window opens before the main process has its handlers (window first, P0-1): tell it the
  // theme and keep-awake once it is ready, or the calls fail and the native theme stays unset.
  void (window.sahkarmi?.ready?.() ?? Promise.resolve())
    .then(() => {
      if (keepAwake()) window.sahkarmi?.setKeepAwake?.(true);
      return window.sahkarmi?.setTheme?.(theme());
    })
    .catch(() => undefined);
}

const SPEECH_LOCALES: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  bn: "bn-IN",
  ar: "ar-SA",
  de: "de-DE",
  es: "es-ES",
  fr: "fr-FR",
  he: "he-IL",
  it: "it-IT",
  ja: "ja-JP",
  ko: "ko-KR",
  nl: "nl-NL",
  pl: "pl-PL",
  pt: "pt-BR",
  ru: "ru-RU",
  tr: "tr-TR",
  zh: "zh-CN",
};

/** BCP-47 tag used for voice input and date formatting. */
export function speechLocale(code: LanguageCode = language()): string {
  // An English speaker in the US or UK must not get Indian dates and 1,00,000 numbers: when the
  // computer's own region is in the app's language, use it; otherwise the usual region.
  const own = typeof navigator === "undefined" ? "" : (navigator.language ?? "");
  if (own.toLowerCase().split("-")[0] === code && own.includes("-")) return own;
  return SPEECH_LOCALES[code];
}

/** Part F1: next-step offers after a finished task. On unless switched off in Settings › General. */
const [nextStepsOn, setNextStepsOnSignal] = createSignal(readStored(NEXT_STEPS_KEY) !== "off");

export { nextStepsOn };
export function setNextStepsOn(on: boolean): void {
  setNextStepsOnSignal(on);
  void import("./usage-counts").then((counts) => counts.countOffersSetting(on));
  writeStored(NEXT_STEPS_KEY, on ? "on" : "off");
}
