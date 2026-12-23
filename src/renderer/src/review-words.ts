import { type LanguageCode, language } from "./preferences";

export const REVIEW_KEYS = [
  "made",
  "faults",
  "written",
  "found",
  "source",
  "sumWritten",
  "sumFound",
  "kept",
  "corrected",
  "unsure",
] as const;

/** The result of a colleague's check (F9), parts divided by "|". */
export const REVIEW_WORDS: Record<LanguageCode, string> = {
  en: "{n} checks made, {ok} passed|Faults found|The work says|The checker reads|Source|the app's own calculation fits the work|the app's own calculation fits the checker|{name} looked at the source again and keeps this|Corrected|Still unsure",
  hi: "{n} जाँचें हुईं, {ok} सही|मिली गलतियाँ|काम में लिखा है|जाँचने वाले ने पढ़ा|स्रोत|ऐप की अपनी गणना काम से मेल खाती है|ऐप की अपनी गणना जाँचने वाले से मेल खाती है|{name} ने स्रोत फिर देखा और इसे वैसा ही रखा|ठीक किया गया|अभी पक्का नहीं",
  bn: "{n}টি যাচাই হয়েছে, {ok}টি ঠিক|পাওয়া ভুল|কাজে লেখা আছে|যাচাইকারী পড়েছে|উৎস|অ্যাপের নিজের হিসাব কাজের সঙ্গে মেলে|অ্যাপের নিজের হিসাব যাচাইকারীর সঙ্গে মেলে|{name} উৎস আবার দেখে এটি একই রেখেছে|ঠিক করা হয়েছে|এখনও নিশ্চিত নয়",
  ar: "أُجري {n} فحصًا، نجح {ok}|الأخطاء الموجودة|ما ورد في العمل|ما قرأه المراجع|المصدر|حساب التطبيق نفسه يوافق العمل|حساب التطبيق نفسه يوافق المراجع|راجع {name} المصدر مجددًا وأبقى على هذا|صُحّح|ما زال غير مؤكد",
  de: "{n} Prüfungen, {ok} bestanden|Gefundene Fehler|In der Arbeit steht|Die Prüfung liest|Quelle|die eigene Rechnung der App passt zur Arbeit|die eigene Rechnung der App passt zur Prüfung|{name} hat die Quelle erneut angesehen und bleibt dabei|Korrigiert|Noch unsicher",
  es: "{n} comprobaciones, {ok} correctas|Fallos encontrados|El trabajo dice|Quien revisa lee|Fuente|el cálculo de la app coincide con el trabajo|el cálculo de la app coincide con la revisión|{name} volvió a mirar la fuente y lo mantiene|Corregido|Aún sin confirmar",
  fr: "{n} vérifications, {ok} réussies|Erreurs trouvées|Le travail indique|La vérification lit|Source|le calcul de l'application confirme le travail|le calcul de l'application confirme la vérification|{name} a revu la source et maintient ceci|Corrigé|Encore incertain",
  he: "נעשו {n} בדיקות, {ok} עברו|טעויות שנמצאו|בעבודה כתוב|הבודק קורא|מקור|החישוב של האפליקציה תואם לעבודה|החישוב של האפליקציה תואם לבודק|{name} חזר למקור ומשאיר את זה|תוקן|עדיין לא בטוח",
  it: "{n} controlli, {ok} superati|Errori trovati|Il lavoro dice|Chi controlla legge|Fonte|il calcolo dell'app conferma il lavoro|il calcolo dell'app conferma il controllo|{name} ha riguardato la fonte e lo mantiene|Corretto|Ancora incerto",
  ja: "確認{n}件、合格{ok}件|見つかった誤り|成果物の記載|確認者の読み取り|出典|アプリ自身の計算は成果物と一致|アプリ自身の計算は確認者と一致|{name}が出典を見直し、このままにしました|修正済み|まだ不確か",
  ko: "확인 {n}건, 통과 {ok}건|발견된 오류|작업 내용|검토자가 읽은 값|출처|앱의 자체 계산이 작업과 일치|앱의 자체 계산이 검토자와 일치|{name}이(가) 출처를 다시 보고 그대로 두었습니다|수정됨|아직 불확실",
  nl: "{n} controles, {ok} geslaagd|Gevonden fouten|In het werk staat|De controleur leest|Bron|de eigen berekening van de app klopt met het werk|de eigen berekening van de app klopt met de controleur|{name} bekeek de bron opnieuw en houdt dit aan|Gecorrigeerd|Nog onzeker",
  pl: "Sprawdzeń: {n}, poprawnych: {ok}|Znalezione błędy|W pracy jest|Sprawdzający odczytuje|Źródło|własne obliczenie aplikacji zgadza się z pracą|własne obliczenie aplikacji zgadza się ze sprawdzającym|{name} ponownie sprawdza źródło i pozostaje przy tym|Poprawione|Nadal niepewne",
  pt: "{n} verificações, {ok} aprovadas|Falhas encontradas|O trabalho diz|Quem revisa lê|Fonte|o cálculo do app confere com o trabalho|o cálculo do app confere com a revisão|{name} olhou a fonte de novo e mantém isto|Corrigido|Ainda incerto",
  ru: "Проверок: {n}, пройдено: {ok}|Найденные ошибки|В работе указано|Проверяющий прочитал|Источник|собственный расчёт приложения совпадает с работой|собственный расчёт приложения совпадает с проверкой|{name} ещё раз смотрит источник и оставляет как есть|Исправлено|Пока неясно",
  tr: "{n} kontrol yapıldı, {ok} geçti|Bulunan hatalar|İşte yazan|Kontrol edenin okuduğu|Kaynak|uygulamanın kendi hesabı işle uyuşuyor|uygulamanın kendi hesabı kontrolle uyuşuyor|{name} kaynağa yeniden baktı ve bunu koruyor|Düzeltildi|Hâlâ belirsiz",
  zh: "检查 {n} 项，通过 {ok} 项|发现的错误|成果写的是|检查者读到|来源|应用自己的计算与成果一致|应用自己的计算与检查者一致|{name} 重新看过来源，保持不变|已更正|仍不确定",
};

export function reviewWord(
  key: (typeof REVIEW_KEYS)[number],
  values: Record<string, string | number> = {},
): string {
  const word = REVIEW_WORDS[language()].split("|")[REVIEW_KEYS.indexOf(key)] ?? key;
  return word.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
}
