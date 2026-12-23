import { type LanguageCode, language } from "./preferences";

export const DAY_KEYS = ["title", "checked", "unchecked", "running", "risk", "carried"] as const;

/** The day's summary (F6), parts divided by "|". */
export const DAY_WORDS: Record<LanguageCode, string> = {
  en: "Your day|{n} done and checked|{n} done, not checked|{n} still running|{n} at risk: late, stuck or waiting long|{n} went on by itself after a break",
  hi: "आपका दिन|{n} पूरे और जाँचे हुए|{n} पूरे, जाँचे नहीं|{n} अभी चल रहे हैं|{n} जोखिम में: देर, अटके या लंबे इंतज़ार में|{n} रुकावट के बाद अपने आप आगे बढ़े",
  bn: "আপনার দিন|{n}টি শেষ ও যাচাই করা|{n}টি শেষ, যাচাই হয়নি|{n}টি এখনো চলছে|{n}টি ঝুঁকিতে: দেরি, আটকে বা অনেকক্ষণ অপেক্ষায়|{n}টি বিরতির পরে নিজে থেকে এগিয়েছে",
  ar: "يومك|أُنجز وتُحقّق منه: {n}|أُنجز دون تحقق: {n}|ما زال يعمل: {n}|في خطر (متأخر أو عالق أو ينتظر طويلًا): {n}|تابع وحده بعد انقطاع: {n}",
  de: "Ihr Tag|{n} fertig und geprüft|{n} fertig, nicht geprüft|{n} noch in Arbeit|{n} gefährdet: spät, festgefahren oder lange wartend|{n} nach einer Unterbrechung von selbst weitergegangen",
  es: "Su día|{n} hechos y comprobados|{n} hechos, sin comprobar|{n} aún en marcha|{n} en riesgo: tarde, atascados o en larga espera|{n} siguieron solos tras una interrupción",
  fr: "Votre journée|{n} terminés et vérifiés|{n} terminés, non vérifiés|{n} encore en cours|{n} à risque : en retard, bloqués ou en longue attente|{n} repartis seuls après une coupure",
  he: "היום שלך|{n} הושלמו ונבדקו|{n} הושלמו, לא נבדקו|{n} עדיין פועלים|{n} בסיכון: מאחרים, תקועים או ממתינים זמן רב|{n} המשיכו לבד אחרי הפסקה",
  it: "La sua giornata|{n} fatti e verificati|{n} fatti, non verificati|{n} ancora in corso|{n} a rischio: in ritardo, bloccati o in lunga attesa|{n} ripartiti da soli dopo un'interruzione",
  ja: "今日のまとめ|完了・確認済み {n}件|完了・未確認 {n}件|進行中 {n}件|注意 {n}件：遅れ、停止、長い待ち|中断後に自動で再開 {n}件",
  ko: "오늘 하루|완료하고 확인됨 {n}건|완료, 확인 안 됨 {n}건|아직 진행 중 {n}건|위험 {n}건: 늦음, 막힘 또는 오래 기다림|중단 뒤 스스로 계속함 {n}건",
  nl: "Uw dag|{n} klaar en gecontroleerd|{n} klaar, niet gecontroleerd|{n} nog bezig|{n} in gevaar: laat, vastgelopen of lang wachtend|{n} vanzelf verdergegaan na een onderbreking",
  pl: "Twój dzień|Zrobione i sprawdzone: {n}|Zrobione, niesprawdzone: {n}|Nadal w toku: {n}|Zagrożone (spóźnione, zablokowane lub długo czekające): {n}|Ruszyło samo po przerwie: {n}",
  pt: "Seu dia|{n} feitos e verificados|{n} feitos, não verificados|{n} ainda em andamento|{n} em risco: atrasados, parados ou esperando muito|{n} seguiram sozinhos após uma interrupção",
  ru: "Ваш день|Сделано и проверено: {n}|Сделано, не проверено: {n}|Ещё в работе: {n}|Под угрозой (поздно, застряло или долго ждёт): {n}|Продолжилось само после перерыва: {n}",
  tr: "Gününüz|{n} bitti ve kontrol edildi|{n} bitti, kontrol edilmedi|{n} hâlâ sürüyor|{n} riskte: geç, takılmış veya uzun süredir bekliyor|{n} kesintiden sonra kendi kendine sürdü",
  zh: "您的一天|{n} 项已完成并检查|{n} 项已完成，未检查|{n} 项仍在进行|{n} 项有风险：延迟、卡住或等待过久|{n} 项中断后自动继续",
};

export function dayWord(key: (typeof DAY_KEYS)[number], n?: number): string {
  const word = DAY_WORDS[language()].split("|")[DAY_KEYS.indexOf(key)] ?? key;
  return word.replace("{n}", String(n ?? ""));
}
