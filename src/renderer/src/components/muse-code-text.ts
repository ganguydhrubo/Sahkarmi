/**
 * Meta Muse route 2 (Muse Code sign-in), in the 17 languages; loads with the Muse row only.
 * "Meta Muse" and "Muse Code" stay as product names. The Windows notes are Meta's own words
 * (dev.meta.ai/docs/muse-code, 19 Dec 2026).
 */
export interface MuseCodeText {
  /** The card line, verbatim in English (owner's rule). */
  card: string;
  windows: string;
  business: string;
  code: string;
  addConfirm: string;
  notes: string;
  windowsShort: string;
  businessShort: string;
  readsWrites: string;
  beta: string;
  copy: string;
  copied: string;
  missingWhat: string;
  openInstall: string;
  ownCommand: string;
  step1: string;
  step2: string;
  step3: string;
  useKey: string;
  installConsent: string;
  installConnect: string;
  /** The by-hand road, folded under the install button (reviewer, 20 Dec). */
  installYourself: string;
  tryAgain: string;
}

export const MUSE_CODE_TEXT: Record<string, MuseCodeText> = {
  en: {
    card: "Uses your own Muse Code sign-in on this computer. Meta's terms for that account apply.",
    windows:
      "On Windows, Meta notes: PowerShell replaces Bash. Voice input is unavailable on Windows. Session messaging is unavailable on Windows.",
    business:
      "Business and Enterprise accounts (Meta Managed Accounts) cannot use the browser sign-in. These accounts need an API key.",
    code: "Enter this code on Meta's page:",
    addConfirm:
      "Sahkarmi keeps the Muse Code account in use and starts a fresh Muse Code sign-in for another account. You can switch back at any time.",
    notes: "Notes for Windows and business accounts",
    windowsShort: "On Windows Muse uses PowerShell.",
    businessShort: "Business and Enterprise accounts connect with an API key.",
    readsWrites: "Muse reads files, and writes inside the coworker's folder, without asking.",
    beta: "Beta",
    copy: "Copy",
    copied: "Copied",
    missingWhat:
      "Muse Code is Meta's separate program for computers. Signing in to Muse in a browser is not enough.",
    openInstall: "Open Meta's install page",
    ownCommand: "Meta's own command (run it yourself; Sahkarmi never runs it):",
    step1: "Install Muse Code from Meta's page.",
    step2: "Open Muse Code once and sign in there.",
    step3: "Come back here and press {check}.",
    useKey: "Or use a Meta API key",
    installConsent:
      "Sahkarmi will download and run Meta's own installer from dev.meta.ai. Meta publishes no checksum for it.",
    installConnect: "Install and connect",
    installYourself: "Install it yourself instead",
    tryAgain: "Try again",
  },
  bn: {
    card: "এই কম্পিউটারে আপনার নিজের Muse Code সাইন-ইন ব্যবহার করে। সেই অ্যাকাউন্টের জন্য Meta-র শর্তাবলি প্রযোজ্য।",
    windows:
      "Windows-এ Meta জানায়: Bash-এর জায়গায় PowerShell চলে। Windows-এ ভয়েস ইনপুট পাওয়া যায় না। Windows-এ সেশন মেসেজিং পাওয়া যায় না।",
    business:
      "Business ও Enterprise অ্যাকাউন্ট (Meta Managed Accounts) ব্রাউজারে সাইন-ইন করতে পারে না। এই অ্যাকাউন্টগুলোর জন্য API কি লাগে।",
    code: "Meta-র পেজে এই কোডটি দিন:",
    addConfirm:
      "Sahkarmi এখন ব্যবহৃত Muse Code অ্যাকাউন্টটি রেখে দেবে এবং অন্য অ্যাকাউন্টের জন্য নতুন করে Muse Code সাইন-ইন শুরু করবে। যেকোনো সময় আগেরটিতে ফিরতে পারবেন।",
    notes: "Windows ও বিজনেস অ্যাকাউন্টের জন্য নোট",
    windowsShort: "Windows-এ Muse PowerShell ব্যবহার করে।",
    businessShort: "Business ও Enterprise অ্যাকাউন্ট API কি দিয়ে যুক্ত হয়।",
    readsWrites: "Muse জিজ্ঞেস না করেই ফাইল পড়ে, আর সহকর্মীর ফোল্ডারের ভেতরে লেখে।",
    beta: "বিটা",
    copy: "কপি",
    copied: "কপি হয়েছে",
    missingWhat:
      "Muse Code হলো কম্পিউটারের জন্য Meta-র আলাদা প্রোগ্রাম। ব্রাউজারে Muse-এ সাইন ইন করাই যথেষ্ট নয়।",
    openInstall: "Meta-র ইনস্টল পেজ খুলুন",
    ownCommand: "Meta-র নিজের কমান্ড (নিজে চালান; Sahkarmi কখনো চালায় না):",
    step1: "Meta-র পেজ থেকে Muse Code ইনস্টল করুন।",
    step2: "একবার Muse Code খুলে সেখানে সাইন ইন করুন।",
    step3: "এখানে ফিরে এসে {check} চাপুন।",
    useKey: "অথবা Meta API কী ব্যবহার করুন",
    installConsent:
      "Sahkarmi dev.meta.ai থেকে Meta-র নিজের ইনস্টলার ডাউনলোড করে চালাবে। Meta এর কোনো চেকসাম প্রকাশ করে না।",
    installConnect: "ইনস্টল করে কানেক্ট করুন",
    installYourself: "নিজে ইনস্টল করুন",
    tryAgain: "আবার চেষ্টা করুন",
  },
  hi: {
    card: "इस कंप्यूटर पर आपके अपने Muse Code साइन-इन का इस्तेमाल करता है। उस खाते पर Meta की शर्तें लागू होती हैं।",
    windows:
      "Windows पर Meta बताता है: Bash की जगह PowerShell चलता है। Windows पर वॉइस इनपुट उपलब्ध नहीं है। Windows पर सेशन मैसेजिंग उपलब्ध नहीं है।",
    business:
      "Business और Enterprise खाते (Meta Managed Accounts) ब्राउज़र से साइन-इन नहीं कर सकते। इन खातों के लिए API कुंजी चाहिए।",
    code: "Meta के पेज पर यह कोड डालें:",
    addConfirm:
      "Sahkarmi इस्तेमाल में चल रहा Muse Code खाता रखेगा और दूसरे खाते के लिए नया Muse Code साइन-इन शुरू करेगा। आप कभी भी वापस बदल सकते हैं।",
    notes: "Windows और बिज़नेस खातों के लिए नोट",
    windowsShort: "Windows पर Muse PowerShell इस्तेमाल करता है।",
    businessShort: "Business और Enterprise खाते API की से जुड़ते हैं।",
    readsWrites: "Muse बिना पूछे फ़ाइलें पढ़ता है, और साथी के फ़ोल्डर के अंदर लिखता है।",
    beta: "बीटा",
    copy: "कॉपी",
    copied: "कॉपी हो गया",
    missingWhat:
      "Muse Code कंप्यूटर के लिए Meta का अलग प्रोग्राम है। ब्राउज़र में Muse में साइन इन करना काफ़ी नहीं है।",
    openInstall: "Meta का इंस्टॉल पेज खोलें",
    ownCommand: "Meta का अपना कमांड (खुद चलाएँ; Sahkarmi इसे कभी नहीं चलाता):",
    step1: "Meta के पेज से Muse Code इंस्टॉल करें।",
    step2: "Muse Code एक बार खोलें और वहाँ साइन इन करें।",
    step3: "यहाँ लौटकर {check} दबाएँ।",
    useKey: "या Meta API कुंजी इस्तेमाल करें",
    installConsent:
      "Sahkarmi dev.meta.ai से Meta का अपना इंस्टॉलर डाउनलोड करके चलाएगा। Meta इसका कोई चेकसम प्रकाशित नहीं करता।",
    installConnect: "इंस्टॉल करें और जोड़ें",
    installYourself: "इसके बजाय खुद इंस्टॉल करें",
    tryAgain: "फिर से कोशिश करें",
  },
  ar: {
    card: "يستخدم تسجيل دخولك الخاص إلى Muse Code على هذا الكمبيوتر. تسري شروط Meta على ذلك الحساب.",
    windows:
      "على Windows، تذكر Meta: يحل PowerShell محل Bash. الإدخال الصوتي غير متاح على Windows. مراسلة الجلسات غير متاحة على Windows.",
    business:
      "لا يمكن لحسابات Business وEnterprise (Meta Managed Accounts) استخدام تسجيل الدخول عبر المتصفح. تحتاج هذه الحسابات إلى مفتاح API.",
    code: "أدخل هذا الرمز في صفحة Meta:",
    addConfirm:
      "يحتفظ Sahkarmi بحساب Muse Code المستخدم الآن ويبدأ تسجيل دخول جديدًا إلى Muse Code لحساب آخر. يمكنك العودة في أي وقت.",
    notes: "ملاحظات لنظام Windows وحسابات الأعمال",
    windowsShort: "على Windows يستخدم Muse برنامج PowerShell.",
    businessShort: "تتصل حسابات Business وEnterprise بمفتاح API.",
    readsWrites: "يقرأ Muse الملفات، ويكتب داخل مجلد الزميل، دون أن يسأل.",
    beta: "تجريبي",
    copy: "نسخ",
    copied: "تم النسخ",
    missingWhat:
      "Muse Code برنامج منفصل من Meta لأجهزة الكمبيوتر. تسجيل الدخول إلى Muse في المتصفح لا يكفي.",
    openInstall: "افتح صفحة التثبيت من Meta",
    ownCommand: "أمر Meta نفسه (شغّله بنفسك؛ لا يشغّله Sahkarmi أبدًا):",
    step1: "ثبّت Muse Code من صفحة Meta.",
    step2: "افتح Muse Code مرة واحدة وسجّل الدخول فيه.",
    step3: "عُد إلى هنا واضغط {check}.",
    useKey: "أو استخدم مفتاح Meta API",
    installConsent:
      "سيقوم Sahkarmi بتنزيل مثبّت Meta الخاص من dev.meta.ai وتشغيله. لا تنشر Meta مجموعًا اختباريًا له.",
    installConnect: "التثبيت والاتصال",
    installYourself: "ثبّته بنفسك بدلًا من ذلك",
    tryAgain: "حاول مرة أخرى",
  },
  de: {
    card: "Nutzt deine eigene Anmeldung bei Muse Code auf diesem Computer. Für dieses Konto gelten die Bedingungen von Meta.",
    windows:
      "Unter Windows nennt Meta: PowerShell ersetzt Bash. Spracheingabe ist unter Windows nicht verfügbar. Sitzungsnachrichten sind unter Windows nicht verfügbar.",
    business:
      "Business- und Enterprise-Konten (Meta Managed Accounts) können die Anmeldung im Browser nicht nutzen. Diese Konten brauchen einen API-Schlüssel.",
    code: "Gib diesen Code auf der Seite von Meta ein:",
    addConfirm:
      "Sahkarmi behält das Konto, das Muse Code jetzt nutzt, und startet eine neue Anmeldung bei Muse Code für ein weiteres Konto. Du kannst jederzeit zurückwechseln.",
    notes: "Hinweise zu Windows und Geschäftskonten",
    windowsShort: "Unter Windows nutzt Muse PowerShell.",
    businessShort: "Business- und Enterprise-Konten verbinden sich mit einem API-Schlüssel.",
    readsWrites: "Muse liest Dateien und schreibt im Ordner des Kollegen, ohne zu fragen.",
    beta: "Beta",
    copy: "Kopieren",
    copied: "Kopiert",
    missingWhat:
      "Muse Code ist ein eigenes Programm von Meta für Computer. Die Anmeldung bei Muse im Browser reicht nicht.",
    openInstall: "Installationsseite von Meta öffnen",
    ownCommand: "Metas eigener Befehl (selbst ausführen; Sahkarmi führt ihn nie aus):",
    step1: "Muse Code von Metas Seite installieren.",
    step2: "Muse Code einmal öffnen und dort anmelden.",
    step3: "Hierher zurückkommen und {check} drücken.",
    useKey: "Oder einen Meta-API-Schlüssel verwenden",
    installConsent:
      "Sahkarmi lädt Metas eigenes Installationsprogramm von dev.meta.ai herunter und führt es aus. Meta veröffentlicht dafür keine Prüfsumme.",
    installConnect: "Installieren und verbinden",
    installYourself: "Stattdessen selbst installieren",
    tryAgain: "Erneut versuchen",
  },
  es: {
    card: "Usa tu propio inicio de sesión de Muse Code en este equipo. Se aplican los términos de Meta para esa cuenta.",
    windows:
      "En Windows, Meta indica: PowerShell sustituye a Bash. La entrada de voz no está disponible en Windows. La mensajería de sesiones no está disponible en Windows.",
    business:
      "Las cuentas Business y Enterprise (Meta Managed Accounts) no pueden iniciar sesión en el navegador. Estas cuentas necesitan una clave de API.",
    code: "Introduce este código en la página de Meta:",
    addConfirm:
      "Sahkarmi conserva la cuenta de Muse Code en uso e inicia un nuevo inicio de sesión de Muse Code para otra cuenta. Puedes volver a cambiar cuando quieras.",
    notes: "Notas para Windows y cuentas de empresa",
    windowsShort: "En Windows, Muse usa PowerShell.",
    businessShort: "Las cuentas Business y Enterprise se conectan con una clave de API.",
    readsWrites: "Muse lee archivos, y escribe dentro de la carpeta del compañero, sin preguntar.",
    beta: "Beta",
    copy: "Copiar",
    copied: "Copiado",
    missingWhat:
      "Muse Code es un programa aparte de Meta para ordenadores. Iniciar sesión en Muse en el navegador no basta.",
    openInstall: "Abrir la página de instalación de Meta",
    ownCommand: "El comando propio de Meta (ejecútalo tú; Sahkarmi nunca lo ejecuta):",
    step1: "Instala Muse Code desde la página de Meta.",
    step2: "Abre Muse Code una vez e inicia sesión allí.",
    step3: "Vuelve aquí y pulsa {check}.",
    useKey: "O usa una clave de API de Meta",
    installConsent:
      "Sahkarmi descargará y ejecutará el instalador propio de Meta desde dev.meta.ai. Meta no publica una suma de verificación.",
    installConnect: "Instalar y conectar",
    installYourself: "Instálalo tú mismo",
    tryAgain: "Reintentar",
  },
  fr: {
    card: "Utilise votre propre connexion Muse Code sur cet ordinateur. Les conditions de Meta pour ce compte s'appliquent.",
    windows:
      "Sous Windows, Meta précise : PowerShell remplace Bash. La saisie vocale n'est pas disponible sous Windows. La messagerie entre sessions n'est pas disponible sous Windows.",
    business:
      "Les comptes Business et Enterprise (Meta Managed Accounts) ne peuvent pas se connecter dans le navigateur. Ces comptes ont besoin d'une clé API.",
    code: "Saisissez ce code sur la page de Meta :",
    addConfirm:
      "Sahkarmi garde le compte Muse Code utilisé et lance une nouvelle connexion Muse Code pour un autre compte. Vous pourrez revenir à tout moment.",
    notes: "Notes pour Windows et les comptes professionnels",
    windowsShort: "Sous Windows, Muse utilise PowerShell.",
    businessShort: "Les comptes Business et Enterprise se connectent avec une clé d’API.",
    readsWrites: "Muse lit des fichiers, et écrit dans le dossier du collègue, sans demander.",
    beta: "Bêta",
    copy: "Copier",
    copied: "Copié",
    missingWhat:
      "Muse Code est un programme distinct de Meta pour ordinateur. Se connecter à Muse dans un navigateur ne suffit pas.",
    openInstall: "Ouvrir la page d'installation de Meta",
    ownCommand: "La commande de Meta (à lancer vous-même ; Sahkarmi ne la lance jamais) :",
    step1: "Installez Muse Code depuis la page de Meta.",
    step2: "Ouvrez Muse Code une fois et connectez-vous.",
    step3: "Revenez ici et appuyez sur {check}.",
    useKey: "Ou utilisez une clé API Meta",
    installConsent:
      "Sahkarmi va télécharger et lancer l'installateur de Meta depuis dev.meta.ai. Meta ne publie pas de somme de contrôle.",
    installConnect: "Installer et connecter",
    installYourself: "L’installer vous-même",
    tryAgain: "Réessayer",
  },
  he: {
    card: "משתמש בכניסה שלך ל-Muse Code במחשב הזה. התנאים של Meta לחשבון הזה חלים.",
    windows:
      "ב-Windows, Meta מציינת: PowerShell מחליף את Bash. קלט קולי אינו זמין ב-Windows. הודעות בין סשנים אינן זמינות ב-Windows.",
    business:
      "חשבונות Business ו-Enterprise (Meta Managed Accounts) לא יכולים להיכנס דרך הדפדפן. החשבונות האלה צריכים מפתח API.",
    code: "הזן את הקוד הזה בדף של Meta:",
    addConfirm:
      "Sahkarmi שומר את חשבון Muse Code שבשימוש ומתחיל כניסה חדשה ל-Muse Code עבור חשבון נוסף. אפשר לחזור בכל עת.",
    notes: "הערות ל-Windows ולחשבונות עסקיים",
    windowsShort: "ב-Windows‏ Muse משתמש ב-PowerShell.",
    businessShort: "חשבונות Business ו-Enterprise מתחברים עם מפתח API.",
    readsWrites: "Muse קורא קבצים, וכותב בתוך התיקייה של העמית, בלי לשאול.",
    beta: "בטא",
    copy: "העתקה",
    copied: "הועתק",
    missingWhat: "Muse Code היא תוכנה נפרדת של Meta למחשב. כניסה ל-Muse בדפדפן לא מספיקה.",
    openInstall: "לפתוח את דף ההתקנה של Meta",
    ownCommand: "הפקודה של Meta עצמה (הריצו בעצמכם; Sahkarmi אף פעם לא מריץ אותה):",
    step1: "התקינו את Muse Code מהדף של Meta.",
    step2: "פתחו את Muse Code פעם אחת והתחברו בו.",
    step3: "חזרו לכאן ולחצו על {check}.",
    useKey: "או להשתמש במפתח API של Meta",
    installConsent:
      "Sahkarmi יוריד ויריץ את תוכנית ההתקנה של Meta מ-dev.meta.ai. Meta לא מפרסמת עבורה סכום ביקורת.",
    installConnect: "התקנה וחיבור",
    installYourself: "להתקין בעצמך במקום",
    tryAgain: "לנסות שוב",
  },
  it: {
    card: "Usa il tuo accesso a Muse Code su questo computer. Per quell'account valgono i termini di Meta.",
    windows:
      "Su Windows, Meta segnala: PowerShell sostituisce Bash. L'input vocale non è disponibile su Windows. La messaggistica tra sessioni non è disponibile su Windows.",
    business:
      "Gli account Business ed Enterprise (Meta Managed Accounts) non possono accedere dal browser. Questi account richiedono una chiave API.",
    code: "Inserisci questo codice nella pagina di Meta:",
    addConfirm:
      "Sahkarmi conserva l'account Muse Code in uso e avvia un nuovo accesso a Muse Code per un altro account. Puoi tornare indietro quando vuoi.",
    notes: "Note per Windows e account aziendali",
    windowsShort: "Su Windows Muse usa PowerShell.",
    businessShort: "Gli account Business ed Enterprise si collegano con una chiave API.",
    readsWrites: "Muse legge i file, e scrive nella cartella del collega, senza chiedere.",
    beta: "Beta",
    copy: "Copia",
    copied: "Copiato",
    missingWhat:
      "Muse Code è un programma separato di Meta per computer. Accedere a Muse nel browser non basta.",
    openInstall: "Apri la pagina di installazione di Meta",
    ownCommand: "Il comando di Meta (eseguilo tu; Sahkarmi non lo esegue mai):",
    step1: "Installa Muse Code dalla pagina di Meta.",
    step2: "Apri Muse Code una volta e accedi lì.",
    step3: "Torna qui e premi {check}.",
    useKey: "Oppure usa una chiave API di Meta",
    installConsent:
      "Sahkarmi scaricherà ed eseguirà il programma di installazione di Meta da dev.meta.ai. Meta non pubblica un checksum.",
    installConnect: "Installa e collega",
    installYourself: "Installalo tu",
    tryAgain: "Riprova",
  },
  ja: {
    card: "このコンピューターにあるあなた自身の Muse Code のサインインを使います。そのアカウントには Meta の規約が適用されます。",
    windows:
      "Windows について Meta の注記：Bash の代わりに PowerShell を使います。Windows では音声入力は使えません。Windows ではセッションメッセージングは使えません。",
    business:
      "Business と Enterprise のアカウント（Meta Managed Accounts）はブラウザーでのサインインを使えません。これらのアカウントには API キーが必要です。",
    code: "Meta のページでこのコードを入力してください：",
    addConfirm:
      "Sahkarmi は使用中の Muse Code アカウントを残したまま、別のアカウント用に Muse Code の新しいサインインを始めます。いつでも元に戻せます。",
    notes: "Windows とビジネスアカウントの注意",
    windowsShort: "Windows では Muse は PowerShell を使います。",
    businessShort: "Business と Enterprise のアカウントは API キーで接続します。",
    readsWrites: "Muse は確認なしでファイルを読み、同僚のフォルダ内に書き込みます。",
    beta: "ベータ",
    copy: "コピー",
    copied: "コピーしました",
    missingWhat:
      "Muse Code はパソコン用の Meta の別プログラムです。ブラウザで Muse にサインインするだけでは足りません。",
    openInstall: "Meta のインストールページを開く",
    ownCommand: "Meta 自身のコマンド(ご自身で実行してください。Sahkarmi は実行しません):",
    step1: "Meta のページから Muse Code をインストールします。",
    step2: "Muse Code を一度開いて、そこでサインインします。",
    step3: "ここに戻って{check}を押します。",
    useKey: "または Meta の API キーを使う",
    installConsent:
      "Sahkarmi が dev.meta.ai から Meta 自身のインストーラーをダウンロードして実行します。Meta はチェックサムを公開していません。",
    installConnect: "インストールして接続",
    installYourself: "自分でインストールする",
    tryAgain: "もう一度試す",
  },
  ko: {
    card: "이 컴퓨터에 있는 본인의 Muse Code 로그인을 사용합니다. 해당 계정에는 Meta의 약관이 적용됩니다.",
    windows:
      "Windows에 대한 Meta의 안내: Bash 대신 PowerShell을 사용합니다. Windows에서는 음성 입력을 사용할 수 없습니다. Windows에서는 세션 메시징을 사용할 수 없습니다.",
    business:
      "Business 및 Enterprise 계정(Meta Managed Accounts)은 브라우저 로그인을 사용할 수 없습니다. 이 계정에는 API 키가 필요합니다.",
    code: "Meta 페이지에 이 코드를 입력하세요:",
    addConfirm:
      "Sahkarmi는 사용 중인 Muse Code 계정을 보관하고 다른 계정을 위해 새 Muse Code 로그인을 시작합니다. 언제든지 다시 바꿀 수 있습니다.",
    notes: "Windows 및 비즈니스 계정 안내",
    windowsShort: "Windows에서 Muse는 PowerShell을 사용합니다.",
    businessShort: "Business 및 Enterprise 계정은 API 키로 연결합니다.",
    readsWrites: "Muse는 묻지 않고 파일을 읽고, 동료의 폴더 안에 씁니다.",
    beta: "베타",
    copy: "복사",
    copied: "복사됨",
    missingWhat:
      "Muse Code는 컴퓨터용 Meta의 별도 프로그램입니다. 브라우저에서 Muse에 로그인하는 것만으로는 부족합니다.",
    openInstall: "Meta 설치 페이지 열기",
    ownCommand: "Meta의 자체 명령(직접 실행하세요. Sahkarmi는 절대 실행하지 않습니다):",
    step1: "Meta 페이지에서 Muse Code를 설치하세요.",
    step2: "Muse Code를 한 번 열고 거기서 로그인하세요.",
    step3: "여기로 돌아와 {check}을 누르세요.",
    useKey: "또는 Meta API 키 사용",
    installConsent:
      "Sahkarmi가 dev.meta.ai에서 Meta의 자체 설치 프로그램을 내려받아 실행합니다. Meta는 체크섬을 공개하지 않습니다.",
    installConnect: "설치하고 연결",
    installYourself: "직접 설치하기",
    tryAgain: "다시 시도",
  },
  nl: {
    card: "Gebruikt je eigen aanmelding bij Muse Code op deze computer. Voor dat account gelden de voorwaarden van Meta.",
    windows:
      "Op Windows meldt Meta: PowerShell vervangt Bash. Spraakinvoer is niet beschikbaar op Windows. Sessieberichten zijn niet beschikbaar op Windows.",
    business:
      "Business- en Enterprise-accounts (Meta Managed Accounts) kunnen niet via de browser aanmelden. Deze accounts hebben een API-sleutel nodig.",
    code: "Voer deze code in op de pagina van Meta:",
    addConfirm:
      "Sahkarmi bewaart het account dat Muse Code nu gebruikt en start een nieuwe aanmelding bij Muse Code voor een ander account. Je kunt altijd terugwisselen.",
    notes: "Opmerkingen voor Windows en zakelijke accounts",
    windowsShort: "Op Windows gebruikt Muse PowerShell.",
    businessShort: "Business- en Enterprise-accounts verbinden met een API-sleutel.",
    readsWrites: "Muse leest bestanden, en schrijft in de map van de collega, zonder te vragen.",
    beta: "Bèta",
    copy: "Kopiëren",
    copied: "Gekopieerd",
    missingWhat:
      "Muse Code is een apart programma van Meta voor computers. Inloggen bij Muse in een browser is niet genoeg.",
    openInstall: "Installatiepagina van Meta openen",
    ownCommand: "Metas eigen opdracht (voer hem zelf uit; Sahkarmi voert hem nooit uit):",
    step1: "Installeer Muse Code via de pagina van Meta.",
    step2: "Open Muse Code één keer en log daar in.",
    step3: "Kom hier terug en druk op {check}.",
    useKey: "Of gebruik een Meta-API-sleutel",
    installConsent:
      "Sahkarmi downloadt Meta's eigen installatieprogramma van dev.meta.ai en voert het uit. Meta publiceert er geen controlesom voor.",
    installConnect: "Installeren en verbinden",
    installYourself: "Zelf installeren",
    tryAgain: "Opnieuw proberen",
  },
  pl: {
    card: "Używa Twojego własnego logowania do Muse Code na tym komputerze. Dla tego konta obowiązują warunki Meta.",
    windows:
      "W systemie Windows Meta zaznacza: PowerShell zastępuje Bash. Wprowadzanie głosowe jest niedostępne w systemie Windows. Wiadomości między sesjami są niedostępne w systemie Windows.",
    business:
      "Konta Business i Enterprise (Meta Managed Accounts) nie mogą logować się w przeglądarce. Te konta potrzebują klucza API.",
    code: "Wpisz ten kod na stronie Meta:",
    addConfirm:
      "Sahkarmi zachowa używane konto Muse Code i rozpocznie nowe logowanie do Muse Code dla innego konta. W każdej chwili możesz wrócić.",
    notes: "Uwagi dla Windows i kont firmowych",
    windowsShort: "W systemie Windows Muse używa PowerShell.",
    businessShort: "Konta Business i Enterprise łączą się kluczem API.",
    readsWrites: "Muse czyta pliki i zapisuje w folderze współpracownika, nie pytając.",
    beta: "Beta",
    copy: "Kopiuj",
    copied: "Skopiowano",
    missingWhat:
      "Muse Code to osobny program Meta na komputer. Samo zalogowanie się do Muse w przeglądarce nie wystarczy.",
    openInstall: "Otwórz stronę instalacji Meta",
    ownCommand: "Polecenie samej Meta (uruchom je sam; Sahkarmi nigdy go nie uruchamia):",
    step1: "Zainstaluj Muse Code ze strony Meta.",
    step2: "Otwórz raz Muse Code i zaloguj się w nim.",
    step3: "Wróć tutaj i naciśnij {check}.",
    useKey: "Albo użyj klucza API Meta",
    installConsent:
      "Sahkarmi pobierze i uruchomi instalator Meta z dev.meta.ai. Meta nie publikuje dla niego sumy kontrolnej.",
    installConnect: "Zainstaluj i połącz",
    installYourself: "Zainstaluj samodzielnie",
    tryAgain: "Spróbuj ponownie",
  },
  pt: {
    card: "Usa o seu próprio login do Muse Code neste computador. Os termos da Meta para essa conta se aplicam.",
    windows:
      "No Windows, a Meta informa: o PowerShell substitui o Bash. A entrada de voz não está disponível no Windows. As mensagens entre sessões não estão disponíveis no Windows.",
    business:
      "Contas Business e Enterprise (Meta Managed Accounts) não podem usar o login pelo navegador. Essas contas precisam de uma chave de API.",
    code: "Digite este código na página da Meta:",
    addConfirm:
      "O Sahkarmi mantém a conta do Muse Code em uso e inicia um novo login do Muse Code para outra conta. Você pode voltar a qualquer momento.",
    notes: "Notas para Windows e contas empresariais",
    windowsShort: "No Windows, o Muse usa o PowerShell.",
    businessShort: "Contas Business e Enterprise se conectam com uma chave de API.",
    readsWrites: "O Muse lê arquivos, e grava dentro da pasta do colega, sem perguntar.",
    beta: "Beta",
    copy: "Copiar",
    copied: "Copiado",
    missingWhat:
      "Muse Code é um programa separado da Meta para computadores. Entrar no Muse pelo navegador não basta.",
    openInstall: "Abrir a página de instalação da Meta",
    ownCommand: "O comando da própria Meta (execute você mesmo; o Sahkarmi nunca o executa):",
    step1: "Instale o Muse Code pela página da Meta.",
    step2: "Abra o Muse Code uma vez e entre nele.",
    step3: "Volte aqui e pressione {check}.",
    useKey: "Ou use uma chave de API da Meta",
    installConsent:
      "O Sahkarmi vai baixar e executar o instalador da própria Meta em dev.meta.ai. A Meta não publica um checksum para ele.",
    installConnect: "Instalar e conectar",
    installYourself: "Instalar você mesmo",
    tryAgain: "Tentar de novo",
  },
  ru: {
    card: "Использует ваш собственный вход в Muse Code на этом компьютере. Для этой учётной записи действуют условия Meta.",
    windows:
      "Для Windows Meta указывает: вместо Bash используется PowerShell. Голосовой ввод недоступен в Windows. Обмен сообщениями между сеансами недоступен в Windows.",
    business:
      "Учётные записи Business и Enterprise (Meta Managed Accounts) не могут входить через браузер. Для них нужен ключ API.",
    code: "Введите этот код на странице Meta:",
    addConfirm:
      "Sahkarmi сохранит текущую учётную запись Muse Code и начнёт новый вход в Muse Code для другой учётной записи. Вернуться можно в любой момент.",
    notes: "Заметки для Windows и бизнес-аккаунтов",
    windowsShort: "В Windows Muse использует PowerShell.",
    businessShort: "Аккаунты Business и Enterprise подключаются по ключу API.",
    readsWrites: "Muse читает файлы и пишет в папке коллеги, не спрашивая.",
    beta: "Бета",
    copy: "Копировать",
    copied: "Скопировано",
    missingWhat:
      "Muse Code — отдельная программа Meta для компьютера. Входа в Muse в браузере недостаточно.",
    openInstall: "Открыть страницу установки Meta",
    ownCommand: "Собственная команда Meta (запустите её сами; Sahkarmi её никогда не запускает):",
    step1: "Установите Muse Code со страницы Meta.",
    step2: "Откройте Muse Code один раз и войдите в нём.",
    step3: "Вернитесь сюда и нажмите {check}.",
    useKey: "Или используйте ключ API Meta",
    installConsent:
      "Sahkarmi скачает и запустит установщик Meta с dev.meta.ai. Meta не публикует для него контрольную сумму.",
    installConnect: "Установить и подключить",
    installYourself: "Установить самому",
    tryAgain: "Повторить",
  },
  tr: {
    card: "Bu bilgisayardaki kendi Muse Code oturum açma bilgilerinizi kullanır. Bu hesap için Meta'nın koşulları geçerlidir.",
    windows:
      "Windows için Meta'nın notu: Bash yerine PowerShell kullanılır. Windows'ta sesli giriş kullanılamaz. Windows'ta oturum mesajlaşması kullanılamaz.",
    business:
      "Business ve Enterprise hesapları (Meta Managed Accounts) tarayıcıyla oturum açamaz. Bu hesaplar bir API anahtarı gerektirir.",
    code: "Bu kodu Meta'nın sayfasına girin:",
    addConfirm:
      "Sahkarmi kullanılan Muse Code hesabını saklar ve başka bir hesap için yeni bir Muse Code oturum açma işlemi başlatır. İstediğiniz zaman geri dönebilirsiniz.",
    notes: "Windows ve iş hesapları için notlar",
    windowsShort: "Windows'ta Muse PowerShell kullanır.",
    businessShort: "Business ve Enterprise hesapları bir API anahtarıyla bağlanır.",
    readsWrites: "Muse sormadan dosyaları okur ve iş arkadaşının klasörüne yazar.",
    beta: "Beta",
    copy: "Kopyala",
    copied: "Kopyalandı",
    missingWhat:
      "Muse Code, Meta'nın bilgisayarlar için ayrı programıdır. Tarayıcıda Muse'a giriş yapmak yetmez.",
    openInstall: "Meta'nın kurulum sayfasını aç",
    ownCommand: "Meta'nın kendi komutu (kendiniz çalıştırın; Sahkarmi asla çalıştırmaz):",
    step1: "Muse Code'u Meta'nın sayfasından kurun.",
    step2: "Muse Code'u bir kez açıp orada giriş yapın.",
    step3: "Buraya dönüp {check}'ye basın.",
    useKey: "Ya da bir Meta API anahtarı kullanın",
    installConsent:
      "Sahkarmi, Meta'nın kendi yükleyicisini dev.meta.ai'den indirip çalıştıracak. Meta bunun için bir sağlama toplamı yayınlamıyor.",
    installConnect: "Yükle ve bağlan",
    installYourself: "Kendiniz yükleyin",
    tryAgain: "Tekrar dene",
  },
  zh: {
    card: "使用你在这台电脑上自己的 Muse Code 登录。该账号适用 Meta 的条款。",
    windows:
      "关于 Windows，Meta 说明：PowerShell 取代 Bash。Windows 上无法使用语音输入。Windows 上无法使用会话消息。",
    business:
      "Business 和 Enterprise 账号（Meta Managed Accounts）不能使用浏览器登录。这些账号需要 API 密钥。",
    code: "请在 Meta 的页面输入此代码：",
    addConfirm:
      "Sahkarmi 会保留正在使用的 Muse Code 账号，并为另一个账号开始新的 Muse Code 登录。你可以随时切换回来。",
    notes: "Windows 和企业账户说明",
    windowsShort: "在 Windows 上,Muse 使用 PowerShell。",
    businessShort: "Business 和 Enterprise 账户通过 API 密钥连接。",
    readsWrites: "Muse 会不经询问读取文件,并在同事的文件夹内写入。",
    beta: "测试版",
    copy: "复制",
    copied: "已复制",
    missingWhat: "Muse Code 是 Meta 为电脑提供的独立程序。仅在浏览器中登录 Muse 是不够的。",
    openInstall: "打开 Meta 的安装页面",
    ownCommand: "Meta 自己的命令(请自行运行;Sahkarmi 从不运行它):",
    step1: "从 Meta 的页面安装 Muse Code。",
    step2: "打开一次 Muse Code 并在其中登录。",
    step3: "回到这里并点击{check}。",
    useKey: "或使用 Meta API 密钥",
    installConsent:
      "Sahkarmi 将从 dev.meta.ai 下载并运行 Meta 自己的安装程序。Meta 未公布其校验和。",
    installConnect: "安装并连接",
    installYourself: "改为自行安装",
    tryAgain: "重试",
  },
};

export function museCodeText(language: string): MuseCodeText {
  return MUSE_CODE_TEXT[language] ?? (MUSE_CODE_TEXT.en as MuseCodeText);
}
