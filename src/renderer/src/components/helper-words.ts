import type { LanguageCode } from "../preferences";

/** Helpers at work, helpers finished, waiting for its turn. {n} is a count. */
const WORDS: Record<LanguageCode, readonly [string, string, string]> = {
  en: ["Helpers at work: {n}", "Helpers: {n}", "Waiting"],
  hi: ["काम कर रहे सहायक: {n}", "सहायक: {n}", "इंतज़ार में"],
  bn: ["কাজ করছে সহায়ক: {n}", "সহায়ক: {n}", "অপেক্ষায়"],
  ar: ["المساعدون العاملون: {n}", "المساعدون: {n}", "في الانتظار"],
  de: ["Helfer bei der Arbeit: {n}", "Helfer: {n}", "Wartet"],
  es: ["Ayudantes trabajando: {n}", "Ayudantes: {n}", "En espera"],
  fr: ["Assistants au travail : {n}", "Assistants : {n}", "En attente"],
  he: ["עוזרים בעבודה: {n}", "עוזרים: {n}", "ממתין"],
  it: ["Aiutanti al lavoro: {n}", "Aiutanti: {n}", "In attesa"],
  ja: ["作業中のヘルパー：{n}", "ヘルパー：{n}", "待機中"],
  ko: ["작업 중인 도우미: {n}", "도우미: {n}", "대기 중"],
  nl: ["Helpers aan het werk: {n}", "Helpers: {n}", "Wacht"],
  pl: ["Pomocnicy przy pracy: {n}", "Pomocnicy: {n}", "Czeka"],
  pt: ["Ajudantes trabalhando: {n}", "Ajudantes: {n}", "Aguardando"],
  ru: ["Помощников за работой: {n}", "Помощников: {n}", "Ожидает"],
  tr: ["Çalışan yardımcı: {n}", "Yardımcı: {n}", "Bekliyor"],
  zh: ["正在工作的助手：{n}", "助手：{n}", "等待中"],
};

export function helperWord(
  language: LanguageCode,
  word: "working" | "finished" | "waiting",
  count = 0,
): string {
  const [working, finished, waiting] = WORDS[language] ?? WORDS.en;
  const text = { working, finished, waiting }[word];
  return text.replace("{n}", new Intl.NumberFormat(language).format(count));
}
export const HELPER_WORDS = WORDS;
