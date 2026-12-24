/**
 * Layer 4 of what the app learns (C0d): which old task a new one is like, in any of the 17
 * languages. A task is read as the things it is about ("report", "sheet", "send"), so other
 * words or another language give the same picture. A few KB of words: no model to fetch, no
 * memory to hold, and the same answer on every PC.
 */

/** One thing each: beginnings of words in all 17 languages. Order of languages does not matter. */
const THINGS: Record<string, string> = {
  report:
    "report|रिपोर्ट|রিপোর্ট|প্রতিবেদন|تقرير|bericht|informe|reporte|rapport|דוח|relazione|レポート|報告|보고서|리포트|verslag|raport|relatório|relatorio|отчет|отчёт|rapor|报告",
  sheet:
    "sheet|spreadsheet|excel|शीट|एक्सेल|শিট|এক্সেল|جدول|tabelle|hoja|planilla|tableur|feuille|גיליון|foglio|シート|エクセル|시트|엑셀|spreadsheet|arkusz|planilha|таблиц|tablo|表格",
  invoice:
    "invoice|bill|बिल|इनवॉइस|চালান|বিল|ইনভয়েস|فاتور|rechnung|factura|facture|חשבונית|fattur|請求書|청구서|인보이스|factuur|faktur|fatura|счет|счёт|发票",
  sales:
    "sale|sold|बिक्री|বিক্রি|বিক্রয়|مبيعات|verkauf|verkäuf|umsatz|venta|vente|מכירות|vendit|売上|販売|매출|판매|verkoop|omzet|sprzedaż|sprzedaz|venda|продаж|satış|销售",
  purchase:
    "purchas|buy|खरीद|কেনা|ক্রয়|شراء|einkauf|compra|achat|רכש|acquist|購入|仕入|구매|inkoop|zakup|закуп|satın|采购",
  customer:
    "customer|client|ग्राहक|গ্রাহক|ক্রেতা|عميل|عملاء|kunde|cliente|לקוח|顧客|お客|고객|klant|klient|клиент|müşteri|客户",
  supplier:
    "supplier|vendor|सप्लायर|আপূর্তিকর্তা|সরবরাহকারী|সাপ্লায়ার|مورد|lieferant|proveedor|fournisseur|ספק|fornitor|仕入先|공급업체|leverancier|dostawc|fornecedor|поставщик|tedarikçi|供应商",
  payment:
    "payment|pay|भुगतान|पेमेंट|পেমেন্ট|পরিশোধ|دفع|zahlung|pago|paiement|תשלום|pagament|支払|결제|betaling|płatnoś|pagamento|оплат|платеж|ödeme|付款",
  stock:
    "stock|inventory|स्टॉक|স্টক|মজুদ|مخزون|bestand|lager|inventari|existencias|מלאי|magazzin|在庫|재고|voorraad|magazyn|estoque|склад|остатк|stok|库存",
  price:
    "price|pricing|cost|कीमत|भाव|দাম|মূল্য|سعر|أسعار|preis|precio|prix|מחיר|prezz|価格|値段|가격|prijs|cena|ceny|preço|цен|fiyat|价格",
  order:
    "order|ऑर्डर|অর্ডার|طلب|bestellung|pedido|commande|הזמנ|ordin|注文|주문|bestelling|zamówien|заказ|sipariş|订单",
  email:
    "email|e-mail|mail|ईमेल|मेल|ইমেইল|মেইল|بريد|correo|courriel|אימייל|מייל|メール|이메일|메일|posta|почт|письм|邮件",
  message:
    "message|whatsapp|मैसेज|संदेश|মেসেজ|বার্তা|رسالة|nachricht|mensaje|הודעה|messagg|メッセージ|메시지|bericht sturen|wiadomoś|mensagem|сообщен|mesaj|消息",
  meeting:
    "meeting|मीटिंग|बैठक|মিটিং|সভা|اجتماع|besprechung|reunión|réunion|פגישה|riunion|会議|회의|vergadering|spotkani|reunião|встреч|совещан|toplantı|会议",
  calendar:
    "calendar|schedule|कैलेंडर|ক্যালেন্ডার|تقويم|kalender|calendario|calendrier|יומן|カレンダー|予定|캘린더|일정|kalendarz|calendário|календар|takvim|日历|日程",
  photo:
    "photo|image|picture|फोटो|तस्वीर|ছবি|صورة|صور|bild|foto|imagen|תמונ|immagin|写真|画像|사진|이미지|afbeelding|zdjęci|imagem|фото|картинк|fotoğraf|图片|照片",
  video: "video|वीडियो|ভিডিও|فيديو|vidéo|vídeo|סרטון|動画|동영상|비디오|wideo|видео|视频",
  website:
    "website|site|वेबसाइट|ওয়েবসাইট|موقع|webseite|sitio|אתר|sito|サイト|웹사이트|사이트|stron|сайт|网站",
  search:
    "search|find|research|look for|खोज|ढूंढ|ढूँढ|খোঁজ|খুঁজ|ابحث|بحث|such|recherch|finde|busca|cherche|trouve|חפש|מצא|cerca|trova|検索|探し|調べ|검색|찾아|zoek|vind|szukaj|znajdź|encontr|найд|поиск|ara|bul|搜索|查找",
  compare:
    "compar|तुलना|তুলনা|قارن|مقارنة|vergleich|השווה|confront|比較|비교|vergelijk|porówna|сравн|karşılaştır|比较|对比",
  list: "list|सूची|लिस्ट|তালিকা|লিস্ট|قائمة|liste|lista|רשימ|elenco|一覧|リスト|목록|lijst|список|清单|列表",
  summary:
    "summar|सारांश|সারাংশ|সারসংক্ষেপ|ملخص|لخص|zusammenfass|resum|résum|סיכום|סכם|riassun|要約|まとめ|요약|samenvat|podsumow|streść|сводк|кратк|özet|总结|摘要",
  translate:
    "translat|अनुवाद|অনুবাদ|ترجم|übersetz|traduc|tradui|תרגם|תרגום|翻訳|번역|vertaal|vertaling|tłumacz|przetłumacz|tradu|перевод|перевед|çevir|翻译",
  write:
    "write|draft|लिख|লেখ|লিখ|اكتب|كتابة|schreib|escrib|écri|rédig|כתוב|scriv|書い|執筆|작성|schrijf|napisz|escrev|напиш|yaz|写",
  send: "send|भेज|পাঠা|أرسل|إرسال|send|schick|envia|envía|enví|envoi|envoy|שלח|invia|送っ|送信|보내|stuur|verstuur|wyślij|отправ|gönder|发送|发给",
  post: "post|publish|facebook|instagram|linkedin|पोस्ट|পোস্ট|انشر|منشور|veröffentlich|beitrag|public|פוסט|פרסם|pubblic|投稿|게시|plaats|opublikuj|опубликов|пост|yayınla|paylaş|发布",
  download:
    "download|डाउनलोड|ডাউনলোড|نزل|تنزيل|herunterlad|descarg|télécharg|הורד|scaric|ダウンロード|다운로드|pobierz|baix|скача|indir|下载",
  upload:
    "upload|अपलोड|আপলোড|ارفع|hochlad|sube|subir|téléverse|העלה|caric|アップロード|업로드|prześlij|загруз|yükle|上传",
  update:
    "update|sync|अपडेट|আপডেট|حدث|تحديث|aktualisier|actualiz|mets à jour|mettre à jour|עדכן|aggiorn|更新|업데이트|bijwerk|werk bij|zaktualiz|atualiz|обнов|güncelle",
  check:
    "check|verify|review|जांच|जाँच|चेक|যাচাই|চেক|تحقق|راجع|prüf|überprüf|revis|comprueb|vérifi|בדוק|controll|確認|チェック|확인|controleer|sprawdź|verific|провер|kontrol|检查",
  delete:
    "delete|remove|हटा|মুছ|احذف|حذف|lösch|elimin|borra|supprim|מחק|cancell|削除|삭제|verwijder|usuń|exclu|apag|удал|sil|删除",
  daily:
    "daily|every day|रोज|प्रतिदिन|প্রতিদিন|দৈনিক|يومي|täglich|diari|quotidien|יומי|giornalier|毎日|日次|매일|일일|dagelijks|codzienn|dzienn|diári|ежедневн|günlük|每天|每日|日报",
  weekly:
    "weekly|every week|साप्ताहिक|সাপ্তাহিক|أسبوعي|wöchentlich|semanal|hebdomadaire|שבועי|settimanal|毎週|週次|매주|주간|wekelijks|tygodniow|еженедельн|haftalık|每周",
  monthly:
    "monthly|every month|मासिक|মাসিক|شهري|monatlich|mensual|mensuel|חודשי|mensil|毎月|月次|매월|월간|maandelijks|miesięczn|mensal|ежемесячн|aylık|每月",
  news: "news|headline|समाचार|खबर|খবর|সংবাদ|أخبار|nachrichten|noticia|actualité|חדשות|notizi|ニュース|뉴스|nieuws|wiadomości|notícia|новост|haber|新闻",
  weather:
    "weather|मौसम|আবহাওয়া|طقس|wetter|clima|météo|מזג|meteo|天気|날씨|weer|pogod|погод|hava durumu|天气",
  hiring:
    "hiring|recruit|candidate|resume|भर्ती|उम्मीदवार|নিয়োগ|প্রার্থী|توظيف|مرشح|bewerb|einstell|contrata|candidat|recrut|גיוס|מועמד|assunzion|採用|候補者|채용|지원자|werving|sollicit|rekrut|kandydat|найм|кандидат|işe alım|aday|招聘|候选",
  contract:
    "contract|agreement|अनुबंध|चुक्ती|এগ্রিমেন্ট|চুক্তি|عقد|vertrag|contrat|חוזה|הסכם|contratt|契約|계약|overeenkomst|umow|договор|контракт|sözleşme|合同",
  tax: 'tax|gst|vat|टैक्स|जीएसटी|কর হিসাব|ট্যাক্স|ضريب|steuer|impuesto|impôt|taxe|tva|iva|מס הכנסה|מע"מ|tasse|税|세금|부가세|belasting|btw|podat|imposto|налог|vergi',
  delivery:
    "deliver|shipment|shipping|डिलीवरी|ডেলিভারি|توصيل|شحن|lieferung|versand|entrega|envío|livraison|משלוח|consegn|配送|배송|bezorg|levering|dostaw|доставк|teslimat|kargo|发货|配送",
  product:
    "product|उत्पाद|प्रोडक्ट|পণ্য|প্রোডাক্ট|منتج|produkt|producto|produit|מוצר|prodott|商品|製品|제품|상품|produto|товар|продукт|ürün|产品",
  reply:
    "reply|answer|जवाब|উত্তর দা|জবাব|رد على|antwort|respond|répon|השב|ענה|rispond|返信|답장|beantwoord|odpowiedz|ответ|yanıtla|cevap|回复",
  attendance:
    "attendance|staff|employee|कर्मचारी|हाजिरी|হাজিরা|কর্মচারী|موظف|حضور|mitarbeiter|empleado|employé|עובד|dipendent|社員|勤怠|직원|출근|medewerker|pracowni|funcionári|сотрудник|çalışan|personel|员工|考勤",
  slides:
    "slides|presentation|powerpoint|प्रेजेंटेशन|स्लाइड|প্রেজেন্টেশন|স্লাইড|عرض تقديمي|شرائح|präsentation|folien|presentación|présentation|מצגת|presentazion|スライド|プレゼン|발표|슬라이드|presentatie|prezentacj|apresentaç|презентац|sunum|幻灯片|演示",
  competitor:
    "competitor|rival|प्रतियोगी|প্রতিযোগী|منافس|konkurren|wettbewerb|competidor|concurrent|מתחר|concorren|競合|경쟁|konkuren|concorrent|конкурент|rakip|竞争",
};

const JOINED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Beginnings of words; Chinese, Japanese and Korean have no spaces to start after. */
const PATTERNS: ReadonlyArray<readonly [string, RegExp]> = Object.entries(THINGS).map(
  ([thing, words]) => {
    const all = words.split("|");
    const starts = all
      .filter((word) => !JOINED.test(word))
      // A very short word must be the whole word ("ara", "tax", "iva").
      .map((word) =>
        word.length <= 3 && /^[a-zà-ÿ]+$/.test(word) ? `${word}(?![\\p{L}\\p{M}])` : word,
      );
    // One look behind for all of them: with one per word a first message waited 0.8 s.
    const parts = [
      ...all.filter((word) => JOINED.test(word)),
      `(?<![\\p{L}\\p{M}])(?:${starts.join("|")})`,
    ];
    return [thing, new RegExp(parts.join("|"), "iu")] as const;
  },
);

export interface TaskPicture {
  things: string[];
  /** Sites and names in Latin letters with a capital: "Tally", "example.com". */
  names: string[];
}

const NAME_STOP = /^(?:the|a|an|i|my|me|please|today|now|then|and|for|every|with|in|on|to|of)$/i;

export function pictureOf(text: string): TaskPicture {
  const flat = text.normalize("NFC").slice(0, 2_000);
  const things = PATTERNS.filter(([, pattern]) => pattern.test(flat)).map(([thing]) => thing);
  const sites = flat.match(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi) ?? [];
  // The first word of a sentence has a capital in any case.
  const capitals = flat.match(/(?<![.!?\n]\s*|^)\b[A-Z][A-Za-z0-9]{2,}\b/g) ?? [];
  const names = [...sites, ...capitals]
    .map((name) => name.toLowerCase())
    .filter((name) => !NAME_STOP.test(name) && !PATTERNS.some(([, pattern]) => pattern.test(name)));
  return { things, names: [...new Set(names)].slice(0, 12) };
}

/** 0..1. Two tasks are of one kind from about 0.6. */
export function likeness(a: TaskPicture, b: TaskPicture): number {
  const shared = a.things.filter((thing) => b.things.includes(thing)).length;
  if (shared < 2) return 0;
  const all = new Set([...a.things, ...b.things]).size;
  // Both name something and nothing in common: "the report for Alpha" is not that for Beta.
  const apart =
    a.names.length > 0 && b.names.length > 0 && !a.names.some((name) => b.names.includes(name));
  return (shared / all) * (apart ? 0.7 : 1);
}

export const SAME_KIND = 0.6;
