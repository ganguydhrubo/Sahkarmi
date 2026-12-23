import type { LanguageCode } from "../preferences";

/** C3: what this coworker's check-ins used. {count} check-ins, {tokens} tokens. */
export const CHECKIN_USE: Record<LanguageCode, [known: string, unknown: string]> = {
  en: [
    "Last 30 days: {count} check-ins, about {tokens} tokens",
    "Last 30 days: {count} check-ins. Its AI does not say how much they used.",
  ],
  hi: [
    "पिछले 30 दिन: {count} जाँचें, लगभग {tokens} टोकन",
    "पिछले 30 दिन: {count} जाँचें। इसका AI नहीं बताता कि कितना खर्च हुआ।",
  ],
  bn: [
    "গত ৩০ দিন: {count} বার দেখেছে, প্রায় {tokens} টোকেন",
    "গত ৩০ দিন: {count} বার দেখেছে। কতটা খরচ হলো, তা এর AI জানায় না।",
  ],
  ar: [
    "آخر 30 يومًا: {count} تفقّد، نحو {tokens} رمز",
    "آخر 30 يومًا: {count} تفقّد. لا يذكر ذكاؤه الاصطناعي كم استُهلك.",
  ],
  de: [
    "Letzte 30 Tage: {count} Check-ins, etwa {tokens} Token",
    "Letzte 30 Tage: {count} Check-ins. Die KI sagt nicht, wie viel sie verbraucht haben.",
  ],
  es: [
    "Últimos 30 días: {count} revisiones, unos {tokens} tokens",
    "Últimos 30 días: {count} revisiones. Su IA no dice cuánto usaron.",
  ],
  fr: [
    "30 derniers jours : {count} passages, environ {tokens} jetons",
    "30 derniers jours : {count} passages. Son IA ne dit pas combien ils ont utilisé.",
  ],
  he: [
    "30 הימים האחרונים: {count} בדיקות, כ-{tokens} טוקנים",
    "30 הימים האחרונים: {count} בדיקות. ה-AI שלו לא מדווח כמה נוצל.",
  ],
  it: [
    "Ultimi 30 giorni: {count} controlli, circa {tokens} token",
    "Ultimi 30 giorni: {count} controlli. La sua IA non dice quanto hanno usato.",
  ],
  ja: [
    "過去30日：確認 {count} 回、約 {tokens} トークン",
    "過去30日：確認 {count} 回。この AI は使用量を知らせません。",
  ],
  ko: [
    "최근 30일: 확인 {count}회, 약 {tokens} 토큰",
    "최근 30일: 확인 {count}회. 이 AI는 사용량을 알려 주지 않습니다.",
  ],
  nl: [
    "Laatste 30 dagen: {count} check-ins, ongeveer {tokens} tokens",
    "Laatste 30 dagen: {count} check-ins. De AI zegt niet hoeveel ze gebruikten.",
  ],
  pl: [
    "Ostatnie 30 dni: {count} sprawdzeń, około {tokens} tokenów",
    "Ostatnie 30 dni: {count} sprawdzeń. Jego AI nie podaje, ile zużyły.",
  ],
  pt: [
    "Últimos 30 dias: {count} verificações, cerca de {tokens} tokens",
    "Últimos 30 dias: {count} verificações. A IA dele não diz quanto usaram.",
  ],
  ru: [
    "За 30 дней: проверок {count}, около {tokens} токенов",
    "За 30 дней: проверок {count}. Его ИИ не сообщает, сколько они израсходовали.",
  ],
  tr: [
    "Son 30 gün: {count} kontrol, yaklaşık {tokens} token",
    "Son 30 gün: {count} kontrol. Yapay zekâsı ne kadar harcandığını bildirmiyor.",
  ],
  zh: [
    "最近 30 天：查看 {count} 次，约 {tokens} 个 token",
    "最近 30 天：查看 {count} 次。它的 AI 不报告用量。",
  ],
};

export function checkInUseLine(
  language: LanguageCode,
  use: { count: number; tokens: number | null },
): string {
  const number = (value: number) => new Intl.NumberFormat(language).format(value);
  const [known, unknown] = CHECKIN_USE[language] ?? CHECKIN_USE.en;
  return (use.tokens === null ? unknown : known)
    .replace("{count}", number(use.count))
    .replace("{tokens}", number(use.tokens ?? 0));
}
