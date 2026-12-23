import { MEMORY_CATEGORIES } from "../../shared/agent-memory";
import type { AgentMemoryCategory } from "../../shared/ipc";
import type { MessageKey } from "./i18n";
import { t } from "./i18n";
import { type LanguageCode, language } from "./preferences";

export const MEMORY_KEYS = [
  "company",
  "customer",
  "supplier",
  "product",
  "price-rule",
  "discount-rule",
  "approval-rule",
  "report-format",
  "writing-style",
  "promise",
  "exception",
  "party",
  "from",
  "until",
  "source",
  "unsure",
  "reach",
  "workspace",
  "owner",
  "coworker",
  "only-party",
  "chat",
  "confirmed",
  "pin",
  "unpin",
  "off",
  "on",
  "isOff",
  "waiting",
  "change",
  "yes",
  "no",
  "earlier",
  "back",
  "soon",
  "export",
  "disagree",
  "more",
  "asks",
  "accepted",
] as const;
type MemoryKey = (typeof MEMORY_KEYS)[number];

/** Words of the business memory (F10), parts divided by "|". */
export const MEMORY_WORDS: Record<LanguageCode, string> = {
  en: "Company|Customer|Supplier|Product|Price rule|Discount rule|Approval rule|Report format|How you write|Promise made|Exception|Belongs to (customer, supplier, product or project)|Valid from|Valid until|Where it came from|Not certain|Who may use it|Whole workspace|Only me|One coworker|Only for work about this name|One chat only|Confirmed {day}|Pin|Unpin|Switch off|Switch on|Off|Not in use yet: a coworker wrote this rule. Use it?|A coworker proposes a change: {text}|Yes, use it|No|Earlier versions|Go back to this|Ends soon|Export|Does not agree with: {name}|More|New rule, not in use yet: {text}|In use from now on: {text}",
  hi: "कंपनी|ग्राहक|सप्लायर|उत्पाद|कीमत का नियम|छूट का नियम|मंज़ूरी का नियम|रिपोर्ट का रूप|आप कैसे लिखते हैं|किया गया वादा|अपवाद|किसका है (ग्राहक, सप्लायर, उत्पाद या प्रोजेक्ट)|कब से लागू|कब तक लागू|कहाँ से आया|पक्का नहीं|कौन इस्तेमाल कर सकता है|पूरा वर्कस्पेस|सिर्फ़ मैं|एक सहकर्मी|सिर्फ़ इस नाम के काम में|सिर्फ़ एक चैट|{day} को पक्का किया|पिन करें|पिन हटाएँ|बंद करें|चालू करें|बंद|अभी लागू नहीं: यह नियम सहकर्मी ने लिखा है। लागू करें?|सहकर्मी बदलाव सुझाता है: {text}|हाँ, लागू करें|नहीं|पुराने रूप|इस पर लौटें|जल्द खत्म|एक्सपोर्ट|इससे मेल नहीं खाता: {name}|और|नया नियम, अभी लागू नहीं: {text}|अब से लागू: {text}",
  bn: "প্রতিষ্ঠান|গ্রাহক|সরবরাহকারী|পণ্য|দামের নিয়ম|ছাড়ের নিয়ম|অনুমোদনের নিয়ম|রিপোর্টের ধরন|আপনি কীভাবে লেখেন|দেওয়া কথা|ব্যতিক্রম|কার জন্য (গ্রাহক, সরবরাহকারী, পণ্য বা প্রকল্প)|কবে থেকে চালু|কবে পর্যন্ত চালু|কোথা থেকে এসেছে|নিশ্চিত নয়|কে ব্যবহার করতে পারে|পুরো ওয়ার্কস্পেস|শুধু আমি|একজন সহকর্মী|শুধু এই নামের কাজে|শুধু একটি চ্যাট|{day} তারিখে নিশ্চিত করা|পিন করুন|পিন সরান|বন্ধ করুন|চালু করুন|বন্ধ|এখনও চালু নয়: নিয়মটি সহকর্মী লিখেছে। চালু করবেন?|সহকর্মী বদলের প্রস্তাব দিচ্ছে: {text}|হ্যাঁ, চালু করুন|না|আগের রূপ|এটিতে ফিরে যান|শিগগির শেষ|এক্সপোর্ট|এর সঙ্গে মেলে না: {name}|আরও|নতুন নিয়ম, এখনও চালু নয়: {text}|এখন থেকে চালু: {text}",
  ar: "الشركة|عميل|مورّد|منتج|قاعدة سعر|قاعدة خصم|قاعدة موافقة|شكل التقرير|أسلوب كتابتك|وعد قُطع|استثناء|يخص (عميل أو مورّد أو منتج أو مشروع)|ساري من|ساري حتى|المصدر|غير مؤكد|من يمكنه استخدامه|مساحة العمل كلها|أنا فقط|زميل واحد|فقط للعمل المتعلق بهذا الاسم|محادثة واحدة فقط|تم التأكيد {day}|تثبيت|إلغاء التثبيت|إيقاف|تشغيل|متوقف|غير مستخدمة بعد: كتب زميل هذه القاعدة. هل تُستخدم؟|يقترح زميل تغييرًا: {text}|نعم، استخدمها|لا|نسخ سابقة|العودة إلى هذه|ينتهي قريبًا|تصدير|لا يتفق مع: {name}|المزيد|قاعدة جديدة غير مستخدمة بعد: {text}|مستخدمة من الآن: {text}",
  de: "Firma|Kunde|Lieferant|Produkt|Preisregel|Rabattregel|Freigaberegel|Berichtsformat|Wie du schreibst|Zusage|Ausnahme|Gehört zu (Kunde, Lieferant, Produkt oder Projekt)|Gültig ab|Gültig bis|Woher es stammt|Nicht sicher|Wer es nutzen darf|Ganzer Arbeitsbereich|Nur ich|Ein Kollege|Nur bei Arbeit zu diesem Namen|Nur ein Chat|Bestätigt am {day}|Anheften|Lösen|Ausschalten|Einschalten|Aus|Noch nicht in Kraft: Ein Kollege hat diese Regel notiert. Verwenden?|Ein Kollege schlägt eine Änderung vor: {text}|Ja, verwenden|Nein|Frühere Fassungen|Hierhin zurück|Endet bald|Exportieren|Passt nicht zu: {name}|Mehr|Neue Regel, noch nicht in Kraft: {text}|Ab jetzt in Kraft: {text}",
  es: "Empresa|Cliente|Proveedor|Producto|Regla de precio|Regla de descuento|Regla de aprobación|Formato de informe|Cómo escribes|Promesa hecha|Excepción|Pertenece a (cliente, proveedor, producto o proyecto)|Válido desde|Válido hasta|De dónde viene|No es seguro|Quién puede usarlo|Todo el espacio de trabajo|Solo yo|Un compañero|Solo en trabajos sobre este nombre|Solo un chat|Confirmado el {day}|Fijar|Quitar|Desactivar|Activar|Desactivado|Aún no se usa: un compañero escribió esta regla. ¿Usarla?|Un compañero propone un cambio: {text}|Sí, usarla|No|Versiones anteriores|Volver a esta|Termina pronto|Exportar|No coincide con: {name}|Más|Regla nueva, aún sin usar: {text}|En uso desde ahora: {text}",
  fr: "Entreprise|Client|Fournisseur|Produit|Règle de prix|Règle de remise|Règle d'approbation|Format de rapport|Votre façon d'écrire|Promesse faite|Exception|Concerne (client, fournisseur, produit ou projet)|Valable à partir du|Valable jusqu'au|D'où cela vient|Pas certain|Qui peut l'utiliser|Tout l'espace de travail|Moi seulement|Un collègue|Seulement pour le travail sur ce nom|Un seul chat|Confirmé le {day}|Épingler|Détacher|Désactiver|Activer|Désactivé|Pas encore utilisée : un collègue a noté cette règle. L'utiliser ?|Un collègue propose un changement : {text}|Oui, l'utiliser|Non|Versions précédentes|Revenir à celle-ci|Se termine bientôt|Exporter|Ne concorde pas avec : {name}|Plus|Nouvelle règle, pas encore utilisée : {text}|Utilisée désormais : {text}",
  he: "החברה|לקוח|ספק|מוצר|כלל מחיר|כלל הנחה|כלל אישור|תבנית דוח|איך אתם כותבים|הבטחה שניתנה|חריג|שייך אל (לקוח, ספק, מוצר או פרויקט)|בתוקף מ|בתוקף עד|מאיפה זה הגיע|לא בטוח|מי יכול להשתמש|כל סביבת העבודה|רק אני|עמית אחד|רק בעבודה על השם הזה|צ'אט אחד בלבד|אושר ב-{day}|הצמדה|ביטול הצמדה|כיבוי|הפעלה|כבוי|עדיין לא בשימוש: עמית כתב את הכלל. להשתמש בו?|עמית מציע שינוי: {text}|כן, להשתמש|לא|גרסאות קודמות|חזרה לגרסה זו|מסתיים בקרוב|ייצוא|לא תואם ל: {name}|עוד|כלל חדש, עדיין לא בשימוש: {text}|בשימוש מעכשיו: {text}",
  it: "Azienda|Cliente|Fornitore|Prodotto|Regola di prezzo|Regola di sconto|Regola di approvazione|Formato del report|Come scrivi|Promessa fatta|Eccezione|Riguarda (cliente, fornitore, prodotto o progetto)|Valido dal|Valido fino al|Da dove viene|Non certo|Chi può usarlo|Tutto lo spazio di lavoro|Solo io|Un collega|Solo per lavori su questo nome|Solo una chat|Confermato il {day}|Fissa|Sblocca|Disattiva|Attiva|Disattivato|Non ancora in uso: un collega ha scritto questa regola. Usarla?|Un collega propone una modifica: {text}|Sì, usala|No|Versioni precedenti|Torna a questa|Scade presto|Esporta|Non concorda con: {name}|Altro|Nuova regola, non ancora in uso: {text}|In uso da ora: {text}",
  ja: "会社|顧客|仕入先|商品|価格ルール|割引ルール|承認ルール|レポートの形式|書き方|約束したこと|例外|対象（顧客、仕入先、商品、プロジェクト）|有効開始日|有効終了日|出どころ|確かではない|使える人|ワークスペース全体|自分だけ|同僚1人|この名前の仕事だけ|1つのチャットだけ|{day}に確認済み|固定|固定を外す|オフにする|オンにする|オフ|まだ使われていません。同僚が書いたルールです。使いますか？|同僚からの変更案：{text}|はい、使う|いいえ|以前の内容|これに戻す|まもなく終了|エクスポート|一致しません：{name}|その他|新しいルール（まだ未使用）：{text}|今から使用：{text}",
  ko: "회사|고객|공급업체|제품|가격 규칙|할인 규칙|승인 규칙|보고서 형식|글쓰는 방식|한 약속|예외|대상(고객, 공급업체, 제품 또는 프로젝트)|유효 시작일|유효 종료일|출처|확실하지 않음|사용할 수 있는 사람|워크스페이스 전체|나만|동료 한 명|이 이름에 관한 일에만|채팅 하나만|{day} 확인됨|고정|고정 해제|끄기|켜기|꺼짐|아직 사용 안 함: 동료가 적은 규칙입니다. 사용할까요?|동료가 변경을 제안합니다: {text}|네, 사용|아니요|이전 버전|이 버전으로 되돌리기|곧 종료|내보내기|일치하지 않음: {name}|더 보기|새 규칙, 아직 사용 안 함: {text}|지금부터 사용: {text}",
  nl: "Bedrijf|Klant|Leverancier|Product|Prijsregel|Kortingsregel|Goedkeuringsregel|Rapportvorm|Hoe je schrijft|Gedane belofte|Uitzondering|Hoort bij (klant, leverancier, product of project)|Geldig vanaf|Geldig tot en met|Waar het vandaan komt|Niet zeker|Wie het mag gebruiken|Hele werkruimte|Alleen ik|Eén collega|Alleen bij werk over deze naam|Alleen één chat|Bevestigd op {day}|Vastzetten|Losmaken|Uitzetten|Aanzetten|Uit|Nog niet in gebruik: een collega schreef deze regel. Gebruiken?|Een collega stelt een wijziging voor: {text}|Ja, gebruiken|Nee|Eerdere versies|Terug naar deze|Loopt binnenkort af|Exporteren|Komt niet overeen met: {name}|Meer|Nieuwe regel, nog niet in gebruik: {text}|Vanaf nu in gebruik: {text}",
  pl: "Firma|Klient|Dostawca|Produkt|Reguła ceny|Reguła rabatu|Reguła zgody|Forma raportu|Jak piszesz|Złożona obietnica|Wyjątek|Dotyczy (klienta, dostawcy, produktu lub projektu)|Ważne od|Ważne do|Skąd pochodzi|Niepewne|Kto może użyć|Cała przestrzeń robocza|Tylko ja|Jeden współpracownik|Tylko przy pracy dla tej nazwy|Tylko jeden czat|Potwierdzono {day}|Przypnij|Odepnij|Wyłącz|Włącz|Wyłączone|Jeszcze nieużywana: regułę zapisał współpracownik. Użyć jej?|Współpracownik proponuje zmianę: {text}|Tak, użyj|Nie|Wcześniejsze wersje|Wróć do tej|Wkrótce wygasa|Eksportuj|Nie zgadza się z: {name}|Więcej|Nowa reguła, jeszcze nieużywana: {text}|Używana od teraz: {text}",
  pt: "Empresa|Cliente|Fornecedor|Produto|Regra de preço|Regra de desconto|Regra de aprovação|Formato de relatório|Como você escreve|Promessa feita|Exceção|Pertence a (cliente, fornecedor, produto ou projeto)|Válido a partir de|Válido até|De onde veio|Não é certo|Quem pode usar|Todo o espaço de trabalho|Só eu|Um colega|Só em trabalhos sobre este nome|Só uma conversa|Confirmado em {day}|Fixar|Desafixar|Desligar|Ligar|Desligado|Ainda não em uso: um colega escreveu esta regra. Usar?|Um colega propõe uma mudança: {text}|Sim, usar|Não|Versões anteriores|Voltar a esta|Termina em breve|Exportar|Não concorda com: {name}|Mais|Nova regra, ainda não em uso: {text}|Em uso a partir de agora: {text}",
  ru: "Компания|Клиент|Поставщик|Товар|Правило цены|Правило скидки|Правило согласования|Формат отчёта|Как вы пишете|Данное обещание|Исключение|Относится к (клиент, поставщик, товар или проект)|Действует с|Действует до|Откуда это|Не точно|Кто может использовать|Всё рабочее пространство|Только я|Один сотрудник|Только в работе об этом имени|Только один чат|Подтверждено {day}|Закрепить|Открепить|Выключить|Включить|Выключено|Пока не действует: правило записал сотрудник. Применять?|Сотрудник предлагает изменение: {text}|Да, применять|Нет|Прежние версии|Вернуться к этой|Скоро закончится|Экспорт|Не согласуется с: {name}|Ещё|Новое правило, пока не действует: {text}|Действует с этого момента: {text}",
  tr: "Şirket|Müşteri|Tedarikçi|Ürün|Fiyat kuralı|İndirim kuralı|Onay kuralı|Rapor biçimi|Nasıl yazdığınız|Verilen söz|İstisna|Kime ait (müşteri, tedarikçi, ürün veya proje)|Geçerlilik başlangıcı|Geçerlilik sonu|Nereden geldi|Kesin değil|Kim kullanabilir|Tüm çalışma alanı|Yalnızca ben|Bir iş arkadaşı|Yalnızca bu adla ilgili işlerde|Yalnızca bir sohbet|{day} tarihinde onaylandı|Sabitle|Sabitlemeyi kaldır|Kapat|Aç|Kapalı|Henüz kullanılmıyor: bu kuralı bir iş arkadaşı yazdı. Kullanılsın mı?|Bir iş arkadaşı değişiklik öneriyor: {text}|Evet, kullan|Hayır|Önceki sürümler|Buna dön|Yakında bitiyor|Dışa aktar|Şununla uyuşmuyor: {name}|Daha fazla|Yeni kural, henüz kullanılmıyor: {text}|Şu andan itibaren kullanımda: {text}",
  zh: "公司|客户|供应商|产品|价格规则|折扣规则|审批规则|报告格式|你的写作方式|做出的承诺|例外|属于（客户、供应商、产品或项目）|生效日期|截止日期|来源|不确定|谁可以使用|整个工作区|仅自己|一位同事|仅用于与此名称有关的工作|仅一个聊天|{day} 已确认|置顶|取消置顶|停用|启用|已停用|尚未使用：这条规则由同事写下。要使用吗？|同事建议修改：{text}|是，使用|否|早期版本|恢复此版本|即将到期|导出|与此不一致：{name}|更多|新规则，尚未使用：{text}|现在开始使用：{text}",
};

export function memoryWord(key: MemoryKey, values: Record<string, string> = {}): string {
  const word = MEMORY_WORDS[language()].split("|")[MEMORY_KEYS.indexOf(key)] ?? key;
  return word.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
}

const OLD_KINDS: Partial<Record<AgentMemoryCategory, MessageKey>> = {
  fact: "memoryKindFact",
  decision: "memoryKindDecision",
  preference: "memoryKindPreference",
  architecture: "memoryKindArchitecture",
};

export function kindLabel(kind: string): string {
  const known = MEMORY_CATEGORIES.find((one) => one === kind) ?? "fact";
  const old = OLD_KINDS[known];
  return old ? t(old) : memoryWord(known as MemoryKey);
}
