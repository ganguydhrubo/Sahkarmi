import type { LanguageCode } from "./preferences";

/**
 * The owner's line of business, asked once on first open. Home shows ready starter jobs for it,
 * so nobody has to face an empty box. "other" gets jobs every small business needs.
 */
export const TRADES = ["shop", "ca", "clinic", "school", "property", "other"] as const;
export type TradeId = (typeof TRADES)[number];

export function isTrade(value: unknown): value is TradeId {
  return typeof value === "string" && (TRADES as readonly string[]).includes(value);
}

/** Names of the trades, for the first-open choice and Settings; in the order of TRADES. */
export const TRADE_NAMES: Record<LanguageCode, string> = {
  en: "Shop or trading|CA or accounts office|Clinic or pharmacy|School or coaching|Property agent|Something else",
  hi: "दुकान या व्यापार|CA या अकाउंट्स ऑफ़िस|क्लिनिक या दवा दुकान|स्कूल या कोचिंग|प्रॉपर्टी एजेंट|कुछ और",
  bn: "দোকান বা ব্যবসা|CA বা হিসাবের অফিস|ক্লিনিক বা ওষুধের দোকান|স্কুল বা কোচিং|প্রপার্টি এজেন্ট|অন্য কিছু",
  ar: "متجر أو تجارة|مكتب محاسبة|عيادة أو صيدلية|مدرسة أو دروس خصوصية|وكيل عقارات|شيء آخر",
  de: "Laden oder Handel|Steuer- oder Buchhaltungsbüro|Praxis oder Apotheke|Schule oder Nachhilfe|Immobilienmakler|Etwas anderes",
  es: "Tienda o comercio|Oficina de contabilidad|Clínica o farmacia|Escuela o clases particulares|Agencia inmobiliaria|Otra cosa",
  fr: "Boutique ou commerce|Cabinet comptable|Clinique ou pharmacie|École ou cours particuliers|Agence immobilière|Autre chose",
  he: "חנות או מסחר|משרד הנהלת חשבונות|מרפאה או בית מרקחת|בית ספר או שיעורים פרטיים|תיווך נדל״ן|משהו אחר",
  it: "Negozio o commercio|Studio contabile|Clinica o farmacia|Scuola o lezioni private|Agenzia immobiliare|Altro",
  ja: "店舗・商売|会計事務所|診療所・薬局|学校・塾|不動産業|その他",
  ko: "가게 또는 무역|회계 사무소|병원 또는 약국|학교 또는 학원|부동산 중개|기타",
  nl: "Winkel of handel|Boekhoudkantoor|Praktijk of apotheek|School of bijles|Makelaar|Iets anders",
  pl: "Sklep lub handel|Biuro rachunkowe|Przychodnia lub apteka|Szkoła lub korepetycje|Agencja nieruchomości|Coś innego",
  pt: "Loja ou comércio|Escritório de contabilidade|Clínica ou farmácia|Escola ou aulas particulares|Agência imobiliária|Outra coisa",
  ru: "Магазин или торговля|Бухгалтерская фирма|Клиника или аптека|Школа или репетиторство|Агентство недвижимости|Другое",
  tr: "Mağaza veya ticaret|Muhasebe bürosu|Klinik veya eczane|Okul veya özel ders|Emlak ofisi|Başka bir şey",
  zh: "商店或贸易|会计事务所|诊所或药店|学校或培训班|房产中介|其他",
};

/** trades.ts holds the ready jobs in English, Hindi and Bengali; see trade-job-words.ts for the rest. */
export function wordsLanguage(language: LanguageCode): "en" | "hi" | "bn" {
  return language === "hi" || language === "bn" ? language : "en";
}

export function tradeName(trade: TradeId, language: LanguageCode): string {
  return TRADE_NAMES[language].split("|")[TRADES.indexOf(trade)] ?? trade;
}
