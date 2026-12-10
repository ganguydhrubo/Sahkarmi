/**
 * hubsWorld: the 14 world languages for i18n-hubs.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { HubsDictionary } from "./i18n-hubs";

/** The 14 world languages (merged into each world pack when it loads). */
export const hubsWorld: Record<string, HubsDictionary> = {
  ar: {
    hubWork: "العمل",
    hubAutomate: "الأتمتة",
    hubLibrary: "المكتبة",
    hubInsights: "الرؤى",
    hubTabsLabel: "الأماكن في {hub}",
  },
  de: {
    hubWork: "Arbeit",
    hubAutomate: "Automatik",
    hubLibrary: "Bibliothek",
    hubInsights: "Einblicke",
    hubTabsLabel: "Bereiche in {hub}",
  },
  es: {
    hubWork: "Trabajo",
    hubAutomate: "Automatizar",
    hubLibrary: "Biblioteca",
    hubInsights: "Datos",
    hubTabsLabel: "Secciones de {hub}",
  },
  fr: {
    hubWork: "Travail",
    hubAutomate: "Automatiser",
    hubLibrary: "Bibliothèque",
    hubInsights: "Aperçus",
    hubTabsLabel: "Espaces de {hub}",
  },
  he: {
    hubWork: "עבודה",
    hubAutomate: "אוטומציה",
    hubLibrary: "ספרייה",
    hubInsights: "תובנות",
    hubTabsLabel: "מקומות ב{hub}",
  },
  it: {
    hubWork: "Lavoro",
    hubAutomate: "Automatizza",
    hubLibrary: "Libreria",
    hubInsights: "Dati",
    hubTabsLabel: "Sezioni di {hub}",
  },
  ja: {
    hubWork: "仕事",
    hubAutomate: "自動化",
    hubLibrary: "ライブラリ",
    hubInsights: "分析",
    hubTabsLabel: "{hub} の場所",
  },
  ko: {
    hubWork: "작업",
    hubAutomate: "자동화",
    hubLibrary: "라이브러리",
    hubInsights: "인사이트",
    hubTabsLabel: "{hub}의 공간",
  },
  nl: {
    hubWork: "Werk",
    hubAutomate: "Automatiseren",
    hubLibrary: "Bibliotheek",
    hubInsights: "Inzichten",
    hubTabsLabel: "Plekken in {hub}",
  },
  pl: {
    hubWork: "Praca",
    hubAutomate: "Automatyzacja",
    hubLibrary: "Biblioteka",
    hubInsights: "Statystyki",
    hubTabsLabel: "Miejsca: {hub}",
  },
  pt: {
    hubWork: "Trabalho",
    hubAutomate: "Automatizar",
    hubLibrary: "Biblioteca",
    hubInsights: "Dados",
    hubTabsLabel: "Secções de {hub}",
  },
  ru: {
    hubWork: "Работа",
    hubAutomate: "Автоматизация",
    hubLibrary: "Библиотека",
    hubInsights: "Аналитика",
    hubTabsLabel: "Разделы: {hub}",
  },
  tr: {
    hubWork: "İş",
    hubAutomate: "Otomasyon",
    hubLibrary: "Kitaplık",
    hubInsights: "Analizler",
    hubTabsLabel: "{hub} bölümleri",
  },
  zh: {
    hubWork: "工作",
    hubAutomate: "自动化",
    hubLibrary: "资料库",
    hubInsights: "洞察",
    hubTabsLabel: "{hub} 中的页面",
  },
};
