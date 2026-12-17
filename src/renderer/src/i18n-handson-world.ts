/**
 * handsOnWorld: the 14 world languages for i18n-handson.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { HandsOnDictionary } from "./i18n-handson";

export const handsOnWorld: Record<string, HandsOnDictionary> = {
  ar: { lvLive: "مباشر", lvTitle: "Sahkarmi Hands-on Live" },
  de: { lvLive: "Live", lvTitle: "Sahkarmi Hands-on Live" },
  es: { lvLive: "En vivo", lvTitle: "Sahkarmi Hands-on Live" },
  fr: { lvLive: "Direct", lvTitle: "Sahkarmi Hands-on Live" },
  he: { lvLive: "חי", lvTitle: "Sahkarmi Hands-on Live" },
  it: { lvLive: "Dal vivo", lvTitle: "Sahkarmi Hands-on Live" },
  ja: { lvLive: "ライブ", lvTitle: "Sahkarmi Hands-on Live" },
  ko: { lvLive: "라이브", lvTitle: "Sahkarmi Hands-on Live" },
  nl: { lvLive: "Live", lvTitle: "Sahkarmi Hands-on Live" },
  pl: { lvLive: "Na żywo", lvTitle: "Sahkarmi Hands-on Live" },
  pt: { lvLive: "Ao vivo", lvTitle: "Sahkarmi Hands-on Live" },
  ru: { lvLive: "Live", lvTitle: "Sahkarmi Hands-on Live" },
  tr: { lvLive: "Canlı", lvTitle: "Sahkarmi Hands-on Live" },
  zh: { lvLive: "实时", lvTitle: "Sahkarmi Hands-on Live" },
};
