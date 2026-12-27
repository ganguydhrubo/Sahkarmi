import { aiInWords, takeOverSentence } from "./note-words";
import { type LanguageCode, language } from "./preferences";

/**
 * Sentences the service writes in English while a task goes on. They are met by their shape here
 * and said in the person's language: "being sent again" | "a fresh chat" |
 * "waits for a sign-in" | "still starting".
 */
export const SENT_AGAIN =
  /^The AI service had a brief problem, so this message is being sent again in (\d+) s /;
export const FRESH_CHAT =
  /^This chat had grown too long for (.+) to read, so (.+) carries on in a fresh chat with a note of the work so far\./;
/** Said when a message starts to wait, and again now and then. */
export const WAITS_FOR_SIGN_IN =
  /^(.+?) (?:needs a sign-in\. The message waits|is signed out, so this message is waiting\.)/;

/** "Run now" pressed before the AIs are ready (schedules, routines, webhooks). */
export const STILL_STARTING = "Sahkarmi is still starting. Try again shortly.";

const WORDS: Record<Exclude<LanguageCode, "en">, string> = {
  hi: "AI सेवा में थोड़ी देर की दिक्कत आई। यह संदेश {s} सेकंड में फिर से भेजा जाएगा।|यह चैट {ai} के लिए बहुत लंबी हो गई थी, इसलिए {name} अब तक के काम के नोट के साथ नई चैट में काम जारी रख रहा है। पुराने संदेश यहीं रहेंगे।|{ai} में साइन-इन करना होगा। यह संदेश इंतज़ार कर रहा है और साइन-इन होते ही अपने आप शुरू होगा।|Sahkarmi अभी शुरू हो रहा है। थोड़ी देर में फिर से कोशिश करें।",
  bn: "AI-তে একটু সমস্যা হয়েছিল। মেসেজটি {s} সেকেন্ডে আবার পাঠানো হচ্ছে।|চ্যাটটি {ai}-এর জন্য খুব লম্বা হয়ে গিয়েছিল, তাই {name} এ পর্যন্ত কাজের নোট নিয়ে নতুন চ্যাটে কাজ চালিয়ে যাচ্ছে। আগের মেসেজগুলো এখানেই থাকবে।|{ai}-এ সাইন-ইন করতে হবে। মেসেজটি অপেক্ষায় আছে, সাইন-ইন করলেই নিজে থেকে শুরু হবে।|Sahkarmi এখনও চালু হচ্ছে। একটু পরে আবার চেষ্টা করুন।",
  ar: "واجهت خدمة الذكاء الاصطناعي مشكلة قصيرة. ستُرسل هذه الرسالة مجددًا خلال {s} ث.|أصبحت هذه المحادثة أطول مما يستطيع {ai} قراءته، لذلك يواصل {name} العمل في محادثة جديدة مع ملخص لما أُنجز. تبقى الرسائل السابقة هنا.|يحتاج {ai} إلى تسجيل الدخول. تنتظر هذه الرسالة وتبدأ تلقائيًا بعد تسجيل الدخول.|لا يزال Sahkarmi قيد التشغيل. حاول مجددًا بعد قليل.",
  de: "Der KI-Dienst hatte kurz ein Problem. Diese Nachricht wird in {s} s noch einmal gesendet.|Dieser Chat war zu lang für {ai}. {name} macht in einem neuen Chat mit einer Notiz zur bisherigen Arbeit weiter. Die früheren Nachrichten bleiben hier.|{ai} braucht eine Anmeldung. Diese Nachricht wartet und startet von selbst, sobald du angemeldet bist.|Sahkarmi startet noch. Versuche es gleich noch einmal.",
  es: "El servicio de IA tuvo un problema breve. Este mensaje se enviará de nuevo en {s} s.|Este chat era demasiado largo para {ai}, así que {name} sigue en un chat nuevo con una nota del trabajo hecho. Los mensajes anteriores se quedan aquí.|{ai} necesita que inicies sesión. Este mensaje espera y empieza solo cuando la inicies.|Sahkarmi todavía se está iniciando. Inténtalo de nuevo en un momento.",
  fr: "Le service d'IA a eu un bref problème. Ce message est renvoyé dans {s} s.|Cette conversation était trop longue pour {ai}. {name} continue dans une nouvelle conversation avec une note du travail déjà fait. Les messages précédents restent ici.|{ai} demande une connexion. Ce message attend et démarre tout seul une fois la connexion faite.|Sahkarmi est encore en train de démarrer. Réessaie dans un instant.",
  he: "הייתה תקלה קצרה בשירות ה-AI. ההודעה תישלח שוב בעוד {s} שנ׳.|הצ'אט נעשה ארוך מדי עבור {ai}, ולכן {name} ממשיך בצ'אט חדש עם סיכום העבודה עד כה. ההודעות הקודמות נשארות כאן.|צריך להתחבר ל-{ai}. ההודעה ממתינה ותתחיל מעצמה אחרי ההתחברות.|Sahkarmi עדיין בתהליך הפעלה. נסו שוב עוד רגע.",
  it: "Il servizio di IA ha avuto un breve problema. Questo messaggio verrà inviato di nuovo tra {s} s.|Questa chat era troppo lunga per {ai}, quindi {name} continua in una nuova chat con una nota del lavoro svolto. I messaggi precedenti restano qui.|{ai} richiede l'accesso. Questo messaggio aspetta e parte da solo dopo l'accesso.|Sahkarmi si sta ancora avviando. Riprova tra poco.",
  ja: "AIサービスに一時的な問題がありました。このメッセージは{s}秒後にもう一度送信されます。|このチャットは{ai}が読むには長くなりすぎたため、{name}はこれまでの作業メモを持って新しいチャットで続けます。以前のメッセージはここに残ります。|{ai}へのサインインが必要です。このメッセージは待機中で、サインインすると自動で始まります。|Sahkarmiはまだ起動中です。少し待ってからもう一度お試しください。",
  ko: "AI 서비스에 잠시 문제가 있었습니다. 이 메시지는 {s}초 후에 다시 전송됩니다.|이 채팅은 {ai}이(가) 읽기에 너무 길어져서 {name}이(가) 지금까지의 작업 메모와 함께 새 채팅에서 이어갑니다. 이전 메시지는 여기에 남아 있습니다.|{ai}에 로그인해야 합니다. 이 메시지는 대기 중이며 로그인하면 자동으로 시작됩니다.|Sahkarmi가 아직 시작 중입니다. 잠시 후 다시 시도하세요.",
  nl: "De AI-dienst had even een probleem. Dit bericht wordt over {s} s opnieuw verzonden.|Deze chat was te lang voor {ai}. {name} gaat verder in een nieuwe chat met een notitie van het werk tot nu toe. De eerdere berichten blijven hier.|Je moet inloggen bij {ai}. Dit bericht wacht en start vanzelf zodra je bent ingelogd.|Sahkarmi is nog aan het opstarten. Probeer het zo opnieuw.",
  pl: "Usługa AI miała krótki problem. Ta wiadomość zostanie wysłana ponownie za {s} s.|Ten czat był za długi dla {ai}, więc {name} kontynuuje w nowym czacie z notatką o dotychczasowej pracy. Wcześniejsze wiadomości zostają tutaj.|{ai} wymaga zalogowania. Ta wiadomość czeka i ruszy sama po zalogowaniu.|Sahkarmi jeszcze się uruchamia. Spróbuj ponownie za chwilę.",
  pt: "O serviço de IA teve um breve problema. Esta mensagem será enviada de novo em {s} s.|Este chat ficou longo demais para {ai}, então {name} continua em um novo chat com uma nota do trabalho feito. As mensagens anteriores ficam aqui.|{ai} precisa que você entre na conta. Esta mensagem está esperando e começa sozinha depois disso.|O Sahkarmi ainda está iniciando. Tente de novo em instantes.",
  ru: "У сервиса ИИ был короткий сбой. Сообщение будет отправлено снова через {s} с.|Этот чат стал слишком длинным для {ai}, поэтому {name} продолжает в новом чате с заметкой о сделанной работе. Прежние сообщения остаются здесь.|Нужно войти в {ai}. Сообщение ждёт и начнётся само после входа.|Sahkarmi ещё запускается. Попробуйте снова чуть позже.",
  tr: "Yapay zekâ hizmetinde kısa bir sorun oldu. Bu mesaj {s} sn içinde yeniden gönderilecek.|Bu sohbet {ai} için fazla uzadı. {name}, şimdiye kadarki işin notuyla yeni bir sohbette devam ediyor. Önceki mesajlar burada kalır.|{ai} için oturum açman gerekiyor. Bu mesaj bekliyor ve oturum açınca kendiliğinden başlayacak.|Sahkarmi hâlâ başlatılıyor. Birazdan yeniden dene.",
  zh: "AI 服务刚才出了点小问题。这条消息将在 {s} 秒后重新发送。|这个聊天对 {ai} 来说太长了，{name} 会带着目前的工作记录在新聊天中继续。之前的消息仍保留在这里。|{ai} 需要登录。这条消息正在等待，登录后会自动开始。|Sahkarmi 仍在启动。请稍后再试。",
};

/** The sentence in the person's language; null when it is not one of these. */
export function serviceSentence(message: string): string | null {
  const now = language();
  if (now === "en") return null;
  const [again = "", fresh = "", waits = "", starting = ""] = WORDS[now].split("|");
  if (message === STILL_STARTING) return starting;
  const wait = SENT_AGAIN.exec(message);
  if (wait) return again.replace("{s}", wait[1] ?? "");
  const chat = FRESH_CHAT.exec(message);
  if (chat) return fresh.replace("{ai}", aiInWords(chat[1] ?? "")).replace("{name}", chat[2] ?? "");
  const signIn = WAITS_FOR_SIGN_IN.exec(message);
  if (signIn) return waits.replace("{ai}", aiInWords(signIn[1] ?? ""));
  return takeOverSentence(message);
}
