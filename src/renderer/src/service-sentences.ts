import { type LanguageCode, language } from "./preferences";

/**
 * Sentences the service writes in English while a task goes on. They are met by their shape here
 * and said in the person's language: "being sent again" | "a fresh chat".
 */
export const SENT_AGAIN =
  /^The AI service had a brief problem, so this message is being sent again in (\d+) s /;
export const FRESH_CHAT =
  /^This chat had grown too long for (.+) to read, so (.+) carries on in a fresh chat with a note of the work so far\./;

const WORDS: Record<Exclude<LanguageCode, "en">, string> = {
  hi: "AI सेवा में थोड़ी देर की दिक्कत आई। यह संदेश {s} सेकंड में फिर से भेजा जाएगा।|यह चैट {ai} के लिए बहुत लंबी हो गई थी, इसलिए {name} अब तक के काम के नोट के साथ नई चैट में काम जारी रख रहा है। पुराने संदेश यहीं रहेंगे।",
  bn: "AI-তে একটু সমস্যা হয়েছিল। মেসেজটি {s} সেকেন্ডে আবার পাঠানো হচ্ছে।|চ্যাটটি {ai}-এর জন্য খুব লম্বা হয়ে গিয়েছিল, তাই {name} এ পর্যন্ত কাজের নোট নিয়ে নতুন চ্যাটে কাজ চালিয়ে যাচ্ছে। আগের মেসেজগুলো এখানেই থাকবে।",
  ar: "واجهت خدمة الذكاء الاصطناعي مشكلة قصيرة. ستُرسل هذه الرسالة مجددًا خلال {s} ث.|أصبحت هذه المحادثة أطول مما يستطيع {ai} قراءته، لذلك يواصل {name} العمل في محادثة جديدة مع ملخص لما أُنجز. تبقى الرسائل السابقة هنا.",
  de: "Der KI-Dienst hatte kurz ein Problem. Diese Nachricht wird in {s} s noch einmal gesendet.|Dieser Chat war zu lang für {ai}. {name} macht in einem neuen Chat mit einer Notiz zur bisherigen Arbeit weiter. Die früheren Nachrichten bleiben hier.",
  es: "El servicio de IA tuvo un problema breve. Este mensaje se enviará de nuevo en {s} s.|Este chat era demasiado largo para {ai}, así que {name} sigue en un chat nuevo con una nota del trabajo hecho. Los mensajes anteriores se quedan aquí.",
  fr: "Le service d'IA a eu un bref problème. Ce message est renvoyé dans {s} s.|Cette conversation était trop longue pour {ai}. {name} continue dans une nouvelle conversation avec une note du travail déjà fait. Les messages précédents restent ici.",
  he: "הייתה תקלה קצרה בשירות ה-AI. ההודעה תישלח שוב בעוד {s} שנ׳.|הצ'אט נעשה ארוך מדי עבור {ai}, ולכן {name} ממשיך בצ'אט חדש עם סיכום העבודה עד כה. ההודעות הקודמות נשארות כאן.",
  it: "Il servizio di IA ha avuto un breve problema. Questo messaggio verrà inviato di nuovo tra {s} s.|Questa chat era troppo lunga per {ai}, quindi {name} continua in una nuova chat con una nota del lavoro svolto. I messaggi precedenti restano qui.",
  ja: "AIサービスに一時的な問題がありました。このメッセージは{s}秒後にもう一度送信されます。|このチャットは{ai}が読むには長くなりすぎたため、{name}はこれまでの作業メモを持って新しいチャットで続けます。以前のメッセージはここに残ります。",
  ko: "AI 서비스에 잠시 문제가 있었습니다. 이 메시지는 {s}초 후에 다시 전송됩니다.|이 채팅은 {ai}이(가) 읽기에 너무 길어져서 {name}이(가) 지금까지의 작업 메모와 함께 새 채팅에서 이어갑니다. 이전 메시지는 여기에 남아 있습니다.",
  nl: "De AI-dienst had even een probleem. Dit bericht wordt over {s} s opnieuw verzonden.|Deze chat was te lang voor {ai}. {name} gaat verder in een nieuwe chat met een notitie van het werk tot nu toe. De eerdere berichten blijven hier.",
  pl: "Usługa AI miała krótki problem. Ta wiadomość zostanie wysłana ponownie za {s} s.|Ten czat był za długi dla {ai}, więc {name} kontynuuje w nowym czacie z notatką o dotychczasowej pracy. Wcześniejsze wiadomości zostają tutaj.",
  pt: "O serviço de IA teve um breve problema. Esta mensagem será enviada de novo em {s} s.|Este chat ficou longo demais para {ai}, então {name} continua em um novo chat com uma nota do trabalho feito. As mensagens anteriores ficam aqui.",
  ru: "У сервиса ИИ был короткий сбой. Сообщение будет отправлено снова через {s} с.|Этот чат стал слишком длинным для {ai}, поэтому {name} продолжает в новом чате с заметкой о сделанной работе. Прежние сообщения остаются здесь.",
  tr: "Yapay zekâ hizmetinde kısa bir sorun oldu. Bu mesaj {s} sn içinde yeniden gönderilecek.|Bu sohbet {ai} için fazla uzadı. {name}, şimdiye kadarki işin notuyla yeni bir sohbette devam ediyor. Önceki mesajlar burada kalır.",
  zh: "AI 服务刚才出了点小问题。这条消息将在 {s} 秒后重新发送。|这个聊天对 {ai} 来说太长了，{name} 会带着目前的工作记录在新聊天中继续。之前的消息仍保留在这里。",
};

/** The sentence in the person's language; null when it is not one of these. */
export function serviceSentence(message: string): string | null {
  const now = language();
  if (now === "en") return null;
  const [again = "", fresh = ""] = WORDS[now].split("|");
  const wait = SENT_AGAIN.exec(message);
  if (wait) return again.replace("{s}", wait[1] ?? "");
  const chat = FRESH_CHAT.exec(message);
  return chat ? fresh.replace("{ai}", chat[1] ?? "").replace("{name}", chat[2] ?? "") : null;
}
