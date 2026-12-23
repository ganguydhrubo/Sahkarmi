/**
 * What a short spoken phrase means in Hands-on Live, in any of the app's 17 languages. Only
 * short phrases (a few words) count as commands, so "stop the music in Spotify" is an
 * instruction for the coworker, not "stop". Everything else is said to the coworker as is.
 */
export type LiveIntent =
  | { kind: "end-live" }
  | { kind: "stop" }
  /** "Wait", "hold on": the voice stops, the task goes on (a half sentence never cancels it). */
  | { kind: "wait" }
  | { kind: "yes" }
  | { kind: "no" }
  | { kind: "say"; text: string };

const MAX_COMMAND_WORDS = 4;

const END_LIVE = [
  "stop live",
  "end live",
  "close live",
  "live off",
  "live band karo",
  "लाइव बंद करो",
  "লাইভ বন্ধ করো",
  "লাইভ বন্ধ কর",
  "end open dive",
  "stop open dive",
  "end call",
  "end the call",
  "stop call",
  "hang up",
  "call band karo",
  "कॉल बंद करो",
  "कॉल काटो",
  "কল বন্ধ করো",
  "কল কাটো",
];

const WAIT = [
  "pause",
  "wait",
  "hold on",
  "one second",
  "one minute",
  "wait a minute",
  "ek minute",
  "एक मिनट",
  "एक सेकंड",
  "ठहरो",
  "দাঁড়াও",
  "এক মিনিট",
  "একটু দাঁড়াও",
  "espera",
  "un momento",
  "attends",
  "un instant",
  "warte",
  "moment",
  "aspetta",
  "un attimo",
  "wacht",
  "even wachten",
  "czekaj",
  "chwila",
  "подожди",
  "минутку",
  "bekle",
  "bir dakika",
  "انتظر",
  "لحظة",
  "חכה",
  "רגע",
  "待って",
  "ちょっと待って",
  "잠깐",
  "잠깐만",
  "等一下",
];

const STOP = [
  // en
  "stop",
  "stop it",
  "cancel",
  "abort",
  "stop that",
  // hi
  "रुको",
  "रुकिए",
  "बंद करो",
  "रद्द करो",
  "रुक जाओ",
  "ruko",
  "band karo",
  "ruk jao",
  // bn
  "থামো",
  "থামুন",
  "বন্ধ করো",
  "বাতিল",
  "thamo",
  // world
  "para",
  "detente",
  "cancela",
  "arrête",
  "arrete",
  "annule",
  "stopp",
  "halt",
  "abbrechen",
  "pare",
  "cancele", // pt
  "ferma",
  "fermati",
  "annulla",
  "annuleer",
  "anuluj",
  "стоп",
  "отмена",
  "хватит",
  "dur",
  "iptal",
  "توقف",
  "إلغاء",
  "עצור",
  "בטל",
  "止めて",
  "ストップ",
  "キャンセル",
  "멈춰",
  "취소",
  "停",
  "停止",
  "取消",
];

const YES = [
  "yes",
  "yeah",
  "yep",
  "ok",
  "okay",
  "sure",
  "approve",
  "approved",
  "go ahead",
  "do it",
  "confirm",
  "allow",
  "हाँ",
  "हां",
  "haan",
  "han",
  "ठीक है",
  "कर दो",
  "theek hai",
  "হ্যাঁ",
  "হ্যা",
  "ঠিক আছে",
  "করো",
  "করে দাও",
  "hya",
  "sí",
  "si",
  "vale",
  "confirma", // es / it
  "oui",
  "d'accord",
  "confirme", // fr
  "ja",
  "bestätigen", // de / nl
  "sim", // pt
  "sì",
  "conferma", // it
  "bevestig", // nl
  "tak",
  "potwierdź", // pl
  "да",
  "подтверждаю", // ru
  "evet",
  "onayla", // tr
  "نعم",
  "موافق", // ar
  "כן",
  "מאשר", // he
  "はい",
  "承認", // ja
  "네",
  "예",
  "승인", // ko
  "是",
  "好的",
  "确认",
  "同意", // zh
];

const NO = [
  "no",
  "nope",
  "don't",
  "dont",
  "deny",
  "decline",
  "reject",
  "do not",
  "नहीं",
  "nahi",
  "nahin",
  "मत करो",
  "না",
  "কোরো না",
  "na",
  "non", // fr
  "nein", // de
  "não",
  "nao", // pt
  "nee", // nl
  "nie", // pl
  "нет", // ru
  "hayır",
  "hayir", // tr
  "لا", // ar
  "לא", // he
  "いいえ",
  "だめ", // ja
  "아니요",
  "아니", // ko
  "不",
  "不要",
  "拒绝", // zh
];

/** Lower case, no punctuation of any script, single spaces. */
export function normalisePhrase(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/[.,!?;:"“”‘’()।॥。、，！？؟…]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function liveIntent(text: string): LiveIntent {
  const phrase = normalisePhrase(text);
  const words = phrase ? phrase.split(" ").length : 0;
  if (words === 0) return { kind: "say", text: "" };
  if (words <= MAX_COMMAND_WORDS) {
    if (END_LIVE.includes(phrase)) return { kind: "end-live" };
    if (WAIT.includes(phrase)) return { kind: "wait" };
    if (STOP.includes(phrase)) return { kind: "stop" };
    if (YES.includes(phrase)) return { kind: "yes" };
    if (NO.includes(phrase)) return { kind: "no" };
  }
  return { kind: "say", text: text.trim() };
}
