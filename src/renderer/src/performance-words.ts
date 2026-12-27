import { type LanguageCode, language } from "./preferences";

export const PERFORMANCE_KEYS = [
  "code",
  "testing",
  "research",
  "writing",
  "data",
  "browser",
  "design",
  "ops",
  "security",
  "general",
  "today",
  "week",
  "month",
  "period",
  "from",
  "to",
  "kind",
  "given",
  "done",
  "checked",
  "firstTry",
  "failed",
  "unknown",
  "outside",
  "corrected",
  "helped",
  "retries",
  "time",
  "tokens",
  "before",
  "notTheirs",
  "advice",
  "other-ai",
  "rule",
  "connection",
  "basis",
  "few",
] as const;
export type PerformanceKey = (typeof PERFORMANCE_KEYS)[number];

/** How well each coworker works, parts divided by "|". */
export const PERFORMANCE_WORDS: Record<LanguageCode, string> = {
  en: "Code|Testing|Research|Writing|Figures and sheets|Websites|Design|Running things|Security|General|Today|7 days|30 days|Other period|From|To|Kind of work|Given|Done|Done and checked|Right first time|Failed|Not known|Cut off|Corrected by you|Helped by you|Tries again|Usual time|AI tokens|{n} in the period before|Cut off: an outside service was down, the AI did not answer, or you stopped it. It does not count against the coworker.|Advice|{name}, {kind}: {to} got {b}% right first time, {from} {a}%. Try {to} for this work.|{name}, {kind}: you corrected {a}% of the tasks. A rule or a memory may be missing or wrong.|{name}, {kind}: {a}% of the tasks were cut off by the same connection problem. Repair the connection.|Tasks behind this: {n}|Advice appears after 10 tasks of one kind.",
  hi: "कोड|जाँच|खोजबीन|लेखन|आँकड़े और शीट|वेबसाइट|डिज़ाइन|संचालन|सुरक्षा|सामान्य|आज|7 दिन|30 दिन|दूसरी अवधि|से|तक|काम का प्रकार|दिए गए|पूरे|पूरे और जाँचे हुए|पहली बार में सही|विफल|पता नहीं|बीच में रुके|आपने सुधारे|आपने मदद की|फिर कोशिशें|आम समय|AI टोकन|पिछली अवधि में {n}|बीच में रुके: बाहरी सेवा बंद थी, AI ने जवाब नहीं दिया, या आपने रोका। यह सहकर्मी के ख़िलाफ़ नहीं गिना जाता।|सलाह|{name}, {kind}: {to} ने {b}% पहली बार में सही किए, {from} ने {a}%। इस काम के लिए {to} आज़माएँ।|{name}, {kind}: आपने {a}% काम सुधारे। शायद कोई नियम या याद छूटी या ग़लत है।|{name}, {kind}: {a}% काम एक ही कनेक्शन की समस्या से रुके। कनेक्शन ठीक करें।|{n} कामों पर आधारित|एक प्रकार के 10 कामों के बाद सलाह दिखेगी।",
  bn: "কোড|পরীক্ষা|খোঁজখবর|লেখা|হিসাব ও শিট|ওয়েবসাইট|ডিজাইন|পরিচালনা|নিরাপত্তা|সাধারণ|আজ|৭ দিন|৩০ দিন|অন্য সময়|থেকে|পর্যন্ত|কাজের ধরন|দেওয়া|শেষ|শেষ ও যাচাই করা|প্রথমবারেই ঠিক|ব্যর্থ|জানা নেই|মাঝপথে থামা|আপনি শুধরেছেন|আপনি সাহায্য করেছেন|আবার চেষ্টা|সাধারণ সময়|AI টোকেন|আগের সময়ে {n}|মাঝপথে থামা: বাইরের সেবা বন্ধ ছিল, AI উত্তর দেয়নি, বা আপনি থামিয়েছেন। এটি সহকর্মীর দোষ ধরা হয় না।|পরামর্শ|{name}, {kind}: {to} প্রথমবারে {b}% ঠিক করেছে, {from} {a}%। এই কাজে {to} ব্যবহার করে দেখুন।|{name}, {kind}: আপনি {a}% কাজ শুধরেছেন। কোনো নিয়ম বা স্মৃতি নেই বা ভুল হতে পারে।|{name}, {kind}: একই সংযোগের সমস্যায় {a}% কাজ থেমেছে। সংযোগটি ঠিক করুন।|{n}টি কাজের ভিত্তিতে|এক ধরনের ১০টি কাজের পরে পরামর্শ আসবে।",
  ar: "برمجة|اختبار|بحث|كتابة|أرقام وجداول|مواقع|تصميم|تشغيل|أمان|عام|اليوم|7 أيام|30 يومًا|فترة أخرى|من|إلى|نوع العمل|المُعطاة|المنجزة|منجزة ومتحقق منها|صحيحة من أول مرة|فشلت|غير معروف|انقطعت|صححتها أنت|ساعدت فيها|محاولات أخرى|الوقت المعتاد|رموز AI|{n} في الفترة السابقة|انقطعت: خدمة خارجية متوقفة، أو لم يجب الذكاء الاصطناعي، أو أوقفتها أنت. لا تُحسب على الزميل.|نصيحة|{name}، {kind}: أصاب {to} من أول مرة في {b}%، و{from} في {a}%. جرّب {to} لهذا العمل.|{name}، {kind}: صححت {a}% من المهام. ربما تنقص قاعدة أو ذاكرة أو تكون خاطئة.|{name}، {kind}: انقطعت {a}% من المهام بسبب مشكلة الاتصال نفسها. أصلح الاتصال.|المهام التي يستند إليها: {n}|تظهر النصائح بعد 10 مهام من نوع واحد.",
  de: "Code|Tests|Recherche|Texte|Zahlen und Tabellen|Websites|Design|Betrieb|Sicherheit|Allgemein|Heute|7 Tage|30 Tage|Anderer Zeitraum|Von|Bis|Art der Arbeit|Aufgegeben|Erledigt|Erledigt und geprüft|Gleich richtig|Gescheitert|Unklar|Abgebrochen|Von dir korrigiert|Mit deiner Hilfe|Neue Versuche|Übliche Zeit|KI-Tokens|{n} im Zeitraum davor|Abgebrochen: ein Dienst war gestört, die KI antwortete nicht oder du hast gestoppt. Es zählt nicht gegen den Kollegen.|Rat|{name}, {kind}: {to} lag zu {b} % gleich richtig, {from} zu {a} %. Probiere {to} für diese Arbeit.|{name}, {kind}: Du hast {a} % der Aufgaben korrigiert. Vielleicht fehlt eine Regel oder Erinnerung oder sie ist falsch.|{name}, {kind}: {a} % der Aufgaben brachen am selben Verbindungsproblem ab. Repariere die Verbindung.|Aufgaben dahinter: {n}|Rat erscheint nach 10 Aufgaben einer Art.",
  es: "Código|Pruebas|Investigación|Redacción|Cifras y hojas|Sitios web|Diseño|Operación|Seguridad|General|Hoy|7 días|30 días|Otro periodo|Desde|Hasta|Tipo de trabajo|Encargadas|Hechas|Hechas y comprobadas|Bien a la primera|Fallidas|Sin saber|Cortadas|Corregidas por ti|Con tu ayuda|Reintentos|Tiempo habitual|Tokens de IA|{n} en el periodo anterior|Cortadas: un servicio externo falló, la IA no respondió o tú la paraste. No cuenta en contra del compañero.|Consejo|{name}, {kind}: {to} acertó a la primera el {b} %, {from} el {a} %. Prueba {to} para este trabajo.|{name}, {kind}: corregiste el {a} % de las tareas. Puede faltar una regla o un recuerdo, o ser incorrecto.|{name}, {kind}: el {a} % de las tareas se cortó por el mismo problema de conexión. Repara la conexión.|Tareas en las que se basa: {n}|Los consejos aparecen tras 10 tareas de un tipo.",
  fr: "Code|Tests|Recherche|Rédaction|Chiffres et tableaux|Sites web|Design|Exploitation|Sécurité|Général|Aujourd'hui|7 jours|30 jours|Autre période|Du|Au|Type de travail|Confiées|Faites|Faites et vérifiées|Juste du premier coup|Échouées|Inconnu|Interrompues|Corrigées par vous|Avec votre aide|Nouveaux essais|Durée habituelle|Jetons d'IA|{n} sur la période précédente|Interrompues : un service externe en panne, l'IA sans réponse ou votre arrêt. Cela ne compte pas contre le collègue.|Conseil|{name}, {kind} : {to} a réussi {b} % du premier coup, {from} {a} %. Essayez {to} pour ce travail.|{name}, {kind} : vous avez corrigé {a} % des tâches. Une règle ou un souvenir manque peut-être ou est faux.|{name}, {kind} : {a} % des tâches ont été coupées par le même problème de connexion. Réparez la connexion.|Tâches prises en compte : {n}|Les conseils apparaissent après 10 tâches d'un même type.",
  he: "קוד|בדיקות|מחקר|כתיבה|מספרים וגיליונות|אתרים|עיצוב|תפעול|אבטחה|כללי|היום|7 ימים|30 יום|תקופה אחרת|מ|עד|סוג העבודה|ניתנו|הושלמו|הושלמו ונבדקו|נכון בפעם הראשונה|נכשלו|לא ידוע|נקטעו|תוקנו על ידך|בעזרתך|ניסיונות נוספים|זמן רגיל|אסימוני AI|{n} בתקופה הקודמת|נקטעו: שירות חיצוני לא פעל, ה-AI לא ענה, או שעצרת. זה לא נזקף לחובת העמית.|עצה|{name}, {kind}: {to} צדק בפעם הראשונה ב-{b}%, {from} ב-{a}%. כדאי לנסות את {to} לעבודה הזו.|{name}, {kind}: תיקנת {a}% מהמשימות. ייתכן שחסר או שגוי כלל או זיכרון.|{name}, {kind}: {a}% מהמשימות נקטעו מאותה בעיית חיבור. יש לתקן את החיבור.|משימות שעליהן זה מבוסס: {n}|עצות יופיעו אחרי 10 משימות מאותו סוג.",
  it: "Codice|Test|Ricerca|Scrittura|Numeri e fogli|Siti web|Design|Gestione|Sicurezza|Generale|Oggi|7 giorni|30 giorni|Altro periodo|Dal|Al|Tipo di lavoro|Affidati|Fatti|Fatti e verificati|Giusti al primo colpo|Falliti|Non si sa|Interrotti|Corretti da te|Con il tuo aiuto|Nuovi tentativi|Tempo abituale|Token IA|{n} nel periodo prima|Interrotti: un servizio esterno era fermo, l'IA non ha risposto o hai fermato tu. Non conta contro il collega.|Consiglio|{name}, {kind}: {to} ha fatto giusto al primo colpo il {b}%, {from} il {a}%. Prova {to} per questo lavoro.|{name}, {kind}: hai corretto il {a}% dei compiti. Forse manca o è sbagliata una regola o una memoria.|{name}, {kind}: il {a}% dei compiti si è interrotto per lo stesso problema di connessione. Ripara la connessione.|Compiti su cui si basa: {n}|I consigli arrivano dopo 10 compiti dello stesso tipo.",
  ja: "コード|テスト|調査|文章|数字と表|ウェブサイト|デザイン|運用|セキュリティ|一般|今日|7日間|30日間|別の期間|開始|終了|仕事の種類|依頼|完了|完了し確認済み|一度で正解|失敗|不明|中断|あなたが修正|あなたが手助け|再試行|通常の時間|AIトークン|前の期間は{n}|中断：外部サービスの停止、AIの無応答、またはあなたの停止です。同僚の失敗には数えません。|アドバイス|{name}、{kind}：{to}は{b}%、{from}は{a}%が一度で正解でした。この仕事には{to}を試してください。|{name}、{kind}：{a}%の仕事をあなたが修正しました。ルールやメモリが不足か誤りかもしれません。|{name}、{kind}：{a}%の仕事が同じ接続の問題で中断しました。接続を直してください。|{n}件の仕事に基づく|同じ種類の仕事が10件になるとアドバイスが出ます。",
  ko: "코드|테스트|조사|글쓰기|숫자와 시트|웹사이트|디자인|운영|보안|일반|오늘|7일|30일|다른 기간|시작|끝|일의 종류|맡김|완료|완료하고 확인됨|한 번에 맞음|실패|알 수 없음|중단됨|내가 고침|내가 도움|다시 시도|보통 시간|AI 토큰|이전 기간 {n}|중단됨: 외부 서비스가 멈췄거나, AI가 답하지 않았거나, 내가 멈췄습니다. 동료의 잘못으로 세지 않습니다.|조언|{name}, {kind}: {to}은(는) {b}%, {from}은(는) {a}%를 한 번에 맞혔습니다. 이 일에는 {to}을(를) 써 보세요.|{name}, {kind}: 작업의 {a}%를 직접 고쳤습니다. 규칙이나 메모리가 없거나 틀렸을 수 있습니다.|{name}, {kind}: 작업의 {a}%가 같은 연결 문제로 중단되었습니다. 연결을 고치세요.|작업 {n}개 기준|같은 종류의 작업이 10개가 되면 조언이 나옵니다.",
  nl: "Code|Testen|Onderzoek|Schrijven|Cijfers en bladen|Websites|Ontwerp|Beheer|Beveiliging|Algemeen|Vandaag|7 dagen|30 dagen|Andere periode|Van|Tot en met|Soort werk|Gegeven|Klaar|Klaar en gecontroleerd|In één keer goed|Mislukt|Onbekend|Afgebroken|Door jou verbeterd|Met jouw hulp|Nieuwe pogingen|Gewone tijd|AI-tokens|{n} in de periode ervoor|Afgebroken: een externe dienst lag plat, de AI antwoordde niet of jij stopte het. Het telt niet tegen de collega.|Advies|{name}, {kind}: {to} had {b}% in één keer goed, {from} {a}%. Probeer {to} voor dit werk.|{name}, {kind}: je verbeterde {a}% van de taken. Misschien ontbreekt of klopt een regel of herinnering niet.|{name}, {kind}: {a}% van de taken brak af door hetzelfde verbindingsprobleem. Herstel de verbinding.|Taken waarop dit berust: {n}|Advies verschijnt na 10 taken van één soort.",
  pl: "Kod|Testy|Badania|Pisanie|Liczby i arkusze|Strony|Projektowanie|Obsługa|Bezpieczeństwo|Ogólne|Dziś|7 dni|30 dni|Inny okres|Od|Do|Rodzaj pracy|Zlecone|Zrobione|Zrobione i sprawdzone|Dobrze za pierwszym razem|Nieudane|Nie wiadomo|Przerwane|Poprawione przez ciebie|Z twoją pomocą|Ponowne próby|Zwykły czas|Tokeny AI|{n} w poprzednim okresie|Przerwane: usługa nie działała, AI nie odpowiedziało albo ty zatrzymujesz pracę. Nie liczy się to przeciw współpracownikowi.|Porada|{name}, {kind}: {to} robi dobrze za pierwszym razem {b}%, {from} {a}%. Wypróbuj {to} do tej pracy.|{name}, {kind}: poprawiasz {a}% zadań. Może brakuje reguły lub wspomnienia albo są błędne.|{name}, {kind}: {a}% zadań przerwał ten sam problem z połączeniem. Napraw połączenie.|Na podstawie zadań: {n}|Porady pojawią się po 10 zadaniach jednego rodzaju.",
  pt: "Código|Testes|Pesquisa|Escrita|Números e planilhas|Sites|Design|Operação|Segurança|Geral|Hoje|7 dias|30 dias|Outro período|De|Até|Tipo de trabalho|Dadas|Feitas|Feitas e verificadas|Certas de primeira|Falharam|Não se sabe|Interrompidas|Corrigidas por você|Com sua ajuda|Novas tentativas|Tempo comum|Tokens de IA|{n} no período anterior|Interrompidas: um serviço externo caiu, a IA não respondeu ou você parou. Não conta contra o colega.|Conselho|{name}, {kind}: {to} acertou {b}% de primeira, {from} {a}%. Experimente {to} para este trabalho.|{name}, {kind}: você corrigiu {a}% das tarefas. Talvez falte ou esteja errada uma regra ou memória.|{name}, {kind}: {a}% das tarefas pararam pelo mesmo problema de conexão. Conserte a conexão.|Tarefas em que se baseia: {n}|Conselhos aparecem após 10 tarefas de um tipo.",
  ru: "Код|Проверка|Исследования|Тексты|Цифры и таблицы|Сайты|Дизайн|Обслуживание|Безопасность|Общее|Сегодня|7 дней|30 дней|Другой период|С|По|Вид работы|Поручено|Сделано|Сделано и проверено|Верно с первого раза|Не удалось|Неизвестно|Прервано|Исправлено вами|С вашей помощью|Повторы|Обычное время|Токены ИИ|{n} в прошлом периоде|Прервано: внешний сервис не работал, ИИ не ответил или вы остановили. Сотруднику это не засчитывается.|Совет|{name}, {kind}: {to} справляется с первого раза в {b}%, {from} в {a}%. Попробуйте {to} для этой работы.|{name}, {kind}: вы исправили {a}% задач. Возможно, правила или памяти не хватает или они неверны.|{name}, {kind}: {a}% задач прервала одна и та же проблема связи. Почините подключение.|На основе задач: {n}|Советы появятся после 10 задач одного вида.",
  tr: "Kod|Test|Araştırma|Yazı|Sayılar ve tablolar|Web siteleri|Tasarım|İşletim|Güvenlik|Genel|Bugün|7 gün|30 gün|Başka dönem|Başlangıç|Bitiş|İş türü|Verilen|Biten|Biten ve denetlenen|İlk seferde doğru|Başarısız|Bilinmiyor|Kesilen|Sizin düzelttiğiniz|Sizin yardımınızla|Yeni denemeler|Olağan süre|Yapay zekâ jetonu|Önceki dönemde {n}|Kesilen: dış hizmet kapalıydı, yapay zekâ yanıt vermedi ya da siz durdurdunuz. İş arkadaşının aleyhine sayılmaz.|Öneri|{name}, {kind}: {to} ilk seferde %{b} doğru yaptı, {from} %{a}. Bu iş için {to} deneyin.|{name}, {kind}: görevlerin %{a} kadarını düzelttiniz. Bir kural ya da bellek eksik veya yanlış olabilir.|{name}, {kind}: görevlerin %{a} kadarı aynı bağlantı sorunuyla kesildi. Bağlantıyı onarın.|{n} göreve dayanır|Öneriler aynı türden 10 görevden sonra çıkar.",
  zh: "代码|测试|调研|写作|数字与表格|网站|设计|运维|安全|一般|今天|7 天|30 天|其他时段|从|到|工作类型|已交办|已完成|已完成并核实|一次做对|失败|未知|被中断|由你更正|由你协助|重试|通常用时|AI 令牌|上一时段 {n}|被中断：外部服务故障、AI 没有回应，或由你停止。不算同事的过错。|建议|{name}，{kind}：{to} 一次做对 {b}%，{from} 为 {a}%。这类工作可试试 {to}。|{name}，{kind}：你更正了 {a}% 的任务。可能缺少规则或记忆，或内容有误。|{name}，{kind}：{a}% 的任务因同一连接问题中断。请修复连接。|基于 {n} 个任务|同类任务满 10 个后才会给出建议。",
};

export function performanceWord(
  key: PerformanceKey,
  values: Record<string, string | number> = {},
): string {
  const word = PERFORMANCE_WORDS[language()].split("|")[PERFORMANCE_KEYS.indexOf(key)] ?? key;
  return word.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
}
