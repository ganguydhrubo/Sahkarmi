// @vitest-environment node
import { describe, expect, it } from "vitest";
import { WORD_LANGUAGES, workWords } from "../../shared/suggest-words";
import { suggestFor } from "./matcher";

/** Three ways to ask for work, and two ordinary lines, in each language. */
const LINES: Record<string, { ask: Array<[string, string]>; quiet: string[] }> = {
  de: {
    ask: [
      ["Bitte übersetze den Brief ins Englische", "translator"],
      ["Wie wird das Wetter morgen in Berlin?", "weatherapi"],
      ["Schreib eine Produktbeschreibung für die Lampe", "product-listing-writer"],
    ],
    quiet: ["Danke, das sieht gut aus", "Mach die zweite Zeile kürzer"],
  },
  fr: {
    ask: [
      ["Peux-tu traduire cette lettre ?", "translator"],
      ["Quelle est la météo à Lyon demain ?", "weatherapi"],
      ["Rédige le compte rendu de la réunion", "meeting-notes"],
    ],
    quiet: ["Merci, c'est parfait", "Raccourcis la deuxième ligne"],
  },
  es: {
    ask: [
      ["Traduce esta carta al inglés", "translator"],
      ["Necesito una hoja de cálculo de los pedidos", "googlesheets"],
      ["Haz un estudio de mercado de bicicletas", "research-analyst"],
    ],
    quiet: ["Gracias, está muy bien", "Haz la segunda línea más corta"],
  },
  pt: {
    ask: [
      ["Traduza esta carta para o inglês", "translator"],
      ["Crie uma planilha dos pedidos", "googlesheets"],
      ["Faça uma pesquisa de mercado de bicicletas", "research-analyst"],
    ],
    quiet: ["Obrigado, ficou ótimo", "Deixe a segunda linha mais curta"],
  },
  it: {
    ask: [
      ["Traduci questa lettera in inglese", "translator"],
      ["Che meteo c'è domani a Roma?", "weatherapi"],
      ["Scrivi il verbale della riunione", "meeting-notes"],
    ],
    quiet: ["Grazie, va benissimo", "Accorcia la seconda riga"],
  },
  nl: {
    ask: [
      ["Vertaal deze brief naar het Engels", "translator"],
      ["Schrijf een productbeschrijving voor de lamp", "product-listing-writer"],
      ["Maak de notulen van vandaag", "meeting-notes"],
    ],
    quiet: ["Dank je, dat ziet er goed uit", "Maak de tweede regel korter"],
  },
  pl: {
    ask: [
      ["Przetłumacz ten list na angielski", "translator"],
      ["Jaka będzie pogoda jutro w Krakowie?", "weatherapi"],
      ["Napisz opis produktu dla tej lampy", "product-listing-writer"],
    ],
    quiet: ["Dziękuję, wygląda dobrze", "Skróć drugą linię"],
  },
  tr: {
    ask: [
      ["Bu mektubu İngilizceye çevir", "translator"],
      ["Yarın İzmir'de hava durumu nasıl?", "weatherapi"],
      ["Toplantı notları hazırla", "meeting-notes"],
    ],
    quiet: ["Teşekkürler, çok iyi", "İkinci satırı kısalt"],
  },
  ru: {
    ask: [
      ["Переведи это письмо на английский", "translator"],
      ["Какая погода завтра в Казани?", "weatherapi"],
      ["Сделай анализ конкурентов", "competitor-intelligence"],
    ],
    quiet: ["Спасибо, всё хорошо", "Сделай вторую строку короче"],
  },
  ar: {
    ask: [
      ["ترجم هذه الرسالة إلى الإنجليزية", "translator"],
      ["كيف الطقس غدا في القاهرة؟", "weatherapi"],
      ["اكتب محضر الاجتماع", "meeting-notes"],
    ],
    quiet: ["شكرا، هذا جيد", "اجعل السطر الثاني أقصر"],
  },
  he: {
    ask: [
      ["תרגם את המכתב לאנגלית", "translator"],
      ["מה מזג האוויר מחר בחיפה?", "weatherapi"],
      ["כתוב סיכום פגישה", "meeting-notes"],
    ],
    quiet: ["תודה, זה נראה טוב", "קצר את השורה השנייה"],
  },
  ja: {
    ask: [
      ["この手紙を英語に翻訳して", "translator"],
      ["明日の大阪の天気は？", "weatherapi"],
      ["今日の会議の議事録を書いて", "meeting-notes"],
    ],
    quiet: ["ありがとう、いいですね", "二行目を短くして"],
  },
  ko: {
    ask: [
      ["이 편지를 영어로 번역해 줘", "translator"],
      ["내일 부산 날씨 어때?", "weatherapi"],
      ["오늘 회의록을 써 줘", "meeting-notes"],
    ],
    quiet: ["고마워요, 좋아요", "두 번째 줄을 짧게 해 줘"],
  },
  zh: {
    ask: [
      ["把这封信翻译成英文", "translator"],
      ["明天上海天气怎么样？", "weatherapi"],
      ["写今天的会议纪要", "meeting-notes"],
    ],
    quiet: ["谢谢，很好", "把第二行改短一点"],
  },
  hi: {
    ask: [
      ["इस चिट्ठी का अनुवाद करो", "translator"],
      ["कल का मौसम बताओ", "weatherapi"],
      ["इस दुकान के लिए कोटेशन बनाओ", "proposal-quotation-writer"],
    ],
    quiet: ["धन्यवाद, अच्छा है", "दूसरी लाइन छोटी करो"],
  },
  bn: {
    ask: [
      ["চিঠিটা ইংরেজিতে অনুবাদ করো", "translator"],
      ["কাল আবহাওয়া কেমন থাকবে", "weatherapi"],
      ["দোকানের জন্য একটা কোটেশন দাও", "proposal-quotation-writer"],
    ],
    quiet: ["ধন্যবাদ, ভালো হয়েছে", "দ্বিতীয় লাইনটা ছোট করো"],
  },
};

describe("C0b point 10: kinds of work in every language", () => {
  it("covers all 16 languages other than English", () => {
    expect(WORD_LANGUAGES).toHaveLength(16);
    expect(Object.keys(LINES).sort()).toEqual([...WORD_LANGUAGES].sort());
  });

  it.each(Object.entries(LINES))(
    "%s: finds the work and stays silent on chat",
    async (code, set) => {
      for (const [message, id] of set.ask) {
        const words = await workWords(code, message);
        expect([message, suggestFor(message, { words })?.id]).toEqual([message, id]);
      }
      for (const message of set.quiet) {
        expect([message, suggestFor(message, { words: await workWords(code, message) })]).toEqual([
          message,
          null,
        ]);
      }
    },
  );

  it("names only entries that exist", async () => {
    for (const code of WORD_LANGUAGES) {
      for (const [id, words] of Object.entries(await workWords(code, ""))) {
        const first = words.split("|")[0];
        expect([code, id, suggestFor(first, { words: { [id]: words } }) !== null]).toEqual([
          code,
          id,
          true,
        ]);
      }
    }
  });
});
