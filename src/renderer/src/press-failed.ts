import { onCleanup } from "solid-js";
import { type LanguageCode, language } from "./preferences";

export const PRESS_FAILED_WORDS: Record<LanguageCode, string> = {
  en: "That did not work. Please try again in a moment.",
  hi: "यह नहीं हो सका। थोड़ी देर में फिर कोशिश करें।",
  bn: "এটি কাজ করেনি। একটু পরে আবার চেষ্টা করুন।",
  ar: "لم ينجح ذلك. حاول مرة أخرى بعد قليل.",
  de: "Das hat nicht geklappt. Bitte versuche es gleich noch einmal.",
  es: "Eso no funcionó. Inténtalo de nuevo en un momento.",
  fr: "Cela n'a pas marché. Réessayez dans un instant.",
  he: "זה לא הצליח. נסו שוב בעוד רגע.",
  it: "Non ha funzionato. Riprova tra un momento.",
  ja: "うまくいきませんでした。少し待ってからもう一度お試しください。",
  ko: "작동하지 않았습니다. 잠시 후 다시 시도하세요.",
  nl: "Dat lukte niet. Probeer het zo nog eens.",
  pl: "To się nie udało. Spróbuj ponownie za chwilę.",
  pt: "Isso não funcionou. Tente de novo em instantes.",
  ru: "Не получилось. Попробуйте ещё раз чуть позже.",
  tr: "Bu olmadı. Birazdan yeniden dene.",
  zh: "没有成功。请稍后再试。",
};

const EVENT = "sahkarmi:press-failed";

/**
 * For the `catch` of something the owner pressed: a button that fails says so, it never just
 * does nothing (A19 point 5). Background reads stay silent.
 */
export function pressFailed(error?: unknown): void {
  console.warn("A pressed control failed", error);
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** The window's own way to show the line. Call it once, inside a component. */
export function onPressFailed(show: (text: string) => void): void {
  const heard = () => show(PRESS_FAILED_WORDS[language()]);
  window.addEventListener(EVENT, heard);
  onCleanup(() => window.removeEventListener(EVENT, heard));
}
