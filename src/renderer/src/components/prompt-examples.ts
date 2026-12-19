/**
 * Part F2: one example in the empty message box, changing each day, of something the coworker
 * can really do from the chat with its own tools (make a routine, share out a task, remember a
 * fact, schedule). Loads only for an empty chat.
 */
const EXAMPLES: Record<string, string[]> = {
  en: [
    "Make a routine that sends me the sales summary every Monday",
    "Ask the team to share out this month's report",
    "Remember that our prices go up on the 1st",
    "Do this every morning at 9",
  ],
  bn: [
    "প্রতি সোমবার আমাকে বিক্রির সারাংশ পাঠানোর একটি রুটিন বানাও",
    "এই মাসের রিপোর্ট দলের মধ্যে ভাগ করে দাও",
    "মনে রেখো, ১ তারিখ থেকে আমাদের দাম বাড়বে",
    "এটা প্রতিদিন সকাল ৯টায় করো",
  ],
  hi: [
    "हर सोमवार मुझे बिक्री का सारांश भेजने वाला रूटीन बनाओ",
    "इस महीने की रिपोर्ट टीम में बाँट दो",
    "याद रखो कि 1 तारीख से हमारे दाम बढ़ेंगे",
    "यह हर सुबह 9 बजे करो",
  ],
  ar: [
    "أنشئ روتينًا يرسل لي ملخص المبيعات كل يوم اثنين",
    "اطلب من الفريق تقسيم تقرير هذا الشهر",
    "تذكّر أن أسعارنا ترتفع في اليوم الأول من الشهر",
    "افعل هذا كل صباح في التاسعة",
  ],
  de: [
    "Erstelle eine Routine, die mir jeden Montag die Verkaufsübersicht schickt",
    "Bitte das Team, den Monatsbericht aufzuteilen",
    "Merk dir, dass unsere Preise zum 1. steigen",
    "Mach das jeden Morgen um 9",
  ],
  es: [
    "Crea una rutina que me envíe el resumen de ventas cada lunes",
    "Pide al equipo que reparta el informe de este mes",
    "Recuerda que nuestros precios suben el día 1",
    "Haz esto cada mañana a las 9",
  ],
  fr: [
    "Crée une routine qui m’envoie le résumé des ventes chaque lundi",
    "Demande à l’équipe de se partager le rapport du mois",
    "Retiens que nos prix augmentent le 1er",
    "Fais ceci chaque matin à 9 h",
  ],
  he: [
    "צור שגרה ששולחת לי את סיכום המכירות בכל יום שני",
    "בקש מהצוות לחלק ביניהם את הדוח החודשי",
    "זכור שהמחירים שלנו עולים ב-1 לחודש",
    "עשה את זה כל בוקר ב-9",
  ],
  it: [
    "Crea una routine che mi mandi il riepilogo vendite ogni lunedì",
    "Chiedi al team di dividersi il report del mese",
    "Ricorda che i nostri prezzi salgono il 1°",
    "Fallo ogni mattina alle 9",
  ],
  ja: [
    "毎週月曜に売上のまとめを送るルーティンを作って",
    "今月のレポートをチームで分担して",
    "1日から値上げすることを覚えておいて",
    "これを毎朝9時にやって",
  ],
  ko: [
    "매주 월요일 매출 요약을 보내 주는 루틴을 만들어 줘",
    "이번 달 보고서를 팀이 나눠서 해 줘",
    "1일부터 가격이 오른다는 걸 기억해 줘",
    "이걸 매일 아침 9시에 해 줘",
  ],
  nl: [
    "Maak een routine die me elke maandag het verkoopoverzicht stuurt",
    "Vraag het team het maandrapport te verdelen",
    "Onthoud dat onze prijzen op de 1e omhooggaan",
    "Doe dit elke ochtend om 9 uur",
  ],
  pl: [
    "Utwórz rutynę, która co poniedziałek wyśle mi podsumowanie sprzedaży",
    "Poproś zespół o podział raportu za ten miesiąc",
    "Zapamiętaj, że nasze ceny rosną od 1.",
    "Rób to codziennie o 9 rano",
  ],
  pt: [
    "Crie uma rotina que me envie o resumo de vendas toda segunda",
    "Peça à equipe para dividir o relatório do mês",
    "Lembre que nossos preços sobem no dia 1º",
    "Faça isto toda manhã às 9",
  ],
  ru: [
    "Создай рутину, которая присылает мне сводку продаж каждый понедельник",
    "Попроси команду разделить отчёт за месяц",
    "Запомни, что наши цены растут с 1-го числа",
    "Делай это каждое утро в 9",
  ],
  tr: [
    "Her pazartesi bana satış özetini gönderen bir rutin oluştur",
    "Bu ayın raporunu ekibe paylaştır",
    "Fiyatlarımızın ayın 1'inde arttığını unutma",
    "Bunu her sabah 9'da yap",
  ],
  zh: [
    "建一个每周一给我发送销售摘要的例行任务",
    "请团队分担这个月的报告",
    "记住我们的价格从1号起上涨",
    "每天早上9点做这件事",
  ],
};

/** Today's example in the given language (English when the language has none). */
export function promptExample(language: string, now = Date.now()): string {
  const list = EXAMPLES[language] ?? EXAMPLES.en ?? [];
  return list[Math.floor(now / 86_400_000) % list.length] ?? "";
}
