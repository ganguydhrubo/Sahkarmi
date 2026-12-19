/**
 * What's new in 0.42.0, for people updating from 0.41 (17 languages; loads with the dialog).
 * Names and places changed: the new look, Open Dive, and fitting the computer.
 */
export interface WhatsNewItem {
  icon: string;
  title: string;
  desc: string;
}

export interface WhatsNewText {
  badge: string;
  items: [WhatsNewItem, WhatsNewItem, WhatsNewItem];
}

const ICONS = ["✨", "📞", "⚡"] as const;

function text(
  badge: string,
  look: [string, string],
  call: [string, string],
  level: [string, string],
): WhatsNewText {
  return {
    badge,
    items: [
      { icon: ICONS[0], title: look[0], desc: look[1] },
      { icon: ICONS[1], title: call[0], desc: call[1] },
      { icon: ICONS[2], title: level[0], desc: level[1] },
    ],
  };
}

export const WHATS_NEW_042: Record<string, WhatsNewText> = {
  en: text(
    "New",
    [
      "A new look",
      "Calmer pages, one style everywhere, and a top bar with each hub's tabs. Everything you had is still here.",
    ],
    ["Open Dive", "Talk to a coworker while it sees your screen. Start it from the top bar."],
    [
      "Fits your computer",
      "Sahkarmi sets itself for this computer's memory, so it stays smooth. See or change it in Settings.",
    ],
  ),
  hi: text(
    "नया",
    ["नया रूप", "शांत पेज, हर जगह एक ही शैली, और ऊपर हर हब के टैब वाली पट्टी। आपका सब कुछ यहीं है।"],
    ["Open Dive", "स्क्रीन देखते हुए साथी से बात करें। इसे ऊपर की पट्टी से शुरू करें।"],
    [
      "आपके कंप्यूटर के हिसाब से",
      "Sahkarmi इस कंप्यूटर की मेमोरी के हिसाब से खुद को ढालता है, ताकि सब आसानी से चले। सेटिंग्स में देखें या बदलें।",
    ],
  ),
  bn: text(
    "নতুন",
    [
      "নতুন চেহারা",
      "শান্ত পেজ, সব জায়গায় এক স্টাইল, আর উপরে প্রতিটি হাবের ট্যাবসহ একটি বার। আপনার সবকিছু এখানেই আছে।",
    ],
    ["Open Dive", "সহকর্মী আপনার স্ক্রিন দেখার সময় তার সঙ্গে কথা বলুন। উপরের বার থেকে শুরু করুন।"],
    [
      "আপনার কম্পিউটারের মাপে",
      "Sahkarmi এই কম্পিউটারের মেমরি অনুযায়ী নিজেকে সাজায়, যাতে সব মসৃণ চলে। সেটিংসে দেখুন বা বদলান।",
    ],
  ),
  ar: text(
    "جديد",
    [
      "مظهر جديد",
      "صفحات أهدأ، وأسلوب واحد في كل مكان، وشريط علوي فيه تبويبات كل قسم. كل ما لديك ما زال هنا.",
    ],
    ["Open Dive", "تحدّث مع زميل وهو يرى شاشتك. ابدأه من الشريط العلوي."],
    [
      "يناسب جهازك",
      "يضبط Sahkarmi نفسه حسب ذاكرة هذا الكمبيوتر ليبقى سلسًا. اعرضه أو غيّره في الإعدادات.",
    ],
  ),
  de: text(
    "Neu",
    [
      "Ein neues Aussehen",
      "Ruhigere Seiten, ein Stil überall und oben eine Leiste mit den Reitern jedes Bereichs. Alles, was du hattest, ist noch da.",
    ],
    [
      "Open Dive",
      "Sprich mit einem Kollegen, während er deinen Bildschirm sieht. Starte es in der oberen Leiste.",
    ],
    [
      "Passt zu deinem Computer",
      "Sahkarmi stellt sich auf den Speicher dieses Computers ein und bleibt so flüssig. Ansehen oder ändern in den Einstellungen.",
    ],
  ),
  es: text(
    "Nuevo",
    [
      "Un aspecto nuevo",
      "Páginas más tranquilas, un solo estilo en todas partes y una barra superior con las pestañas de cada sección. Todo lo que tenías sigue aquí.",
    ],
    [
      "Open Dive",
      "Habla con un compañero mientras ve tu pantalla. Empieza desde la barra superior.",
    ],
    [
      "Se adapta a tu ordenador",
      "Sahkarmi se ajusta a la memoria de este ordenador para ir fluido. Míralo o cámbialo en Ajustes.",
    ],
  ),
  fr: text(
    "Nouveau",
    [
      "Un nouveau look",
      "Des pages plus calmes, un seul style partout et une barre en haut avec les onglets de chaque espace. Tout ce que vous aviez est toujours là.",
    ],
    [
      "Open Dive",
      "Parlez à un collègue pendant qu’il voit votre écran. Lancez-le depuis la barre du haut.",
    ],
    [
      "Adapté à votre ordinateur",
      "Sahkarmi s’ajuste à la mémoire de cet ordinateur pour rester fluide. À voir ou changer dans les Réglages.",
    ],
  ),
  he: text(
    "חדש",
    [
      "מראה חדש",
      "דפים רגועים יותר, סגנון אחד בכל מקום וסרגל עליון עם הלשוניות של כל אזור. כל מה שהיה לך עדיין כאן.",
    ],
    ["Open Dive", "דברו עם עמית בזמן שהוא רואה את המסך. התחילו מהסרגל העליון."],
    [
      "מותאם למחשב שלך",
      "Sahkarmi מתאים את עצמו לזיכרון של המחשב הזה כדי לרוץ חלק. אפשר לראות או לשנות בהגדרות.",
    ],
  ),
  it: text(
    "Novità",
    [
      "Un aspetto nuovo",
      "Pagine più calme, un solo stile ovunque e una barra in alto con le schede di ogni sezione. Tutto ciò che avevi è ancora qui.",
    ],
    ["Open Dive", "Parla con un collega mentre vede il tuo schermo. Avvialo dalla barra in alto."],
    [
      "Adatto al tuo computer",
      "Sahkarmi si regola sulla memoria di questo computer per restare fluido. Guardalo o cambialo nelle Impostazioni.",
    ],
  ),
  ja: text(
    "新機能",
    [
      "新しいデザイン",
      "落ち着いたページ、どこでも同じスタイル、各ハブのタブが並ぶ上部バー。これまでのものはすべてそのままです。",
    ],
    ["Open Dive", "画面を見てもらいながら同僚と話せます。上部バーから始めます。"],
    [
      "パソコンに合わせて",
      "Sahkarmi はこのパソコンのメモリに合わせて自分を調整し、なめらかに動きます。設定で確認・変更できます。",
    ],
  ),
  ko: text(
    "새 기능",
    [
      "새로운 모습",
      "차분한 페이지, 어디서나 같은 스타일, 각 허브의 탭이 있는 상단 바. 기존의 모든 것은 그대로 있습니다.",
    ],
    ["Open Dive", "동료가 화면을 보는 동안 대화하세요. 상단 바에서 시작합니다."],
    [
      "내 컴퓨터에 맞게",
      "Sahkarmi가 이 컴퓨터의 메모리에 맞춰 스스로 조정해 부드럽게 동작합니다. 설정에서 보거나 바꿀 수 있습니다.",
    ],
  ),
  nl: text(
    "Nieuw",
    [
      "Een nieuwe look",
      "Rustigere pagina's, één stijl overal en bovenaan een balk met de tabbladen van elk onderdeel. Alles wat je had, is er nog.",
    ],
    ["Open Dive", "Praat met een collega terwijl die je scherm ziet. Start het in de bovenbalk."],
    [
      "Past bij je computer",
      "Sahkarmi stemt zich af op het geheugen van deze computer, zodat alles soepel loopt. Bekijk of wijzig het in Instellingen.",
    ],
  ),
  pl: text(
    "Nowość",
    [
      "Nowy wygląd",
      "Spokojniejsze strony, jeden styl wszędzie i górny pasek z kartami każdej części. Wszystko, co miałeś, nadal tu jest.",
    ],
    [
      "Open Dive",
      "Rozmawiaj ze współpracownikiem, gdy widzi twój ekran. Uruchom to z górnego paska.",
    ],
    [
      "Dopasowany do komputera",
      "Sahkarmi dopasowuje się do pamięci tego komputera, żeby działać płynnie. Zobacz lub zmień w Ustawieniach.",
    ],
  ),
  pt: text(
    "Novo",
    [
      "Um visual novo",
      "Páginas mais calmas, um só estilo em todo lugar e uma barra no topo com as abas de cada área. Tudo o que você tinha continua aqui.",
    ],
    ["Open Dive", "Fale com um colega enquanto ele vê sua tela. Comece pela barra superior."],
    [
      "Feito para o seu computador",
      "O Sahkarmi se ajusta à memória deste computador para continuar leve. Veja ou altere em Configurações.",
    ],
  ),
  ru: text(
    "Новое",
    [
      "Новый вид",
      "Спокойные страницы, один стиль везде и верхняя панель с вкладками каждого раздела. Всё, что у вас было, на месте.",
    ],
    ["Open Dive", "Говорите с коллегой, пока он видит ваш экран. Запускается с верхней панели."],
    [
      "Под ваш компьютер",
      "Sahkarmi подстраивается под память этого компьютера, чтобы работать плавно. Посмотреть или изменить можно в настройках.",
    ],
  ),
  tr: text(
    "Yeni",
    [
      "Yeni bir görünüm",
      "Daha sakin sayfalar, her yerde tek stil ve üstte her bölümün sekmelerini taşıyan bir çubuk. Sahip olduğunuz her şey yerinde.",
    ],
    ["Open Dive", "Ekranınızı görürken bir iş arkadaşıyla konuşun. Üst çubuktan başlatın."],
    [
      "Bilgisayarınıza uygun",
      "Sahkarmi bu bilgisayarın belleğine göre kendini ayarlar ve akıcı kalır. Ayarlar'da görün veya değiştirin.",
    ],
  ),
  zh: text(
    "新功能",
    ["全新外观", "更安静的页面、处处统一的风格,以及顶部带有各板块标签的栏。你原有的一切都还在。"],
    ["Open Dive", "让同事看着你的屏幕与你交谈。从顶部栏开始。"],
    ["适合你的电脑", "Sahkarmi 会按这台电脑的内存自行调整,保持流畅。可在设置中查看或更改。"],
  ),
};
