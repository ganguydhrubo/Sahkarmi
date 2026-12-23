import { normalisePhrase } from "./live-intent";

/**
 * Hands-on Live's instant commands, run without asking an AI: scroll, next or previous tab,
 * back, open an app, and show or click a control by its exact name. In all 17 app languages.
 * Only short, plain phrases count; anything else goes to the coworker as words. Show and click
 * act only when exactly one control in the front window has that name (decided in the main
 * process); with none or several, the phrase goes to the coworker, so nothing is guessed.
 */
export type InstantCommand =
  | { kind: "scroll"; direction: "down" | "up" }
  | { kind: "tab"; direction: "next" | "previous" }
  | { kind: "back" }
  | { kind: "open"; target: string }
  | { kind: "show"; name: string }
  | { kind: "click"; name: string }
  | { kind: "volume"; direction: "up" | "down" | "mute" }
  | { kind: "window"; name: string | null };

const VOLUME: Record<"up" | "down" | "mute", string[]> = {
  up: [
    "volume up",
    "louder",
    "turn it up",
    "turn up the volume",
    "volume badhao",
    "awaaz badhao",
    "वॉल्यूम बढ़ाओ",
    "आवाज़ बढ़ाओ",
    "volume barao",
    "ভলিউম বাড়াও",
    "শব্দ বাড়াও",
    "আওয়াজ বাড়াও",
    "sube el volumen",
    "más alto",
    "monte le son",
    "plus fort",
    "lauter",
    "alza il volume",
    "più forte",
    "aumenta o volume",
    "mais alto",
    "harder",
    "volume omhoog",
    "głośniej",
    "громче",
    "sesi aç",
    "ارفع الصوت",
    "תגביר",
    "音量を上げて",
    "소리 키워",
    "音量调大",
    "大声点",
  ],
  down: [
    "volume down",
    "quieter",
    "turn it down",
    "turn down the volume",
    "volume kam karo",
    "awaaz kam karo",
    "वॉल्यूम कम करो",
    "आवाज़ कम करो",
    "volume komao",
    "ভলিউম কমাও",
    "শব্দ কমাও",
    "আওয়াজ কমাও",
    "baja el volumen",
    "más bajo",
    "baisse le son",
    "moins fort",
    "leiser",
    "abbassa il volume",
    "più piano",
    "abaixa o volume",
    "mais baixo",
    "zachter",
    "volume omlaag",
    "ciszej",
    "тише",
    "sesi kıs",
    "اخفض الصوت",
    "תנמיך",
    "音量を下げて",
    "소리 줄여",
    "音量调小",
    "小声点",
  ],
  mute: [
    "mute",
    "mute the sound",
    "mute the pc",
    "sound off",
    "आवाज़ बंद करो",
    "awaaz band karo",
    "শব্দ বন্ধ করো",
    "আওয়াজ বন্ধ করো",
    "silencio",
    "silencia el sonido",
    "coupe le son",
    "ton aus",
    "stumm",
    "togli l'audio",
    "sem som",
    "geluid uit",
    "wycisz",
    "выключи звук",
    "sesi kapat",
    "اكتم الصوت",
    "השתק",
    "ミュート",
    "音を消して",
    "음소거",
    "静音",
  ],
};

const NEXT_WINDOW = [
  "next window",
  "switch window",
  "other window",
  "previous window",
  "अगली विंडो",
  "agli window",
  "পরের উইন্ডো",
  "porer window",
  "otra ventana",
  "siguiente ventana",
  "fenêtre suivante",
  "nächstes fenster",
  "finestra successiva",
  "próxima janela",
  "volgend venster",
  "następne okno",
  "следующее окно",
  "sonraki pencere",
  "النافذة التالية",
  "החלון הבא",
  "次のウィンドウ",
  "다음 창",
  "下一个窗口",
];

const SCROLL_DOWN = [
  "scroll down",
  "go down",
  "down",
  "नीचे स्क्रॉल करो",
  "नीचे स्क्रॉल करें",
  "नीचे जाओ",
  "niche scroll karo",
  "niche jao",
  "নিচে স্ক্রল করো",
  "নিচে স্ক্রল করুন",
  "নিচে যাও",
  "niche scroll koro",
  "baja",
  "desplázate hacia abajo",
  "desplazate hacia abajo",
  "descends",
  "fais défiler vers le bas",
  "défile vers le bas",
  "runterscrollen",
  "nach unten scrollen",
  "runter",
  "scorri giù",
  "scorri in basso",
  "rolar para baixo",
  "role para baixo",
  "desce",
  "scroll omlaag",
  "naar beneden",
  "przewiń w dół",
  "w dół",
  "прокрути вниз",
  "листай вниз",
  "вниз",
  "aşağı kaydır",
  "aşağı in",
  "مرر لأسفل",
  "انزل",
  "גלול למטה",
  "למטה",
  "下にスクロール",
  "下へスクロール",
  "아래로 스크롤",
  "아래로",
  "向下滚动",
  "往下滚",
  "往下翻",
];

const SCROLL_UP = [
  "scroll up",
  "go up",
  "up",
  "ऊपर स्क्रॉल करो",
  "ऊपर स्क्रॉल करें",
  "ऊपर जाओ",
  "upar scroll karo",
  "upar jao",
  "উপরে স্ক্রল করো",
  "উপরে স্ক্রল করুন",
  "উপরে যাও",
  "upore scroll koro",
  "sube",
  "desplázate hacia arriba",
  "desplazate hacia arriba",
  "monte",
  "fais défiler vers le haut",
  "défile vers le haut",
  "hochscrollen",
  "nach oben scrollen",
  "hoch",
  "scorri su",
  "scorri in alto",
  "rolar para cima",
  "role para cima",
  "sobe",
  "scroll omhoog",
  "naar boven",
  "przewiń w górę",
  "w górę",
  "прокрути вверх",
  "листай вверх",
  "вверх",
  "yukarı kaydır",
  "yukarı çık",
  "مرر لأعلى",
  "اصعد",
  "גלול למעלה",
  "למעלה",
  "上にスクロール",
  "上へスクロール",
  "위로 스크롤",
  "위로",
  "向上滚动",
  "往上滚",
  "往上翻",
];

const NEXT_TAB = [
  "next tab",
  "अगला टैब",
  "agla tab",
  "পরের ট্যাব",
  "porer tab",
  "siguiente pestaña",
  "onglet suivant",
  "nächster tab",
  "nächstes tab",
  "scheda successiva",
  "próxima aba",
  "proxima aba",
  "volgend tabblad",
  "następna karta",
  "следующая вкладка",
  "sonraki sekme",
  "التبويب التالي",
  "הכרטיסייה הבאה",
  "次のタブ",
  "다음 탭",
  "下一个标签",
  "下一个标签页",
];

const PREVIOUS_TAB = [
  "previous tab",
  "last tab",
  "पिछला टैब",
  "pichla tab",
  "আগের ট্যাব",
  "ager tab",
  "pestaña anterior",
  "onglet précédent",
  "vorheriger tab",
  "vorheriges tab",
  "scheda precedente",
  "aba anterior",
  "vorig tabblad",
  "poprzednia karta",
  "предыдущая вкладка",
  "önceki sekme",
  "التبويب السابق",
  "הכרטיסייה הקודמת",
  "前のタブ",
  "이전 탭",
  "上一个标签",
  "上一个标签页",
];

const BACK = [
  "go back",
  "back",
  "वापस जाओ",
  "पीछे जाओ",
  "wapas jao",
  "peeche jao",
  "পিছনে যাও",
  "ফিরে যাও",
  "pichone jao",
  "atrás",
  "vuelve atrás",
  "retour",
  "reviens en arrière",
  "zurück",
  "geh zurück",
  "indietro",
  "torna indietro",
  "voltar",
  "volta",
  "terug",
  "ga terug",
  "wstecz",
  "wróć",
  "назад",
  "вернись",
  "geri",
  "geri git",
  "رجوع",
  "ارجع",
  "חזור",
  "אחורה",
  "戻る",
  "戻って",
  "뒤로 가기",
  "뒤로",
  "返回",
  "后退",
];

/** "<verb> <name>" or "<name> <verb>" patterns; the name keeps its original letters. */
const NAMED: {
  kind: "open" | "show" | "click" | "window";
  before?: string[];
  after?: string[];
}[] = [
  {
    kind: "window",
    before: [
      "switch to",
      "bring up",
      "cambia a",
      "passe à",
      "wechsle zu",
      "passa a",
      "muda para",
      "ga naar",
      "przełącz na",
      "переключись на",
      "بدّل إلى",
      "עבור אל",
      "切换到",
    ],
    after: ["पर जाओ", "par jao", "এ যাও", "তে যাও", "e jao", "a geç", "に切り替えて", "로 전환"],
  },
  {
    kind: "open",
    before: [
      "open",
      "launch",
      "start",
      "abre",
      "abrir",
      "ouvre",
      "öffne",
      "apri",
      "open",
      "otwórz",
      "открой",
      "افتح",
      "פתח",
      "打开",
    ],
    after: [
      "खोलो",
      "खोलें",
      "kholo",
      "খোলো",
      "খুলুন",
      "kholo",
      "aç",
      "を開いて",
      "を開く",
      "열어",
      "열어줘",
      "켜줘",
    ],
  },
  {
    kind: "show",
    before: [
      "show me",
      "show",
      "where is",
      "point to",
      "muéstrame",
      "muestrame",
      "dónde está",
      "donde esta",
      "montre-moi",
      "montre moi",
      "où est",
      "ou est",
      "zeig mir",
      "wo ist",
      "mostrami",
      "dov'è",
      "dove è",
      "mostra",
      "mostre",
      "onde está",
      "onde esta",
      "laat zien",
      "waar is",
      "pokaż",
      "gdzie jest",
      "покажи",
      "где",
      "أرني",
      "أين",
      "תראה לי",
      "איפה",
      "显示",
      "给我看",
    ],
    after: [
      "दिखाओ",
      "दिखाइए",
      "कहाँ है",
      "dikhao",
      "kahan hai",
      "দেখাও",
      "দেখান",
      "কোথায়",
      "dekhao",
      "kothay",
      "göster",
      "nerede",
      "を見せて",
      "はどこ",
      "보여줘",
      "어디 있어",
      "在哪",
      "在哪里",
    ],
  },
  {
    kind: "click",
    before: [
      "click on",
      "click",
      "press",
      "tap",
      "haz clic en",
      "pulsa",
      "clique sur",
      "appuie sur",
      "klick auf",
      "klicke auf",
      "drück",
      "clicca su",
      "clicca",
      "premi",
      "clica em",
      "clique em",
      "aperta",
      "klik op",
      "druk op",
      "kliknij w",
      "kliknij",
      "naciśnij",
      "нажми на",
      "нажми",
      "кликни",
      "اضغط على",
      "انقر على",
      "לחץ על",
      "点击",
    ],
    after: [
      "पर क्लिक करो",
      "पर क्लिक करें",
      "दबाओ",
      "par click karo",
      "dabao",
      "এ ক্লিক করো",
      "তে ক্লিক করো",
      "ক্লিক করো",
      "টিপো",
      "e click koro",
      "tıkla",
      "をクリック",
      "を押して",
      "클릭",
      "눌러",
      "눌러줘",
    ],
  },
];

const MAX_NAME_WORDS = 4;
const MAX_NAME_CHARS = 40;

function named(phrase: string): InstantCommand | null {
  // Longest verbs first, so "click on" wins over "click" and "show me" over "show".
  for (const pattern of NAMED) {
    const before = [...(pattern.before ?? [])].sort((a, b) => b.length - a.length);
    for (const verb of before) {
      if (!phrase.startsWith(verb)) continue;
      const rest = phrase.slice(verb.length);
      // A space after the verb, except in scripts written without spaces (Chinese).
      if (rest && rest[0] !== " " && !/^[\p{Script=Han}]/u.test(rest)) continue;
      const name = rest.trim();
      if (usableName(name)) return withName(pattern.kind, name);
    }
    const after = [...(pattern.after ?? [])].sort((a, b) => b.length - a.length);
    for (const verb of after) {
      if (!phrase.endsWith(verb)) continue;
      const name = phrase.slice(0, phrase.length - verb.length).trim();
      if (usableName(name)) return withName(pattern.kind, name);
    }
  }
  return null;
}

function withName(kind: "open" | "show" | "click" | "window", name: string): InstantCommand {
  return kind === "open" ? { kind, target: name } : { kind, name };
}

function usableName(name: string): boolean {
  if (!name || name.length > MAX_NAME_CHARS) return false;
  return name.split(" ").length <= MAX_NAME_WORDS;
}

export function instantCommand(text: string): InstantCommand | null {
  const phrase = normalisePhrase(text);
  if (!phrase || phrase.split(" ").length > MAX_NAME_WORDS + 3) return null;
  if (SCROLL_DOWN.includes(phrase)) return { kind: "scroll", direction: "down" };
  if (SCROLL_UP.includes(phrase)) return { kind: "scroll", direction: "up" };
  if (NEXT_TAB.includes(phrase)) return { kind: "tab", direction: "next" };
  if (PREVIOUS_TAB.includes(phrase)) return { kind: "tab", direction: "previous" };
  if (BACK.includes(phrase)) return { kind: "back" };
  if (NEXT_WINDOW.includes(phrase)) return { kind: "window", name: null };
  for (const direction of ["up", "down", "mute"] as const) {
    if (VOLUME[direction].some((said) => normalisePhrase(said) === phrase)) {
      return { kind: "volume", direction };
    }
  }
  return named(phrase);
}
