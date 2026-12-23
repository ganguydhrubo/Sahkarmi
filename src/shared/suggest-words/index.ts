/**
 * Words for kinds of work in the 16 languages other than English (C0b point 10). English words
 * stand beside each entry in its catalog. Only the language of the app is loaded, and the
 * language whose letters the message is written in.
 */
type Words = Readonly<Record<string, string>>;

const LOAD: Record<string, () => Promise<{ WORDS: Words }>> = {
  ar: () => import("./ar"),
  bn: () => import("./bn"),
  de: () => import("./de"),
  es: () => import("./es"),
  fr: () => import("./fr"),
  he: () => import("./he"),
  hi: () => import("./hi"),
  it: () => import("./it"),
  ja: () => import("./ja"),
  ko: () => import("./ko"),
  nl: () => import("./nl"),
  pl: () => import("./pl"),
  pt: () => import("./pt"),
  ru: () => import("./ru"),
  tr: () => import("./tr"),
  zh: () => import("./zh"),
};

/** People write in their own letters whatever language the app is set to. */
const LETTERS: Array<[RegExp, string]> = [
  [/\p{Script=Bengali}/u, "bn"],
  [/\p{Script=Devanagari}/u, "hi"],
  [/\p{Script=Arabic}/u, "ar"],
  [/\p{Script=Hebrew}/u, "he"],
  [/\p{Script=Hangul}/u, "ko"],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, "ja"],
  [/\p{Script=Cyrillic}/u, "ru"],
  [/\p{Script=Han}/u, "zh"],
];

export const WORD_LANGUAGES = Object.keys(LOAD);

export async function workWords(language: string, message: string): Promise<Words> {
  const byLetters = LETTERS.find(([letters]) => letters.test(message))?.[1];
  const wanted = [...new Set([language, byLetters ?? language])].filter((code) => LOAD[code]);
  const loaded = await Promise.all(wanted.map((code) => LOAD[code]()));
  const all: Record<string, string> = {};
  for (const { WORDS } of loaded) {
    for (const [id, words] of Object.entries(WORDS)) {
      all[id] = all[id] ? `${all[id]}|${words}` : words;
    }
  }
  return all;
}
