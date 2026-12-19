/**
 * What's new in 0.42.0, for people updating from 0.41 (17 languages; loads with the dialog).
 * Names and places changed: the new look, "Hands-on" is now Open Dive, and the performance level.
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
    [
      "Hands-on is now Open Dive",
      "Talk to a coworker while it sees your screen: Open Dive in the top bar, or on a coworker.",
    ],
    [
      "Performance level",
      "Sahkarmi fits this computer by itself. You can see or change it in Settings.",
    ],
  ),
  hi: text(
    "नया",
    ["नया रूप", "शांत पेज, हर जगह एक ही शैली, और ऊपर हर हब के टैब वाली पट्टी। आपका सब कुछ यहीं है।"],
    [
      "Hands-on अब Open Dive है",
      "स्क्रीन देखते हुए साथी से बात करें: ऊपर की पट्टी में Open Dive, या किसी साथी पर।",
    ],
    ["परफ़ॉर्मेंस लेवल", "Sahkarmi खुद को इस कंप्यूटर के हिसाब से ढालता है। इसे सेटिंग्स में देख या बदल सकते हैं।"],
  ),
  bn: text(
    "নতুন",
    [
      "নতুন চেহারা",
      "শান্ত পেজ, সব জায়গায় এক স্টাইল, আর উপরে প্রতিটি হাবের ট্যাবসহ একটি বার। আপনার সবকিছু এখানেই আছে।",
    ],
    [
      "Hands-on এখন Open Dive",
      "স্ক্রিন দেখিয়ে সহকর্মীর সঙ্গে কথা বলুন: উপরের বারে Open Dive, বা কোনো সহকর্মীর উপর।",
    ],
    ["পারফরম্যান্স লেভেল", "Sahkarmi নিজেই এই কম্পিউটারের সঙ্গে মানিয়ে নেয়। সেটিংসে দেখতে বা বদলাতে পারেন।"],
  ),
  ar: text(
    "جديد",
    [
      "مظهر جديد",
      "صفحات أهدأ، وأسلوب واحد في كل مكان، وشريط علوي فيه تبويبات كل قسم. كل ما لديك ما زال هنا.",
    ],
    [
      "Hands-on أصبح Open Dive",
      "تحدّث مع زميل وهو يرى شاشتك: Open Dive في الشريط العلوي، أو على أحد الزملاء.",
    ],
    ["مستوى الأداء", "يتكيّف Sahkarmi مع هذا الكمبيوتر بنفسه. يمكنك رؤيته أو تغييره في الإعدادات."],
  ),
  de: text(
    "Neu",
    [
      "Ein neues Aussehen",
      "Ruhigere Seiten, ein Stil überall und oben eine Leiste mit den Reitern jedes Bereichs. Alles, was du hattest, ist noch da.",
    ],
    [
      "Hands-on heißt jetzt Open Dive",
      "Sprich mit einem Kollegen, während er deinen Bildschirm sieht: Open Dive in der oberen Leiste oder bei einem Kollegen.",
    ],
    [
      "Leistungsstufe",
      "Sahkarmi passt sich diesem Computer selbst an. Ansehen oder ändern kannst du es in den Einstellungen.",
    ],
  ),
  es: text(
    "Nuevo",
    [
      "Un aspecto nuevo",
      "Páginas más tranquilas, un solo estilo en todas partes y una barra superior con las pestañas de cada sección. Todo lo que tenías sigue aquí.",
    ],
    [
      "Hands-on ahora es Open Dive",
      "Habla con un compañero mientras ve tu pantalla: Open Dive en la barra superior o en un compañero.",
    ],
    [
      "Nivel de rendimiento",
      "Sahkarmi se ajusta solo a este equipo. Puedes verlo o cambiarlo en Ajustes.",
    ],
  ),
  fr: text(
    "Nouveau",
    [
      "Un nouveau look",
      "Des pages plus calmes, un seul style partout et une barre en haut avec les onglets de chaque espace. Tout ce que vous aviez est toujours là.",
    ],
    [
      "Hands-on s’appelle maintenant Open Dive",
      "Parlez à un collègue pendant qu’il voit votre écran : Open Dive dans la barre du haut, ou sur un collègue.",
    ],
    [
      "Niveau de performance",
      "Sahkarmi s’adapte tout seul à cet ordinateur. Vous pouvez le voir ou le changer dans les Réglages.",
    ],
  ),
  he: text(
    "חדש",
    [
      "מראה חדש",
      "דפים רגועים יותר, סגנון אחד בכל מקום וסרגל עליון עם הלשוניות של כל אזור. כל מה שהיה לך עדיין כאן.",
    ],
    [
      "Hands-on נקרא עכשיו Open Dive",
      "דברו עם עמית בזמן שהוא רואה את המסך: Open Dive בסרגל העליון, או על עמית.",
    ],
    ["רמת ביצועים", "Sahkarmi מתאים את עצמו למחשב הזה. אפשר לראות או לשנות זאת בהגדרות."],
  ),
  it: text(
    "Novità",
    [
      "Un aspetto nuovo",
      "Pagine più calme, un solo stile ovunque e una barra in alto con le schede di ogni sezione. Tutto ciò che avevi è ancora qui.",
    ],
    [
      "Hands-on ora si chiama Open Dive",
      "Parla con un collega mentre vede il tuo schermo: Open Dive nella barra in alto, o su un collega.",
    ],
    [
      "Livello di prestazioni",
      "Sahkarmi si adatta da solo a questo computer. Puoi vederlo o cambiarlo nelle Impostazioni.",
    ],
  ),
  ja: text(
    "新機能",
    [
      "新しいデザイン",
      "落ち着いたページ、どこでも同じスタイル、各ハブのタブが並ぶ上部バー。これまでのものはすべてそのままです。",
    ],
    [
      "Hands-on は Open Dive になりました",
      "画面を見せながら同僚と話せます: 上部バーの Open Dive、または同僚から。",
    ],
    [
      "パフォーマンスレベル",
      "Sahkarmi はこのコンピュータに自動で合わせます。設定で確認・変更できます。",
    ],
  ),
  ko: text(
    "새 기능",
    [
      "새로운 모습",
      "차분한 페이지, 어디서나 같은 스타일, 각 허브의 탭이 있는 상단 바. 기존의 모든 것은 그대로 있습니다.",
    ],
    [
      "Hands-on이 이제 Open Dive입니다",
      "화면을 보여 주며 동료와 대화하세요: 상단 바의 Open Dive 또는 동료에서.",
    ],
    ["성능 수준", "Sahkarmi가 이 컴퓨터에 스스로 맞춥니다. 설정에서 보거나 바꿀 수 있습니다."],
  ),
  nl: text(
    "Nieuw",
    [
      "Een nieuwe look",
      "Rustigere pagina's, één stijl overal en bovenaan een balk met de tabbladen van elk onderdeel. Alles wat je had, is er nog.",
    ],
    [
      "Hands-on heet nu Open Dive",
      "Praat met een collega terwijl die je scherm ziet: Open Dive in de bovenbalk, of bij een collega.",
    ],
    [
      "Prestatieniveau",
      "Sahkarmi past zich zelf aan deze computer aan. Je kunt het bekijken of wijzigen in Instellingen.",
    ],
  ),
  pl: text(
    "Nowość",
    [
      "Nowy wygląd",
      "Spokojniejsze strony, jeden styl wszędzie i górny pasek z kartami każdej części. Wszystko, co miałeś, nadal tu jest.",
    ],
    [
      "Hands-on to teraz Open Dive",
      "Rozmawiaj ze współpracownikiem, gdy widzi twój ekran: Open Dive na górnym pasku lub przy współpracowniku.",
    ],
    [
      "Poziom wydajności",
      "Sahkarmi sam dopasowuje się do tego komputera. Możesz to sprawdzić lub zmienić w Ustawieniach.",
    ],
  ),
  pt: text(
    "Novo",
    [
      "Um visual novo",
      "Páginas mais calmas, um só estilo em todo lugar e uma barra no topo com as abas de cada área. Tudo o que você tinha continua aqui.",
    ],
    [
      "Hands-on agora é Open Dive",
      "Fale com um colega enquanto ele vê sua tela: Open Dive na barra superior, ou em um colega.",
    ],
    [
      "Nível de desempenho",
      "O Sahkarmi se ajusta sozinho a este computador. Você pode ver ou mudar isso nas Configurações.",
    ],
  ),
  ru: text(
    "Новое",
    [
      "Новый вид",
      "Спокойные страницы, один стиль везде и верхняя панель с вкладками каждого раздела. Всё, что у вас было, на месте.",
    ],
    [
      "Hands-on теперь Open Dive",
      "Говорите с коллегой, пока он видит ваш экран: Open Dive на верхней панели или у коллеги.",
    ],
    [
      "Уровень производительности",
      "Sahkarmi сам подстраивается под этот компьютер. Посмотреть или изменить это можно в настройках.",
    ],
  ),
  tr: text(
    "Yeni",
    [
      "Yeni bir görünüm",
      "Daha sakin sayfalar, her yerde tek stil ve üstte her bölümün sekmelerini taşıyan bir çubuk. Sahip olduğunuz her şey yerinde.",
    ],
    [
      "Hands-on artık Open Dive",
      "Ekranınızı görürken bir iş arkadaşıyla konuşun: üst çubukta Open Dive veya bir iş arkadaşında.",
    ],
    [
      "Performans seviyesi",
      "Sahkarmi kendini bu bilgisayara göre ayarlar. Ayarlar'da görebilir veya değiştirebilirsiniz.",
    ],
  ),
  zh: text(
    "新功能",
    ["全新外观", "更安静的页面、处处统一的风格,以及顶部带有各板块标签的栏。你原有的一切都还在。"],
    ["Hands-on 现在叫 Open Dive", "让同事看着你的屏幕与你交谈:顶部栏的 Open Dive,或在同事上打开。"],
    ["性能级别", "Sahkarmi 会自动适配这台电脑。可在设置中查看或更改。"],
  ),
};
