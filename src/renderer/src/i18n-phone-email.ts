/** Settings > Phone: Telegram, email (the owner's own mailbox), or the same Wi-Fi / Tailscale. */
export const phoneEmailEn = {
  setPhone: "Phone",
  setDescPhone: "Results and approvals on your phone: Telegram, email, or the same Wi-Fi.",
  phoneIntro: "Get results, the morning brief and approvals away from your desk. Pick one way:",
  phoneTelegram: "Telegram",
  phoneEmail: "Email",
  phoneWifi: "Same Wi-Fi or Tailscale",
  emailIntro:
    "Use your own mailbox, any provider. Sahkarmi signs in with an app password and reads only your replies to its own mails. Mail can take a few seconds to a minute.",
  emailProvider: "Mail provider",
  emailProviderOther: "Other (type the servers)",
  emailAddress: "Your email address",
  emailPassword: "App password",
  emailAppPasswordHow: "Make an app password here (2-step sign-in must be on):",
  emailImap: "Incoming server (IMAP)",
  emailSmtp: "Outgoing server (SMTP)",
  emailPort: "Port",
  emailConnect: "Connect",
  emailConnecting: "Connecting…",
  emailRemove: "Disconnect email",
  emailRemoveConfirm: "Disconnect email? The saved app password is deleted from this computer.",
  emailConnected:
    "Connected as {address}. A welcome mail was sent: reply to it with a task for your coworker.",
  emailNotConnected: "Not connected right now. Sahkarmi keeps trying.",
  emailCoworker: "Coworker who answers your mail",
  emailCoworkerAuto: "The CEO, or the first coworker",
  emailSafety:
    "Only replies from your own address to Sahkarmi's mails are read; other mail is never opened. Approvals need the 6-digit code from the mail. Payments and messages to other people can only be approved on your computer. The app password stays locked on this computer.",
  emailOutlookNote:
    "Outlook, Hotmail and Microsoft 365 no longer allow app passwords for this. They need a Microsoft sign-in that Sahkarmi does not have yet. Please use Gmail, Yahoo, Zoho or another mailbox.",
};

export type PhoneEmailDictionary = Record<keyof typeof phoneEmailEn, string>;

export const phoneEmailHi: PhoneEmailDictionary = {
  setPhone: "फ़ोन",
  setDescPhone: "नतीजे और मंज़ूरियाँ फ़ोन पर: Telegram, ईमेल या एक ही Wi-Fi।",
  phoneIntro: "डेस्क से दूर रहकर भी नतीजे, सुबह की रिपोर्ट और मंज़ूरियाँ पाएँ। एक तरीका चुनें:",
  phoneTelegram: "Telegram",
  phoneEmail: "ईमेल",
  phoneWifi: "एक ही Wi-Fi या Tailscale",
  emailIntro:
    "अपना ही मेलबॉक्स इस्तेमाल करें, कोई भी कंपनी। Sahkarmi ऐप पासवर्ड से साइन इन करता है और सिर्फ़ अपने मेल पर आपके जवाब पढ़ता है। मेल आने में कुछ सेकंड से एक मिनट लग सकता है।",
  emailProvider: "मेल कंपनी",
  emailProviderOther: "दूसरी (सर्वर लिखें)",
  emailAddress: "आपका ईमेल पता",
  emailPassword: "ऐप पासवर्ड",
  emailAppPasswordHow: "ऐप पासवर्ड यहाँ बनाएँ (2-स्टेप साइन-इन चालू होना चाहिए):",
  emailImap: "आने वाला सर्वर (IMAP)",
  emailSmtp: "जाने वाला सर्वर (SMTP)",
  emailPort: "पोर्ट",
  emailConnect: "जोड़ें",
  emailConnecting: "जोड़ रहे हैं…",
  emailRemove: "ईमेल हटाएँ",
  emailRemoveConfirm: "ईमेल हटाएँ? सेव किया ऐप पासवर्ड इस कंप्यूटर से मिट जाएगा।",
  emailConnected: "{address} से जुड़ गया। एक स्वागत मेल भेजा गया है: सहकर्मी के लिए काम लिखकर उसका जवाब दें।",
  emailNotConnected: "अभी जुड़ा नहीं है। Sahkarmi कोशिश करता रहेगा।",
  emailCoworker: "आपके मेल का जवाब देने वाला सहकर्मी",
  emailCoworkerAuto: "CEO, या पहला सहकर्मी",
  emailSafety:
    "सिर्फ़ आपके अपने पते से Sahkarmi के मेल पर आए जवाब पढ़े जाते हैं; दूसरे मेल कभी नहीं खोले जाते। मंज़ूरी के लिए मेल का 6 अंकों का कोड चाहिए। भुगतान और दूसरों को संदेश सिर्फ़ कंप्यूटर पर मंज़ूर हो सकते हैं। ऐप पासवर्ड इसी कंप्यूटर पर ताले में रहता है।",
  emailOutlookNote:
    "Outlook, Hotmail और Microsoft 365 अब इसके लिए ऐप पासवर्ड नहीं मानते। उन्हें Microsoft साइन-इन चाहिए जो Sahkarmi में अभी नहीं है। Gmail, Yahoo, Zoho या कोई दूसरा मेलबॉक्स इस्तेमाल करें।",
};

export const phoneEmailBn: PhoneEmailDictionary = {
  setPhone: "ফোন",
  setDescPhone: "ফল আর অনুমোদন ফোনে: Telegram, ইমেল বা একই Wi-Fi।",
  phoneIntro: "ডেস্কে না থেকেও ফল, সকালের রিপোর্ট আর অনুমোদন পান। একটা উপায় বেছে নিন:",
  phoneTelegram: "Telegram",
  phoneEmail: "ইমেল",
  phoneWifi: "একই Wi-Fi বা Tailscale",
  emailIntro:
    "নিজের মেলবক্সই ব্যবহার করুন, যেকোনো কোম্পানির। Sahkarmi অ্যাপ পাসওয়ার্ড দিয়ে সাইন ইন করে আর শুধু নিজের মেলে আপনার উত্তরগুলোই পড়ে। মেল আসতে কয়েক সেকেন্ড থেকে এক মিনিট লাগতে পারে।",
  emailProvider: "মেল কোম্পানি",
  emailProviderOther: "অন্য (সার্ভার লিখুন)",
  emailAddress: "আপনার ইমেল ঠিকানা",
  emailPassword: "অ্যাপ পাসওয়ার্ড",
  emailAppPasswordHow: "অ্যাপ পাসওয়ার্ড এখানে বানান (২-ধাপ সাইন-ইন চালু থাকতে হবে):",
  emailImap: "আসা মেলের সার্ভার (IMAP)",
  emailSmtp: "যাওয়া মেলের সার্ভার (SMTP)",
  emailPort: "পোর্ট",
  emailConnect: "যুক্ত করুন",
  emailConnecting: "যুক্ত করছি…",
  emailRemove: "ইমেল সরান",
  emailRemoveConfirm: "ইমেল সরাবেন? সেভ করা অ্যাপ পাসওয়ার্ড এই কম্পিউটার থেকে মুছে যাবে।",
  emailConnected:
    "{address} দিয়ে যুক্ত হয়েছে। একটা স্বাগত মেল পাঠানো হয়েছে: সহকর্মীর জন্য কাজ লিখে তার উত্তর দিন।",
  emailNotConnected: "এখন যুক্ত নেই। Sahkarmi চেষ্টা চালিয়ে যাচ্ছে।",
  emailCoworker: "আপনার মেলের উত্তর দেবে যে সহকর্মী",
  emailCoworkerAuto: "CEO, বা প্রথম সহকর্মী",
  emailSafety:
    "শুধু আপনার নিজের ঠিকানা থেকে Sahkarmi-র মেলের উত্তরই পড়া হয়; অন্য মেল কখনো খোলা হয় না। অনুমোদনের জন্য মেলের ৬ অঙ্কের কোড লাগে। টাকা পাঠানো আর অন্যকে মেসেজ শুধু কম্পিউটারেই অনুমোদন করা যায়। অ্যাপ পাসওয়ার্ড এই কম্পিউটারেই তালাবন্ধ থাকে।",
  emailOutlookNote:
    "Outlook, Hotmail আর Microsoft 365 এখন এর জন্য অ্যাপ পাসওয়ার্ড মানে না। ওদের Microsoft সাইন-ইন লাগে, যা Sahkarmi-তে এখনো নেই। Gmail, Yahoo, Zoho বা অন্য কোনো মেলবক্স ব্যবহার করুন।",
};

/** The 14 world languages (merged into each world pack when it loads). */
export const phoneEmailWorld: Record<string, PhoneEmailDictionary> = {
  ar: {
    setPhone: "الهاتف",
    setDescPhone: "النتائج والموافقات على هاتفك: Telegram أو البريد أو شبكة Wi-Fi نفسها.",
    phoneIntro: "احصل على النتائج وتقرير الصباح والموافقات وأنت بعيد عن مكتبك. اختر طريقة:",
    phoneTelegram: "Telegram",
    phoneEmail: "البريد الإلكتروني",
    phoneWifi: "نفس شبكة Wi-Fi أو Tailscale",
    emailIntro:
      "استخدم صندوق بريدك الخاص من أي مزوّد. يسجّل Sahkarmi الدخول بكلمة مرور تطبيق ولا يقرأ إلا ردودك على رسائله. قد يستغرق البريد من ثوانٍ إلى دقيقة.",
    emailProvider: "مزوّد البريد",
    emailProviderOther: "آخر (اكتب الخوادم)",
    emailAddress: "عنوان بريدك الإلكتروني",
    emailPassword: "كلمة مرور التطبيق",
    emailAppPasswordHow: "أنشئ كلمة مرور تطبيق هنا (يجب تفعيل التحقق بخطوتين):",
    emailImap: "خادم الوارد (IMAP)",
    emailSmtp: "خادم الصادر (SMTP)",
    emailPort: "المنفذ",
    emailConnect: "اتصال",
    emailConnecting: "جارٍ الاتصال…",
    emailRemove: "فصل البريد",
    emailRemoveConfirm: "فصل البريد؟ ستُحذف كلمة مرور التطبيق المحفوظة من هذا الكمبيوتر.",
    emailConnected: "تم الاتصال باسم {address}. أُرسلت رسالة ترحيب: ردّ عليها بمهمة لزميلك.",
    emailNotConnected: "غير متصل الآن. يواصل Sahkarmi المحاولة.",
    emailCoworker: "الزميل الذي يجيب على بريدك",
    emailCoworkerAuto: "المدير التنفيذي، أو أول زميل",
    emailSafety:
      "لا تُقرأ إلا الردود من عنوانك على رسائل Sahkarmi؛ ولا يُفتح أي بريد آخر. تحتاج الموافقات إلى الرمز المكوّن من 6 أرقام. لا يمكن الموافقة على المدفوعات والرسائل إلى الآخرين إلا من الكمبيوتر. تبقى كلمة مرور التطبيق مقفلة على هذا الكمبيوتر.",
    emailOutlookNote:
      "لم تعد Outlook وHotmail وMicrosoft 365 تقبل كلمات مرور التطبيقات لهذا. تحتاج إلى تسجيل دخول Microsoft غير متوفر في Sahkarmi بعد. استخدم Gmail أو Yahoo أو Zoho أو بريدًا آخر.",
  },
  de: {
    setPhone: "Telefon",
    setDescPhone: "Ergebnisse und Freigaben auf dem Telefon: Telegram, E-Mail oder dasselbe WLAN.",
    phoneIntro:
      "Ergebnisse, Morgenbericht und Freigaben auch fern vom Schreibtisch. Wähle einen Weg:",
    phoneTelegram: "Telegram",
    phoneEmail: "E-Mail",
    phoneWifi: "Dasselbe WLAN oder Tailscale",
    emailIntro:
      "Nutze dein eigenes Postfach, bei jedem Anbieter. Sahkarmi meldet sich mit einem App-Passwort an und liest nur deine Antworten auf seine eigenen Mails. Mails brauchen ein paar Sekunden bis eine Minute.",
    emailProvider: "Mail-Anbieter",
    emailProviderOther: "Andere (Server eingeben)",
    emailAddress: "Deine E-Mail-Adresse",
    emailPassword: "App-Passwort",
    emailAppPasswordHow: "App-Passwort hier erstellen (Zwei-Schritt-Anmeldung muss an sein):",
    emailImap: "Eingangsserver (IMAP)",
    emailSmtp: "Ausgangsserver (SMTP)",
    emailPort: "Port",
    emailConnect: "Verbinden",
    emailConnecting: "Wird verbunden…",
    emailRemove: "E-Mail trennen",
    emailRemoveConfirm:
      "E-Mail trennen? Das gespeicherte App-Passwort wird von diesem Computer gelöscht.",
    emailConnected:
      "Verbunden als {address}. Eine Willkommensmail wurde gesendet: Antworte darauf mit einer Aufgabe für deinen Kollegen.",
    emailNotConnected: "Gerade nicht verbunden. Sahkarmi versucht es weiter.",
    emailCoworker: "Kollege, der deine Mails beantwortet",
    emailCoworkerAuto: "Der CEO oder der erste Kollege",
    emailSafety:
      "Gelesen werden nur Antworten von deiner eigenen Adresse auf Mails von Sahkarmi; andere Mails werden nie geöffnet. Freigaben brauchen den 6-stelligen Code aus der Mail. Zahlungen und Nachrichten an andere lassen sich nur am Computer freigeben. Das App-Passwort bleibt auf diesem Computer verschlossen.",
    emailOutlookNote:
      "Outlook, Hotmail und Microsoft 365 erlauben dafür keine App-Passwörter mehr. Sie brauchen eine Microsoft-Anmeldung, die Sahkarmi noch nicht hat. Nutze bitte Gmail, Yahoo, Zoho oder ein anderes Postfach.",
  },
  es: {
    setPhone: "Teléfono",
    setDescPhone: "Resultados y aprobaciones en el teléfono: Telegram, correo o la misma Wi-Fi.",
    phoneIntro:
      "Recibe resultados, el informe de la mañana y aprobaciones lejos de tu mesa. Elige una forma:",
    phoneTelegram: "Telegram",
    phoneEmail: "Correo",
    phoneWifi: "La misma Wi-Fi o Tailscale",
    emailIntro:
      "Usa tu propio buzón, de cualquier proveedor. Sahkarmi entra con una contraseña de aplicación y solo lee tus respuestas a sus propios correos. El correo puede tardar de unos segundos a un minuto.",
    emailProvider: "Proveedor de correo",
    emailProviderOther: "Otro (escribe los servidores)",
    emailAddress: "Tu dirección de correo",
    emailPassword: "Contraseña de aplicación",
    emailAppPasswordHow:
      "Crea una contraseña de aplicación aquí (la verificación en 2 pasos debe estar activa):",
    emailImap: "Servidor de entrada (IMAP)",
    emailSmtp: "Servidor de salida (SMTP)",
    emailPort: "Puerto",
    emailConnect: "Conectar",
    emailConnecting: "Conectando…",
    emailRemove: "Desconectar correo",
    emailRemoveConfirm:
      "¿Desconectar el correo? La contraseña de aplicación guardada se borra de este equipo.",
    emailConnected:
      "Conectado como {address}. Se envió un correo de bienvenida: respóndelo con una tarea para tu compañero.",
    emailNotConnected: "Sin conexión ahora. Sahkarmi sigue intentándolo.",
    emailCoworker: "Compañero que responde tus correos",
    emailCoworkerAuto: "El CEO, o el primer compañero",
    emailSafety:
      "Solo se leen las respuestas desde tu propia dirección a correos de Sahkarmi; ningún otro correo se abre. Las aprobaciones necesitan el código de 6 cifras del correo. Los pagos y mensajes a otras personas solo se aprueban en el equipo. La contraseña de aplicación queda bloqueada en este equipo.",
    emailOutlookNote:
      "Outlook, Hotmail y Microsoft 365 ya no permiten contraseñas de aplicación para esto. Necesitan un inicio de sesión de Microsoft que Sahkarmi aún no tiene. Usa Gmail, Yahoo, Zoho u otro buzón.",
  },
  fr: {
    setPhone: "Téléphone",
    setDescPhone: "Résultats et validations sur votre téléphone : Telegram, e-mail ou même Wi-Fi.",
    phoneIntro:
      "Recevez résultats, point du matin et validations loin de votre bureau. Choisissez un moyen :",
    phoneTelegram: "Telegram",
    phoneEmail: "E-mail",
    phoneWifi: "Même Wi-Fi ou Tailscale",
    emailIntro:
      "Utilisez votre propre boîte, chez n'importe quel fournisseur. Sahkarmi se connecte avec un mot de passe d'application et ne lit que vos réponses à ses propres e-mails. Un e-mail peut mettre de quelques secondes à une minute.",
    emailProvider: "Fournisseur de messagerie",
    emailProviderOther: "Autre (saisir les serveurs)",
    emailAddress: "Votre adresse e-mail",
    emailPassword: "Mot de passe d'application",
    emailAppPasswordHow:
      "Créez un mot de passe d'application ici (la validation en 2 étapes doit être active) :",
    emailImap: "Serveur entrant (IMAP)",
    emailSmtp: "Serveur sortant (SMTP)",
    emailPort: "Port",
    emailConnect: "Connecter",
    emailConnecting: "Connexion…",
    emailRemove: "Déconnecter l'e-mail",
    emailRemoveConfirm:
      "Déconnecter l'e-mail ? Le mot de passe d'application enregistré est effacé de cet ordinateur.",
    emailConnected:
      "Connecté en tant que {address}. Un e-mail de bienvenue a été envoyé : répondez-y avec une tâche pour votre collègue.",
    emailNotConnected: "Pas connecté pour le moment. Sahkarmi continue d'essayer.",
    emailCoworker: "Collègue qui répond à vos e-mails",
    emailCoworkerAuto: "Le CEO, ou le premier collègue",
    emailSafety:
      "Seules les réponses de votre propre adresse aux e-mails de Sahkarmi sont lues ; aucun autre e-mail n'est ouvert. Les validations demandent le code à 6 chiffres de l'e-mail. Les paiements et messages à d'autres personnes ne se valident que sur l'ordinateur. Le mot de passe d'application reste verrouillé sur cet ordinateur.",
    emailOutlookNote:
      "Outlook, Hotmail et Microsoft 365 n'acceptent plus les mots de passe d'application pour cela. Il leur faut une connexion Microsoft que Sahkarmi n'a pas encore. Utilisez Gmail, Yahoo, Zoho ou une autre boîte.",
  },
  he: {
    setPhone: "טלפון",
    setDescPhone: "תוצאות ואישורים בטלפון: Telegram, אימייל או אותה רשת Wi-Fi.",
    phoneIntro: "קבלו תוצאות, דוח בוקר ואישורים גם הרחק מהשולחן. בחרו דרך אחת:",
    phoneTelegram: "Telegram",
    phoneEmail: "אימייל",
    phoneWifi: "אותה רשת Wi-Fi או Tailscale",
    emailIntro:
      "השתמשו בתיבת הדואר שלכם, מכל ספק. Sahkarmi נכנס עם סיסמת אפליקציה וקורא רק את התשובות שלכם למיילים שלו. מייל יכול לקחת בין כמה שניות לדקה.",
    emailProvider: "ספק הדואר",
    emailProviderOther: "אחר (הקלידו שרתים)",
    emailAddress: "כתובת האימייל שלכם",
    emailPassword: "סיסמת אפליקציה",
    emailAppPasswordHow: "צרו סיסמת אפליקציה כאן (אימות דו-שלבי חייב להיות פעיל):",
    emailImap: "שרת נכנס (IMAP)",
    emailSmtp: "שרת יוצא (SMTP)",
    emailPort: "פורט",
    emailConnect: "התחברות",
    emailConnecting: "מתחבר…",
    emailRemove: "ניתוק אימייל",
    emailRemoveConfirm: "לנתק את האימייל? סיסמת האפליקציה השמורה תימחק מהמחשב הזה.",
    emailConnected: "מחובר בתור {address}. נשלח מייל ברוכים הבאים: השיבו עליו עם משימה לעמית.",
    emailNotConnected: "לא מחובר כרגע. Sahkarmi ממשיך לנסות.",
    emailCoworker: "העמית שעונה למיילים שלכם",
    emailCoworkerAuto: "ה-CEO, או העמית הראשון",
    emailSafety:
      "נקראות רק תשובות מהכתובת שלכם למיילים של Sahkarmi; מיילים אחרים לעולם לא נפתחים. אישורים דורשים את הקוד בן 6 הספרות מהמייל. תשלומים והודעות לאחרים מאושרים רק במחשב. סיסמת האפליקציה נשארת נעולה במחשב הזה.",
    emailOutlookNote:
      "Outlook, Hotmail ו-Microsoft 365 כבר לא מאפשרים סיסמאות אפליקציה לזה. הם צריכים כניסת Microsoft שאין עדיין ב-Sahkarmi. השתמשו ב-Gmail, Yahoo, Zoho או תיבה אחרת.",
  },
  it: {
    setPhone: "Telefono",
    setDescPhone: "Risultati e approvazioni sul telefono: Telegram, email o la stessa Wi-Fi.",
    phoneIntro:
      "Ricevi risultati, il resoconto del mattino e le approvazioni lontano dalla scrivania. Scegli un modo:",
    phoneTelegram: "Telegram",
    phoneEmail: "Email",
    phoneWifi: "Stessa Wi-Fi o Tailscale",
    emailIntro:
      "Usa la tua casella, di qualsiasi fornitore. Sahkarmi accede con una password per app e legge solo le tue risposte alle sue email. Un'email può impiegare da pochi secondi a un minuto.",
    emailProvider: "Fornitore di posta",
    emailProviderOther: "Altro (scrivi i server)",
    emailAddress: "Il tuo indirizzo email",
    emailPassword: "Password per app",
    emailAppPasswordHow:
      "Crea una password per app qui (la verifica in 2 passaggi deve essere attiva):",
    emailImap: "Server in arrivo (IMAP)",
    emailSmtp: "Server in uscita (SMTP)",
    emailPort: "Porta",
    emailConnect: "Collega",
    emailConnecting: "Collegamento…",
    emailRemove: "Scollega email",
    emailRemoveConfirm:
      "Scollegare l'email? La password per app salvata viene cancellata da questo computer.",
    emailConnected:
      "Collegato come {address}. È stata inviata un'email di benvenuto: rispondi con un'attività per il tuo collega.",
    emailNotConnected: "Non collegato al momento. Sahkarmi continua a provare.",
    emailCoworker: "Collega che risponde alle tue email",
    emailCoworkerAuto: "Il CEO, o il primo collega",
    emailSafety:
      "Si leggono solo le risposte dal tuo indirizzo alle email di Sahkarmi; nessun'altra email viene aperta. Le approvazioni richiedono il codice a 6 cifre dell'email. Pagamenti e messaggi ad altre persone si approvano solo al computer. La password per app resta chiusa su questo computer.",
    emailOutlookNote:
      "Outlook, Hotmail e Microsoft 365 non accettano più password per app per questo. Serve un accesso Microsoft che Sahkarmi non ha ancora. Usa Gmail, Yahoo, Zoho o un'altra casella.",
  },
  ja: {
    setPhone: "スマホ",
    setDescPhone: "結果と承認をスマホで: Telegram、メール、または同じ Wi-Fi。",
    phoneIntro:
      "席を離れていても、結果・朝のまとめ・承認を受け取れます。方法を 1 つ選んでください:",
    phoneTelegram: "Telegram",
    phoneEmail: "メール",
    phoneWifi: "同じ Wi-Fi または Tailscale",
    emailIntro:
      "どのメール会社でも、ご自身のメールボックスを使えます。Sahkarmi はアプリ パスワードでサインインし、自分が送ったメールへのあなたの返信だけを読みます。メールは数秒から 1 分ほどかかることがあります。",
    emailProvider: "メール会社",
    emailProviderOther: "その他(サーバーを入力)",
    emailAddress: "メールアドレス",
    emailPassword: "アプリ パスワード",
    emailAppPasswordHow: "アプリ パスワードはここで作成します(2 段階認証が必要です):",
    emailImap: "受信サーバー(IMAP)",
    emailSmtp: "送信サーバー(SMTP)",
    emailPort: "ポート",
    emailConnect: "接続",
    emailConnecting: "接続中…",
    emailRemove: "メールの接続を解除",
    emailRemoveConfirm:
      "メールの接続を解除しますか? 保存したアプリ パスワードはこのパソコンから削除されます。",
    emailConnected:
      "{address} として接続しました。ウェルカムメールを送りました: 同僚への仕事を書いて返信してください。",
    emailNotConnected: "今は接続されていません。Sahkarmi が再試行を続けます。",
    emailCoworker: "メールに答える同僚",
    emailCoworkerAuto: "CEO、または最初の同僚",
    emailSafety:
      "読むのは、あなた自身のアドレスから Sahkarmi のメールへの返信だけです。ほかのメールは開きません。承認にはメールの 6 桁のコードが必要です。支払いと他の人へのメッセージはパソコンでしか承認できません。アプリ パスワードはこのパソコンに鍵をかけて保存されます。",
    emailOutlookNote:
      "Outlook、Hotmail、Microsoft 365 はこの用途でアプリ パスワードを使えなくなりました。Sahkarmi にまだない Microsoft のサインインが必要です。Gmail、Yahoo、Zoho などのメールボックスをお使いください。",
  },
  ko: {
    setPhone: "휴대폰",
    setDescPhone: "결과와 승인을 휴대폰으로: Telegram, 이메일 또는 같은 Wi-Fi.",
    phoneIntro: "자리를 비워도 결과, 아침 요약, 승인을 받으세요. 방법을 하나 고르세요:",
    phoneTelegram: "Telegram",
    phoneEmail: "이메일",
    phoneWifi: "같은 Wi-Fi 또는 Tailscale",
    emailIntro:
      "어느 회사든 내 메일함을 그대로 씁니다. Sahkarmi는 앱 비밀번호로 로그인하고 자신이 보낸 메일에 대한 내 답장만 읽습니다. 메일은 몇 초에서 1분쯤 걸릴 수 있습니다.",
    emailProvider: "메일 회사",
    emailProviderOther: "기타 (서버 입력)",
    emailAddress: "이메일 주소",
    emailPassword: "앱 비밀번호",
    emailAppPasswordHow: "앱 비밀번호는 여기서 만드세요 (2단계 인증이 켜져 있어야 합니다):",
    emailImap: "받는 서버 (IMAP)",
    emailSmtp: "보내는 서버 (SMTP)",
    emailPort: "포트",
    emailConnect: "연결",
    emailConnecting: "연결 중…",
    emailRemove: "이메일 연결 해제",
    emailRemoveConfirm: "이메일 연결을 해제할까요? 저장된 앱 비밀번호가 이 컴퓨터에서 삭제됩니다.",
    emailConnected:
      "{address}(으)로 연결됨. 환영 메일을 보냈습니다: 동료에게 줄 작업을 적어 답장하세요.",
    emailNotConnected: "지금은 연결되어 있지 않습니다. Sahkarmi가 계속 시도합니다.",
    emailCoworker: "메일에 답할 동료",
    emailCoworkerAuto: "CEO 또는 첫 번째 동료",
    emailSafety:
      "내 주소에서 Sahkarmi 메일에 보낸 답장만 읽으며, 다른 메일은 절대 열지 않습니다. 승인에는 메일의 6자리 코드가 필요합니다. 결제와 다른 사람에게 보내는 메시지는 컴퓨터에서만 승인할 수 있습니다. 앱 비밀번호는 이 컴퓨터에 잠겨 있습니다.",
    emailOutlookNote:
      "Outlook, Hotmail, Microsoft 365는 이제 이 용도로 앱 비밀번호를 허용하지 않습니다. Sahkarmi에 아직 없는 Microsoft 로그인이 필요합니다. Gmail, Yahoo, Zoho 또는 다른 메일함을 사용하세요.",
  },
  nl: {
    setPhone: "Telefoon",
    setDescPhone: "Resultaten en goedkeuringen op je telefoon: Telegram, e-mail of hetzelfde wifi.",
    phoneIntro:
      "Krijg resultaten, het ochtendoverzicht en goedkeuringen ook als je niet achter je bureau zit. Kies een manier:",
    phoneTelegram: "Telegram",
    phoneEmail: "E-mail",
    phoneWifi: "Hetzelfde wifi of Tailscale",
    emailIntro:
      "Gebruik je eigen mailbox, bij elke aanbieder. Sahkarmi logt in met een app-wachtwoord en leest alleen je antwoorden op zijn eigen mails. Een mail kan een paar seconden tot een minuut duren.",
    emailProvider: "Mailaanbieder",
    emailProviderOther: "Andere (typ de servers)",
    emailAddress: "Je e-mailadres",
    emailPassword: "App-wachtwoord",
    emailAppPasswordHow: "Maak hier een app-wachtwoord (verificatie in 2 stappen moet aan staan):",
    emailImap: "Inkomende server (IMAP)",
    emailSmtp: "Uitgaande server (SMTP)",
    emailPort: "Poort",
    emailConnect: "Verbinden",
    emailConnecting: "Verbinden…",
    emailRemove: "E-mail loskoppelen",
    emailRemoveConfirm:
      "E-mail loskoppelen? Het opgeslagen app-wachtwoord wordt van deze computer gewist.",
    emailConnected:
      "Verbonden als {address}. Er is een welkomstmail gestuurd: beantwoord die met een taak voor je collega.",
    emailNotConnected: "Nu niet verbonden. Sahkarmi blijft het proberen.",
    emailCoworker: "Collega die je mail beantwoordt",
    emailCoworkerAuto: "De CEO, of de eerste collega",
    emailSafety:
      "Alleen antwoorden van je eigen adres op mails van Sahkarmi worden gelezen; andere mail wordt nooit geopend. Goedkeuringen vragen de 6-cijferige code uit de mail. Betalingen en berichten aan anderen keur je alleen op de computer goed. Het app-wachtwoord blijft op deze computer op slot.",
    emailOutlookNote:
      "Outlook, Hotmail en Microsoft 365 staan hiervoor geen app-wachtwoorden meer toe. Ze hebben een Microsoft-aanmelding nodig die Sahkarmi nog niet heeft. Gebruik Gmail, Yahoo, Zoho of een andere mailbox.",
  },
  pl: {
    setPhone: "Telefon",
    setDescPhone: "Wyniki i zgody na telefonie: Telegram, e-mail albo ta sama sieć Wi-Fi.",
    phoneIntro:
      "Otrzymuj wyniki, poranny raport i prośby o zgodę z dala od biurka. Wybierz sposób:",
    phoneTelegram: "Telegram",
    phoneEmail: "E-mail",
    phoneWifi: "Ta sama sieć Wi-Fi lub Tailscale",
    emailIntro:
      "Użyj własnej skrzynki, u dowolnego dostawcy. Sahkarmi loguje się hasłem aplikacji i czyta tylko Twoje odpowiedzi na swoje maile. Poczta może iść od kilku sekund do minuty.",
    emailProvider: "Dostawca poczty",
    emailProviderOther: "Inny (wpisz serwery)",
    emailAddress: "Twój adres e-mail",
    emailPassword: "Hasło aplikacji",
    emailAppPasswordHow: "Utwórz hasło aplikacji tutaj (weryfikacja dwuetapowa musi być włączona):",
    emailImap: "Serwer przychodzący (IMAP)",
    emailSmtp: "Serwer wychodzący (SMTP)",
    emailPort: "Port",
    emailConnect: "Połącz",
    emailConnecting: "Łączenie…",
    emailRemove: "Odłącz e-mail",
    emailRemoveConfirm:
      "Odłączyć e-mail? Zapisane hasło aplikacji zostanie usunięte z tego komputera.",
    emailConnected:
      "Połączono jako {address}. Wysłano mail powitalny: odpowiedz na niego, wpisując zadanie dla współpracownika.",
    emailNotConnected: "Teraz brak połączenia. Sahkarmi wciąż próbuje.",
    emailCoworker: "Współpracownik odpowiadający na Twoje maile",
    emailCoworkerAuto: "CEO albo pierwszy współpracownik",
    emailSafety:
      "Czytane są tylko odpowiedzi z Twojego adresu na maile Sahkarmi; inne maile nigdy nie są otwierane. Zgody wymagają 6-cyfrowego kodu z maila. Płatności i wiadomości do innych można zatwierdzić tylko na komputerze. Hasło aplikacji pozostaje zablokowane na tym komputerze.",
    emailOutlookNote:
      "Outlook, Hotmail i Microsoft 365 nie pozwalają już na hasła aplikacji w tym celu. Wymagają logowania Microsoft, którego Sahkarmi jeszcze nie ma. Użyj Gmaila, Yahoo, Zoho lub innej skrzynki.",
  },
  pt: {
    setPhone: "Telefone",
    setDescPhone: "Resultados e aprovações no telefone: Telegram, e-mail ou a mesma Wi-Fi.",
    phoneIntro:
      "Receba resultados, o resumo da manhã e aprovações longe da mesa. Escolha um jeito:",
    phoneTelegram: "Telegram",
    phoneEmail: "E-mail",
    phoneWifi: "Mesma Wi-Fi ou Tailscale",
    emailIntro:
      "Use sua própria caixa de e-mail, de qualquer provedor. O Sahkarmi entra com uma senha de app e lê só as suas respostas aos e-mails dele. O e-mail pode levar de alguns segundos a um minuto.",
    emailProvider: "Provedor de e-mail",
    emailProviderOther: "Outro (digite os servidores)",
    emailAddress: "Seu endereço de e-mail",
    emailPassword: "Senha de app",
    emailAppPasswordHow:
      "Crie uma senha de app aqui (a verificação em 2 etapas precisa estar ativa):",
    emailImap: "Servidor de entrada (IMAP)",
    emailSmtp: "Servidor de saída (SMTP)",
    emailPort: "Porta",
    emailConnect: "Conectar",
    emailConnecting: "Conectando…",
    emailRemove: "Desconectar e-mail",
    emailRemoveConfirm: "Desconectar o e-mail? A senha de app salva é apagada deste computador.",
    emailConnected:
      "Conectado como {address}. Um e-mail de boas-vindas foi enviado: responda com uma tarefa para seu colega.",
    emailNotConnected: "Sem conexão agora. O Sahkarmi continua tentando.",
    emailCoworker: "Colega que responde seus e-mails",
    emailCoworkerAuto: "O CEO, ou o primeiro colega",
    emailSafety:
      "Só são lidas respostas do seu próprio endereço a e-mails do Sahkarmi; nenhum outro e-mail é aberto. Aprovações pedem o código de 6 dígitos do e-mail. Pagamentos e mensagens a outras pessoas só podem ser aprovados no computador. A senha de app fica trancada neste computador.",
    emailOutlookNote:
      "Outlook, Hotmail e Microsoft 365 não aceitam mais senhas de app para isso. Eles exigem um login da Microsoft que o Sahkarmi ainda não tem. Use Gmail, Yahoo, Zoho ou outra caixa.",
  },
  ru: {
    setPhone: "Телефон",
    setDescPhone: "Результаты и подтверждения на телефоне: Telegram, почта или та же Wi-Fi.",
    phoneIntro:
      "Получайте результаты, утреннюю сводку и запросы на подтверждение вдали от стола. Выберите способ:",
    phoneTelegram: "Telegram",
    phoneEmail: "Почта",
    phoneWifi: "Та же Wi-Fi или Tailscale",
    emailIntro:
      "Используйте свой ящик у любого провайдера. Sahkarmi входит с паролем приложения и читает только ваши ответы на свои письма. Письмо может идти от нескольких секунд до минуты.",
    emailProvider: "Почтовый сервис",
    emailProviderOther: "Другой (введите серверы)",
    emailAddress: "Ваш адрес почты",
    emailPassword: "Пароль приложения",
    emailAppPasswordHow: "Создайте пароль приложения здесь (нужна двухэтапная проверка):",
    emailImap: "Сервер входящей почты (IMAP)",
    emailSmtp: "Сервер исходящей почты (SMTP)",
    emailPort: "Порт",
    emailConnect: "Подключить",
    emailConnecting: "Подключаем…",
    emailRemove: "Отключить почту",
    emailRemoveConfirm:
      "Отключить почту? Сохранённый пароль приложения будет удалён с этого компьютера.",
    emailConnected:
      "Подключено как {address}. Отправлено приветственное письмо: ответьте на него, написав задачу для коллеги.",
    emailNotConnected: "Сейчас нет подключения. Sahkarmi продолжает пытаться.",
    emailCoworker: "Коллега, который отвечает на ваши письма",
    emailCoworkerAuto: "CEO или первый коллега",
    emailSafety:
      "Читаются только ответы с вашего адреса на письма Sahkarmi; другие письма никогда не открываются. Для подтверждения нужен 6-значный код из письма. Платежи и сообщения другим людям подтверждаются только на компьютере. Пароль приложения хранится под замком на этом компьютере.",
    emailOutlookNote:
      "Outlook, Hotmail и Microsoft 365 больше не принимают для этого пароли приложений. Им нужен вход Microsoft, которого в Sahkarmi пока нет. Используйте Gmail, Yahoo, Zoho, Яндекс, Mail.ru или другой ящик.",
  },
  tr: {
    setPhone: "Telefon",
    setDescPhone: "Sonuçlar ve onaylar telefonunuzda: Telegram, e-posta veya aynı Wi-Fi.",
    phoneIntro:
      "Masanızdan uzaktayken de sonuçları, sabah özetini ve onayları alın. Bir yol seçin:",
    phoneTelegram: "Telegram",
    phoneEmail: "E-posta",
    phoneWifi: "Aynı Wi-Fi veya Tailscale",
    emailIntro:
      "Herhangi bir sağlayıcıdaki kendi posta kutunuzu kullanın. Sahkarmi uygulama şifresiyle giriş yapar ve yalnızca kendi e-postalarına verdiğiniz yanıtları okur. E-posta birkaç saniye ile bir dakika arasında gelebilir.",
    emailProvider: "E-posta sağlayıcısı",
    emailProviderOther: "Diğer (sunucuları yazın)",
    emailAddress: "E-posta adresiniz",
    emailPassword: "Uygulama şifresi",
    emailAppPasswordHow: "Uygulama şifresini burada oluşturun (2 adımlı doğrulama açık olmalı):",
    emailImap: "Gelen sunucusu (IMAP)",
    emailSmtp: "Giden sunucusu (SMTP)",
    emailPort: "Port",
    emailConnect: "Bağlan",
    emailConnecting: "Bağlanıyor…",
    emailRemove: "E-postayı ayır",
    emailRemoveConfirm: "E-posta ayrılsın mı? Kayıtlı uygulama şifresi bu bilgisayardan silinir.",
    emailConnected:
      "{address} olarak bağlandı. Bir hoş geldin e-postası gönderildi: iş arkadaşınız için bir görev yazarak yanıtlayın.",
    emailNotConnected: "Şu an bağlı değil. Sahkarmi denemeye devam ediyor.",
    emailCoworker: "E-postalarınızı yanıtlayan iş arkadaşı",
    emailCoworkerAuto: "CEO veya ilk iş arkadaşı",
    emailSafety:
      "Yalnızca kendi adresinizden Sahkarmi e-postalarına verilen yanıtlar okunur; diğer e-postalar asla açılmaz. Onaylar için e-postadaki 6 haneli kod gerekir. Ödemeler ve başkalarına mesajlar yalnızca bilgisayarda onaylanabilir. Uygulama şifresi bu bilgisayarda kilitli kalır.",
    emailOutlookNote:
      "Outlook, Hotmail ve Microsoft 365 artık bunun için uygulama şifresine izin vermiyor. Sahkarmi'de henüz olmayan bir Microsoft girişi gerekiyor. Gmail, Yahoo, Zoho veya başka bir posta kutusu kullanın.",
  },
  zh: {
    setPhone: "手机",
    setDescPhone: "在手机上收结果和审批:Telegram、邮件或同一 Wi-Fi。",
    phoneIntro: "不在电脑前也能收到结果、早报和审批。选一种方式:",
    phoneTelegram: "Telegram",
    phoneEmail: "邮件",
    phoneWifi: "同一 Wi-Fi 或 Tailscale",
    emailIntro:
      "用你自己的邮箱,任何服务商都行。Sahkarmi 用应用专用密码登录,只读取你对它所发邮件的回复。邮件可能需要几秒到一分钟。",
    emailProvider: "邮件服务商",
    emailProviderOther: "其他(填写服务器)",
    emailAddress: "你的邮箱地址",
    emailPassword: "应用专用密码",
    emailAppPasswordHow: "在这里创建应用专用密码(需开启两步验证):",
    emailImap: "收信服务器(IMAP)",
    emailSmtp: "发信服务器(SMTP)",
    emailPort: "端口",
    emailConnect: "连接",
    emailConnecting: "正在连接…",
    emailRemove: "断开邮件",
    emailRemoveConfirm: "断开邮件?保存的应用专用密码将从这台电脑删除。",
    emailConnected: "已用 {address} 连接。已发送一封欢迎邮件:回复它并写下给同事的任务。",
    emailNotConnected: "现在未连接。Sahkarmi 会继续尝试。",
    emailCoworker: "回复你邮件的同事",
    emailCoworkerAuto: "CEO,或第一位同事",
    emailSafety:
      "只读取从你自己的地址回复 Sahkarmi 邮件的内容;其他邮件从不打开。审批需要邮件里的 6 位验证码。付款和发给他人的消息只能在电脑上批准。应用专用密码锁在这台电脑上。",
    emailOutlookNote:
      "Outlook、Hotmail 和 Microsoft 365 已不再允许为此使用应用专用密码。它们需要 Sahkarmi 目前还没有的 Microsoft 登录。请使用 Gmail、Yahoo、Zoho 或其他邮箱。",
  },
};
