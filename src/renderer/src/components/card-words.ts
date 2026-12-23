import type { CardKind } from "../../../shared/cards";
import { type LanguageCode, language } from "../preferences";

const TITLES = [
  "stopped",
  "quiet",
  "smaller",
  "quote",
  "no-step",
  "offer-ends",
  "enquiry",
  "in-stock",
  "ends",
  "reorder",
  "also-buys",
  "higher-grade",
  "promise",
  "target",
  "pays-late",
  "stock-out",
  "stock-pile",
  "demand",
  "margin",
  "discount",
  "odd",
  "supplier-late",
  "to-pay",
  "cost-up",
];
const REASONS = [
  "silent",
  "less",
  "waiting",
  "until",
  "in-stock",
  "reorder",
  "also",
  "due",
  "target",
  "late",
  "stock",
  "pile",
  "demand",
  "unusual",
  "bills",
  "cost",
];
const UI = [
  "chances",
  "warnings",
  "worth",
  "owes",
  "look",
  "quotation",
  "mail",
  "later",
  "day",
  "week",
  "month",
  "not-useful",
  "never",
  "again",
  "nothing",
  "thin",
  "amount",
  "few",
  "usual",
  "many",
  "record",
  "source",
  "by",
  "look-ask",
  "quotation-ask",
  "mail-ask",
  "left-out",
  "contact",
  "leak",
];
const KEYS = [...TITLES.map((key) => `title:${key}`), ...REASONS.map((key) => `why:${key}`), ...UI];

/** Which sentence says why; two kinds of card may share one. */
const WHY: Record<CardKind, string> = {
  stopped: "silent",
  quiet: "silent",
  smaller: "less",
  quote: "waiting",
  "no-step": "waiting",
  "offer-ends": "until",
  enquiry: "waiting",
  "in-stock": "in-stock",
  renewal: "until",
  reorder: "reorder",
  "also-buys": "also",
  "higher-grade": "also",
  promise: "due",
  target: "target",
  "pays-late": "late",
  "stock-out": "stock",
  "stock-pile": "pile",
  demand: "demand",
  margin: "less",
  discount: "unusual",
  odd: "unusual",
  "supplier-late": "due",
  "contract-ends": "until",
  "to-pay": "bills",
  "cost-up": "cost",
};

/** The words of the chance and warning cards (F4, F12), parts divided by "|". */
export const CARD_WORDS: Record<LanguageCode, readonly string[]> = {
  en: [
    "Stopped ordering|Gone quiet|Smaller than before|No answer to a quotation|A deal stands still|Offer ends soon|Enquiry not answered|In stock for an enquiry|Agreement ends soon|Time to order again|Others buy this too|A better kind may fit|Promised day has passed|Target will be missed|Payment may come late|Stock runs out|Stock piles up|Demand changed|Margin fell|Unusual discount|Unusual amount|Supplier is late|Bills to pay soon|Cost went up",
    "Orders every {gap} days, but nothing for {silent} days.|Usually {before}, lately {now}.|Waiting for {days} days.|Ends on {until}.|Asked for {asked}, {have} in stock.|Orders every {gap} days, last on {last}.|Buys {buys}. {others} similar customers also buy {item}.|Was due on {due}, {days} days ago.|{done} of {goal} so far. At this pace {at-end} at the end, {short} short. {needed} a day needed.|Usually pays {late} days late. Due on {due}, expected on {expected-on}.|{have} left, enough for {lasts} days. New stock takes {wait} days.|{have} in stock, enough for {lasts} days.|Usually {before} a month, now {now} ({change}).|Usually {usual}, here {now}.|{bills} bills, the first on {due}.|Was {before}, now {now} (+{change}).",
    "Chances|Warnings|May be worth {amount}|Still owes {amount}|Look into it|Prepare a quotation|Draft a mail|Later|Tomorrow|In a week|In a month|Not useful|Never for this customer|Show again|Nothing to say right now.|{n} customers have too few orders to know their habit.|How many to show|Few|Usual|Many|{right} of {all} forecasts came true|Worked out from the files you added. Mails and calls are not read here.|Best before {date}",
    "Look into this and tell me what you find: {title}. {who}. {why} Send nothing.|Prepare a quotation as a draft file for {who}. Reason: {title}. {why} Send nothing.|Draft a short, friendly mail to {who}. Reason: {title}. {why} Save it as a draft and send nothing.|Left out|Last contact {date}|New: {amount} may be lost",
  ],
  hi: [
    "ऑर्डर बंद कर दिया|चुप हो गए|पहले से कम|कोटेशन का जवाब नहीं|सौदा रुका हुआ है|ऑफ़र जल्द ख़त्म|पूछताछ का जवाब नहीं दिया|पूछी गई चीज़ स्टॉक में है|समझौता जल्द ख़त्म|फिर ऑर्डर का समय|दूसरे यह भी लेते हैं|बेहतर क़िस्म ठीक रह सकती है|वादे का दिन निकल गया|लक्ष्य चूक सकता है|भुगतान देर से आ सकता है|स्टॉक ख़त्म हो रहा है|स्टॉक जमा हो रहा है|माँग बदली|मार्जिन गिरा|असामान्य छूट|असामान्य राशि|सप्लायर को देर हुई|जल्द भरने वाले बिल|लागत बढ़ी",
    "हर {gap} दिन में ऑर्डर, पर {silent} दिन से कुछ नहीं।|आम तौर पर {before}, हाल में {now}।|{days} दिन से इंतज़ार।|{until} को ख़त्म।|{asked} माँगे, स्टॉक में {have}।|हर {gap} दिन में ऑर्डर, पिछला {last} को।|{buys} लेते हैं। ऐसे {others} ग्राहक {item} भी लेते हैं।|{due} को होना था, {days} दिन पहले।|अब तक {goal} में से {done}। इस रफ़्तार से अंत में {at-end}, {short} कम। रोज़ {needed} चाहिए।|आम तौर पर {late} दिन देर से देते हैं। देय {due}, उम्मीद {expected-on}।|{have} बचा है, {lasts} दिन के लिए। नया स्टॉक आने में {wait} दिन।|स्टॉक में {have}, {lasts} दिन के लिए।|आम तौर पर महीने में {before}, अब {now} ({change})।|आम तौर पर {usual}, यहाँ {now}।|{bills} बिल, पहला {due} को।|पहले {before}, अब {now} (+{change})।",
    "मौक़े|चेतावनियाँ|क़ीमत लगभग {amount}|अभी {amount} बाकी है|इसे देखें|कोटेशन तैयार करें|मेल का ड्राफ़्ट|बाद में|कल|एक हफ़्ते में|एक महीने में|काम का नहीं|इस ग्राहक के लिए कभी नहीं|फिर दिखाएँ|अभी कहने को कुछ नहीं।|{n} ग्राहकों के ऑर्डर इतने कम हैं कि आदत पता नहीं चलती।|कितने दिखाएँ|कम|सामान्य|ज़्यादा|{all} में से {right} अनुमान सही निकले|आपकी जोड़ी फ़ाइलों से निकाला गया। मेल और कॉल यहाँ नहीं पढ़े जाते।|{date} से पहले अच्छा",
    "इसे देखें और बताएँ क्या मिला: {title}। {who}। {why} कुछ न भेजें।|{who} के लिए कोटेशन ड्राफ़्ट फ़ाइल में तैयार करें। कारण: {title}। {why} कुछ न भेजें।|{who} को एक छोटा, विनम्र मेल लिखें। कारण: {title}। {why} ड्राफ़्ट में सेव करें और कुछ न भेजें।|छोड़े गए|आख़िरी संपर्क {date}|नया: {amount} का नुक़सान हो सकता है",
  ],
  bn: [
    "অর্ডার দেওয়া বন্ধ|চুপ হয়ে গেছেন|আগের চেয়ে কম|কোটেশনের উত্তর নেই|কথাবার্তা থেমে আছে|অফার শিগগির শেষ|অনুসন্ধানের উত্তর দেওয়া হয়নি|চাওয়া জিনিস স্টকে আছে|চুক্তি শিগগির শেষ|আবার অর্ডারের সময়|অন্যরা এটাও কেনেন|আরও ভালো মান মানাতে পারে|কথা দেওয়া দিন পেরিয়ে গেছে|টার্গেট ছোঁয়া যাবে না|টাকা দেরিতে আসতে পারে|স্টক ফুরিয়ে আসছে|স্টক জমে যাচ্ছে|চাহিদা বদলেছে|মার্জিন কমেছে|অস্বাভাবিক ছাড়|অস্বাভাবিক টাকার অঙ্ক|সরবরাহকারী দেরি করছেন|শিগগির মেটানোর বিল|খরচ বেড়েছে",
    "প্রতি {gap} দিনে অর্ডার, কিন্তু {silent} দিন কিছু নেই।|সাধারণত {before}, ইদানীং {now}।|{days} দিন ধরে অপেক্ষায়।|{until} তারিখে শেষ।|চেয়েছেন {asked}, স্টকে আছে {have}।|প্রতি {gap} দিনে অর্ডার, শেষ {last}।|{buys} কেনেন। এমন {others} জন গ্রাহক {item}-ও কেনেন।|{due} তারিখে হওয়ার কথা ছিল, {days} দিন আগে।|এ পর্যন্ত {goal}-এর মধ্যে {done}। এই গতিতে শেষে {at-end}, {short} কম। রোজ {needed} দরকার।|সাধারণত {late} দিন দেরিতে দেন। শেষ তারিখ {due}, আসতে পারে {expected-on}।|{have} আছে, {lasts} দিন চলবে। নতুন স্টক আসতে {wait} দিন।|স্টকে {have}, {lasts} দিন চলবে।|সাধারণত মাসে {before}, এখন {now} ({change})।|সাধারণত {usual}, এখানে {now}।|{bills}টি বিল, প্রথমটি {due}।|ছিল {before}, এখন {now} (+{change})।",
    "সুযোগ|সতর্কতা|আনুমানিক মূল্য {amount}|এখনো বাকি {amount}|খোঁজ নিন|কোটেশন তৈরি করুন|মেইলের খসড়া|পরে|কাল|এক সপ্তাহ পরে|এক মাস পরে|কাজের নয়|এই গ্রাহকের জন্য কখনো নয়|আবার দেখান|এখন বলার কিছু নেই।|{n} জন গ্রাহকের অর্ডার এত কম যে অভ্যাস বোঝা যায় না।|কতগুলো দেখাবে|কম|সাধারণ|বেশি|{all}টির মধ্যে {right}টি পূর্বাভাস মিলেছে|আপনার দেওয়া ফাইল থেকে হিসাব করা। মেইল বা কল এখানে পড়া হয় না।|{date}-এর আগে হলে ভালো",
    "এটা খোঁজ নিয়ে জানান কী পেলেন: {title}। {who}। {why} কিছু পাঠাবেন না।|{who}-র জন্য কোটেশন খসড়া ফাইলে তৈরি করুন। কারণ: {title}। {why} কিছু পাঠাবেন না।|{who}-কে একটি ছোট, ভদ্র মেইলের খসড়া লিখুন। কারণ: {title}। {why} খসড়া হিসেবে সেভ করুন, কিছু পাঠাবেন না।|বাদ দেওয়া|শেষ যোগাযোগ {date}|নতুন: {amount} হারিয়ে যেতে পারে",
  ],
  ar: [
    "توقف عن الطلب|أصبح صامتًا|أقل من قبل|عرض سعر بلا رد|صفقة متوقفة|العرض ينتهي قريبًا|استفسار بلا رد|متوفر لاستفسار|الاتفاق ينتهي قريبًا|حان وقت الطلب مجددًا|آخرون يشترون هذا أيضًا|قد يناسبه صنف أفضل|مرّ اليوم الموعود|لن يتحقق المستهدف|قد يتأخر الدفع|المخزون ينفد|المخزون يتراكم|تغيّر الطلب|انخفض الهامش|خصم غير معتاد|مبلغ غير معتاد|المورّد متأخر|فواتير تُدفع قريبًا|ارتفعت التكلفة",
    "يطلب كل {gap} يومًا، ولا شيء منذ {silent} يومًا.|عادةً {before}، ومؤخرًا {now}.|في الانتظار منذ {days} يومًا.|ينتهي في {until}.|المطلوب {asked}، والمتوفر {have}.|يطلب كل {gap} يومًا، آخرها في {last}.|يشتري {buys}. وعدد {others} من العملاء المشابهين يشترون {item} أيضًا.|كان موعده {due}، قبل {days} يومًا.|{done} من {goal} حتى الآن. بهذه الوتيرة {at-end} في النهاية، بنقص {short}. المطلوب {needed} يوميًا.|يدفع عادةً متأخرًا {late} يومًا. الاستحقاق {due}، والمتوقع {expected-on}.|بقي {have}، يكفي {lasts} يومًا. المخزون الجديد يحتاج {wait} يومًا.|في المخزون {have}، يكفي {lasts} يومًا.|عادةً {before} شهريًا، والآن {now} ({change}).|عادةً {usual}، وهنا {now}.|عدد الفواتير {bills}، أولها في {due}.|كان {before}، والآن {now} (+{change}).",
    "فرص|تنبيهات|قد تساوي {amount}|ما زال عليه {amount}|ابحث في الأمر|تجهيز عرض سعر|مسودة بريد|لاحقًا|غدًا|بعد أسبوع|بعد شهر|غير مفيد|أبدًا لهذا العميل|إظهار مجددًا|لا شيء الآن.|طلبات {n} من العملاء أقل من أن تُظهر عادتهم.|كم يُعرض|قليل|معتاد|كثير|تحقق {right} من {all} من التوقعات|محسوب من الملفات التي أضفتها. لا تُقرأ الرسائل أو المكالمات هنا.|الأفضل قبل {date}",
    "ابحث في هذا وأخبرني بما تجده: {title}. {who}. {why} لا ترسل شيئًا.|جهّز عرض سعر كملف مسودة لـ {who}. السبب: {title}. {why} لا ترسل شيئًا.|اكتب مسودة بريد قصير وودود إلى {who}. السبب: {title}. {why} احفظها كمسودة ولا ترسل شيئًا.|المستبعدون|آخر تواصل {date}|جديد: قد يضيع {amount}",
  ],
  de: [
    "Bestellt nicht mehr|Still geworden|Kleiner als früher|Keine Antwort auf ein Angebot|Ein Geschäft steht still|Angebot endet bald|Anfrage nicht beantwortet|Für eine Anfrage auf Lager|Vereinbarung endet bald|Zeit für die nächste Bestellung|Andere kaufen auch das|Eine bessere Sorte könnte passen|Zugesagter Tag ist vorbei|Ziel wird verfehlt|Zahlung kommt wohl spät|Lager geht zur Neige|Lager häuft sich|Nachfrage hat sich geändert|Marge gesunken|Ungewöhnlicher Rabatt|Ungewöhnlicher Betrag|Lieferant ist spät|Bald fällige Rechnungen|Kosten gestiegen",
    "Bestellt alle {gap} Tage, aber seit {silent} Tagen nichts.|Sonst {before}, zuletzt {now}.|Wartet seit {days} Tagen.|Endet am {until}.|Gefragt: {asked}, auf Lager: {have}.|Bestellt alle {gap} Tage, zuletzt am {last}.|Kauft {buys}. {others} ähnliche Kunden kaufen auch {item}.|War am {due} fällig, vor {days} Tagen.|Bisher {done} von {goal}. In diesem Tempo am Ende {at-end}, {short} zu wenig. Nötig: {needed} am Tag.|Zahlt sonst {late} Tage zu spät. Fällig am {due}, erwartet am {expected-on}.|Noch {have}, reicht für {lasts} Tage. Nachschub braucht {wait} Tage.|{have} auf Lager, reicht für {lasts} Tage.|Sonst {before} im Monat, jetzt {now} ({change}).|Sonst {usual}, hier {now}.|{bills} Rechnungen, die erste am {due}.|War {before}, jetzt {now} (+{change}).",
    "Chancen|Warnungen|Vielleicht {amount} wert|Schuldet noch {amount}|Nachgehen|Angebot vorbereiten|Mail entwerfen|Später|Morgen|In einer Woche|In einem Monat|Nicht nützlich|Nie für diesen Kunden|Wieder zeigen|Gerade gibt es nichts zu sagen.|{n} Kunden haben zu wenige Bestellungen, um ihre Gewohnheit zu kennen.|Wie viele zeigen|Wenige|Üblich|Viele|{right} von {all} Vorhersagen trafen zu|Berechnet aus Ihren Dateien. Mails und Anrufe werden hier nicht gelesen.|Am besten vor dem {date}",
    "Geh dem nach und sag mir, was du findest: {title}. {who}. {why} Sende nichts.|Bereite ein Angebot als Entwurfsdatei für {who} vor. Grund: {title}. {why} Sende nichts.|Entwirf eine kurze, freundliche Mail an {who}. Grund: {title}. {why} Speichere sie als Entwurf und sende nichts.|Ausgelassen|Letzter Kontakt {date}|Neu: {amount} könnten verloren sein",
  ],
  es: [
    "Dejó de pedir|Se quedó en silencio|Menos que antes|Presupuesto sin respuesta|Un trato está parado|La oferta termina pronto|Consulta sin responder|Hay existencias para una consulta|El acuerdo termina pronto|Toca volver a pedir|Otros también compran esto|Podría irle mejor otra calidad|Pasó el día prometido|No se llegará a la meta|El pago puede llegar tarde|Se acaban las existencias|Se acumulan las existencias|Cambió la demanda|Bajó el margen|Descuento inusual|Importe inusual|El proveedor se retrasa|Facturas por pagar pronto|Subió el coste",
    "Pide cada {gap} días, pero nada desde hace {silent} días.|Normalmente {before}, últimamente {now}.|Esperando desde hace {days} días.|Termina el {until}.|Pidió {asked}, hay {have}.|Pide cada {gap} días, la última vez el {last}.|Compra {buys}. {others} clientes parecidos también compran {item}.|Era para el {due}, hace {days} días.|{done} de {goal} hasta ahora. A este ritmo, {at-end} al final, faltan {short}. Hacen falta {needed} al día.|Suele pagar {late} días tarde. Vence el {due}, se espera el {expected-on}.|Quedan {have}, bastan para {lasts} días. Reponer tarda {wait} días.|Hay {have}, bastan para {lasts} días.|Normalmente {before} al mes, ahora {now} ({change}).|Normalmente {usual}, aquí {now}.|{bills} facturas, la primera el {due}.|Era {before}, ahora {now} (+{change}).",
    "Oportunidades|Avisos|Puede valer {amount}|Aún debe {amount}|Investigarlo|Preparar un presupuesto|Redactar un correo|Más tarde|Mañana|En una semana|En un mes|No es útil|Nunca para este cliente|Mostrar de nuevo|Nada que decir por ahora.|{n} clientes tienen muy pocos pedidos para conocer su costumbre.|Cuántos mostrar|Pocos|Lo normal|Muchos|Se cumplieron {right} de {all} previsiones|Calculado con los archivos que añadió. Aquí no se leen correos ni llamadas.|Mejor antes del {date}",
    "Investiga esto y dime qué encuentras: {title}. {who}. {why} No envíes nada.|Prepara un presupuesto como borrador para {who}. Motivo: {title}. {why} No envíes nada.|Redacta un correo corto y amable para {who}. Motivo: {title}. {why} Guárdalo como borrador y no envíes nada.|Excluidos|Último contacto {date}|Nuevo: pueden haberse perdido {amount}",
  ],
  fr: [
    "Ne commande plus|Devenu silencieux|Moins qu'avant|Devis sans réponse|Une affaire n'avance plus|L'offre finit bientôt|Demande sans réponse|En stock pour une demande|L'accord finit bientôt|C'est le moment de recommander|D'autres achètent aussi ceci|Une meilleure qualité pourrait convenir|Le jour promis est passé|L'objectif sera manqué|Le paiement risque d'être en retard|Le stock s'épuise|Le stock s'accumule|La demande a changé|Marge en baisse|Remise inhabituelle|Montant inhabituel|Le fournisseur est en retard|Factures à payer bientôt|Le coût a augmenté",
    "Commande tous les {gap} jours, mais rien depuis {silent} jours.|D'habitude {before}, dernièrement {now}.|En attente depuis {days} jours.|Se termine le {until}.|Demandé : {asked}, en stock : {have}.|Commande tous les {gap} jours, la dernière le {last}.|Achète {buys}. {others} clients semblables achètent aussi {item}.|Prévu le {due}, il y a {days} jours.|{done} sur {goal} pour l'instant. À ce rythme, {at-end} à la fin, il manque {short}. Il faut {needed} par jour.|Paie d'habitude {late} jours en retard. Échéance le {due}, attendu le {expected-on}.|Reste {have}, assez pour {lasts} jours. Le réassort prend {wait} jours.|{have} en stock, assez pour {lasts} jours.|D'habitude {before} par mois, maintenant {now} ({change}).|D'habitude {usual}, ici {now}.|{bills} factures, la première le {due}.|C'était {before}, maintenant {now} (+{change}).",
    "Occasions|Alertes|Peut valoir {amount}|Doit encore {amount}|Se renseigner|Préparer un devis|Rédiger un mail|Plus tard|Demain|Dans une semaine|Dans un mois|Pas utile|Jamais pour ce client|Afficher à nouveau|Rien à signaler pour l'instant.|{n} clients ont trop peu de commandes pour connaître leur habitude.|Combien en montrer|Peu|Normal|Beaucoup|{right} prévisions sur {all} se sont réalisées|Calculé à partir de vos fichiers. Les mails et les appels ne sont pas lus ici.|De préférence avant le {date}",
    "Renseigne-toi et dis-moi ce que tu trouves : {title}. {who}. {why} N'envoie rien.|Prépare un devis en brouillon pour {who}. Raison : {title}. {why} N'envoie rien.|Rédige un mail court et aimable à {who}. Raison : {title}. {why} Enregistre-le comme brouillon et n'envoie rien.|Mis de côté|Dernier contact {date}|Nouveau : {amount} peut-être perdus",
  ],
  he: [
    "הפסיק להזמין|נהיה שקט|פחות מבעבר|הצעת מחיר ללא תשובה|עסקה עומדת במקום|ההצעה מסתיימת בקרוב|פנייה ללא מענה|יש במלאי עבור פנייה|ההסכם מסתיים בקרוב|הגיע הזמן להזמין שוב|אחרים קונים גם את זה|סוג טוב יותר עשוי להתאים|היום שהובטח עבר|היעד לא יושג|התשלום עלול לאחר|המלאי נגמר|המלאי מצטבר|הביקוש השתנה|הרווח ירד|הנחה חריגה|סכום חריג|הספק מאחר|חשבונות לתשלום בקרוב|העלות עלתה",
    "מזמין כל {gap} ימים, אבל כלום כבר {silent} ימים.|בדרך כלל {before}, לאחרונה {now}.|ממתין {days} ימים.|מסתיים ב-{until}.|ביקשו {asked}, במלאי {have}.|מזמין כל {gap} ימים, לאחרונה ב-{last}.|קונה {buys}. {others} לקוחות דומים קונים גם {item}.|היה אמור להיות ב-{due}, לפני {days} ימים.|{done} מתוך {goal} עד כה. בקצב הזה {at-end} בסוף, חסרים {short}. נדרש {needed} ליום.|בדרך כלל משלם באיחור של {late} ימים. לתשלום ב-{due}, צפוי ב-{expected-on}.|נשארו {have}, מספיק ל-{lasts} ימים. מלאי חדש לוקח {wait} ימים.|במלאי {have}, מספיק ל-{lasts} ימים.|בדרך כלל {before} בחודש, עכשיו {now} ({change}).|בדרך כלל {usual}, כאן {now}.|{bills} חשבונות, הראשון ב-{due}.|היה {before}, עכשיו {now} (+{change}).",
    "הזדמנויות|אזהרות|שווה אולי {amount}|עדיין חייב {amount}|לבדוק את זה|הכנת הצעת מחיר|טיוטת מייל|אחר כך|מחר|בעוד שבוע|בעוד חודש|לא מועיל|אף פעם ללקוח הזה|להציג שוב|אין מה לומר כרגע.|ל-{n} לקוחות יש מעט מדי הזמנות כדי להכיר את ההרגל שלהם.|כמה להציג|מעט|רגיל|הרבה|{right} מתוך {all} תחזיות התגשמו|חושב מהקבצים שהוספת. מיילים ושיחות לא נקראים כאן.|עדיף לפני {date}",
    "בדוק את זה וספר לי מה מצאת: {title}. {who}. {why} אל תשלח דבר.|הכן הצעת מחיר כקובץ טיוטה עבור {who}. סיבה: {title}. {why} אל תשלח דבר.|נסח מייל קצר וידידותי אל {who}. סיבה: {title}. {why} שמור כטיוטה ואל תשלח דבר.|הושמטו|קשר אחרון {date}|חדש: ייתכן שאבדו {amount}",
  ],
  it: [
    "Non ordina più|È diventato silenzioso|Meno di prima|Preventivo senza risposta|Una trattativa è ferma|L'offerta finisce presto|Richiesta senza risposta|In magazzino per una richiesta|L'accordo finisce presto|È ora di riordinare|Altri comprano anche questo|Un tipo migliore può andare bene|Il giorno promesso è passato|L'obiettivo sarà mancato|Il pagamento può tardare|Le scorte finiscono|Le scorte si accumulano|La domanda è cambiata|Margine in calo|Sconto insolito|Importo insolito|Il fornitore è in ritardo|Fatture da pagare presto|Il costo è salito",
    "Ordina ogni {gap} giorni, ma niente da {silent} giorni.|Di solito {before}, ultimamente {now}.|In attesa da {days} giorni.|Finisce il {until}.|Richiesti {asked}, in magazzino {have}.|Ordina ogni {gap} giorni, l'ultima volta il {last}.|Compra {buys}. {others} clienti simili comprano anche {item}.|Era previsto il {due}, {days} giorni fa.|{done} di {goal} finora. Con questo ritmo {at-end} alla fine, mancano {short}. Servono {needed} al giorno.|Di solito paga con {late} giorni di ritardo. Scade il {due}, atteso il {expected-on}.|Restano {have}, bastano per {lasts} giorni. Il rifornimento richiede {wait} giorni.|{have} in magazzino, bastano per {lasts} giorni.|Di solito {before} al mese, ora {now} ({change}).|Di solito {usual}, qui {now}.|{bills} fatture, la prima il {due}.|Era {before}, ora {now} (+{change}).",
    "Occasioni|Avvisi|Può valere {amount}|Deve ancora {amount}|Approfondisci|Prepara un preventivo|Scrivi una bozza di mail|Più tardi|Domani|Tra una settimana|Tra un mese|Non utile|Mai per questo cliente|Mostra di nuovo|Niente da segnalare ora.|{n} clienti hanno troppi pochi ordini per conoscerne l'abitudine.|Quanti mostrarne|Pochi|Normale|Molti|{right} previsioni su {all} si sono avverate|Calcolato dai file che ha aggiunto. Mail e chiamate non vengono lette qui.|Meglio prima del {date}",
    "Approfondisci e dimmi cosa trovi: {title}. {who}. {why} Non inviare nulla.|Prepara un preventivo come bozza per {who}. Motivo: {title}. {why} Non inviare nulla.|Scrivi una mail breve e cordiale a {who}. Motivo: {title}. {why} Salvala come bozza e non inviare nulla.|Esclusi|Ultimo contatto {date}|Novità: {amount} forse persi",
  ],
  ja: [
    "注文が止まった|連絡が途絶えた|以前より少ない|見積への返事がない|商談が止まっている|提案の期限が近い|問い合わせに未回答|問い合わせの品が在庫にある|契約の終了が近い|再注文の時期|ほかの顧客はこれも購入|上位品が合うかもしれない|約束の日を過ぎた|目標に届かない見込み|入金が遅れそう|在庫がなくなる|在庫がたまっている|需要が変わった|利益率が下がった|いつもと違う値引き|いつもと違う金額|仕入先が遅れている|まもなく支払う請求書|原価が上がった",
    "{gap}日ごとに注文がありますが、{silent}日間ありません。|普段は{before}、最近は{now}。|{days}日待っています。|{until}に終了します。|希望は{asked}、在庫は{have}。|{gap}日ごとに注文、前回は{last}。|{buys}を購入。似た顧客{others}社は{item}も購入しています。|予定は{due}、{days}日前です。|現在{goal}のうち{done}。このペースでは最終{at-end}で、{short}不足します。1日{needed}必要です。|普段は{late}日遅れて支払います。期日は{due}、見込みは{expected-on}。|残り{have}、{lasts}日分です。補充には{wait}日かかります。|在庫{have}、{lasts}日分です。|普段は月{before}、今は{now}（{change}）。|普段は{usual}、今回は{now}。|請求書{bills}件、最初は{due}。|以前は{before}、今は{now}（+{change}）。",
    "商機|警告|見込み額 {amount}|未払い {amount}|調べる|見積を用意|メールの下書き|あとで|明日|1週間後|1か月後|役に立たない|この顧客には表示しない|もう一度表示|今お知らせすることはありません。|{n}社は注文が少なく、傾向がまだわかりません。|表示する量|少なめ|普通|多め|予測{all}件のうち{right}件が的中|追加したファイルから計算しています。メールや通話はここでは読みません。|{date}までがおすすめ",
    "これを調べて、わかったことを教えてください：{title}。{who}。{why} 何も送らないでください。|{who}向けの見積を下書きファイルで用意してください。理由：{title}。{why} 何も送らないでください。|{who}への短く丁寧なメールを下書きしてください。理由：{title}。{why} 下書きとして保存し、何も送らないでください。|除外した取引先|最後の連絡 {date}|新着：{amount}を失っている可能性",
  ],
  ko: [
    "주문이 끊김|조용해짐|전보다 적음|견적에 답이 없음|거래가 멈춰 있음|제안이 곧 끝남|문의에 답하지 않음|문의한 물건이 재고에 있음|계약이 곧 끝남|다시 주문할 때|다른 고객은 이것도 삼|더 좋은 종류가 맞을 수 있음|약속한 날이 지남|목표에 못 미칠 듯함|입금이 늦을 수 있음|재고가 떨어짐|재고가 쌓임|수요가 바뀜|마진이 떨어짐|평소와 다른 할인|평소와 다른 금액|공급업체가 늦음|곧 낼 청구서|원가가 오름",
    "{gap}일마다 주문하는데 {silent}일 동안 없습니다.|보통 {before}, 최근 {now}.|{days}일째 기다리는 중입니다.|{until}에 끝납니다.|요청 {asked}, 재고 {have}.|{gap}일마다 주문, 마지막은 {last}.|{buys} 구매. 비슷한 고객 {others}곳은 {item}도 삽니다.|예정일은 {due}, {days}일 전입니다.|지금까지 {goal} 중 {done}. 이 속도면 마지막에 {at-end}, {short} 부족합니다. 하루 {needed} 필요합니다.|보통 {late}일 늦게 냅니다. 기한 {due}, 예상 {expected-on}.|{have} 남음, {lasts}일분입니다. 새 재고는 {wait}일 걸립니다.|재고 {have}, {lasts}일분입니다.|보통 한 달에 {before}, 지금 {now} ({change}).|보통 {usual}, 이번 {now}.|청구서 {bills}건, 첫 번째는 {due}.|전에는 {before}, 지금 {now} (+{change}).",
    "기회|경고|예상 가치 {amount}|아직 {amount} 미납|알아보기|견적 준비|메일 초안|나중에|내일|일주일 뒤|한 달 뒤|도움이 안 됨|이 고객은 표시 안 함|다시 보기|지금은 알릴 것이 없습니다.|{n}곳은 주문이 너무 적어 습관을 알 수 없습니다.|얼마나 보여 줄까요|적게|보통|많이|예측 {all}건 중 {right}건이 맞음|추가한 파일로 계산했습니다. 메일과 통화는 여기서 읽지 않습니다.|{date} 전이 좋습니다",
    "이것을 알아보고 결과를 알려 주세요: {title}. {who}. {why} 아무것도 보내지 마세요.|{who}에 줄 견적을 초안 파일로 준비해 주세요. 이유: {title}. {why} 아무것도 보내지 마세요.|{who}에 보낼 짧고 친절한 메일 초안을 써 주세요. 이유: {title}. {why} 초안으로 저장하고 아무것도 보내지 마세요.|제외됨|마지막 연락 {date}|새 소식: {amount} 손실 가능",
  ],
  nl: [
    "Bestelt niet meer|Stil geworden|Minder dan voorheen|Geen antwoord op een offerte|Een deal staat stil|Aanbod loopt bijna af|Aanvraag niet beantwoord|Op voorraad voor een aanvraag|Afspraak loopt bijna af|Tijd om weer te bestellen|Anderen kopen dit ook|Een betere soort past misschien|Beloofde dag is voorbij|Doel wordt niet gehaald|Betaling komt mogelijk laat|Voorraad raakt op|Voorraad stapelt zich op|Vraag is veranderd|Marge gedaald|Ongewone korting|Ongewoon bedrag|Leverancier is laat|Binnenkort te betalen|Kosten gestegen",
    "Bestelt elke {gap} dagen, maar al {silent} dagen niets.|Meestal {before}, de laatste tijd {now}.|Wacht al {days} dagen.|Loopt af op {until}.|Gevraagd {asked}, op voorraad {have}.|Bestelt elke {gap} dagen, laatst op {last}.|Koopt {buys}. {others} vergelijkbare klanten kopen ook {item}.|Was voor {due}, {days} dagen geleden.|Tot nu toe {done} van {goal}. In dit tempo {at-end} aan het eind, {short} te weinig. Nodig: {needed} per dag.|Betaalt meestal {late} dagen te laat. Vervalt op {due}, verwacht op {expected-on}.|Nog {have}, genoeg voor {lasts} dagen. Nieuwe voorraad duurt {wait} dagen.|{have} op voorraad, genoeg voor {lasts} dagen.|Meestal {before} per maand, nu {now} ({change}).|Meestal {usual}, hier {now}.|{bills} facturen, de eerste op {due}.|Was {before}, nu {now} (+{change}).",
    "Kansen|Waarschuwingen|Misschien {amount} waard|Moet nog {amount} betalen|Uitzoeken|Offerte voorbereiden|Mail opstellen|Later|Morgen|Over een week|Over een maand|Niet nuttig|Nooit voor deze klant|Weer tonen|Nu niets te melden.|{n} klanten hebben te weinig bestellingen om hun gewoonte te kennen.|Hoeveel tonen|Weinig|Normaal|Veel|{right} van {all} voorspellingen kwamen uit|Berekend uit de bestanden die u toevoegde. Mails en telefoontjes worden hier niet gelezen.|Het best vóór {date}",
    "Zoek dit uit en vertel me wat je vindt: {title}. {who}. {why} Verstuur niets.|Bereid een offerte als concept voor {who} voor. Reden: {title}. {why} Verstuur niets.|Schrijf een korte, vriendelijke mail aan {who}. Reden: {title}. {why} Sla hem op als concept en verstuur niets.|Weggelaten|Laatste contact {date}|Nieuw: {amount} is mogelijk verloren",
  ],
  pl: [
    "Przestał zamawiać|Zamilkł|Mniej niż wcześniej|Oferta bez odpowiedzi|Transakcja stoi w miejscu|Oferta wkrótce się kończy|Zapytanie bez odpowiedzi|Jest w magazynie dla zapytania|Umowa wkrótce się kończy|Pora na kolejne zamówienie|Inni kupują też to|Może pasować lepszy rodzaj|Obiecany dzień minął|Cel nie zostanie osiągnięty|Płatność może się spóźnić|Kończy się zapas|Zapas rośnie|Zmienił się popyt|Spadek marży|Nietypowy rabat|Nietypowa kwota|Dostawca się spóźnia|Rachunki do zapłaty wkrótce|Koszt wzrósł",
    "Zamawia co {gap} dni, a od {silent} dni nic.|Zwykle {before}, ostatnio {now}.|Czeka od {days} dni.|Kończy się {until}.|Zapytano o {asked}, w magazynie {have}.|Zamawia co {gap} dni, ostatnio {last}.|Kupuje {buys}. Podobni klienci ({others}) kupują też {item}.|Termin był {due}, {days} dni temu.|Dotąd {done} z {goal}. W tym tempie na końcu {at-end}, zabraknie {short}. Potrzeba {needed} dziennie.|Zwykle płaci {late} dni po terminie. Termin {due}, spodziewane {expected-on}.|Zostało {have}, wystarczy na {lasts} dni. Dostawa trwa {wait} dni.|W magazynie {have}, wystarczy na {lasts} dni.|Zwykle {before} miesięcznie, teraz {now} ({change}).|Zwykle {usual}, tutaj {now}.|Rachunki: {bills}, pierwszy {due}.|Było {before}, teraz {now} (+{change}).",
    "Szanse|Ostrzeżenia|Może być warte {amount}|Wciąż zalega {amount}|Sprawdź to|Przygotuj ofertę|Szkic maila|Później|Jutro|Za tydzień|Za miesiąc|Nieprzydatne|Nigdy dla tego klienta|Pokaż znowu|Teraz nic do powiedzenia.|Zbyt mało zamówień, by znać zwyczaj klientów: {n}.|Ile pokazywać|Mało|Zwykle|Dużo|Sprawdziło się prognoz: {right} z {all}|Policzone z dodanych plików. Maile i rozmowy nie są tu czytane.|Najlepiej przed {date}",
    "Sprawdź to i powiedz, co znajdziesz: {title}. {who}. {why} Niczego nie wysyłaj.|Przygotuj ofertę jako szkic dla {who}. Powód: {title}. {why} Niczego nie wysyłaj.|Napisz szkic krótkiego, uprzejmego maila do {who}. Powód: {title}. {why} Zapisz jako szkic i niczego nie wysyłaj.|Pominięci|Ostatni kontakt {date}|Nowe: możliwa strata {amount}",
  ],
  pt: [
    "Parou de pedir|Ficou em silêncio|Menos do que antes|Orçamento sem resposta|Um negócio está parado|A oferta termina logo|Consulta sem resposta|Há estoque para uma consulta|O acordo termina logo|Hora de pedir de novo|Outros também compram isto|Um tipo melhor pode servir|O dia prometido passou|A meta não será atingida|O pagamento pode atrasar|O estoque está acabando|O estoque está acumulando|A demanda mudou|Margem caiu|Desconto incomum|Valor incomum|O fornecedor está atrasado|Contas a pagar em breve|O custo subiu",
    "Pede a cada {gap} dias, mas nada há {silent} dias.|Normalmente {before}, ultimamente {now}.|Esperando há {days} dias.|Termina em {until}.|Pediu {asked}, há {have} em estoque.|Pede a cada {gap} dias, o último em {last}.|Compra {buys}. {others} clientes parecidos também compram {item}.|Era para {due}, há {days} dias.|{done} de {goal} até agora. Neste ritmo, {at-end} no fim, faltam {short}. São necessários {needed} por dia.|Costuma pagar {late} dias atrasado. Vence em {due}, esperado em {expected-on}.|Restam {have}, o bastante para {lasts} dias. Repor leva {wait} dias.|{have} em estoque, o bastante para {lasts} dias.|Normalmente {before} por mês, agora {now} ({change}).|Normalmente {usual}, aqui {now}.|{bills} contas, a primeira em {due}.|Era {before}, agora {now} (+{change}).",
    "Oportunidades|Avisos|Pode valer {amount}|Ainda deve {amount}|Investigar|Preparar um orçamento|Rascunhar um e-mail|Mais tarde|Amanhã|Em uma semana|Em um mês|Não é útil|Nunca para este cliente|Mostrar de novo|Nada a dizer agora.|{n} clientes têm pedidos de menos para conhecer o hábito.|Quantos mostrar|Poucos|Normal|Muitos|{right} de {all} previsões se confirmaram|Calculado com os arquivos que você adicionou. E-mails e ligações não são lidos aqui.|Melhor antes de {date}",
    "Investigue isto e me diga o que encontrar: {title}. {who}. {why} Não envie nada.|Prepare um orçamento como rascunho para {who}. Motivo: {title}. {why} Não envie nada.|Rascunhe um e-mail curto e gentil para {who}. Motivo: {title}. {why} Salve como rascunho e não envie nada.|Excluídos|Último contato {date}|Novo: {amount} podem estar perdidos",
  ],
  ru: [
    "Перестал заказывать|Замолчал|Меньше, чем раньше|Нет ответа на предложение|Сделка стоит на месте|Предложение скоро закончится|Запрос без ответа|Есть на складе для запроса|Договор скоро закончится|Пора заказывать снова|Другие берут и это|Может подойти сорт получше|Обещанный день прошёл|Цель не будет достигнута|Оплата может задержаться|Запас заканчивается|Запас копится|Спрос изменился|Маржа упала|Необычная скидка|Необычная сумма|Поставщик опаздывает|Скоро платить по счетам|Расходы выросли",
    "Заказывает каждые {gap} дн., но уже {silent} дн. ничего.|Обычно {before}, в последнее время {now}.|Ждёт {days} дн.|Заканчивается {until}.|Просили {asked}, на складе {have}.|Заказывает каждые {gap} дн., последний раз {last}.|Берёт {buys}. Похожие клиенты ({others}) берут и {item}.|Срок был {due}, {days} дн. назад.|Пока {done} из {goal}. При таком темпе в конце {at-end}, не хватит {short}. Нужно {needed} в день.|Обычно платит на {late} дн. позже. Срок {due}, ожидается {expected-on}.|Осталось {have}, хватит на {lasts} дн. Новая поставка идёт {wait} дн.|На складе {have}, хватит на {lasts} дн.|Обычно {before} в месяц, сейчас {now} ({change}).|Обычно {usual}, здесь {now}.|Счетов: {bills}, первый {due}.|Было {before}, стало {now} (+{change}).",
    "Возможности|Предупреждения|Может стоить {amount}|Ещё должен {amount}|Разобраться|Подготовить предложение|Черновик письма|Позже|Завтра|Через неделю|Через месяц|Не полезно|Никогда для этого клиента|Показать снова|Сейчас сообщать нечего.|У {n} клиентов слишком мало заказов, чтобы знать их привычку.|Сколько показывать|Мало|Обычно|Много|Сбылось прогнозов: {right} из {all}|Посчитано по вашим файлам. Письма и звонки здесь не читаются.|Лучше до {date}",
    "Разберись и скажи, что найдёшь: {title}. {who}. {why} Ничего не отправляй.|Подготовь предложение черновиком для {who}. Причина: {title}. {why} Ничего не отправляй.|Напиши черновик короткого вежливого письма для {who}. Причина: {title}. {why} Сохрани как черновик и ничего не отправляй.|Исключены|Последний контакт {date}|Новое: возможно, потеряно {amount}",
  ],
  tr: [
    "Sipariş vermeyi bıraktı|Sessizleşti|Eskisinden az|Teklife yanıt yok|Bir iş yerinde sayıyor|Teklif yakında bitiyor|Talep yanıtlanmadı|Bir talep için stokta var|Anlaşma yakında bitiyor|Yeniden sipariş zamanı|Başkaları bunu da alıyor|Daha iyi bir tür uyabilir|Söz verilen gün geçti|Hedef tutmayacak|Ödeme gecikebilir|Stok tükeniyor|Stok birikiyor|Talep değişti|Kâr marjı düştü|Alışılmadık indirim|Alışılmadık tutar|Tedarikçi gecikti|Yakında ödenecek faturalar|Maliyet arttı",
    "Her {gap} günde bir sipariş verir, ama {silent} gündür yok.|Genelde {before}, son zamanda {now}.|{days} gündür bekliyor.|{until} tarihinde bitiyor.|İstenen {asked}, stokta {have}.|Her {gap} günde bir sipariş verir, sonuncusu {last}.|{buys} alıyor. Benzer {others} müşteri {item} de alıyor.|Tarihi {due} idi, {days} gün önce.|Şimdiye kadar {goal} içinden {done}. Bu hızla sonunda {at-end}, {short} eksik. Günde {needed} gerekiyor.|Genelde {late} gün geç öder. Vade {due}, beklenen {expected-on}.|{have} kaldı, {lasts} gün yeter. Yeni stok {wait} gün sürer.|Stokta {have}, {lasts} gün yeter.|Genelde ayda {before}, şimdi {now} ({change}).|Genelde {usual}, burada {now}.|{bills} fatura, ilki {due}.|{before} idi, şimdi {now} (+{change}).",
    "Fırsatlar|Uyarılar|Değeri {amount} olabilir|Hâlâ {amount} borcu var|Araştır|Teklif hazırla|E-posta taslağı|Sonra|Yarın|Bir hafta sonra|Bir ay sonra|İşe yaramaz|Bu müşteri için asla|Yeniden göster|Şu an söylenecek bir şey yok.|{n} müşterinin siparişi alışkanlığını bilmek için çok az.|Kaç tane gösterilsin|Az|Normal|Çok|{all} tahminden {right} tanesi tuttu|Eklediğiniz dosyalardan hesaplandı. E-postalar ve aramalar burada okunmaz.|En iyisi {date} öncesi",
    "Bunu araştır ve ne bulduğunu söyle: {title}. {who}. {why} Hiçbir şey gönderme.|{who} için taslak dosya olarak teklif hazırla. Neden: {title}. {why} Hiçbir şey gönderme.|{who} için kısa ve nazik bir e-posta taslağı yaz. Neden: {title}. {why} Taslak olarak kaydet ve hiçbir şey gönderme.|Dışarıda bırakılanlar|Son görüşme {date}|Yeni: {amount} kaybolmuş olabilir",
  ],
  zh: [
    "停止下单|没有动静|比以前少|报价没有回音|交易停滞|报价即将到期|询盘未回复|询盘商品有库存|协议即将到期|该再次下单了|其他客户也买这个|更好的品种可能合适|已过承诺日期|目标将无法完成|付款可能延迟|库存将用完|库存积压|需求有变化|毛利下降|异常折扣|异常金额|供应商延迟|即将付款的账单|成本上涨",
    "每 {gap} 天下单一次，但已有 {silent} 天没有订单。|通常 {before}，最近 {now}。|已等待 {days} 天。|{until} 到期。|需要 {asked}，库存 {have}。|每 {gap} 天下单一次，上次是 {last}。|购买 {buys}。{others} 个类似客户也购买 {item}。|应在 {due} 完成，已过 {days} 天。|目前完成 {goal} 中的 {done}。按此速度最终为 {at-end}，差 {short}。每天需要 {needed}。|通常晚付 {late} 天。到期日 {due}，预计 {expected-on}。|剩余 {have}，够用 {lasts} 天。补货需要 {wait} 天。|库存 {have}，够用 {lasts} 天。|通常每月 {before}，现在 {now}（{change}）。|通常 {usual}，这次 {now}。|{bills} 张账单，第一张在 {due}。|原为 {before}，现为 {now}（+{change}）。",
    "机会|预警|可能价值 {amount}|仍欠 {amount}|了解一下|准备报价|起草邮件|以后|明天|一周后|一个月后|没有用|此客户不再显示|重新显示|目前没有要说的。|{n} 个客户订单太少，还看不出习惯。|显示多少|少|正常|多|{all} 个预测中有 {right} 个应验|根据您添加的文件计算。这里不读取邮件和通话。|最好在 {date} 之前",
    "请了解此事并告诉我结果：{title}。{who}。{why} 不要发送任何内容。|请为 {who} 准备一份报价草稿文件。原因：{title}。{why} 不要发送任何内容。|请给 {who} 起草一封简短友好的邮件。原因：{title}。{why} 保存为草稿，不要发送任何内容。|已排除|上次联系 {date}|新发现：可能损失 {amount}",
  ],
};

export const CARD_KEYS: readonly string[] = KEYS;

let cache: { code: LanguageCode; words: Map<string, string> } | null = null;
export function cardWord(key: string, values: Record<string, string | number> = {}): string {
  const code = language();
  if (cache?.code !== code) {
    const all = CARD_WORDS[code].flatMap((part) => part.split("|"));
    cache = { code, words: new Map(KEYS.map((name, index) => [name, all[index] ?? name])) };
  }
  return (cache.words.get(key) ?? key).replace(/\{([\w-]+)\}/g, (_, name: string) =>
    String(values[name] ?? ""),
  );
}

export const cardTitle = (kind: CardKind) =>
  cardWord(`title:${kind === "renewal" || kind === "contract-ends" ? "ends" : kind}`);
export const whyKey = (kind: CardKind) => `why:${WHY[kind]}`;
