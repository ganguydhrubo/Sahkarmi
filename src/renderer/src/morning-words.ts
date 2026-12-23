import { type LanguageCode, language } from "./preferences";

export const MORNING_WORD_KEYS = [
  ...(["title", "late", "yes", "usual", "open", "start"] as const),
  ...(["worked", "again", "other-ai", "new-chat", "connect", "stops", "open-site"] as const),
] as const;

/** The morning's three things, what fixed it last time, and where a job stops, by "|". */
export const MORNING_WORDS: Record<LanguageCode, string> = {
  en: "Three things for today|Late: {what}|Waiting for your yes: {n}|You usually start with: {what}|Open|Start|This worked last time: {what}|sending it again|another AI|a new chat|signing in to the AI again|This job usually stops at {site}, where you are needed. Open it first?|Open {site}",
  hi: "आज के लिए तीन बातें|देर हुई: {what}|आपकी हाँ का इंतज़ार: {n}|आप आम तौर पर इससे शुरू करते हैं: {what}|खोलें|शुरू करें|पिछली बार इससे हुआ: {what}|फिर से भेजना|दूसरा AI|नई चैट|AI में फिर साइन इन|यह काम आम तौर पर {site} पर रुकता है, जहाँ आपकी ज़रूरत होती है। पहले उसे खोलें?|{site} खोलें",
  bn: "আজকের তিনটি বিষয়|দেরি হয়েছে: {what}|আপনার হ্যাঁ-এর অপেক্ষায়: {n}|আপনি সাধারণত এটি দিয়ে শুরু করেন: {what}|খুলুন|শুরু করুন|গতবার এতে হয়েছিল: {what}|আবার পাঠানো|অন্য AI|নতুন চ্যাট|AI-তে আবার সাইন ইন|এই কাজ সাধারণত {site}-এ থামে, সেখানে আপনাকে দরকার হয়। আগে খুলবেন?|{site} খুলুন",
  ar: "ثلاثة أشياء لليوم|متأخر: {what}|بانتظار موافقتك: {n}|تبدأ عادةً بـ: {what}|فتح|ابدأ|نجح هذا في المرة السابقة: {what}|الإرسال مرة أخرى|ذكاء اصطناعي آخر|محادثة جديدة|تسجيل الدخول إلى الذكاء من جديد|تتوقف هذه المهمة عادةً عند {site} حيث نحتاجك. هل تفتحه أولًا؟|فتح {site}",
  de: "Drei Dinge für heute|Verspätet: {what}|Wartet auf dein Ja: {n}|Damit beginnst du meist: {what}|Öffnen|Starten|Letztes Mal half: {what}|erneut senden|eine andere KI|ein neuer Chat|neu bei der KI anmelden|Diese Aufgabe stoppt meist bei {site}, wo du gebraucht wirst. Zuerst öffnen?|{site} öffnen",
  es: "Tres cosas para hoy|Con retraso: {what}|Esperan tu sí: {n}|Sueles empezar con: {what}|Abrir|Empezar|La última vez funcionó: {what}|enviarlo otra vez|otra IA|un chat nuevo|iniciar sesión en la IA otra vez|Este trabajo suele pararse en {site}, donde haces falta. ¿Abrirlo primero?|Abrir {site}",
  fr: "Trois choses pour aujourd'hui|En retard : {what}|Attendent votre oui : {n}|Vous commencez souvent par : {what}|Ouvrir|Commencer|La dernière fois, ceci a marché : {what}|renvoyer|une autre IA|un nouveau chat|se reconnecter à l'IA|Ce travail s'arrête souvent sur {site}, où vous êtes nécessaire. L'ouvrir d'abord ?|Ouvrir {site}",
  he: "שלושה דברים להיום|באיחור: {what}|ממתינים לאישור שלך: {n}|בדרך כלל מתחילים ב: {what}|פתיחה|התחלה|בפעם הקודמת זה עזר: {what}|שליחה חוזרת|AI אחר|צ'אט חדש|כניסה מחדש ל-AI|העבודה הזו נעצרת בדרך כלל ב-{site}, שם צריך אתכם. לפתוח קודם?|פתיחת {site}",
  it: "Tre cose per oggi|In ritardo: {what}|In attesa del tuo sì: {n}|Di solito inizi con: {what}|Apri|Inizia|L'ultima volta ha funzionato: {what}|inviare di nuovo|un'altra IA|una nuova chat|accedere di nuovo all'IA|Questo lavoro di solito si ferma su {site}, dove servi tu. Aprirlo prima?|Apri {site}",
  ja: "今日の3つ|遅れています：{what}|承認待ち：{n}件|いつも最初にすること：{what}|開く|始める|前回はこれで解決しました：{what}|もう一度送信|別のAI|新しいチャット|AIに再サインイン|この仕事はたいてい {site} で止まり、あなたの操作が必要です。先に開きますか？|{site} を開く",
  ko: "오늘의 세 가지|늦음: {what}|승인 대기: {n}|보통 이것으로 시작합니다: {what}|열기|시작|지난번에는 이것으로 해결됐습니다: {what}|다시 보내기|다른 AI|새 채팅|AI에 다시 로그인|이 작업은 보통 {site}에서 멈추고 직접 해야 합니다. 먼저 열까요?|{site} 열기",
  nl: "Drie dingen voor vandaag|Te laat: {what}|Wacht op je ja: {n}|Je begint meestal met: {what}|Openen|Starten|Vorige keer hielp: {what}|opnieuw sturen|een andere AI|een nieuwe chat|opnieuw inloggen bij de AI|Dit werk stopt meestal bij {site}, waar jij nodig bent. Eerst openen?|{site} openen",
  pl: "Trzy rzeczy na dziś|Spóźnione: {what}|Czeka na twoje tak: {n}|Zwykle zaczynasz od: {what}|Otwórz|Zacznij|Ostatnio pomogło: {what}|ponowne wysłanie|inne AI|nowy czat|ponowne logowanie do AI|To zadanie zwykle zatrzymuje się na {site}, gdzie potrzeba twojej pomocy. Otworzyć najpierw?|Otwórz {site}",
  pt: "Três coisas para hoje|Atrasado: {what}|Esperando seu sim: {n}|Você costuma começar com: {what}|Abrir|Começar|Da última vez funcionou: {what}|enviar de novo|outra IA|um novo chat|entrar de novo na IA|Este trabalho costuma parar em {site}, onde você é necessário. Abrir primeiro?|Abrir {site}",
  ru: "Три дела на сегодня|Опаздывает: {what}|Ждут вашего согласия: {n}|Обычно вы начинаете с: {what}|Открыть|Начать|В прошлый раз помогло: {what}|отправить ещё раз|другой ИИ|новый чат|заново войти в ИИ|Эта работа обычно останавливается на {site}, где нужны вы. Открыть сначала?|Открыть {site}",
  tr: "Bugün için üç şey|Gecikti: {what}|Onayını bekleyen: {n}|Genelde bununla başlarsın: {what}|Aç|Başlat|Geçen sefer bu işe yaradı: {what}|yeniden göndermek|başka bir yapay zekâ|yeni sohbet|yapay zekâya yeniden giriş|Bu iş genelde {site} sayfasında durur, orada sen gereklisin. Önce açılsın mı?|{site} aç",
  zh: "今天的三件事|已延迟：{what}|等待你同意：{n}|你通常从这里开始：{what}|打开|开始|上次这样解决了：{what}|重新发送|换一个 AI|新聊天|重新登录 AI|这项工作通常会停在 {site}，需要你操作。先打开它吗？|打开 {site}",
};

export function morningWord(
  key: (typeof MORNING_WORD_KEYS)[number],
  values: Record<string, string> = {},
): string {
  const word = MORNING_WORDS[language()].split("|")[MORNING_WORD_KEYS.indexOf(key)] ?? key;
  return word.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? "");
}
