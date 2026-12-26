import type { IntelligenceOperationStats } from "../../shared/intelligence";
import { type LanguageCode, language } from "./preferences";

export const INTEL_WORD_KEYS = [
  "good",
  "bad",
  "verified",
  "partly",
  "disproved",
  "failed",
  "unverified",
  "interrupted",
  "cancelled",
  "running",
  "excluded",
  "look",
  "keep",
  "learn",
  "check",
  "choose",
  "tidy",
] as const;
export type IntelWordKey = (typeof INTEL_WORD_KEYS)[number];

/** What a finished task taught and what the app's own work was, parts divided by "|". */
export const INTEL_WORDS: Record<LanguageCode, string> = {
  en: "You marked it good|You marked it bad|Checked and right|Partly checked|Checked and wrong|It failed|Finished, not checked|Cut off|Cancelled|Still working|Not counted|Looking things up|Saving results|Learning|Checking work|Choosing a coworker|Tidying up",
  hi: "आपने इसे अच्छा कहा|आपने इसे ख़राब कहा|जाँचा गया, सही है|कुछ हिस्सा जाँचा गया|जाँचा गया, गलत है|काम नहीं हो पाया|पूरा हुआ, जाँचा नहीं गया|बीच में रुक गया|रद्द किया गया|काम चल रहा है|गिना नहीं गया|जानकारी ढूँढना|नतीजे सहेजना|सीखना|काम जाँचना|सहकर्मी चुनना|साफ़-सफ़ाई",
  bn: "আপনি ভালো বলেছেন|আপনি খারাপ বলেছেন|যাচাই হয়েছে, ঠিক আছে|কিছুটা যাচাই হয়েছে|যাচাই হয়েছে, ভুল আছে|কাজটা হয়নি|শেষ হয়েছে, যাচাই হয়নি|মাঝপথে থেমেছে|বাতিল হয়েছে|কাজ চলছে|গোনা হয়নি|তথ্য খোঁজা|ফল জমা রাখা|শেখা|কাজ যাচাই|সহকর্মী বাছাই|গুছিয়ে রাখা",
  ar: "قيّمتَه جيدًا|قيّمتَه سيئًا|جرى التحقق وهو صحيح|جرى التحقق من جزء منه|جرى التحقق وهو خاطئ|لم ينجح|انتهى دون تحقق|انقطع|أُلغي|ما زال العمل جاريًا|غير محسوب|البحث عن المعلومات|حفظ النتائج|التعلّم|التحقق من العمل|اختيار زميل|الترتيب",
  de: "Von dir als gut bewertet|Von dir als schlecht bewertet|Geprüft und richtig|Teilweise geprüft|Geprüft und falsch|Fehlgeschlagen|Fertig, nicht geprüft|Unterbrochen|Abgebrochen|Noch in Arbeit|Nicht gezählt|Nachschlagen|Ergebnisse speichern|Lernen|Arbeit prüfen|Kollegen auswählen|Aufräumen",
  es: "Lo marcaste como bueno|Lo marcaste como malo|Comprobado y correcto|Comprobado en parte|Comprobado e incorrecto|Falló|Terminado, sin comprobar|Interrumpido|Cancelado|Aún en curso|No cuenta|Buscar información|Guardar resultados|Aprender|Comprobar el trabajo|Elegir un compañero|Ordenar",
  fr: "Vous l'avez jugé bon|Vous l'avez jugé mauvais|Vérifié et juste|Vérifié en partie|Vérifié et faux|Échec|Terminé, non vérifié|Interrompu|Annulé|Encore en cours|Non compté|Recherche d'informations|Enregistrement des résultats|Apprentissage|Vérification du travail|Choix d'un collègue|Rangement",
  he: "סימנתם כטוב|סימנתם כלא טוב|נבדק ונכון|נבדק בחלקו|נבדק ושגוי|נכשל|הסתיים, לא נבדק|נקטע|בוטל|עדיין בעבודה|לא נספר|חיפוש מידע|שמירת תוצאות|למידה|בדיקת העבודה|בחירת עמית|סידור",
  it: "L'hai segnato come buono|L'hai segnato come non buono|Verificato e corretto|Verificato in parte|Verificato e sbagliato|Non riuscito|Finito, non verificato|Interrotto|Annullato|Ancora in corso|Non contato|Ricerca di informazioni|Salvataggio dei risultati|Apprendimento|Controllo del lavoro|Scelta di un collega|Riordino",
  ja: "「良い」と評価済み|「悪い」と評価済み|確認済み、正しい|一部を確認済み|確認済み、誤りあり|失敗|完了、未確認|中断|キャンセル|作業中|集計に含めない|情報を調べる|結果を保存|学習|作業の確認|担当者を選ぶ|整理",
  ko: "좋음으로 표시함|나쁨으로 표시함|확인함, 맞음|일부만 확인함|확인함, 틀림|실패함|완료, 확인 안 됨|중단됨|취소됨|작업 중|집계 제외|정보 찾기|결과 저장|학습|작업 확인|동료 선택|정리",
  nl: "Door jou goed genoemd|Door jou slecht genoemd|Gecontroleerd en juist|Deels gecontroleerd|Gecontroleerd en onjuist|Mislukt|Klaar, niet gecontroleerd|Onderbroken|Geannuleerd|Nog bezig|Niet meegeteld|Opzoeken|Resultaten bewaren|Leren|Werk controleren|Een collega kiezen|Opruimen",
  pl: "Oceniono jako dobre|Oceniono jako złe|Sprawdzone i poprawne|Sprawdzone częściowo|Sprawdzone i błędne|Nie udało się|Gotowe, niesprawdzone|Przerwane|Anulowane|W toku|Nie liczy się|Szukanie informacji|Zapisywanie wyników|Uczenie się|Sprawdzanie pracy|Wybór współpracownika|Porządkowanie",
  pt: "Você marcou como bom|Você marcou como ruim|Verificado e certo|Verificado em parte|Verificado e errado|Falhou|Terminado, não verificado|Interrompido|Cancelado|Ainda em andamento|Não contado|Busca de informações|Salvar resultados|Aprendizado|Verificação do trabalho|Escolha de um colega|Organização",
  ru: "Вы отметили как хорошее|Вы отметили как плохое|Проверено, верно|Проверено частично|Проверено, неверно|Не удалось|Готово, не проверено|Прервано|Отменено|Ещё в работе|Не учитывается|Поиск сведений|Сохранение результатов|Обучение|Проверка работы|Выбор коллеги|Наведение порядка",
  tr: "İyi olarak işaretlediniz|Kötü olarak işaretlediniz|Kontrol edildi, doğru|Kısmen kontrol edildi|Kontrol edildi, yanlış|Başarısız|Bitti, kontrol edilmedi|Yarıda kesildi|İptal edildi|Hâlâ çalışıyor|Sayılmadı|Bilgi arama|Sonuçları kaydetme|Öğrenme|İşi kontrol etme|İş arkadaşı seçme|Düzenleme",
  zh: "你标记为好|你标记为不好|已核对，正确|部分已核对|已核对，有误|失败|已完成，未核对|中断|已取消|仍在进行|不计入|查找信息|保存结果|学习|核对工作|选择同事|整理",
};

/** The service's reason for counting a result (outcome-label.ts) as a word of this list. */
export const BASIS_KEYS: Record<string, IntelWordKey> = {
  "owner marked it good": "good",
  "owner marked it bad": "bad",
  "verified by outside evidence": "verified",
  "partly verified": "partly",
  "evidence shows it failed": "disproved",
  "the turn failed": "failed",
  "finished, not verified": "unverified",
};

export function intelWord(key: IntelWordKey, code: LanguageCode = language()): string {
  return INTEL_WORDS[code].split("|")[INTEL_WORD_KEYS.indexOf(key)] ?? key;
}

/** Why a result counts as it does, in the owner's language. */
export function basisWord(row: { labelBasis: string | null; status: string }): string {
  if (row.labelBasis) return intelWord(BASIS_KEYS[row.labelBasis] ?? "unverified");
  if (row.status === "interrupted" || row.status === "cancelled" || row.status === "running")
    return intelWord(row.status);
  return intelWord("excluded");
}

const WORK: Array<[RegExp, IntelWordKey]> = [
  [/^(?:db:insert|event:)/, "keep"],
  [/^(?:learn|model:)/, "learn"],
  [/^(?:verify:|analyze)/, "check"],
  [/^(?:recommend|route|reassign)/, "choose"],
  [/^maintain/, "tidy"],
];

/** The app's own steps, added up under plain words, the longest first. */
export function plainOperations(
  operations: readonly IntelligenceOperationStats[],
): IntelligenceOperationStats[] {
  const sums = new Map<IntelWordKey, IntelligenceOperationStats>();
  for (const one of operations) {
    const key = WORK.find(([name]) => name.test(one.name))?.[1] ?? "look";
    const sum = sums.get(key);
    sums.set(key, {
      ...one,
      name: intelWord(key),
      count: one.count + (sum?.count ?? 0),
      totalMs: Math.round((one.totalMs + (sum?.totalMs ?? 0)) * 10) / 10,
      cpuMs: Math.round((one.cpuMs + (sum?.cpuMs ?? 0)) * 10) / 10,
      maxMs: Math.max(one.maxMs, sum?.maxMs ?? 0),
    });
  }
  return [...sums.values()].sort((left, right) => right.totalMs - left.totalMs);
}
