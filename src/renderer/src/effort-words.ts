import type { AgentReasoningEffort } from "../../shared/ipc";
import { type LanguageCode, language } from "./preferences";

const ORDER: AgentReasoningEffort[] = [
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
];

/** How long an AI thinks before it answers, in the order above. */
export const EFFORT_WORDS: Record<LanguageCode, string> = {
  en: "None|Minimal|Low|Medium|High|Extra high|Max|Ultra",
  hi: "कोई नहीं|बहुत कम|कम|मध्यम|ज़्यादा|बहुत ज़्यादा|अधिकतम|सर्वाधिक",
  bn: "নেই|খুব কম|কম|মাঝারি|বেশি|খুব বেশি|সর্বোচ্চ|চূড়ান্ত",
  ar: "بلا|أدنى|منخفض|متوسط|مرتفع|مرتفع جدًا|أقصى|فائق",
  de: "Keine|Minimal|Niedrig|Mittel|Hoch|Sehr hoch|Maximal|Ultra",
  es: "Ninguno|Mínimo|Bajo|Medio|Alto|Muy alto|Máximo|Ultra",
  fr: "Aucun|Minimal|Faible|Moyen|Élevé|Très élevé|Maximal|Ultra",
  he: "ללא|מזערי|נמוך|בינוני|גבוה|גבוה מאוד|מרבי|אולטרה",
  it: "Nessuno|Minimo|Basso|Medio|Alto|Molto alto|Massimo|Ultra",
  ja: "なし|最小|低|中|高|とても高い|最大|ウルトラ",
  ko: "없음|최소|낮음|보통|높음|매우 높음|최대|울트라",
  nl: "Geen|Minimaal|Laag|Gemiddeld|Hoog|Zeer hoog|Maximaal|Ultra",
  pl: "Brak|Minimalny|Niski|Średni|Wysoki|Bardzo wysoki|Maksymalny|Ultra",
  pt: "Nenhum|Mínimo|Baixo|Médio|Alto|Muito alto|Máximo|Ultra",
  ru: "Нет|Минимум|Низкая|Средняя|Высокая|Очень высокая|Максимум|Ультра",
  tr: "Yok|En az|Düşük|Orta|Yüksek|Çok yüksek|En yüksek|Ultra",
  zh: "无|最低|低|中|高|很高|最高|极致",
};

export function reasoningLabel(
  effort: AgentReasoningEffort,
  code: LanguageCode = language(),
): string {
  return EFFORT_WORDS[code].split("|")[ORDER.indexOf(effort)] ?? effort;
}
