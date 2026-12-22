/*
 * The window stopped answering (Windows "app hang"). After 10 seconds the person gets a choice:
 * Wait, or Restart window. Restarting only reloads the page; coworkers, schedules and running
 * tasks live in the main process and keep working. Every freeze is reported once with its length.
 */

export interface FreezeWords {
  title: string;
  detail: string;
  wait: string;
  restart: string;
}

export const FREEZE_WORDS: Record<string, FreezeWords> = {
  en: {
    title: "Sahkarmi is not answering",
    detail: "Your coworkers keep working. You can wait, or restart the window.",
    wait: "Wait",
    restart: "Restart window",
  },
  hi: {
    title: "Sahkarmi जवाब नहीं दे रहा",
    detail: "आपके सहकर्मी काम करते रहेंगे। आप रुक सकते हैं, या विंडो फिर से शुरू कर सकते हैं।",
    wait: "रुकें",
    restart: "विंडो फिर से शुरू करें",
  },
  bn: {
    title: "Sahkarmi সাড়া দিচ্ছে না",
    detail: "আপনার সহকর্মীরা কাজ চালিয়ে যাবে। আপনি অপেক্ষা করতে পারেন, বা উইন্ডো আবার চালু করতে পারেন।",
    wait: "অপেক্ষা করুন",
    restart: "উইন্ডো আবার চালু করুন",
  },
  ar: {
    title: "Sahkarmi لا يستجيب",
    detail: "يواصل زملاؤك العمل. يمكنك الانتظار أو إعادة تشغيل النافذة.",
    wait: "انتظر",
    restart: "أعد تشغيل النافذة",
  },
  de: {
    title: "Sahkarmi antwortet nicht",
    detail: "Deine Kollegen arbeiten weiter. Du kannst warten oder das Fenster neu starten.",
    wait: "Warten",
    restart: "Fenster neu starten",
  },
  es: {
    title: "Sahkarmi no responde",
    detail: "Tus compañeros siguen trabajando. Puedes esperar o reiniciar la ventana.",
    wait: "Esperar",
    restart: "Reiniciar la ventana",
  },
  fr: {
    title: "Sahkarmi ne répond pas",
    detail: "Vos collègues continuent de travailler. Vous pouvez attendre ou relancer la fenêtre.",
    wait: "Attendre",
    restart: "Relancer la fenêtre",
  },
  he: {
    title: "Sahkarmi לא מגיב",
    detail: "העמיתים שלך ממשיכים לעבוד. אפשר לחכות או להפעיל מחדש את החלון.",
    wait: "המתן",
    restart: "הפעל מחדש את החלון",
  },
  it: {
    title: "Sahkarmi non risponde",
    detail: "I tuoi colleghi continuano a lavorare. Puoi aspettare o riavviare la finestra.",
    wait: "Aspetta",
    restart: "Riavvia la finestra",
  },
  ja: {
    title: "Sahkarmi が応答していません",
    detail: "同僚は作業を続けます。待つか、ウィンドウを再起動できます。",
    wait: "待つ",
    restart: "ウィンドウを再起動",
  },
  ko: {
    title: "Sahkarmi가 응답하지 않습니다",
    detail: "동료들은 계속 일합니다. 기다리거나 창을 다시 시작할 수 있습니다.",
    wait: "기다리기",
    restart: "창 다시 시작",
  },
  nl: {
    title: "Sahkarmi reageert niet",
    detail: "Je collega's werken door. Je kunt wachten of het venster opnieuw starten.",
    wait: "Wachten",
    restart: "Venster opnieuw starten",
  },
  pl: {
    title: "Sahkarmi nie odpowiada",
    detail: "Twoi współpracownicy pracują dalej. Możesz poczekać albo uruchomić okno ponownie.",
    wait: "Czekaj",
    restart: "Uruchom okno ponownie",
  },
  pt: {
    title: "O Sahkarmi não está respondendo",
    detail: "Seus colegas continuam trabalhando. Você pode esperar ou reiniciar a janela.",
    wait: "Esperar",
    restart: "Reiniciar a janela",
  },
  ru: {
    title: "Sahkarmi не отвечает",
    detail: "Ваши коллеги продолжают работать. Можно подождать или перезапустить окно.",
    wait: "Подождать",
    restart: "Перезапустить окно",
  },
  tr: {
    title: "Sahkarmi yanıt vermiyor",
    detail:
      "İş arkadaşlarınız çalışmaya devam ediyor. Bekleyebilir veya pencereyi yeniden başlatabilirsiniz.",
    wait: "Bekle",
    restart: "Pencereyi yeniden başlat",
  },
  zh: {
    title: "Sahkarmi 没有响应",
    detail: "你的同事会继续工作。你可以等待，或重新启动窗口。",
    wait: "等待",
    restart: "重新启动窗口",
  },
};

/** How long the window may hang before the person is asked. */
export const FREEZE_ASK_MS = 10_000;

export interface FreezeOfferOptions {
  /** The app language, read when the question is asked. */
  language: () => string;
  /** Shows the question; resolves with the button pressed. */
  ask: (words: FreezeWords) => Promise<"wait" | "restart">;
  /** Ends the hung page; the crash recovery reloads it. Running tasks are untouched. */
  restartWindow: () => void;
  /** Once per freeze, when it ends (or the window was restarted). */
  onFreeze: (seconds: number) => void;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

export class FreezeOffer {
  readonly #options: FreezeOfferOptions;
  #since: number | null = null;
  #timer: unknown = null;
  #asking = false;

  constructor(options: FreezeOfferOptions) {
    this.#options = options;
  }

  /** The window stopped answering. */
  unresponsive(): void {
    if (this.#since !== null) return;
    this.#since = this.#now();
    const set = this.#options.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.#timer = set(() => void this.#ask(), FREEZE_ASK_MS);
  }

  /** The window answers again. */
  responsive(): void {
    if (this.#since === null) return;
    this.#end();
  }

  async #ask(): Promise<void> {
    this.#timer = null;
    if (this.#since === null || this.#asking) return;
    this.#asking = true;
    const code = this.#options.language().toLowerCase().split("-")[0] ?? "en";
    const words = FREEZE_WORDS[code] ?? FREEZE_WORDS.en;
    try {
      const answer = await this.#options.ask(words);
      // It may have answered on its own while the question was open.
      if (answer === "restart" && this.#since !== null) {
        this.#end();
        this.#options.restartWindow();
      }
    } finally {
      this.#asking = false;
    }
  }

  #end(): void {
    const since = this.#since ?? this.#now();
    this.#since = null;
    if (this.#timer !== null) (this.#options.clearTimer ?? clearTimeout)(this.#timer as never);
    this.#timer = null;
    this.#options.onFreeze(Math.max(0, Math.round((this.#now() - since) / 1000)));
  }

  #now(): number {
    return this.#options.now?.() ?? Date.now();
  }
}
