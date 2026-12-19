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
  },
};

export function museCodeText(language: string): MuseCodeText {
  return MUSE_CODE_TEXT[language] ?? (MUSE_CODE_TEXT.en as MuseCodeText);
}
