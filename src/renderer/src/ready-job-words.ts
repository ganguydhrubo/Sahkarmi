import { JOB_FIELDS, type JobField, READY_JOBS } from "../../shared/ready-jobs";
import type { LanguageCode } from "./preferences";

/** Words of the ready jobs, in the order of JOB_FIELDS and READY_JOBS. Loaded with them. */
interface Raw {
  title: string;
  line: string;
  run: string;
  /** After the result, above "Choose a file". */
  own: string;
  fields: string;
  jobs: string;
}

const RAW: Record<LanguageCode, Raw> = {
  en: {
    title: "What do you do?",
    line: "One click makes a finished file from sample data. Nothing is sent or posted.",
    run: "Try it on a sample",
    own: "Now do it with your own data.",
    fields:
      "Shop or trade|Accounts and tax|Hiring|Sales|Content and social media|Teaching|Student or job seeker|Software",
    jobs: "What to reorder now|Texts for my products|What sells best|Sort my expenses|Check the bank against my book|Remind late payers|Write a job post|Compare applicants|Interview questions|Which lead first|Make a quotation|Follow-up messages|A week of posts|Write a newsletter|Write an article|Plan a lesson|Make a quiz|How the class is doing|Write my resume|Write a cover letter|Plan my study time|Which bug first|Make a web page|Explain an error log",
  },
  hi: {
    title: "आप क्या काम करते हैं?",
    line: "एक क्लिक में नमूना डेटा से तैयार फ़ाइल। कुछ भी भेजा या पोस्ट नहीं होता।",
    run: "नमूने पर आज़माएँ",
    own: "अब यही अपने डेटा से करें।",
    fields:
      "दुकान या व्यापार|हिसाब और टैक्स|भर्ती|बिक्री|कंटेंट और सोशल मीडिया|पढ़ाना|छात्र या नौकरी की तलाश|सॉफ़्टवेयर",
    jobs: "अभी क्या मँगाना है|मेरे सामान का विवरण|सबसे ज़्यादा क्या बिकता है|मेरे खर्च छाँटें|बैंक और बही मिलाएँ|देर से चुकाने वालों को याद दिलाएँ|नौकरी का विज्ञापन लिखें|उम्मीदवारों की तुलना|इंटरव्यू के सवाल|पहले कौन सा ग्राहक|कोटेशन बनाएँ|फ़ॉलो-अप संदेश|एक हफ़्ते की पोस्ट|न्यूज़लेटर लिखें|लेख लिखें|पाठ की योजना|क्विज़ बनाएँ|कक्षा कैसी चल रही है|मेरा रिज़्यूमे लिखें|कवर लेटर लिखें|पढ़ाई का समय बाँटें|पहले कौन सा बग|वेब पेज बनाएँ|एरर लॉग समझाएँ",
  },
  bn: {
    title: "আপনি কী কাজ করেন?",
    line: "এক ক্লিকে নমুনা তথ্য থেকে তৈরি ফাইল। কিছু পাঠানো বা পোস্ট হয় না।",
    run: "নমুনায় চেষ্টা করুন",
    own: "এবার নিজের তথ্য দিয়ে করুন।",
    fields: "দোকান বা ব্যবসা|হিসাব ও কর|নিয়োগ|বিক্রি|কনটেন্ট ও সোশ্যাল মিডিয়া|শিক্ষকতা|ছাত্র বা চাকরিপ্রার্থী|সফটওয়্যার",
    jobs: "এখন কী আনতে হবে|আমার পণ্যের বিবরণ|কী সবচেয়ে বেশি বিকোয়|আমার খরচ গোছান|ব্যাংক আর খাতা মেলান|দেরি করা ক্রেতাকে মনে করান|চাকরির বিজ্ঞাপন লিখুন|প্রার্থীদের তুলনা|ইন্টারভিউয়ের প্রশ্ন|কোন ক্রেতা আগে|কোটেশন বানান|ফলো-আপ বার্তা|এক সপ্তাহের পোস্ট|নিউজলেটার লিখুন|নিবন্ধ লিখুন|পাঠ পরিকল্পনা|কুইজ বানান|ক্লাস কেমন চলছে|আমার জীবনবৃত্তান্ত লিখুন|আবেদনপত্র লিখুন|পড়ার সময় ভাগ করুন|কোন বাগ আগে|ওয়েব পেজ বানান|এরর লগ বুঝিয়ে দিন",
  },
  ar: {
    title: "ما عملك؟",
    line: "نقرة واحدة تنتج ملفًا جاهزًا من بيانات تجريبية. لا يُرسل شيء ولا يُنشر.",
    run: "جرّبه على عينة",
    own: "الآن افعلها ببياناتك.",
    fields:
      "متجر أو تجارة|الحسابات والضرائب|التوظيف|المبيعات|المحتوى ووسائل التواصل|التدريس|طالب أو باحث عن عمل|البرمجيات",
    jobs: "ما الذي يجب طلبه الآن|نصوص لمنتجاتي|ما الأكثر مبيعًا|رتّب مصروفاتي|طابق البنك مع دفتري|تذكير المتأخرين بالدفع|اكتب إعلان وظيفة|قارن المتقدمين|أسئلة المقابلة|أي عميل محتمل أولًا|أنشئ عرض سعر|رسائل المتابعة|منشورات أسبوع|اكتب نشرة بريدية|اكتب مقالًا|خطة درس|أنشئ اختبارًا|كيف حال الصف|اكتب سيرتي الذاتية|اكتب خطاب تقديم|نظّم وقت دراستي|أي خطأ برمجي أولًا|أنشئ صفحة ويب|اشرح سجل الأخطاء",
  },
  de: {
    title: "Was machst du beruflich?",
    line: "Ein Klick macht aus Beispieldaten eine fertige Datei. Nichts wird gesendet oder veröffentlicht.",
    run: "Mit Beispiel testen",
    own: "Mach es jetzt mit deinen eigenen Daten.",
    fields:
      "Laden oder Handel|Buchhaltung und Steuern|Personalsuche|Vertrieb|Inhalte und Social Media|Unterricht|Studium oder Jobsuche|Software",
    jobs: "Was jetzt nachbestellen|Texte für meine Produkte|Was sich am besten verkauft|Meine Ausgaben sortieren|Bank mit Buch abgleichen|Säumige Zahler erinnern|Stellenanzeige schreiben|Bewerber vergleichen|Fragen fürs Gespräch|Welcher Kontakt zuerst|Angebot erstellen|Nachfass-Nachrichten|Beiträge für eine Woche|Newsletter schreiben|Artikel schreiben|Unterrichtsstunde planen|Quiz erstellen|Wie steht die Klasse|Meinen Lebenslauf schreiben|Anschreiben verfassen|Meine Lernzeit planen|Welcher Fehler zuerst|Webseite erstellen|Fehlerprotokoll erklären",
  },
  es: {
    title: "¿A qué te dedicas?",
    line: "Un clic crea un archivo terminado con datos de ejemplo. No se envía ni publica nada.",
    run: "Probar con un ejemplo",
    own: "Ahora hazlo con tus propios datos.",
    fields:
      "Tienda o comercio|Cuentas e impuestos|Contratación|Ventas|Contenido y redes sociales|Enseñanza|Estudiante o en busca de empleo|Software",
    jobs: "Qué reponer ahora|Textos para mis productos|Qué se vende mejor|Ordenar mis gastos|Cotejar el banco con mi libro|Recordar pagos atrasados|Escribir una oferta de empleo|Comparar candidatos|Preguntas de entrevista|Qué contacto primero|Hacer un presupuesto|Mensajes de seguimiento|Una semana de publicaciones|Escribir un boletín|Escribir un artículo|Planificar una clase|Hacer un cuestionario|Cómo va la clase|Escribir mi currículum|Escribir una carta de presentación|Organizar mi estudio|Qué error primero|Hacer una página web|Explicar un registro de errores",
  },
  fr: {
    title: "Que faites-vous ?",
    line: "Un clic crée un fichier fini à partir de données d'exemple. Rien n'est envoyé ni publié.",
    run: "Essayer sur un exemple",
    own: "Faites-le maintenant avec vos données.",
    fields:
      "Boutique ou commerce|Comptes et impôts|Recrutement|Ventes|Contenu et réseaux sociaux|Enseignement|Étudiant ou en recherche d'emploi|Logiciel",
    jobs: "Que recommander maintenant|Textes pour mes produits|Ce qui se vend le mieux|Trier mes dépenses|Comparer la banque et mon livre|Relancer les retards de paiement|Écrire une offre d'emploi|Comparer des candidats|Questions d'entretien|Quel contact d'abord|Faire un devis|Messages de relance|Une semaine de publications|Écrire une newsletter|Écrire un article|Préparer un cours|Créer un quiz|Où en est la classe|Écrire mon CV|Écrire une lettre de motivation|Planifier mes révisions|Quel bug d'abord|Créer une page web|Expliquer un journal d'erreurs",
  },
  he: {
    title: "במה עוסקים?",
    line: "לחיצה אחת יוצרת קובץ מוכן מנתוני דוגמה. שום דבר לא נשלח ולא מתפרסם.",
    run: "לנסות על דוגמה",
    own: "עכשיו עם הנתונים שלך.",
    fields:
      "חנות או מסחר|חשבונות ומס|גיוס|מכירות|תוכן ורשתות חברתיות|הוראה|לימודים או חיפוש עבודה|תוכנה",
    jobs: "מה להזמין עכשיו|טקסטים למוצרים שלי|מה נמכר הכי טוב|מיון ההוצאות שלי|התאמת הבנק לספר|תזכורת למאחרים בתשלום|כתיבת מודעת דרושים|השוואת מועמדים|שאלות לראיון|איזה ליד קודם|הכנת הצעת מחיר|הודעות מעקב|שבוע של פוסטים|כתיבת ניוזלטר|כתיבת מאמר|תכנון שיעור|הכנת חידון|מה מצב הכיתה|כתיבת קורות חיים|כתיבת מכתב מקדים|תכנון זמן הלימוד|איזה באג קודם|יצירת דף אינטרנט|הסבר ליומן שגיאות",
  },
  it: {
    title: "Di cosa ti occupi?",
    line: "Un clic crea un file finito da dati di esempio. Nulla viene inviato o pubblicato.",
    run: "Prova con un esempio",
    own: "Ora fallo con i tuoi dati.",
    fields:
      "Negozio o commercio|Conti e tasse|Assunzioni|Vendite|Contenuti e social|Insegnamento|Studente o in cerca di lavoro|Software",
    jobs: "Cosa riordinare ora|Testi per i miei prodotti|Cosa si vende di più|Ordinare le mie spese|Confrontare banca e registro|Sollecitare i pagamenti in ritardo|Scrivere un annuncio di lavoro|Confrontare i candidati|Domande per il colloquio|Quale contatto per primo|Fare un preventivo|Messaggi di follow-up|Una settimana di post|Scrivere una newsletter|Scrivere un articolo|Pianificare una lezione|Creare un quiz|Come va la classe|Scrivere il mio curriculum|Scrivere una lettera di presentazione|Organizzare lo studio|Quale bug per primo|Creare una pagina web|Spiegare un log di errori",
  },
  ja: {
    title: "お仕事は何ですか？",
    line: "ワンクリックで、サンプルデータから完成したファイルを作ります。送信や投稿はしません。",
    run: "サンプルで試す",
    own: "次は自分のデータでやってみましょう。",
    fields: "お店・商売|会計と税金|採用|営業|コンテンツとSNS|教育|学生・求職中|ソフトウェア",
    jobs: "今すぐ補充する商品|商品の説明文|よく売れているもの|経費を仕分ける|銀行と帳簿を照合|支払い遅れの連絡文|求人票を書く|応募者を比べる|面接の質問|どの見込み客が先か|見積書を作る|フォローの連絡文|1週間分の投稿|ニュースレターを書く|記事を書く|授業計画を作る|クイズを作る|クラスの状況|履歴書を書く|カバーレターを書く|勉強の計画を立てる|どのバグが先か|ウェブページを作る|エラーログを説明",
  },
  ko: {
    title: "어떤 일을 하세요?",
    line: "클릭 한 번으로 샘플 데이터에서 완성된 파일을 만듭니다. 아무것도 보내거나 게시하지 않습니다.",
    run: "샘플로 해보기",
    own: "이제 내 데이터로 해 보세요.",
    fields:
      "가게나 장사|회계와 세금|채용|영업|콘텐츠와 소셜 미디어|교육|학생 또는 구직자|소프트웨어",
    jobs: "지금 주문할 상품|내 상품 설명|가장 잘 팔리는 것|지출 정리하기|은행과 장부 맞추기|늦은 결제 알림|채용 공고 쓰기|지원자 비교|면접 질문|어떤 잠재 고객 먼저|견적서 만들기|후속 메시지|일주일 게시물|뉴스레터 쓰기|글 쓰기|수업 계획|퀴즈 만들기|우리 반 현황|이력서 쓰기|자기소개서 쓰기|공부 시간 계획|어떤 버그 먼저|웹페이지 만들기|오류 로그 설명",
  },
  nl: {
    title: "Wat doe je?",
    line: "Eén klik maakt een kant-en-klaar bestand uit voorbeeldgegevens. Er wordt niets verstuurd of geplaatst.",
    run: "Probeer met een voorbeeld",
    own: "Doe het nu met je eigen gegevens.",
    fields:
      "Winkel of handel|Boekhouding en belasting|Werving|Verkoop|Content en sociale media|Lesgeven|Student of werkzoekend|Software",
    jobs: "Wat nu bijbestellen|Teksten voor mijn producten|Wat het best verkoopt|Mijn uitgaven sorteren|Bank vergelijken met mijn boek|Late betalers herinneren|Vacature schrijven|Sollicitanten vergelijken|Vragen voor het gesprek|Welke lead eerst|Offerte maken|Opvolgberichten|Een week aan berichten|Nieuwsbrief schrijven|Artikel schrijven|Les plannen|Quiz maken|Hoe gaat de klas|Mijn cv schrijven|Motivatiebrief schrijven|Mijn studietijd plannen|Welke bug eerst|Webpagina maken|Foutenlogboek uitleggen",
  },
  pl: {
    title: "Czym się zajmujesz?",
    line: "Jedno kliknięcie tworzy gotowy plik z przykładowych danych. Nic nie jest wysyłane ani publikowane.",
    run: "Wypróbuj na przykładzie",
    own: "Teraz zrób to na własnych danych.",
    fields:
      "Sklep lub handel|Księgowość i podatki|Rekrutacja|Sprzedaż|Treści i media społecznościowe|Nauczanie|Student lub szukający pracy|Oprogramowanie",
    jobs: "Co teraz zamówić|Opisy moich produktów|Co sprzedaje się najlepiej|Uporządkuj moje wydatki|Porównaj bank z księgą|Przypomnij o zaległych płatnościach|Napisz ogłoszenie o pracę|Porównaj kandydatów|Pytania na rozmowę|Który kontakt najpierw|Przygotuj ofertę cenową|Wiadomości po rozmowach|Posty na tydzień|Napisz newsletter|Napisz artykuł|Zaplanuj lekcję|Zrób quiz|Jak radzi sobie klasa|Napisz moje CV|Napisz list motywacyjny|Zaplanuj moją naukę|Który błąd najpierw|Zrób stronę internetową|Wyjaśnij dziennik błędów",
  },
  pt: {
    title: "O que você faz?",
    line: "Um clique cria um arquivo pronto com dados de exemplo. Nada é enviado nem publicado.",
    run: "Testar com um exemplo",
    own: "Agora faça com seus próprios dados.",
    fields:
      "Loja ou comércio|Contas e impostos|Contratação|Vendas|Conteúdo e redes sociais|Ensino|Estudante ou em busca de emprego|Software",
    jobs: "O que repor agora|Textos para meus produtos|O que vende mais|Organizar minhas despesas|Conferir o banco com meu livro|Lembrar pagamentos atrasados|Escrever uma vaga|Comparar candidatos|Perguntas de entrevista|Qual contato primeiro|Fazer um orçamento|Mensagens de acompanhamento|Uma semana de posts|Escrever uma newsletter|Escrever um artigo|Planejar uma aula|Fazer um quiz|Como vai a turma|Escrever meu currículo|Escrever carta de apresentação|Planejar meus estudos|Qual bug primeiro|Fazer uma página web|Explicar um log de erros",
  },
  ru: {
    title: "Чем вы занимаетесь?",
    line: "Один щелчок делает готовый файл из примерных данных. Ничего не отправляется и не публикуется.",
    run: "Попробовать на примере",
    own: "Теперь сделайте это со своими данными.",
    fields:
      "Магазин или торговля|Учёт и налоги|Подбор персонала|Продажи|Контент и соцсети|Преподавание|Студент или ищу работу|Программирование",
    jobs: "Что заказать сейчас|Описания моих товаров|Что продаётся лучше всего|Разобрать мои расходы|Сверить банк с книгой|Напомнить о просроченной оплате|Написать вакансию|Сравнить кандидатов|Вопросы для собеседования|Какой клиент первый|Составить коммерческое предложение|Сообщения после встреч|Посты на неделю|Написать рассылку|Написать статью|План урока|Сделать тест|Как дела у класса|Написать моё резюме|Написать сопроводительное письмо|Спланировать учёбу|Какую ошибку первой|Сделать веб-страницу|Объяснить журнал ошибок",
  },
  tr: {
    title: "Ne iş yapıyorsunuz?",
    line: "Tek tıkla örnek verilerden bitmiş bir dosya. Hiçbir şey gönderilmez veya paylaşılmaz.",
    run: "Örnekle dene",
    own: "Şimdi kendi verilerinizle yapın.",
    fields:
      "Dükkân veya ticaret|Muhasebe ve vergi|İşe alım|Satış|İçerik ve sosyal medya|Öğretmenlik|Öğrenci veya iş arayan|Yazılım",
    jobs: "Şimdi ne sipariş edilmeli|Ürünlerim için metinler|En çok ne satıyor|Giderlerimi ayır|Bankayı defterimle karşılaştır|Geciken ödemeleri hatırlat|İş ilanı yaz|Adayları karşılaştır|Mülakat soruları|Önce hangi müşteri adayı|Fiyat teklifi hazırla|Takip mesajları|Bir haftalık paylaşım|Bülten yaz|Makale yaz|Ders planla|Test hazırla|Sınıf nasıl gidiyor|Özgeçmişimi yaz|Ön yazı yaz|Çalışma zamanımı planla|Önce hangi hata|Web sayfası yap|Hata kaydını açıkla",
  },
  zh: {
    title: "你做什么工作？",
    line: "点一下，就用示例数据做出一份完整文件。不会发送或发布任何内容。",
    run: "用示例试试",
    own: "现在用你自己的数据来做。",
    fields: "店铺或生意|账目与税务|招聘|销售|内容与社交媒体|教学|学生或求职者|软件",
    jobs: "现在该补什么货|我的商品文案|什么卖得最好|整理我的开支|核对银行与账本|提醒逾期付款|写招聘启事|比较应聘者|面试问题|先跟进哪个客户|做一份报价单|跟进消息|一周的帖子|写一份简报|写一篇文章|安排一节课|出一份测验|班级情况如何|写我的简历|写求职信|安排学习时间|先修哪个错误|做一个网页|解释错误日志",
  },
};

export interface ReadyJobWords {
  title: string;
  line: string;
  run: string;
  own: string;
  field: (field: JobField) => string;
  job: (id: string) => string;
}

export function readyJobWords(language: LanguageCode): ReadyJobWords {
  const raw = RAW[language] ?? RAW.en;
  const fields = raw.fields.split("|");
  const jobs = raw.jobs.split("|");
  return {
    title: raw.title,
    line: raw.line,
    run: raw.run,
    own: raw.own,
    field: (field) => fields[JOB_FIELDS.indexOf(field)] ?? field,
    job: (id) => jobs[READY_JOBS.findIndex((job) => job.id === id)] ?? id,
  };
}

export const READY_JOB_LANGUAGES = Object.keys(RAW) as LanguageCode[];
