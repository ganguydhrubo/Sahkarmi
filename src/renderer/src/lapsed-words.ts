import { type LanguageCode, language } from "./preferences";

export const LAPSED_WORD_KEYS = ["line", "again", "message"] as const;

/** A request that ran out of time: the line, its button, and what the coworker is told, by "|". */
export const LAPSED_WORDS: Record<LanguageCode, string> = {
  en: "Not done, no answer came in time: {what}|Ask me again|I did not answer in time: {what}. If it is still needed, ask me again now.",
  hi: "नहीं हुआ, समय पर जवाब नहीं मिला: {what}|मुझसे फिर पूछें|मैंने समय पर जवाब नहीं दिया: {what}। अब भी ज़रूरी हो तो मुझसे अभी फिर पूछें।",
  bn: "করা হয়নি, সময়মতো উত্তর আসেনি: {what}|আমাকে আবার জিজ্ঞাসা করুন|আমি সময়মতো উত্তর দিইনি: {what}। এখনও দরকার হলে আমাকে এখনই আবার জিজ্ঞাসা করুন।",
  ar: "لم يُنفَّذ، لم يصل رد في الوقت المناسب: {what}|اسألني مرة أخرى|لم أرد في الوقت المناسب: {what}. إن كان ما زال مطلوبًا فاسألني الآن مرة أخرى.",
  de: "Nicht erledigt, keine Antwort rechtzeitig: {what}|Frag mich noch einmal|Ich habe nicht rechtzeitig geantwortet: {what}. Wenn es noch nötig ist, frag mich jetzt noch einmal.",
  es: "No se hizo, no hubo respuesta a tiempo: {what}|Pregúntame otra vez|No respondí a tiempo: {what}. Si todavía hace falta, pregúntame otra vez ahora.",
  fr: "Pas fait, aucune réponse à temps : {what}|Redemandez-moi|Je n'ai pas répondu à temps : {what}. Si c'est encore utile, redemandez-moi maintenant.",
  he: "לא בוצע, לא הגיעה תשובה בזמן: {what}|לשאול אותי שוב|לא עניתי בזמן: {what}. אם זה עדיין נחוץ, יש לשאול אותי שוב עכשיו.",
  it: "Non fatto, nessuna risposta in tempo: {what}|Chiedimelo di nuovo|Non ho risposto in tempo: {what}. Se serve ancora, chiedimelo di nuovo adesso.",
  ja: "時間内に返事がなく、実行していません：{what}|もう一度聞く|時間内に返事できませんでした：{what}。まだ必要なら、今もう一度聞いてください。",
  ko: "제때 답이 없어 하지 않았습니다: {what}|다시 물어보기|제때 답하지 못했습니다: {what}. 아직 필요하면 지금 다시 물어봐 주세요.",
  nl: "Niet gedaan, geen antwoord op tijd: {what}|Vraag het me opnieuw|Ik heb niet op tijd geantwoord: {what}. Is het nog nodig, vraag het me dan nu opnieuw.",
  pl: "Nie zrobiono, brak odpowiedzi na czas: {what}|Zapytaj mnie ponownie|Nie było mojej odpowiedzi na czas: {what}. Jeśli to nadal potrzebne, zapytaj mnie teraz ponownie.",
  pt: "Não foi feito, sem resposta a tempo: {what}|Pergunte de novo|Não respondi a tempo: {what}. Se ainda for preciso, pergunte de novo agora.",
  ru: "Не сделано, ответа вовремя не было: {what}|Спросить меня снова|Ответа от меня вовремя не было: {what}. Если это ещё нужно, спроси меня сейчас снова.",
  tr: "Yapılmadı, zamanında yanıt gelmedi: {what}|Bana yeniden sor|Zamanında yanıt vermedim: {what}. Hâlâ gerekiyorsa bana şimdi yeniden sor.",
  zh: "未执行，没有及时得到答复：{what}|再问我一次|我没有及时答复：{what}。如果仍然需要，请现在再问我一次。",
};

/** The same line without the request's name, for a card that shows the request itself. */
export const lapsedNote = () =>
  (LAPSED_WORDS[language()].split("|")[0] ?? "").replace(/\s*[:：]\s*\{what\}$/u, "");
