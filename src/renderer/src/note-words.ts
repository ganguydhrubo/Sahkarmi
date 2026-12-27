import { type LanguageCode, language } from "./preferences";

/** Titles of the chat's own notes and lines the service writes there, in the person's language. */
const KEYS = [
  "error",
  "notice",
  "load",
  "settings",
  "delete",
  "send",
  "answer",
  "cancel",
  "pause",
  "resume",
  "schedule",
  "stop",
  "link",
  "freeAi",
  "freeModel",
  "covered",
  "account",
  "google",
] as const;
export type NoteWordKey = (typeof KEYS)[number];

export const NOTE_WORDS: Record<LanguageCode, string> = {
  en: "Something went wrong|Note from Sahkarmi|Couldn't load the conversation|Couldn't save settings|Couldn't delete|Couldn't send the message|Couldn't send the answer|Couldn't cancel|Couldn't pause the queue|Couldn't resume the queue|Couldn't set the schedule|Couldn't stop the work|Could not open the link.|the free AI|Free model (no login)|{ai} cannot answer now, so {name} answers this message with {next}. The next message goes back to the usual AI.|The limit of this account is used up ({old}). {name} goes on with your other account ({next}).|The limit of this Google account is used up. {name} answers your message again with your next Google account.",
  hi: "कुछ गड़बड़ हुई|Sahkarmi की ओर से सूचना|बातचीत नहीं खुली|सेटिंग सहेजी नहीं गई|हटाया नहीं जा सका|संदेश नहीं भेजा गया|जवाब नहीं भेजा गया|रद्द नहीं हो सका|कतार नहीं रुकी|कतार फिर शुरू नहीं हुई|समय तय नहीं हुआ|काम नहीं रुका|लिंक नहीं खुला।|मुफ़्त AI|मुफ़्त मॉडल (बिना लॉगिन)|{ai} अभी जवाब नहीं दे सकता, इसलिए {name} इस संदेश का जवाब {next} से दे रहा है। अगला संदेश फिर सामान्य AI को जाएगा।|इस खाते की सीमा पूरी हो गई ({old})। {name} आपके दूसरे खाते ({next}) से काम जारी रखेगा।|इस Google खाते की सीमा पूरी हो गई। {name} आपके अगले Google खाते से फिर जवाब दे रहा है।",
  bn: "কিছু একটা গোলমাল হয়েছে|Sahkarmi-র বার্তা|কথাবার্তা খোলা যায়নি|সেটিংস সেভ হয়নি|মোছা যায়নি|মেসেজ পাঠানো যায়নি|উত্তর পাঠানো যায়নি|বাতিল করা যায়নি|সারি থামানো যায়নি|সারি আবার চালু হয়নি|সময় ঠিক করা যায়নি|কাজ থামানো যায়নি|লিঙ্কটা খোলা যায়নি।|ফ্রি AI|ফ্রি মডেল (লগইন লাগে না)|{ai} এখন উত্তর দিতে পারছে না, তাই {name} এই মেসেজের উত্তর {next} দিয়ে দিচ্ছে। পরের মেসেজ আবার নিয়মিত AI-তে যাবে।|এই অ্যাকাউন্টের সীমা শেষ ({old})। {name} আপনার অন্য অ্যাকাউন্ট ({next}) দিয়ে কাজ চালাচ্ছে।|এই Google অ্যাকাউন্টের সীমা শেষ। {name} আপনার পরের Google অ্যাকাউন্ট দিয়ে আবার উত্তর দিচ্ছে।",
  ar: "حدث خطأ ما|ملاحظة من Sahkarmi|تعذّر تحميل المحادثة|تعذّر حفظ الإعدادات|تعذّر الحذف|تعذّر إرسال الرسالة|تعذّر إرسال الإجابة|تعذّر الإلغاء|تعذّر إيقاف قائمة الانتظار مؤقتًا|تعذّر استئناف قائمة الانتظار|تعذّر ضبط الموعد|تعذّر إيقاف العمل|تعذّر فتح الرابط.|الذكاء الاصطناعي المجاني|نموذج مجاني (دون تسجيل دخول)|لا يستطيع {ai} الرد الآن، لذلك يجيب {name} عن هذه الرسالة باستخدام {next}. وتعود الرسالة التالية إلى الذكاء الاصطناعي المعتاد.|انتهى حد هذا الحساب ({old}). يواصل {name} بحسابك الآخر ({next}).|انتهى حد حساب Google هذا. يجيب {name} عن رسالتك مجددًا بحساب Google التالي.",
  de: "Etwas ist schiefgelaufen|Hinweis von Sahkarmi|Chat konnte nicht geladen werden|Einstellungen nicht gespeichert|Löschen nicht möglich|Nachricht nicht gesendet|Antwort nicht gesendet|Abbrechen nicht möglich|Warteschlange nicht angehalten|Warteschlange nicht fortgesetzt|Zeitplan nicht gesetzt|Arbeit nicht gestoppt|Der Link ließ sich nicht öffnen.|die kostenlose KI|Kostenloses Modell (ohne Anmeldung)|{ai} kann gerade nicht antworten, daher beantwortet {name} diese Nachricht mit: {next}. Die nächste Nachricht geht wieder an die übliche KI.|Das Limit dieses Kontos ist aufgebraucht ({old}). {name} macht mit deinem anderen Konto weiter ({next}).|Das Limit dieses Google-Kontos ist aufgebraucht. {name} beantwortet deine Nachricht noch einmal mit deinem nächsten Google-Konto.",
  es: "Algo salió mal|Nota de Sahkarmi|No se pudo cargar la conversación|No se guardaron los ajustes|No se pudo eliminar|No se pudo enviar el mensaje|No se pudo enviar la respuesta|No se pudo cancelar|No se pudo pausar la cola|No se pudo reanudar la cola|No se pudo programar|No se pudo detener el trabajo|No se pudo abrir el enlace.|la IA gratuita|Modelo gratuito (sin inicio de sesión)|{ai} no puede responder ahora, así que {name} responde este mensaje con {next}. El siguiente vuelve a la IA de siempre.|Se agotó el límite de esta cuenta ({old}). {name} sigue con tu otra cuenta ({next}).|Se agotó el límite de esta cuenta de Google. {name} responde de nuevo con tu siguiente cuenta de Google.",
  fr: "Un problème est survenu|Note de Sahkarmi|Conversation non chargée|Réglages non enregistrés|Suppression impossible|Message non envoyé|Réponse non envoyée|Annulation impossible|File non mise en pause|File non relancée|Horaire non enregistré|Travail non arrêté|Impossible d'ouvrir le lien.|l'IA gratuite|Modèle gratuit (sans connexion)|{ai} ne peut pas répondre pour l'instant, donc {name} répond à ce message avec {next}. Le prochain message revient à l'IA habituelle.|La limite de ce compte est atteinte ({old}). {name} continue avec votre autre compte ({next}).|La limite de ce compte Google est atteinte. {name} répond de nouveau avec votre compte Google suivant.",
  he: "משהו השתבש|הודעה מ-Sahkarmi|השיחה לא נטענה|ההגדרות לא נשמרו|המחיקה לא הצליחה|ההודעה לא נשלחה|התשובה לא נשלחה|הביטול לא הצליח|התור לא הושהה|התור לא חודש|התזמון לא נקבע|העבודה לא נעצרה|לא ניתן לפתוח את הקישור.|ה-AI החינמי|מודל חינמי (ללא התחברות)|{ai} לא יכול לענות כרגע, ולכן {name} עונה על ההודעה הזאת עם {next}. ההודעה הבאה תחזור ל-AI הרגיל.|מכסת החשבון הזה נגמרה ({old}). {name} ממשיך עם החשבון האחר שלך ({next}).|מכסת חשבון Google הזה נגמרה. {name} עונה שוב עם חשבון Google הבא שלך.",
  it: "Qualcosa è andato storto|Nota di Sahkarmi|Conversazione non caricata|Impostazioni non salvate|Eliminazione non riuscita|Messaggio non inviato|Risposta non inviata|Annullamento non riuscito|Coda non messa in pausa|Coda non ripresa|Programmazione non impostata|Lavoro non fermato|Impossibile aprire il link.|l'IA gratuita|Modello gratuito (senza accesso)|{ai} ora non può rispondere, quindi {name} risponde a questo messaggio con {next}. Il prossimo torna all'IA abituale.|Il limite di questo account è esaurito ({old}). {name} continua con l'altro tuo account ({next}).|Il limite di questo account Google è esaurito. {name} risponde di nuovo con il tuo prossimo account Google.",
  ja: "問題が発生しました|Sahkarmiからのお知らせ|会話を読み込めませんでした|設定を保存できませんでした|削除できませんでした|メッセージを送信できませんでした|回答を送信できませんでした|キャンセルできませんでした|待ち行列を一時停止できませんでした|待ち行列を再開できませんでした|予定を設定できませんでした|作業を止められませんでした|リンクを開けませんでした。|無料のAI|無料モデル（ログイン不要）|{ai}は今回答できないため、{name}がこのメッセージに{next}で回答します。次のメッセージはいつものAIに戻ります。|このアカウントの上限に達しました（{old}）。{name}は別のアカウント（{next}）で続けます。|このGoogleアカウントの上限に達しました。{name}が次のGoogleアカウントでもう一度回答します。",
  ko: "문제가 발생했습니다|Sahkarmi 알림|대화를 불러오지 못했습니다|설정을 저장하지 못했습니다|삭제하지 못했습니다|메시지를 보내지 못했습니다|답변을 보내지 못했습니다|취소하지 못했습니다|대기열을 멈추지 못했습니다|대기열을 다시 시작하지 못했습니다|일정을 정하지 못했습니다|작업을 멈추지 못했습니다|링크를 열 수 없습니다.|무료 AI|무료 모델(로그인 없음)|{ai}이(가) 지금 답할 수 없어 {name}이(가) 이 메시지에 {next}(으)로 답합니다. 다음 메시지는 평소 AI로 돌아갑니다.|이 계정의 한도를 다 썼습니다({old}). {name}이(가) 다른 계정({next})으로 계속합니다.|이 Google 계정의 한도를 다 썼습니다. {name}이(가) 다음 Google 계정으로 다시 답합니다.",
  nl: "Er ging iets mis|Bericht van Sahkarmi|Gesprek niet geladen|Instellingen niet opgeslagen|Verwijderen lukte niet|Bericht niet verzonden|Antwoord niet verzonden|Annuleren lukte niet|Wachtrij niet gepauzeerd|Wachtrij niet hervat|Planning niet ingesteld|Werk niet gestopt|De link kon niet worden geopend.|de gratis AI|Gratis model (zonder inloggen)|{ai} kan nu niet antwoorden, dus beantwoordt {name} dit bericht met {next}. Het volgende bericht gaat weer naar de gewone AI.|De limiet van dit account is bereikt ({old}). {name} gaat verder met je andere account ({next}).|De limiet van dit Google-account is bereikt. {name} beantwoordt je bericht opnieuw met je volgende Google-account.",
  pl: "Coś poszło nie tak|Wiadomość od Sahkarmi|Nie udało się wczytać rozmowy|Nie zapisano ustawień|Nie udało się usunąć|Nie wysłano wiadomości|Nie wysłano odpowiedzi|Nie udało się anulować|Nie wstrzymano kolejki|Nie wznowiono kolejki|Nie ustawiono harmonogramu|Nie zatrzymano pracy|Nie udało się otworzyć linku.|darmowa AI|Darmowy model (bez logowania)|{ai} nie może teraz odpowiedzieć, więc na tę wiadomość odpowiada {name} ({next}). Następna wiadomość wróci do zwykłej AI.|Limit tego konta się wyczerpał ({old}). {name} pracuje dalej na Twoim drugim koncie ({next}).|Limit tego konta Google się wyczerpał. {name} odpowiada ponownie z Twojego następnego konta Google.",
  pt: "Algo deu errado|Aviso do Sahkarmi|Não foi possível carregar a conversa|Ajustes não salvos|Não foi possível excluir|Mensagem não enviada|Resposta não enviada|Não foi possível cancelar|A fila não foi pausada|A fila não foi retomada|Não foi possível agendar|Não foi possível parar o trabalho|Não foi possível abrir o link.|a IA gratuita|Modelo gratuito (sem login)|{ai} não pode responder agora, então {name} responde a esta mensagem com {next}. A próxima volta para a IA de sempre.|O limite desta conta acabou ({old}). {name} continua com a sua outra conta ({next}).|O limite desta conta Google acabou. {name} responde de novo com a sua próxima conta Google.",
  ru: "Что-то пошло не так|Сообщение от Sahkarmi|Не удалось загрузить чат|Настройки не сохранены|Не удалось удалить|Сообщение не отправлено|Ответ не отправлен|Не удалось отменить|Очередь не приостановлена|Очередь не возобновлена|Расписание не задано|Не удалось остановить работу|Не удалось открыть ссылку.|бесплатный ИИ|Бесплатная модель (без входа)|{ai} сейчас не может ответить, поэтому на это сообщение отвечает {name} ({next}). Следующее сообщение снова уйдёт обычному ИИ.|Лимит этого аккаунта исчерпан ({old}). {name} продолжает с другим вашим аккаунтом ({next}).|Лимит этого аккаунта Google исчерпан. {name} отвечает ещё раз со следующего аккаунта Google.",
  tr: "Bir sorun oluştu|Sahkarmi'den not|Sohbet yüklenemedi|Ayarlar kaydedilemedi|Silinemedi|Mesaj gönderilemedi|Yanıt gönderilemedi|İptal edilemedi|Sıra duraklatılamadı|Sıra sürdürülemedi|Zaman ayarlanamadı|İş durdurulamadı|Bağlantı açılamadı.|ücretsiz yapay zekâ|Ücretsiz model (giriş gerekmez)|{ai} şu anda yanıt veremiyor, bu yüzden {name} bu mesajı {next} ile yanıtlıyor. Sonraki mesaj yine her zamanki yapay zekâya gider.|Bu hesabın sınırı doldu ({old}). {name} diğer hesabınla ({next}) devam ediyor.|Bu Google hesabının sınırı doldu. {name} mesajını sonraki Google hesabınla yeniden yanıtlıyor.",
  zh: "出了点问题|来自 Sahkarmi 的提示|无法加载聊天|设置未保存|无法删除|消息未发送|回答未发送|无法取消|队列未能暂停|队列未能继续|未能设定时间|无法停止工作|无法打开链接。|免费 AI|免费模型（无需登录）|{ai} 现在无法回答，所以 {name} 用 {next} 回答这条消息。下一条消息会回到平时的 AI。|此账号的额度已用完（{old}）。{name} 用您的另一个账号（{next}）继续。|此 Google 账号的额度已用完。{name} 用您的下一个 Google 账号重新回答。",
};

export function noteWord(key: NoteWordKey, code: LanguageCode = language()): string {
  return NOTE_WORDS[code].split("|")[KEYS.indexOf(key)] ?? key;
}

/** An AI's name inside a sentence: only the free one has words of its own. */
export function aiInWords(name: string, code: LanguageCode = language()): string {
  return /^the free (?:AI|model)$/i.test(name.trim()) ? noteWord("freeAi", code) : name;
}

const COVERED =
  /^(.+?)(?:'s (?:free )?limit is used up| is busy right now| says this (?:coworker's )?model is no longer available), so (.+?) is answering this message on (.+?)(?: \(also free\))?\. Your next message goes back to .+\.$/s;
const ACCOUNT =
  /^(.+?)'s limit on (.+?) is used up, so (.+?) is carrying on the same work with your other .+? account \((.+?)\)\.$/s;
const GOOGLE =
  /^Google's limit for this account is used up, so Gemini moved to your next Google account and (.+?) is answering your message again there\.$/s;

/** A note of the service about who answers now, in the person's language; else null. */
export function takeOverSentence(message: string, code: LanguageCode = language()): string | null {
  if (code === "en") return null;
  const fill = (key: NoteWordKey, values: Record<string, string | undefined>) => {
    const said = noteWord(key, code).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
    return said.charAt(0).toUpperCase() + said.slice(1);
  };
  const covered = COVERED.exec(message);
  if (covered)
    return fill("covered", {
      ai: aiInWords(covered[1] ?? "", code),
      name: covered[2],
      next: aiInWords(covered[3] ?? "", code),
    });
  const account = ACCOUNT.exec(message);
  if (account)
    return fill("account", {
      old: account[2] === "this account" ? account[1] : account[2],
      name: account[3],
      next: account[4],
    });
  const google = GOOGLE.exec(message);
  return google ? fill("google", { name: google[1] }) : null;
}
