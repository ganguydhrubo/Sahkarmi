/**
 * phoneEmailWorld: the 14 world languages for i18n-phone-email.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { PhoneEmailDictionary } from "./i18n-phone-email";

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
      "استخدم صندوق بريدك الخاص من أي مزوّد. يسجّل Sahkarmi الدخول بكلمة مرور تطبيق. قد يستغرق البريد من ثوانٍ إلى دقيقة.",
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
    emailReaders: "من يمكنه استخدام هذا الصندوق",
    emailReadersNone: "لا أحد",
    emailReadersAll: "كل الزملاء",
    emailReadersNote:
      "يمكنهم البحث في البريد وقراءته وترتيبه وكتابة المسودات. قبل إرسال أي شيء ترى الرسالة كاملة وتوافق.",
    emailSafety:
      "لا تُقرأ إلا الردود من عنوانك على رسائل Sahkarmi؛ ولا يُفتح أي بريد آخر إلا إذا سمحت بذلك أعلاه أو كان أحد مسارات عملك يبدأ من بريد. تحتاج الموافقات إلى الرمز المكوّن من 6 أرقام. لا يمكن الموافقة على المدفوعات والرسائل إلى الآخرين إلا من الكمبيوتر. تبقى كلمة مرور التطبيق مقفلة على هذا الكمبيوتر.",
    emailOutlookNote:
      "لم تعد Outlook وHotmail وMicrosoft 365 تقبل كلمات مرور التطبيقات لهذا. تحتاج إلى تسجيل دخول Microsoft غير متوفر في Sahkarmi بعد. استخدم Gmail أو Yahoo أو Zoho أو بريدًا آخر.",
    emGuideShow: "أرني كيف أحصل على كلمة مرور التطبيق، خطوة بخطوة ({count} خطوات، نحو دقيقتين)",
    emGuideWhy:
      "كلمة مرور التطبيق كلمة مرور منفصلة من 16 حرفًا يصنعها مزود بريدك لـ Sahkarmi فقط. كلمة مرورك الحقيقية لا تُكتب هنا أبدًا، ويمكنك حذف كلمة مرور التطبيق في أي وقت.",
    emGuideOpen: "افتح صفحة كلمات مرور التطبيقات في {name}",
    emGuideGmail1Title: "افتح حساب Google ثم Security",
    emGuideGmail1Text:
      "اذهب إلى myaccount.google.com، اختر Security على اليسار وابحث عن “How you sign in to Google”.",
    emGuideGmail2Title: "فعّل 2-Step Verification",
    emGuideGmail2Text:
      "إن كانت Off فاضغطها واتبع خطوات Google بهاتفك. كلمات مرور التطبيقات تظهر فقط بعد تفعيلها. مفعّلة أصلًا؟ تخطَّ.",
    emGuideGmail3Title: "افتح App passwords وسمِّها Sahkarmi",
    emGuideGmail3Text:
      "اضغط الزر أعلاه (أو اكتب “App passwords” في مربع البحث أعلى صفحة حساب Google). اكتب الاسم Sahkarmi واضغط Create.",
    emGuideGmail4Title: "انسخ الأحرف الـ16",
    emGuideGmail4Text:
      "تعرض Google كلمة المرور مرة واحدة، في أربع مجموعات من أربعة أحرف. انسخها الآن؛ المسافات لا تهم.",
    emGuideGmail5Title: "الصقها في Sahkarmi واضغط Connect",
    emGuideGmail5Text:
      "عد إلى هنا، الصق الأحرف الـ16 في مربع App password أدناه واضغط Connect. يسجّل Sahkarmi الدخول ويرسل لك بريد ترحيب.",
    emGuideYahoo1Title: "افتح Account security",
    emGuideYahoo1Text:
      "اذهب إلى login.yahoo.com، افتح Account info ثم Account security. فعّل التحقق بخطوتين إن كان متوقفًا.",
    emGuideYahoo2Title: "أنشئ كلمة مرور تطبيق باسم Sahkarmi",
    emGuideYahoo2Text:
      "اضغط “Generate and manage app passwords”، اكتب Sahkarmi واضغط Generate password.",
    emGuideYahoo3Title: "انسخ كلمة المرور",
    emGuideYahoo3Text: "تعرضها Yahoo مرة واحدة. انسخها الآن.",
    emGuideYahoo4Title: "الصقها في Sahkarmi واضغط Connect",
    emGuideYahoo4Text: "الصقها في مربع App password أدناه واضغط Connect.",
    emGuideOther1Title: "افتح إعدادات الأمان لدى مزود بريدك",
    emGuideOther1Text:
      "سجّل الدخول في موقع المزود، افتح صفحة الحساب أو الأمان وفعّل التحقق بخطوتين إن كان متوقفًا.",
    emGuideOther2Title: "أنشئ كلمة مرور تطبيق باسم Sahkarmi",
    emGuideOther2Text:
      "ابحث عن “App passwords” (أحيانًا “Passwords for apps” أو “Third-party app access”). أنشئ واحدة لـ Sahkarmi وانسخها.",
    emGuideOther3Title: "الصقها في Sahkarmi واضغط Connect",
    emGuideOther3Text:
      "الصقها في مربع App password أدناه واضغط Connect. إن لم يوفر مزودك كلمات مرور تطبيقات فلا يمكن استخدامه هنا بعد.",
    emGuideDone:
      "عالق؟ اضغط الزر أعلاه: يفتح الصفحة الصحيحة. كلمة مرور التطبيق لـ Sahkarmi فقط؛ كلمة مرور بريدك تبقى لك.",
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
      "Nutze dein eigenes Postfach, bei jedem Anbieter. Sahkarmi meldet sich mit einem App-Passwort an. Mails brauchen ein paar Sekunden bis eine Minute.",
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
    emailReaders: "Wer dieses Postfach benutzen darf",
    emailReadersNone: "Niemand",
    emailReadersAll: "Alle Kollegen",
    emailReadersNote:
      "Sie können Mails suchen, lesen, sortieren und Entwürfe schreiben. Bevor etwas gesendet wird, siehst du die ganze Mail und sagst Ja.",
    emailSafety:
      "Gelesen werden nur Antworten von deiner eigenen Adresse auf Mails von Sahkarmi; andere Mails werden nur geöffnet, wenn du es oben erlaubst oder ein Workflow von dir mit einer E-Mail startet. Freigaben brauchen den 6-stelligen Code aus der Mail. Zahlungen und Nachrichten an andere lassen sich nur am Computer freigeben. Das App-Passwort bleibt auf diesem Computer verschlossen.",
    emailOutlookNote:
      "Outlook, Hotmail und Microsoft 365 erlauben dafür keine App-Passwörter mehr. Du brauchst eine Microsoft-Anmeldung, die Sahkarmi noch nicht hat. Nutze bitte Gmail, Yahoo, Zoho oder ein anderes Postfach.",
    emGuideShow:
      "Zeig mir Schritt für Schritt, wie ich das App-Passwort bekomme ({count} Schritte, etwa 2 Minuten)",
    emGuideWhy:
      "Ein App-Passwort ist ein eigenes 16-stelliges Passwort, das dein Mailanbieter nur für Sahkarmi erzeugt. Dein echtes Passwort wird hier nie eingegeben, und das App-Passwort kannst du jederzeit löschen.",
    emGuideOpen: "App-Passwort-Seite von {name} öffnen",
    emGuideGmail1Title: "Google-Konto öffnen, dann Security",
    emGuideGmail1Text:
      "Gehe zu myaccount.google.com, wähle links Security und finde „How you sign in to Google“.",
    emGuideGmail2Title: "2-Step Verification einschalten",
    emGuideGmail2Text:
      "Steht dort Off, drücke darauf und folge Googles Schritten mit deinem Handy. App-Passwörter erscheinen erst, wenn das an ist. Schon an? Weiter.",
    emGuideGmail3Title: "App passwords öffnen und Sahkarmi nennen",
    emGuideGmail3Text:
      "Drücke den Knopf oben (oder tippe „App passwords“ ins Suchfeld oben auf der Google-Konto-Seite). Gib den Namen Sahkarmi ein und drücke Create.",
    emGuideGmail4Title: "Die 16 Zeichen kopieren",
    emGuideGmail4Text:
      "Google zeigt das Passwort einmal, in vier Vierergruppen. Kopiere es jetzt; die Leerzeichen sind egal.",
    emGuideGmail5Title: "In Sahkarmi einfügen und Connect drücken",
    emGuideGmail5Text:
      "Komm hierher zurück, füge die 16 Zeichen unten ins Feld App password ein und drücke Connect. Sahkarmi meldet sich an und schickt dir eine Begrüßungsmail.",
    emGuideYahoo1Title: "Account security öffnen",
    emGuideYahoo1Text:
      "Gehe zu login.yahoo.com, öffne Account info, dann Account security. Schalte die Zwei-Schritt-Bestätigung ein, falls sie aus ist.",
    emGuideYahoo2Title: "Ein App-Passwort namens Sahkarmi erzeugen",
    emGuideYahoo2Text:
      "Drücke „Generate and manage app passwords“, tippe Sahkarmi und drücke Generate password.",
    emGuideYahoo3Title: "Das Passwort kopieren",
    emGuideYahoo3Text: "Yahoo zeigt es einmal. Kopiere es jetzt.",
    emGuideYahoo4Title: "In Sahkarmi einfügen und Connect drücken",
    emGuideYahoo4Text: "Füge es unten ins Feld App password ein und drücke Connect.",
    emGuideOther1Title: "Die Sicherheitseinstellungen deines Mailanbieters öffnen",
    emGuideOther1Text:
      "Melde dich auf der Website des Anbieters an, öffne die Konto- oder Sicherheitsseite und schalte die Zwei-Schritt-Bestätigung ein, falls sie aus ist.",
    emGuideOther2Title: "Ein App-Passwort namens Sahkarmi anlegen",
    emGuideOther2Text:
      "Suche „App passwords“ (manchmal „Passwords for apps“ oder „Third-party app access“). Lege eins für Sahkarmi an und kopiere es.",
    emGuideOther3Title: "In Sahkarmi einfügen und Connect drücken",
    emGuideOther3Text:
      "Füge es unten ins Feld App password ein und drücke Connect. Hat dein Anbieter keine App-Passwörter, geht er hier noch nicht.",
    emGuideDone:
      "Hängst du fest? Drücke den Knopf oben: Er öffnet genau die richtige Seite. Das App-Passwort ist nur für Sahkarmi; dein Mail-Passwort bleibt deins.",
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
      "Usa tu propio buzón, de cualquier proveedor. Sahkarmi entra con una contraseña de aplicación. El correo puede tardar de unos segundos a un minuto.",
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
    emailReaders: "Quién puede usar este buzón",
    emailReadersNone: "Nadie",
    emailReadersAll: "Todos los compañeros",
    emailReadersNote:
      "Pueden buscar, leer y ordenar correos y escribir borradores. Antes de enviar algo, ves el correo entero y dices que sí.",
    emailSafety:
      "Solo se leen las respuestas desde tu propia dirección a correos de Sahkarmi; otros correos solo se abren si lo permites arriba o si un flujo tuyo empieza con un correo. Las aprobaciones necesitan el código de 6 cifras del correo. Los pagos y mensajes a otras personas solo se aprueban en el equipo. La contraseña de aplicación queda bloqueada en este equipo.",
    emailOutlookNote:
      "Outlook, Hotmail y Microsoft 365 ya no permiten contraseñas de aplicación para esto. Necesitan un inicio de sesión de Microsoft que Sahkarmi aún no tiene. Usa Gmail, Yahoo, Zoho u otro buzón.",
    emGuideShow:
      "Muéstrame cómo conseguir la contraseña de aplicación, paso a paso ({count} pasos, unos 2 minutos)",
    emGuideWhy:
      "Una contraseña de aplicación es una contraseña aparte de 16 letras que tu proveedor de correo crea solo para Sahkarmi. Tu contraseña real nunca se escribe aquí, y puedes borrar la de aplicación cuando quieras.",
    emGuideOpen: "Abrir la página de contraseñas de aplicación de {name}",
    emGuideGmail1Title: "Abre tu cuenta de Google y luego Security",
    emGuideGmail1Text:
      "Ve a myaccount.google.com, elige Security a la izquierda y busca “How you sign in to Google”.",
    emGuideGmail2Title: "Activa 2-Step Verification",
    emGuideGmail2Text:
      "Si dice Off, púlsalo y sigue los pasos de Google con tu teléfono. Las contraseñas de aplicación solo aparecen con esto activado. ¿Ya está activado? Salta al siguiente.",
    emGuideGmail3Title: "Abre App passwords y ponle el nombre Sahkarmi",
    emGuideGmail3Text:
      "Pulsa el botón de arriba (o escribe “App passwords” en el buscador de la parte superior de la cuenta de Google). Escribe el nombre Sahkarmi y pulsa Create.",
    emGuideGmail4Title: "Copia las 16 letras",
    emGuideGmail4Text:
      "Google muestra la contraseña una sola vez, en cuatro grupos de cuatro letras. Cópiala ahora; los espacios no importan.",
    emGuideGmail5Title: "Pégala en Sahkarmi y pulsa Connect",
    emGuideGmail5Text:
      "Vuelve aquí, pega las 16 letras en la casilla App password de abajo y pulsa Connect. Sahkarmi inicia sesión y te envía un correo de bienvenida.",
    emGuideYahoo1Title: "Abre Account security",
    emGuideYahoo1Text:
      "Ve a login.yahoo.com, abre Account info y luego Account security. Activa la verificación en dos pasos si está apagada.",
    emGuideYahoo2Title: "Genera una contraseña de aplicación llamada Sahkarmi",
    emGuideYahoo2Text:
      "Pulsa “Generate and manage app passwords”, escribe Sahkarmi y pulsa Generate password.",
    emGuideYahoo3Title: "Copia la contraseña",
    emGuideYahoo3Text: "Yahoo la muestra una sola vez. Cópiala ahora.",
    emGuideYahoo4Title: "Pégala en Sahkarmi y pulsa Connect",
    emGuideYahoo4Text: "Pégala en la casilla App password de abajo y pulsa Connect.",
    emGuideOther1Title: "Abre los ajustes de seguridad de tu proveedor de correo",
    emGuideOther1Text:
      "Inicia sesión en la web del proveedor, abre la página de cuenta o seguridad y activa la verificación en dos pasos si está apagada.",
    emGuideOther2Title: "Crea una contraseña de aplicación llamada Sahkarmi",
    emGuideOther2Text:
      "Busca “App passwords” (a veces “Passwords for apps” o “Third-party app access”). Crea una para Sahkarmi y cópiala.",
    emGuideOther3Title: "Pégala en Sahkarmi y pulsa Connect",
    emGuideOther3Text:
      "Pégala en la casilla App password de abajo y pulsa Connect. Si tu proveedor no tiene contraseñas de aplicación, aún no se puede usar aquí.",
    emGuideDone:
      "¿Atascado? Pulsa el botón de arriba: abre la página exacta. La contraseña de aplicación es solo para Sahkarmi; la de tu correo sigue siendo tuya.",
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
      "Utilisez votre propre boîte, chez n'importe quel fournisseur. Sahkarmi se connecte avec un mot de passe d'application. Un e-mail peut mettre de quelques secondes à une minute.",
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
    emailReaders: "Qui peut utiliser cette boîte",
    emailReadersNone: "Personne",
    emailReadersAll: "Tous les collègues",
    emailReadersNote:
      "Ils peuvent chercher, lire et trier les e-mails et écrire des brouillons. Avant tout envoi, vous voyez l'e-mail entier et vous dites oui.",
    emailSafety:
      "Seules les réponses de votre propre adresse aux e-mails de Sahkarmi sont lues ; les autres e-mails ne sont ouverts que si vous l'autorisez ci-dessus ou si l'un de vos workflows démarre par un e-mail. Les validations demandent le code à 6 chiffres de l'e-mail. Les paiements et messages à d'autres personnes ne se valident que sur l'ordinateur. Le mot de passe d'application reste verrouillé sur cet ordinateur.",
    emailOutlookNote:
      "Outlook, Hotmail et Microsoft 365 n'acceptent plus les mots de passe d'application pour cela. Il leur faut une connexion Microsoft que Sahkarmi n'a pas encore. Utilisez Gmail, Yahoo, Zoho ou une autre boîte.",
    emGuideShow:
      "Montrez-moi comment obtenir le mot de passe d’application, pas à pas ({count} étapes, environ 2 minutes)",
    emGuideWhy:
      "Un mot de passe d’application est un mot de passe séparé de 16 lettres que votre fournisseur de mail crée uniquement pour Sahkarmi. Votre vrai mot de passe n’est jamais saisi ici, et vous pouvez supprimer celui d’application à tout moment.",
    emGuideOpen: "Ouvrir la page des mots de passe d’application de {name}",
    emGuideGmail1Title: "Ouvrez votre compte Google, puis Security",
    emGuideGmail1Text:
      "Allez sur myaccount.google.com, choisissez Security à gauche et trouvez « How you sign in to Google ».",
    emGuideGmail2Title: "Activez 2-Step Verification",
    emGuideGmail2Text:
      "Si c’est Off, appuyez dessus et suivez les étapes de Google avec votre téléphone. Les mots de passe d’application n’apparaissent qu’une fois ceci activé. Déjà activé ? Passez à la suite.",
    emGuideGmail3Title: "Ouvrez App passwords et nommez-le Sahkarmi",
    emGuideGmail3Text:
      "Appuyez sur le bouton ci-dessus (ou tapez « App passwords » dans la recherche en haut de la page du compte Google). Tapez le nom Sahkarmi et appuyez sur Create.",
    emGuideGmail4Title: "Copiez les 16 lettres",
    emGuideGmail4Text:
      "Google affiche le mot de passe une seule fois, en quatre groupes de quatre lettres. Copiez-le maintenant ; les espaces n’ont pas d’importance.",
    emGuideGmail5Title: "Collez-le dans Sahkarmi et appuyez sur Connect",
    emGuideGmail5Text:
      "Revenez ici, collez les 16 lettres dans la case App password ci-dessous et appuyez sur Connect. Sahkarmi se connecte et vous envoie un mail de bienvenue.",
    emGuideYahoo1Title: "Ouvrez Account security",
    emGuideYahoo1Text:
      "Allez sur login.yahoo.com, ouvrez Account info, puis Account security. Activez la validation en deux étapes si elle est désactivée.",
    emGuideYahoo2Title: "Générez un mot de passe d’application nommé Sahkarmi",
    emGuideYahoo2Text:
      "Appuyez sur « Generate and manage app passwords », tapez Sahkarmi et appuyez sur Generate password.",
    emGuideYahoo3Title: "Copiez le mot de passe",
    emGuideYahoo3Text: "Yahoo ne l’affiche qu’une fois. Copiez-le maintenant.",
    emGuideYahoo4Title: "Collez-le dans Sahkarmi et appuyez sur Connect",
    emGuideYahoo4Text: "Collez-le dans la case App password ci-dessous et appuyez sur Connect.",
    emGuideOther1Title: "Ouvrez les réglages de sécurité de votre fournisseur de mail",
    emGuideOther1Text:
      "Connectez-vous sur le site du fournisseur, ouvrez la page compte ou sécurité et activez la validation en deux étapes si elle est désactivée.",
    emGuideOther2Title: "Créez un mot de passe d’application nommé Sahkarmi",
    emGuideOther2Text:
      "Cherchez « App passwords » (parfois « Passwords for apps » ou « Third-party app access »). Créez-en un pour Sahkarmi et copiez-le.",
    emGuideOther3Title: "Collez-le dans Sahkarmi et appuyez sur Connect",
    emGuideOther3Text:
      "Collez-le dans la case App password ci-dessous et appuyez sur Connect. Si votre fournisseur n’a pas de mots de passe d’application, il ne peut pas encore être utilisé ici.",
    emGuideDone:
      "Bloqué ? Appuyez sur le bouton ci-dessus : il ouvre la bonne page. Le mot de passe d’application est réservé à Sahkarmi ; votre mot de passe mail reste le vôtre.",
  },
  he: {
    setPhone: "טלפון",
    setDescPhone: "תוצאות ואישורים בטלפון: Telegram, אימייל או אותה רשת Wi-Fi.",
    phoneIntro: "קבלו תוצאות, דוח בוקר ואישורים גם הרחק מהשולחן. בחרו דרך אחת:",
    phoneTelegram: "Telegram",
    phoneEmail: "אימייל",
    phoneWifi: "אותה רשת Wi-Fi או Tailscale",
    emailIntro:
      "השתמשו בתיבת הדואר שלכם, מכל ספק. Sahkarmi נכנס עם סיסמת אפליקציה. מייל יכול לקחת בין כמה שניות לדקה.",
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
    emailReaders: "מי יכול להשתמש בתיבה הזו",
    emailReadersNone: "אף אחד",
    emailReadersAll: "כל העמיתים",
    emailReadersNote:
      "הם יכולים לחפש, לקרוא ולמיין מיילים ולכתוב טיוטות. לפני כל שליחה תראו את המייל המלא ותאשרו.",
    emailSafety:
      "נקראות רק תשובות מהכתובת שלכם למיילים של Sahkarmi; מיילים אחרים נפתחים רק אם אישרתם למעלה, או אם תהליך שלכם מתחיל ממייל. אישורים דורשים את הקוד בן 6 הספרות מהמייל. תשלומים והודעות לאחרים מאושרים רק במחשב. סיסמת האפליקציה נשארת נעולה במחשב הזה.",
    emailOutlookNote:
      "Outlook, Hotmail ו-Microsoft 365 כבר לא מאפשרים סיסמאות אפליקציה לזה. הם צריכים כניסת Microsoft שאין עדיין ב-Sahkarmi. השתמשו ב-Gmail, Yahoo, Zoho או תיבה אחרת.",
    emGuideShow: "הראו לי איך להשיג את סיסמת האפליקציה, שלב אחר שלב ({count} שלבים, כ-2 דקות)",
    emGuideWhy:
      "סיסמת אפליקציה היא סיסמה נפרדת של 16 אותיות שספק המייל שלכם יוצר רק עבור Sahkarmi. הסיסמה האמיתית שלכם לעולם לא מוקלדת כאן, ואפשר למחוק את סיסמת האפליקציה בכל עת.",
    emGuideOpen: "פתיחת דף סיסמאות האפליקציה של {name}",
    emGuideGmail1Title: "פתחו את חשבון Google ואז Security",
    emGuideGmail1Text:
      "עברו אל myaccount.google.com, בחרו Security משמאל ומצאו “How you sign in to Google”.",
    emGuideGmail2Title: "הפעילו 2-Step Verification",
    emGuideGmail2Text:
      "אם כתוב Off, לחצו ועקבו אחרי השלבים של Google עם הטלפון. סיסמאות אפליקציה מופיעות רק כשזה פעיל. כבר פעיל? דלגו הלאה.",
    emGuideGmail3Title: "פתחו App passwords וקראו לה Sahkarmi",
    emGuideGmail3Text:
      "לחצו על הכפתור למעלה (או הקלידו “App passwords” בתיבת החיפוש בראש דף חשבון Google). הקלידו את השם Sahkarmi ולחצו Create.",
    emGuideGmail4Title: "העתיקו את 16 האותיות",
    emGuideGmail4Text:
      "Google מציגה את הסיסמה פעם אחת, בארבע קבוצות של ארבע אותיות. העתיקו עכשיו; הרווחים לא משנים.",
    emGuideGmail5Title: "הדביקו ב-Sahkarmi ולחצו Connect",
    emGuideGmail5Text:
      "חזרו לכאן, הדביקו את 16 האותיות בתיבה App password למטה ולחצו Connect. Sahkarmi מתחבר ושולח לכם מייל ברוכים הבאים.",
    emGuideYahoo1Title: "פתחו Account security",
    emGuideYahoo1Text:
      "עברו אל login.yahoo.com, פתחו Account info ואז Account security. הפעילו אימות דו-שלבי אם הוא כבוי.",
    emGuideYahoo2Title: "צרו סיסמת אפליקציה בשם Sahkarmi",
    emGuideYahoo2Text:
      "לחצו “Generate and manage app passwords”, הקלידו Sahkarmi ולחצו Generate password.",
    emGuideYahoo3Title: "העתיקו את הסיסמה",
    emGuideYahoo3Text: "Yahoo מציגה אותה פעם אחת. העתיקו עכשיו.",
    emGuideYahoo4Title: "הדביקו ב-Sahkarmi ולחצו Connect",
    emGuideYahoo4Text: "הדביקו בתיבה App password למטה ולחצו Connect.",
    emGuideOther1Title: "פתחו את הגדרות האבטחה של ספק המייל",
    emGuideOther1Text:
      "היכנסו לאתר הספק, פתחו את דף החשבון או האבטחה והפעילו אימות דו-שלבי אם הוא כבוי.",
    emGuideOther2Title: "צרו סיסמת אפליקציה בשם Sahkarmi",
    emGuideOther2Text:
      "חפשו “App passwords” (לפעמים “Passwords for apps” או “Third-party app access”). צרו אחת עבור Sahkarmi והעתיקו.",
    emGuideOther3Title: "הדביקו ב-Sahkarmi ולחצו Connect",
    emGuideOther3Text:
      "הדביקו בתיבה App password למטה ולחצו Connect. אם לספק אין סיסמאות אפליקציה, עדיין אי אפשר להשתמש בו כאן.",
    emGuideDone:
      "נתקעתם? לחצו על הכפתור למעלה: הוא פותח בדיוק את הדף הנכון. סיסמת האפליקציה היא רק ל-Sahkarmi; סיסמת המייל נשארת שלכם.",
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
      "Usa la tua casella, di qualsiasi fornitore. Sahkarmi accede con una password per app. Un'email può impiegare da pochi secondi a un minuto.",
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
    emailReaders: "Chi può usare questa casella",
    emailReadersNone: "Nessuno",
    emailReadersAll: "Tutti i colleghi",
    emailReadersNote:
      "Possono cercare, leggere e ordinare le email e scrivere bozze. Prima di ogni invio vedi l'email intera e dici sì.",
    emailSafety:
      "Si leggono solo le risposte dal tuo indirizzo alle email di Sahkarmi; le altre email vengono aperte solo se lo permetti qui sopra o se un tuo flusso parte da un'email. Le approvazioni richiedono il codice a 6 cifre dell'email. Pagamenti e messaggi ad altre persone si approvano solo al computer. La password per app resta chiusa su questo computer.",
    emailOutlookNote:
      "Outlook, Hotmail e Microsoft 365 non accettano più password per app per questo. Serve un accesso Microsoft che Sahkarmi non ha ancora. Usa Gmail, Yahoo, Zoho o un'altra casella.",
    emGuideShow:
      "Mostrami come ottenere la password per le app, passo dopo passo ({count} passi, circa 2 minuti)",
    emGuideWhy:
      "Una password per le app è una password separata di 16 lettere che il tuo provider di posta crea solo per Sahkarmi. La tua password vera non viene mai scritta qui, e puoi cancellare quella per le app quando vuoi.",
    emGuideOpen: "Apri la pagina delle password per le app di {name}",
    emGuideGmail1Title: "Apri il tuo Account Google, poi Security",
    emGuideGmail1Text:
      "Vai su myaccount.google.com, scegli Security a sinistra e trova “How you sign in to Google”.",
    emGuideGmail2Title: "Attiva 2-Step Verification",
    emGuideGmail2Text:
      "Se dice Off, premilo e segui i passi di Google con il telefono. Le password per le app compaiono solo con questo attivo. Già attivo? Vai avanti.",
    emGuideGmail3Title: "Apri App passwords e chiamala Sahkarmi",
    emGuideGmail3Text:
      "Premi il pulsante qui sopra (o scrivi “App passwords” nella ricerca in alto nella pagina dell’Account Google). Scrivi il nome Sahkarmi e premi Create.",
    emGuideGmail4Title: "Copia le 16 lettere",
    emGuideGmail4Text:
      "Google mostra la password una sola volta, in quattro gruppi di quattro lettere. Copiala adesso; gli spazi non contano.",
    emGuideGmail5Title: "Incollala in Sahkarmi e premi Connect",
    emGuideGmail5Text:
      "Torna qui, incolla le 16 lettere nella casella App password qui sotto e premi Connect. Sahkarmi accede e ti manda una mail di benvenuto.",
    emGuideYahoo1Title: "Apri Account security",
    emGuideYahoo1Text:
      "Vai su login.yahoo.com, apri Account info, poi Account security. Attiva la verifica in due passaggi se è spenta.",
    emGuideYahoo2Title: "Genera una password per le app chiamata Sahkarmi",
    emGuideYahoo2Text:
      "Premi “Generate and manage app passwords”, scrivi Sahkarmi e premi Generate password.",
    emGuideYahoo3Title: "Copia la password",
    emGuideYahoo3Text: "Yahoo la mostra una sola volta. Copiala adesso.",
    emGuideYahoo4Title: "Incollala in Sahkarmi e premi Connect",
    emGuideYahoo4Text: "Incollala nella casella App password qui sotto e premi Connect.",
    emGuideOther1Title: "Apri le impostazioni di sicurezza del tuo provider di posta",
    emGuideOther1Text:
      "Accedi al sito del provider, apri la pagina account o sicurezza e attiva la verifica in due passaggi se è spenta.",
    emGuideOther2Title: "Crea una password per le app chiamata Sahkarmi",
    emGuideOther2Text:
      "Cerca “App passwords” (a volte “Passwords for apps” o “Third-party app access”). Creane una per Sahkarmi e copiala.",
    emGuideOther3Title: "Incollala in Sahkarmi e premi Connect",
    emGuideOther3Text:
      "Incollala nella casella App password qui sotto e premi Connect. Se il tuo provider non ha password per le app, qui non si può ancora usare.",
    emGuideDone:
      "Bloccato? Premi il pulsante qui sopra: apre la pagina giusta. La password per le app è solo per Sahkarmi; quella della tua posta resta tua.",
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
      "どのメール会社でも、ご自身のメールボックスを使えます。Sahkarmi はアプリ パスワードでサインインします。メールは数秒から 1 分ほどかかることがあります。",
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
    emailReaders: "このメールボックスを使える人",
    emailReadersNone: "なし",
    emailReadersAll: "すべての同僚",
    emailReadersNote:
      "メールの検索、閲覧、整理、下書きができます。送信の前に、メール全文を見てあなたが承認します。",
    emailSafety:
      "読むのは、あなた自身のアドレスから Sahkarmi のメールへの返信だけです。ほかのメールを開くのは、上で許可したときか、メールで始まるワークフローがあるときだけです。承認にはメールの 6 桁のコードが必要です。支払いと他の人へのメッセージはパソコンでしか承認できません。アプリ パスワードはこのパソコンに鍵をかけて保存されます。",
    emailOutlookNote:
      "Outlook、Hotmail、Microsoft 365 はこの用途でアプリ パスワードを使えなくなりました。Sahkarmi にまだない Microsoft のサインインが必要です。Gmail、Yahoo、Zoho などのメールボックスをお使いください。",
    emGuideShow: "アプリパスワードの取り方を手順で見る（{count}ステップ、約2分）",
    emGuideWhy:
      "アプリパスワードは、メール提供元がSahkarmiのためだけに作る16文字の別のパスワードです。本当のパスワードをここに入力することはなく、アプリパスワードはいつでも削除できます。",
    emGuideOpen: "{name}のアプリパスワードのページを開く",
    emGuideGmail1Title: "Googleアカウントを開き、Securityへ",
    emGuideGmail1Text:
      "myaccount.google.com を開き、左のSecurityを選んで“How you sign in to Google”を探します。",
    emGuideGmail2Title: "2-Step Verificationをオンにする",
    emGuideGmail2Text:
      "Offなら押して、スマホでGoogleの手順を進めます。アプリパスワードはこれがオンのときだけ表示されます。すでにオンなら次へ。",
    emGuideGmail3Title: "App passwordsを開き、名前をSahkarmiに",
    emGuideGmail3Text:
      "上のボタンを押します（またはGoogleアカウントページ上部の検索に“App passwords”と入力）。名前にSahkarmiと入れてCreateを押します。",
    emGuideGmail4Title: "16文字をコピーする",
    emGuideGmail4Text:
      "Googleはパスワードを一度だけ、4文字×4組で表示します。今コピーしてください。スペースは不要です。",
    emGuideGmail5Title: "Sahkarmiに貼り付けてConnectを押す",
    emGuideGmail5Text:
      "ここに戻り、下のApp password欄に16文字を貼り付けてConnectを押します。Sahkarmiがサインインし、ようこそメールを送ります。",
    emGuideYahoo1Title: "Account securityを開く",
    emGuideYahoo1Text:
      "login.yahoo.com を開き、Account info、次にAccount securityへ。2段階認証がオフならオンにします。",
    emGuideYahoo2Title: "Sahkarmiという名前でアプリパスワードを作る",
    emGuideYahoo2Text:
      "“Generate and manage app passwords”を押し、Sahkarmiと入力してGenerate passwordを押します。",
    emGuideYahoo3Title: "パスワードをコピーする",
    emGuideYahoo3Text: "Yahooは一度しか表示しません。今コピーしてください。",
    emGuideYahoo4Title: "Sahkarmiに貼り付けてConnectを押す",
    emGuideYahoo4Text: "下のApp password欄に貼り付けてConnectを押します。",
    emGuideOther1Title: "メール提供元のセキュリティ設定を開く",
    emGuideOther1Text:
      "提供元のサイトにサインインし、アカウントまたはセキュリティのページを開いて、2段階認証がオフならオンにします。",
    emGuideOther2Title: "Sahkarmiという名前でアプリパスワードを作る",
    emGuideOther2Text:
      "“App passwords”（“Passwords for apps”や“Third-party app access”のことも）を探します。Sahkarmi用に1つ作ってコピーします。",
    emGuideOther3Title: "Sahkarmiに貼り付けてConnectを押す",
    emGuideOther3Text:
      "下のApp password欄に貼り付けてConnectを押します。提供元にアプリパスワードがない場合、ここではまだ使えません。",
    emGuideDone:
      "困ったら上のボタンを。正しいページが開きます。アプリパスワードはSahkarmi専用で、メールのパスワードはあなたのままです。",
  },
  ko: {
    setPhone: "휴대폰",
    setDescPhone: "결과와 승인을 휴대폰으로: Telegram, 이메일 또는 같은 Wi-Fi.",
    phoneIntro: "자리를 비워도 결과, 아침 요약, 승인을 받으세요. 방법을 하나 고르세요:",
    phoneTelegram: "Telegram",
    phoneEmail: "이메일",
    phoneWifi: "같은 Wi-Fi 또는 Tailscale",
    emailIntro:
      "어느 회사든 내 메일함을 그대로 씁니다. Sahkarmi는 앱 비밀번호로 로그인합니다. 메일은 몇 초에서 1분쯤 걸릴 수 있습니다.",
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
    emailReaders: "이 메일함을 쓸 수 있는 동료",
    emailReadersNone: "없음",
    emailReadersAll: "모든 동료",
    emailReadersNote:
      "메일을 검색하고 읽고 정리하고 초안을 쓸 수 있습니다. 보내기 전에 항상 메일 전체를 보고 직접 승인합니다.",
    emailSafety:
      "내 주소에서 Sahkarmi 메일에 보낸 답장만 읽으며, 다른 메일은 위에서 허용했거나 이메일로 시작하는 워크플로가 있을 때만 엽니다. 승인에는 메일의 6자리 코드가 필요합니다. 결제와 다른 사람에게 보내는 메시지는 컴퓨터에서만 승인할 수 있습니다. 앱 비밀번호는 이 컴퓨터에 잠겨 있습니다.",
    emailOutlookNote:
      "Outlook, Hotmail, Microsoft 365는 이제 이 용도로 앱 비밀번호를 허용하지 않습니다. Sahkarmi에 아직 없는 Microsoft 로그인이 필요합니다. Gmail, Yahoo, Zoho 또는 다른 메일함을 사용하세요.",
    emGuideShow: "앱 비밀번호 받는 법을 단계별로 보기 ({count}단계, 약 2분)",
    emGuideWhy:
      "앱 비밀번호는 메일 제공업체가 Sahkarmi만을 위해 만드는 16자리의 별도 비밀번호입니다. 진짜 비밀번호는 여기에 입력하지 않으며, 앱 비밀번호는 언제든 삭제할 수 있습니다.",
    emGuideOpen: "{name} 앱 비밀번호 페이지 열기",
    emGuideGmail1Title: "Google 계정을 열고 Security로",
    emGuideGmail1Text:
      "myaccount.google.com 으로 가서 왼쪽의 Security를 고르고 “How you sign in to Google”을 찾으세요.",
    emGuideGmail2Title: "2-Step Verification 켜기",
    emGuideGmail2Text:
      "Off라면 눌러서 휴대폰으로 Google의 단계를 따르세요. 앱 비밀번호는 이것이 켜져 있어야 보입니다. 이미 켜져 있나요? 다음으로.",
    emGuideGmail3Title: "App passwords를 열고 이름을 Sahkarmi로",
    emGuideGmail3Text:
      "위 버튼을 누르세요(또는 Google 계정 페이지 상단 검색창에 “App passwords” 입력). 이름에 Sahkarmi를 쓰고 Create를 누르세요.",
    emGuideGmail4Title: "16자리 복사하기",
    emGuideGmail4Text:
      "Google은 비밀번호를 한 번만, 네 글자씩 네 묶음으로 보여줍니다. 지금 복사하세요. 띄어쓰기는 상관없습니다.",
    emGuideGmail5Title: "Sahkarmi에 붙여넣고 Connect 누르기",
    emGuideGmail5Text:
      "여기로 돌아와 아래 App password 칸에 16자리를 붙여넣고 Connect를 누르세요. Sahkarmi가 로그인하고 환영 메일을 보냅니다.",
    emGuideYahoo1Title: "Account security 열기",
    emGuideYahoo1Text:
      "login.yahoo.com 으로 가서 Account info, 그다음 Account security를 여세요. 2단계 인증이 꺼져 있으면 켜세요.",
    emGuideYahoo2Title: "Sahkarmi라는 이름으로 앱 비밀번호 만들기",
    emGuideYahoo2Text:
      "“Generate and manage app passwords”를 누르고 Sahkarmi를 입력한 뒤 Generate password를 누르세요.",
    emGuideYahoo3Title: "비밀번호 복사하기",
    emGuideYahoo3Text: "Yahoo는 한 번만 보여줍니다. 지금 복사하세요.",
    emGuideYahoo4Title: "Sahkarmi에 붙여넣고 Connect 누르기",
    emGuideYahoo4Text: "아래 App password 칸에 붙여넣고 Connect를 누르세요.",
    emGuideOther1Title: "메일 제공업체의 보안 설정 열기",
    emGuideOther1Text:
      "제공업체 사이트에 로그인해 계정 또는 보안 페이지를 열고, 2단계 인증이 꺼져 있으면 켜세요.",
    emGuideOther2Title: "Sahkarmi라는 이름으로 앱 비밀번호 만들기",
    emGuideOther2Text:
      "“App passwords”(가끔 “Passwords for apps” 또는 “Third-party app access”)를 찾으세요. Sahkarmi용으로 하나 만들어 복사하세요.",
    emGuideOther3Title: "Sahkarmi에 붙여넣고 Connect 누르기",
    emGuideOther3Text:
      "아래 App password 칸에 붙여넣고 Connect를 누르세요. 제공업체에 앱 비밀번호가 없으면 아직 여기서 쓸 수 없습니다.",
    emGuideDone:
      "막혔나요? 위 버튼을 누르세요. 정확한 페이지가 열립니다. 앱 비밀번호는 Sahkarmi 전용이며, 메일 비밀번호는 그대로 당신의 것입니다.",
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
      "Gebruik je eigen mailbox, bij elke aanbieder. Sahkarmi logt in met een app-wachtwoord. Een mail kan een paar seconden tot een minuut duren.",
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
    emailReaders: "Wie deze mailbox mag gebruiken",
    emailReadersNone: "Niemand",
    emailReadersAll: "Alle collega's",
    emailReadersNote:
      "Ze kunnen mail zoeken, lezen en sorteren en concepten schrijven. Voordat er iets wordt verstuurd, zie je de hele mail en zeg je ja.",
    emailSafety:
      "Alleen antwoorden van je eigen adres op mails van Sahkarmi worden gelezen; andere mail wordt alleen geopend als je dat hierboven toestaat of als een workflow van jou met een mail begint. Goedkeuringen vragen de 6-cijferige code uit de mail. Betalingen en berichten aan anderen keur je alleen op de computer goed. Het app-wachtwoord blijft op deze computer op slot.",
    emailOutlookNote:
      "Outlook, Hotmail en Microsoft 365 staan hiervoor geen app-wachtwoorden meer toe. Ze hebben een Microsoft-aanmelding nodig die Sahkarmi nog niet heeft. Gebruik Gmail, Yahoo, Zoho of een andere mailbox.",
    emGuideShow:
      "Laat me stap voor stap zien hoe ik het app-wachtwoord krijg ({count} stappen, ongeveer 2 minuten)",
    emGuideWhy:
      "Een app-wachtwoord is een apart wachtwoord van 16 letters dat je mailprovider alleen voor Sahkarmi maakt. Je echte wachtwoord wordt hier nooit getypt, en het app-wachtwoord kun je altijd verwijderen.",
    emGuideOpen: "Open de app-wachtwoordpagina van {name}",
    emGuideGmail1Title: "Open je Google-account, dan Security",
    emGuideGmail1Text:
      "Ga naar myaccount.google.com, kies links Security en zoek “How you sign in to Google”.",
    emGuideGmail2Title: "Zet 2-Step Verification aan",
    emGuideGmail2Text:
      "Staat er Off, druk erop en volg de stappen van Google met je telefoon. App-wachtwoorden verschijnen pas als dit aanstaat. Al aan? Ga door.",
    emGuideGmail3Title: "Open App passwords en noem het Sahkarmi",
    emGuideGmail3Text:
      "Druk op de knop hierboven (of typ “App passwords” in het zoekvak bovenaan de Google-accountpagina). Typ de naam Sahkarmi en druk op Create.",
    emGuideGmail4Title: "Kopieer de 16 letters",
    emGuideGmail4Text:
      "Google toont het wachtwoord één keer, in vier groepjes van vier letters. Kopieer het nu; de spaties maken niet uit.",
    emGuideGmail5Title: "Plak het in Sahkarmi en druk op Connect",
    emGuideGmail5Text:
      "Kom hier terug, plak de 16 letters in het vak App password hieronder en druk op Connect. Sahkarmi logt in en stuurt je een welkomstmail.",
    emGuideYahoo1Title: "Open Account security",
    emGuideYahoo1Text:
      "Ga naar login.yahoo.com, open Account info en dan Account security. Zet verificatie in twee stappen aan als die uitstaat.",
    emGuideYahoo2Title: "Maak een app-wachtwoord met de naam Sahkarmi",
    emGuideYahoo2Text:
      "Druk op “Generate and manage app passwords”, typ Sahkarmi en druk op Generate password.",
    emGuideYahoo3Title: "Kopieer het wachtwoord",
    emGuideYahoo3Text: "Yahoo toont het één keer. Kopieer het nu.",
    emGuideYahoo4Title: "Plak het in Sahkarmi en druk op Connect",
    emGuideYahoo4Text: "Plak het in het vak App password hieronder en druk op Connect.",
    emGuideOther1Title: "Open de beveiligingsinstellingen van je mailprovider",
    emGuideOther1Text:
      "Log in op de website van de provider, open de account- of beveiligingspagina en zet verificatie in twee stappen aan als die uitstaat.",
    emGuideOther2Title: "Maak een app-wachtwoord met de naam Sahkarmi",
    emGuideOther2Text:
      "Zoek “App passwords” (soms “Passwords for apps” of “Third-party app access”). Maak er een voor Sahkarmi en kopieer het.",
    emGuideOther3Title: "Plak het in Sahkarmi en druk op Connect",
    emGuideOther3Text:
      "Plak het in het vak App password hieronder en druk op Connect. Heeft je provider geen app-wachtwoorden, dan kan hij hier nog niet gebruikt worden.",
    emGuideDone:
      "Loop je vast? Druk op de knop hierboven: die opent precies de juiste pagina. Het app-wachtwoord is alleen voor Sahkarmi; je mailwachtwoord blijft van jou.",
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
      "Użyj własnej skrzynki, u dowolnego dostawcy. Sahkarmi loguje się hasłem aplikacji. Poczta może iść od kilku sekund do minuty.",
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
    emailReaders: "Kto może używać tej skrzynki",
    emailReadersNone: "Nikt",
    emailReadersAll: "Wszyscy współpracownicy",
    emailReadersNote:
      "Mogą szukać, czytać i porządkować maile oraz pisać szkice. Przed każdą wysyłką widzisz cały mail i mówisz tak.",
    emailSafety:
      "Czytane są tylko odpowiedzi z Twojego adresu na maile Sahkarmi; inne maile są otwierane tylko, gdy pozwolisz na to powyżej lub gdy Twój przepływ zaczyna się od maila. Zgody wymagają 6-cyfrowego kodu z maila. Płatności i wiadomości do innych można zatwierdzić tylko na komputerze. Hasło aplikacji pozostaje zablokowane na tym komputerze.",
    emailOutlookNote:
      "Outlook, Hotmail i Microsoft 365 nie pozwalają już na hasła aplikacji w tym celu. Wymagają logowania Microsoft, którego Sahkarmi jeszcze nie ma. Użyj Gmaila, Yahoo, Zoho lub innej skrzynki.",
    emGuideShow:
      "Pokaż mi krok po kroku, jak zdobyć hasło do aplikacji ({count} kroków, około 2 minut)",
    emGuideWhy:
      "Hasło do aplikacji to osobne 16-literowe hasło, które twój dostawca poczty tworzy tylko dla Sahkarmi. Twojego prawdziwego hasła nigdy się tu nie wpisuje, a hasło do aplikacji możesz usunąć w każdej chwili.",
    emGuideOpen: "Otwórz stronę haseł do aplikacji {name}",
    emGuideGmail1Title: "Otwórz konto Google, potem Security",
    emGuideGmail1Text:
      "Wejdź na myaccount.google.com, wybierz Security po lewej i znajdź „How you sign in to Google”.",
    emGuideGmail2Title: "Włącz 2-Step Verification",
    emGuideGmail2Text:
      "Jeśli jest Off, naciśnij i przejdź kroki Google z telefonem. Hasła do aplikacji pojawiają się dopiero, gdy to jest włączone. Już włączone? Idź dalej.",
    emGuideGmail3Title: "Otwórz App passwords i nazwij je Sahkarmi",
    emGuideGmail3Text:
      "Naciśnij przycisk powyżej (albo wpisz „App passwords” w wyszukiwarce u góry strony konta Google). Wpisz nazwę Sahkarmi i naciśnij Create.",
    emGuideGmail4Title: "Skopiuj 16 liter",
    emGuideGmail4Text:
      "Google pokazuje hasło raz, w czterech grupach po cztery litery. Skopiuj je teraz; spacje nie mają znaczenia.",
    emGuideGmail5Title: "Wklej w Sahkarmi i naciśnij Connect",
    emGuideGmail5Text:
      "Wróć tutaj, wklej 16 liter w pole App password poniżej i naciśnij Connect. Sahkarmi zaloguje się i wyśle ci mail powitalny.",
    emGuideYahoo1Title: "Otwórz Account security",
    emGuideYahoo1Text:
      "Wejdź na login.yahoo.com, otwórz Account info, potem Account security. Włącz weryfikację dwuetapową, jeśli jest wyłączona.",
    emGuideYahoo2Title: "Wygeneruj hasło do aplikacji o nazwie Sahkarmi",
    emGuideYahoo2Text:
      "Naciśnij „Generate and manage app passwords”, wpisz Sahkarmi i naciśnij Generate password.",
    emGuideYahoo3Title: "Skopiuj hasło",
    emGuideYahoo3Text: "Yahoo pokazuje je raz. Skopiuj je teraz.",
    emGuideYahoo4Title: "Wklej w Sahkarmi i naciśnij Connect",
    emGuideYahoo4Text: "Wklej w pole App password poniżej i naciśnij Connect.",
    emGuideOther1Title: "Otwórz ustawienia bezpieczeństwa swojego dostawcy poczty",
    emGuideOther1Text:
      "Zaloguj się na stronie dostawcy, otwórz stronę konta lub bezpieczeństwa i włącz weryfikację dwuetapową, jeśli jest wyłączona.",
    emGuideOther2Title: "Utwórz hasło do aplikacji o nazwie Sahkarmi",
    emGuideOther2Text:
      "Poszukaj „App passwords” (czasem „Passwords for apps” albo „Third-party app access”). Utwórz jedno dla Sahkarmi i skopiuj.",
    emGuideOther3Title: "Wklej w Sahkarmi i naciśnij Connect",
    emGuideOther3Text:
      "Wklej w pole App password poniżej i naciśnij Connect. Jeśli dostawca nie ma haseł do aplikacji, nie da się go jeszcze tu użyć.",
    emGuideDone:
      "Utknąłeś? Naciśnij przycisk powyżej: otwiera dokładnie tę stronę. Hasło do aplikacji jest tylko dla Sahkarmi; hasło do poczty zostaje twoje.",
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
      "Use sua própria caixa de e-mail, de qualquer provedor. O Sahkarmi entra com uma senha de app. O e-mail pode levar de alguns segundos a um minuto.",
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
    emailReaders: "Quem pode usar esta caixa",
    emailReadersNone: "Ninguém",
    emailReadersAll: "Todos os colegas",
    emailReadersNote:
      "Eles podem buscar, ler e organizar e-mails e escrever rascunhos. Antes de qualquer envio, você vê o e-mail inteiro e diz sim.",
    emailSafety:
      "Só são lidas respostas do seu próprio endereço a e-mails do Sahkarmi; outros e-mails só são abertos se você permitir acima ou se um fluxo seu começar por e-mail. Aprovações pedem o código de 6 dígitos do e-mail. Pagamentos e mensagens a outras pessoas só podem ser aprovados no computador. A senha de app fica trancada neste computador.",
    emailOutlookNote:
      "Outlook, Hotmail e Microsoft 365 não aceitam mais senhas de app para isso. Eles exigem um login da Microsoft que o Sahkarmi ainda não tem. Use Gmail, Yahoo, Zoho ou outra caixa.",
    emGuideShow:
      "Mostre-me passo a passo como obter a palavra-passe de aplicação ({count} passos, cerca de 2 minutos)",
    emGuideWhy:
      "Uma palavra-passe de aplicação é uma palavra-passe à parte, de 16 letras, que o seu fornecedor de email cria só para o Sahkarmi. A sua palavra-passe verdadeira nunca é escrita aqui, e pode apagar a de aplicação quando quiser.",
    emGuideOpen: "Abrir a página de palavras-passe de aplicação do {name}",
    emGuideGmail1Title: "Abra a sua conta Google e depois Security",
    emGuideGmail1Text:
      "Vá a myaccount.google.com, escolha Security à esquerda e encontre “How you sign in to Google”.",
    emGuideGmail2Title: "Ligue a 2-Step Verification",
    emGuideGmail2Text:
      "Se disser Off, carregue e siga os passos da Google com o telemóvel. As palavras-passe de aplicação só aparecem com isto ligado. Já está ligado? Avance.",
    emGuideGmail3Title: "Abra App passwords e dê-lhe o nome Sahkarmi",
    emGuideGmail3Text:
      "Carregue no botão acima (ou escreva “App passwords” na pesquisa no topo da página da conta Google). Escreva o nome Sahkarmi e carregue em Create.",
    emGuideGmail4Title: "Copie as 16 letras",
    emGuideGmail4Text:
      "A Google mostra a palavra-passe uma só vez, em quatro grupos de quatro letras. Copie-a agora; os espaços não importam.",
    emGuideGmail5Title: "Cole no Sahkarmi e carregue em Connect",
    emGuideGmail5Text:
      "Volte aqui, cole as 16 letras na caixa App password abaixo e carregue em Connect. O Sahkarmi inicia sessão e envia-lhe um email de boas-vindas.",
    emGuideYahoo1Title: "Abra Account security",
    emGuideYahoo1Text:
      "Vá a login.yahoo.com, abra Account info e depois Account security. Ligue a verificação em dois passos se estiver desligada.",
    emGuideYahoo2Title: "Gere uma palavra-passe de aplicação chamada Sahkarmi",
    emGuideYahoo2Text:
      "Carregue em “Generate and manage app passwords”, escreva Sahkarmi e carregue em Generate password.",
    emGuideYahoo3Title: "Copie a palavra-passe",
    emGuideYahoo3Text: "O Yahoo mostra-a uma só vez. Copie-a agora.",
    emGuideYahoo4Title: "Cole no Sahkarmi e carregue em Connect",
    emGuideYahoo4Text: "Cole na caixa App password abaixo e carregue em Connect.",
    emGuideOther1Title: "Abra as definições de segurança do seu fornecedor de email",
    emGuideOther1Text:
      "Inicie sessão no site do fornecedor, abra a página da conta ou de segurança e ligue a verificação em dois passos se estiver desligada.",
    emGuideOther2Title: "Crie uma palavra-passe de aplicação chamada Sahkarmi",
    emGuideOther2Text:
      "Procure “App passwords” (às vezes “Passwords for apps” ou “Third-party app access”). Crie uma para o Sahkarmi e copie-a.",
    emGuideOther3Title: "Cole no Sahkarmi e carregue em Connect",
    emGuideOther3Text:
      "Cole na caixa App password abaixo e carregue em Connect. Se o seu fornecedor não tiver palavras-passe de aplicação, ainda não pode ser usado aqui.",
    emGuideDone:
      "Preso? Carregue no botão acima: abre a página certa. A palavra-passe de aplicação é só para o Sahkarmi; a do seu email continua sua.",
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
      "Используйте свой ящик у любого провайдера. Sahkarmi входит с паролем приложения. Письмо может идти от нескольких секунд до минуты.",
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
    emailReaders: "Кто может пользоваться этим ящиком",
    emailReadersNone: "Никто",
    emailReadersAll: "Все коллеги",
    emailReadersNote:
      "Они могут искать, читать и сортировать письма и писать черновики. Перед отправкой вы видите письмо целиком и говорите да.",
    emailSafety:
      "Читаются только ответы с вашего адреса на письма Sahkarmi; другие письма открываются, только если вы разрешите это выше или если ваш сценарий запускается письмом. Для подтверждения нужен 6-значный код из письма. Платежи и сообщения другим людям подтверждаются только на компьютере. Пароль приложения хранится под замком на этом компьютере.",
    emailOutlookNote:
      "Outlook, Hotmail и Microsoft 365 больше не принимают для этого пароли приложений. Им нужен вход Microsoft, которого в Sahkarmi пока нет. Используйте Gmail, Yahoo, Zoho, Яндекс, Mail.ru или другой ящик.",
    emGuideShow: "Показать по шагам, как получить пароль приложения ({count} шагов, около 2 минут)",
    emGuideWhy:
      "Пароль приложения — это отдельный пароль из 16 букв, который ваш почтовый сервис создаёт только для Sahkarmi. Ваш настоящий пароль здесь никогда не вводится, а пароль приложения можно удалить в любой момент.",
    emGuideOpen: "Открыть страницу паролей приложений {name}",
    emGuideGmail1Title: "Откройте аккаунт Google, затем Security",
    emGuideGmail1Text:
      "Перейдите на myaccount.google.com, выберите слева Security и найдите “How you sign in to Google”.",
    emGuideGmail2Title: "Включите 2-Step Verification",
    emGuideGmail2Text:
      "Если там Off, нажмите и пройдите шаги Google с телефоном. Пароли приложений появляются только после включения. Уже включено? Идите дальше.",
    emGuideGmail3Title: "Откройте App passwords и назовите его Sahkarmi",
    emGuideGmail3Text:
      "Нажмите кнопку выше (или введите “App passwords” в поиске вверху страницы аккаунта Google). Введите имя Sahkarmi и нажмите Create.",
    emGuideGmail4Title: "Скопируйте 16 букв",
    emGuideGmail4Text:
      "Google показывает пароль один раз, четырьмя группами по четыре буквы. Скопируйте сейчас; пробелы не важны.",
    emGuideGmail5Title: "Вставьте в Sahkarmi и нажмите Connect",
    emGuideGmail5Text:
      "Вернитесь сюда, вставьте 16 букв в поле App password ниже и нажмите Connect. Sahkarmi войдёт и пришлёт вам приветственное письмо.",
    emGuideYahoo1Title: "Откройте Account security",
    emGuideYahoo1Text:
      "Перейдите на login.yahoo.com, откройте Account info, затем Account security. Включите двухэтапную проверку, если она выключена.",
    emGuideYahoo2Title: "Создайте пароль приложения с именем Sahkarmi",
    emGuideYahoo2Text:
      "Нажмите “Generate and manage app passwords”, введите Sahkarmi и нажмите Generate password.",
    emGuideYahoo3Title: "Скопируйте пароль",
    emGuideYahoo3Text: "Yahoo показывает его один раз. Скопируйте сейчас.",
    emGuideYahoo4Title: "Вставьте в Sahkarmi и нажмите Connect",
    emGuideYahoo4Text: "Вставьте в поле App password ниже и нажмите Connect.",
    emGuideOther1Title: "Откройте настройки безопасности вашего почтового сервиса",
    emGuideOther1Text:
      "Войдите на сайте сервиса, откройте страницу аккаунта или безопасности и включите двухэтапную проверку, если она выключена.",
    emGuideOther2Title: "Создайте пароль приложения с именем Sahkarmi",
    emGuideOther2Text:
      "Найдите “App passwords” (иногда “Passwords for apps” или “Third-party app access”). Создайте один для Sahkarmi и скопируйте.",
    emGuideOther3Title: "Вставьте в Sahkarmi и нажмите Connect",
    emGuideOther3Text:
      "Вставьте в поле App password ниже и нажмите Connect. Если у сервиса нет паролей приложений, здесь его пока использовать нельзя.",
    emGuideDone:
      "Застряли? Нажмите кнопку выше: она открывает нужную страницу. Пароль приложения только для Sahkarmi; пароль от почты остаётся вашим.",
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
      "Herhangi bir sağlayıcıdaki kendi posta kutunuzu kullanın. Sahkarmi uygulama şifresiyle giriş yapar. E-posta birkaç saniye ile bir dakika arasında gelebilir.",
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
    emailReaders: "Bu posta kutusunu kim kullanabilir",
    emailReadersNone: "Hiç kimse",
    emailReadersAll: "Tüm iş arkadaşları",
    emailReadersNote:
      "E-postaları arayabilir, okuyabilir, düzenleyebilir ve taslak yazabilirler. Bir şey gönderilmeden önce e-postanın tamamını görür ve onaylarsınız.",
    emailSafety:
      "Yalnızca kendi adresinizden Sahkarmi e-postalarına verilen yanıtlar okunur; diğer e-postalar yalnızca yukarıda izin verirseniz veya bir iş akışınız e-postayla başlıyorsa açılır. Onaylar için e-postadaki 6 haneli kod gerekir. Ödemeler ve başkalarına mesajlar yalnızca bilgisayarda onaylanabilir. Uygulama şifresi bu bilgisayarda kilitli kalır.",
    emailOutlookNote:
      "Outlook, Hotmail ve Microsoft 365 artık bunun için uygulama şifresine izin vermiyor. Sahkarmi'de henüz olmayan bir Microsoft girişi gerekiyor. Gmail, Yahoo, Zoho veya başka bir posta kutusu kullanın.",
    emGuideShow:
      "Uygulama şifresini nasıl alacağımı adım adım göster ({count} adım, yaklaşık 2 dakika)",
    emGuideWhy:
      "Uygulama şifresi, e-posta sağlayıcınızın yalnızca Sahkarmi için oluşturduğu 16 harflik ayrı bir şifredir. Gerçek şifreniz buraya asla yazılmaz ve uygulama şifresini istediğiniz zaman silebilirsiniz.",
    emGuideOpen: "{name} uygulama şifresi sayfasını aç",
    emGuideGmail1Title: "Google Hesabınızı açın, sonra Security",
    emGuideGmail1Text:
      "myaccount.google.com adresine gidin, solda Security’yi seçin ve “How you sign in to Google” bölümünü bulun.",
    emGuideGmail2Title: "2-Step Verification’ı açın",
    emGuideGmail2Text:
      "Off yazıyorsa basın ve telefonunuzla Google’ın adımlarını izleyin. Uygulama şifreleri yalnızca bu açıkken görünür. Zaten açık mı? Devam edin.",
    emGuideGmail3Title: "App passwords’ü açın ve adını Sahkarmi koyun",
    emGuideGmail3Text:
      "Yukarıdaki düğmeye basın (ya da Google Hesabı sayfasının üstündeki aramaya “App passwords” yazın). Ad olarak Sahkarmi yazıp Create’e basın.",
    emGuideGmail4Title: "16 harfi kopyalayın",
    emGuideGmail4Text:
      "Google şifreyi bir kez, dörder harflik dört grup halinde gösterir. Şimdi kopyalayın; boşluklar önemli değil.",
    emGuideGmail5Title: "Sahkarmi’ye yapıştırın ve Connect’e basın",
    emGuideGmail5Text:
      "Buraya dönün, 16 harfi aşağıdaki App password kutusuna yapıştırın ve Connect’e basın. Sahkarmi oturum açar ve size bir hoş geldin e-postası gönderir.",
    emGuideYahoo1Title: "Account security’yi açın",
    emGuideYahoo1Text:
      "login.yahoo.com adresine gidin, Account info’yu, sonra Account security’yi açın. İki adımlı doğrulama kapalıysa açın.",
    emGuideYahoo2Title: "Sahkarmi adlı bir uygulama şifresi oluşturun",
    emGuideYahoo2Text:
      "“Generate and manage app passwords”a basın, Sahkarmi yazın ve Generate password’e basın.",
    emGuideYahoo3Title: "Şifreyi kopyalayın",
    emGuideYahoo3Text: "Yahoo bunu bir kez gösterir. Şimdi kopyalayın.",
    emGuideYahoo4Title: "Sahkarmi’ye yapıştırın ve Connect’e basın",
    emGuideYahoo4Text: "Aşağıdaki App password kutusuna yapıştırın ve Connect’e basın.",
    emGuideOther1Title: "E-posta sağlayıcınızın güvenlik ayarlarını açın",
    emGuideOther1Text:
      "Sağlayıcının sitesinde oturum açın, hesap veya güvenlik sayfasını açın ve iki adımlı doğrulama kapalıysa açın.",
    emGuideOther2Title: "Sahkarmi adlı bir uygulama şifresi oluşturun",
    emGuideOther2Text:
      "“App passwords”ü arayın (bazen “Passwords for apps” veya “Third-party app access”). Sahkarmi için bir tane oluşturup kopyalayın.",
    emGuideOther3Title: "Sahkarmi’ye yapıştırın ve Connect’e basın",
    emGuideOther3Text:
      "Aşağıdaki App password kutusuna yapıştırın ve Connect’e basın. Sağlayıcınızda uygulama şifresi yoksa burada henüz kullanılamaz.",
    emGuideDone:
      "Takıldınız mı? Yukarıdaki düğmeye basın: tam doğru sayfayı açar. Uygulama şifresi yalnızca Sahkarmi içindir; e-posta şifreniz sizde kalır.",
  },
  zh: {
    setPhone: "手机",
    setDescPhone: "在手机上收结果和审批:Telegram、邮件或同一 Wi-Fi。",
    phoneIntro: "不在电脑前也能收到结果、早报和审批。选一种方式:",
    phoneTelegram: "Telegram",
    phoneEmail: "邮件",
    phoneWifi: "同一 Wi-Fi 或 Tailscale",
    emailIntro:
      "用你自己的邮箱,任何服务商都行。Sahkarmi 用应用专用密码登录。邮件可能需要几秒到一分钟。",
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
    emailReaders: "谁可以使用这个邮箱",
    emailReadersNone: "没有人",
    emailReadersAll: "所有同事",
    emailReadersNote:
      "他们可以搜索、阅读、整理邮件并写草稿。发送任何邮件之前,你都会看到完整内容并亲自同意。",
    emailSafety:
      "只读取从你自己的地址回复 Sahkarmi 邮件的内容;其他邮件只有在你于上方允许,或你的工作流由邮件启动时才会打开。审批需要邮件里的 6 位验证码。付款和发给他人的消息只能在电脑上批准。应用专用密码锁在这台电脑上。",
    emailOutlookNote:
      "Outlook、Hotmail 和 Microsoft 365 已不再允许为此使用应用专用密码。它们需要 Sahkarmi 目前还没有的 Microsoft 登录。请使用 Gmail、Yahoo、Zoho 或其他邮箱。",
    emGuideShow: "一步步教我获取应用专用密码（{count} 步，约 2 分钟）",
    emGuideWhy:
      "应用专用密码是邮箱服务商专为 Sahkarmi 生成的另一组 16 位密码。你的真实密码不会在这里输入，应用专用密码随时可以删除。",
    emGuideOpen: "打开 {name} 的应用专用密码页面",
    emGuideGmail1Title: "打开 Google 账号，再进入 Security",
    emGuideGmail1Text:
      "前往 myaccount.google.com，在左侧选择 Security，找到“How you sign in to Google”。",
    emGuideGmail2Title: "开启 2-Step Verification",
    emGuideGmail2Text:
      "如果显示 Off，点一下并用手机完成 Google 的步骤。只有开启后才会出现应用专用密码。已经开启？跳过。",
    emGuideGmail3Title: "打开 App passwords，命名为 Sahkarmi",
    emGuideGmail3Text:
      "点上面的按钮（或在 Google 账号页面顶部的搜索框输入“App passwords”）。输入名称 Sahkarmi，点 Create。",
    emGuideGmail4Title: "复制这 16 个字符",
    emGuideGmail4Text: "Google 只显示一次密码，分成四组、每组四个字符。现在就复制；空格无所谓。",
    emGuideGmail5Title: "粘贴到 Sahkarmi，点 Connect",
    emGuideGmail5Text:
      "回到这里，把 16 个字符粘贴到下面的 App password 框，点 Connect。Sahkarmi 会登录并给你发一封欢迎邮件。",
    emGuideYahoo1Title: "打开 Account security",
    emGuideYahoo1Text:
      "前往 login.yahoo.com，打开 Account info，再打开 Account security。若两步验证未开启，请开启。",
    emGuideYahoo2Title: "生成名为 Sahkarmi 的应用专用密码",
    emGuideYahoo2Text:
      "点“Generate and manage app passwords”，输入 Sahkarmi，点 Generate password。",
    emGuideYahoo3Title: "复制密码",
    emGuideYahoo3Text: "Yahoo 只显示一次。现在就复制。",
    emGuideYahoo4Title: "粘贴到 Sahkarmi，点 Connect",
    emGuideYahoo4Text: "粘贴到下面的 App password 框，点 Connect。",
    emGuideOther1Title: "打开邮箱服务商的安全设置",
    emGuideOther1Text: "登录服务商网站，打开账号或安全页面，若两步验证未开启，请开启。",
    emGuideOther2Title: "创建名为 Sahkarmi 的应用专用密码",
    emGuideOther2Text:
      "寻找“App passwords”（有时叫“Passwords for apps”或“Third-party app access”）。为 Sahkarmi 创建一个并复制。",
    emGuideOther3Title: "粘贴到 Sahkarmi，点 Connect",
    emGuideOther3Text:
      "粘贴到下面的 App password 框，点 Connect。若服务商没有应用专用密码，目前还不能在这里使用。",
    emGuideDone:
      "卡住了？点上面的按钮，它会打开正确的页面。应用专用密码只给 Sahkarmi 用；你的邮箱密码仍然只属于你。",
  },
};
