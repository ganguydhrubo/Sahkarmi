/** Settings › Features, "Performance level" (the light way), in the 17 languages. */
export interface StepText {
  label: string;
  light: string;
  standard: string;
  strong: string;
  memory: string;
  cores: string;
  free: string;
  fits: string;
  chosen: string;
  planLight: string;
  planMemory: string;
  auto: string;
  autoMore: string;
  nowLine: string;
  mixHint: string;
}

export const STEP_TEXT: Record<string, StepText> = {
  en: {
    label: "Performance level",
    light: "Light",
    standard: "Standard",
    strong: "Strong",
    memory: "this computer has {gb} GB of memory",
    cores: "this computer has {cores} processor cores",
    free: "little memory was free at start ({free} GB)",
    fits: "this computer has {gb} GB of memory and {cores} cores",
    chosen: "you chose it",
    planLight:
      "One coworker's AI works at a time and the others wait their turn. No warm-up, less motion.",
    planMemory: "Free memory decides how many work at once, up to your number.",
    auto: "Automatic (recommended)",
    autoMore: "Close other apps and more coworkers can work at once.",
    nowLine: "{n} can work now: {claude} on Claude, {shared} on shared AIs. {gb} GB is free.",
    mixHint:
      "Your whole team is on Claude, and each Claude coworker needs its own program. A coworker on another AI needs much less memory, so more can work at the same time.",
  },
  bn: {
    label: "পারফরম্যান্স লেভেল",
    light: "হালকা",
    standard: "সাধারণ",
    strong: "শক্তিশালী",
    memory: "এই কম্পিউটারে {gb} GB মেমরি আছে",
    cores: "এই কম্পিউটারে {cores}টি প্রসেসর কোর আছে",
    free: "শুরুতে কম মেমরি খালি ছিল ({free} GB)",
    fits: "এই কম্পিউটারে {gb} GB মেমরি ও {cores}টি কোর আছে",
    chosen: "আপনি বেছে নিয়েছেন",
    planLight: "একবারে একজন সহকর্মীর AI কাজ করে, বাকিরা পালার অপেক্ষায় থাকে। আগাম চালু হয় না, নড়াচড়া কম।",
    planMemory: "একসাথে কতজন কাজ করবে তা খালি মেমরি ঠিক করে, আপনার দেওয়া সংখ্যা পর্যন্ত।",
    auto: "স্বয়ংক্রিয় (প্রস্তাবিত)",
    autoMore: "অন্য অ্যাপ বন্ধ করলে একসঙ্গে আরও সহকর্মী কাজ করতে পারে।",
    nowLine:
      "এখন {n} জন কাজ করতে পারে: Claude-এ {claude} জন, শেয়ার করা AI-তে {shared} জন। {gb} GB খালি আছে।",
    mixHint:
      "আপনার পুরো দল Claude-এ আছে, আর প্রতিটি Claude সহকর্মীর নিজের প্রোগ্রাম লাগে। অন্য AI-এর সহকর্মীর অনেক কম মেমরি লাগে, তাই একসাথে বেশি জন কাজ করতে পারে।",
  },
  hi: {
    label: "परफ़ॉर्मेंस लेवल",
    light: "हल्का",
    standard: "सामान्य",
    strong: "मज़बूत",
    memory: "इस कंप्यूटर में {gb} GB मेमोरी है",
    cores: "इस कंप्यूटर में {cores} प्रोसेसर कोर हैं",
    free: "शुरू में कम मेमोरी खाली थी ({free} GB)",
    fits: "इस कंप्यूटर में {gb} GB मेमोरी और {cores} कोर हैं",
    chosen: "आपने चुना है",
    planLight:
      "एक बार में एक साथी का AI काम करता है, बाकी अपनी बारी का इंतज़ार करते हैं। पहले से तैयारी नहीं, कम हलचल।",
    planMemory: "एक साथ कितने काम करेंगे, यह खाली मेमोरी तय करती है, आपकी दी हुई संख्या तक।",
    auto: "अपने-आप (सुझाया गया)",
    autoMore: "दूसरे ऐप बंद करें तो एक साथ ज़्यादा साथी काम कर सकते हैं।",
    nowLine: "अभी {n} काम कर सकते हैं: Claude पर {claude}, साझा AI पर {shared}। {gb} GB खाली है।",
    mixHint:
      "आपकी पूरी टीम Claude पर है, और हर Claude सहकर्मी को अपना प्रोग्राम चाहिए। दूसरे AI वाले सहकर्मी को बहुत कम मेमोरी चाहिए, इसलिए एक साथ ज़्यादा काम कर सकते हैं।",
  },
  ar: {
    label: "مستوى الأداء",
    light: "خفيف",
    standard: "عادي",
    strong: "قوي",
    memory: "في هذا الكمبيوتر ذاكرة {gb} GB",
    cores: "في هذا الكمبيوتر {cores} أنوية معالج",
    free: "كانت الذاكرة الفارغة قليلة عند البدء ({free} GB)",
    fits: "في هذا الكمبيوتر ذاكرة {gb} GB و{cores} أنوية",
    chosen: "أنت اخترته",
    planLight: "يعمل ذكاء زميل واحد في كل مرة وينتظر الآخرون دورهم. بلا تجهيز مسبق، وحركة أقل.",
    planMemory: "الذاكرة الفارغة تحدد كم زميلًا يعمل في الوقت نفسه، حتى الرقم الذي اخترته.",
    auto: "تلقائي (مستحسن)",
    autoMore: "أغلق التطبيقات الأخرى ليعمل زملاء أكثر في وقت واحد.",
    nowLine: "يمكن أن يعمل الآن {n}: {claude} على Claude و{shared} على ذكاء مشترك. المتاح {gb} GB.",
    mixHint:
      "فريقك كله على Claude، وكل زميل على Claude يحتاج إلى برنامج خاص به. الزميل على ذكاء آخر يحتاج إلى ذاكرة أقل بكثير، فيعمل عدد أكبر في الوقت نفسه.",
  },
  de: {
    label: "Leistungsstufe",
    light: "Leicht",
    standard: "Normal",
    strong: "Stark",
    memory: "dieser Computer hat {gb} GB Arbeitsspeicher",
    cores: "dieser Computer hat {cores} Prozessorkerne",
    free: "beim Start war wenig Speicher frei ({free} GB)",
    fits: "dieser Computer hat {gb} GB Arbeitsspeicher und {cores} Kerne",
    chosen: "Du hast sie gewählt",
    planLight:
      "Die KI eines Kollegen arbeitet zurzeit, die anderen warten, bis sie dran sind. Kein Vorwärmen, weniger Bewegung.",
    planMemory:
      "Der freie Speicher entscheidet, wie viele gleichzeitig arbeiten, bis zu deiner Zahl.",
    auto: "Automatisch (empfohlen)",
    autoMore: "Schließe andere Apps, dann können mehr Kollegen gleichzeitig arbeiten.",
    nowLine:
      "Jetzt können {n} arbeiten: {claude} mit Claude, {shared} mit gemeinsam genutzten KIs. {gb} GB sind frei.",
    mixHint:
      "Dein ganzes Team nutzt Claude, und jeder Claude-Kollege braucht ein eigenes Programm. Ein Kollege mit einer anderen KI braucht viel weniger Speicher, so arbeiten mehr gleichzeitig.",
  },
  es: {
    label: "Nivel de rendimiento",
    light: "Ligero",
    standard: "Estándar",
    strong: "Potente",
    memory: "este equipo tiene {gb} GB de memoria",
    cores: "este equipo tiene {cores} núcleos de procesador",
    free: "había poca memoria libre al iniciar ({free} GB)",
    fits: "este equipo tiene {gb} GB de memoria y {cores} núcleos",
    chosen: "lo elegiste tú",
    planLight:
      "Trabaja la IA de un compañero a la vez y los demás esperan su turno. Sin precarga, menos movimiento.",
    planMemory: "La memoria libre decide cuántos trabajan a la vez, hasta tu número.",
    auto: "Automático (recomendado)",
    autoMore: "Cierra otras aplicaciones y más compañeros podrán trabajar a la vez.",
    nowLine:
      "Ahora pueden trabajar {n}: {claude} con Claude, {shared} con IA compartidas. Hay {gb} GB libres.",
    mixHint:
      "Todo tu equipo usa Claude, y cada compañero con Claude necesita su propio programa. Un compañero con otra IA necesita mucha menos memoria, así que pueden trabajar más a la vez.",
  },
  fr: {
    label: "Niveau de performance",
    light: "Léger",
    standard: "Standard",
    strong: "Puissant",
    memory: "cet ordinateur a {gb} Go de mémoire",
    cores: "cet ordinateur a {cores} cœurs de processeur",
    free: "peu de mémoire était libre au démarrage ({free} Go)",
    fits: "cet ordinateur a {gb} Go de mémoire et {cores} cœurs",
    chosen: "vous l’avez choisi",
    planLight:
      "L’IA d’un seul collègue travaille à la fois, les autres attendent leur tour. Pas de préchauffage, moins d’animation.",
    planMemory: "La mémoire libre décide combien travaillent en même temps, jusqu'à votre nombre.",
    auto: "Automatique (recommandé)",
    autoMore:
      "Fermez d’autres applications et plus de collègues pourront travailler en même temps.",
    nowLine:
      "{n} peuvent travailler maintenant : {claude} avec Claude, {shared} avec des IA partagées. {gb} Go sont libres.",
    mixHint:
      "Toute votre équipe utilise Claude, et chaque collègue Claude a besoin de son propre programme. Un collègue avec une autre IA demande beaucoup moins de mémoire, donc davantage peuvent travailler en même temps.",
  },
  he: {
    label: "רמת ביצועים",
    light: "קל",
    standard: "רגיל",
    strong: "חזק",
    memory: "במחשב הזה יש {gb} GB זיכרון",
    cores: "במחשב הזה יש {cores} ליבות מעבד",
    free: "היה מעט זיכרון פנוי בהפעלה ({free} GB)",
    fits: "במחשב הזה יש {gb} GB זיכרון ו-{cores} ליבות",
    chosen: "אתה בחרת בה",
    planLight: "ה-AI של עמית אחד עובד בכל פעם והאחרים ממתינים לתורם. בלי חימום מראש, פחות תנועה.",
    planMemory: "הזיכרון הפנוי קובע כמה עובדים בו זמנית, עד המספר שלך.",
    auto: "אוטומטי (מומלץ)",
    autoMore: "סגירת אפליקציות אחרות מאפשרת ליותר עמיתים לעבוד בו-זמנית.",
    nowLine: "עכשיו יכולים לעבוד {n}: {claude} עם Claude, {shared} עם AI משותף. {gb} GB פנויים.",
    mixHint:
      "כל הצוות שלך עובד עם Claude, וכל עמית כזה צריך תוכנה משלו. עמית עם AI אחר צריך הרבה פחות זיכרון, כך שיותר עמיתים יכולים לעבוד בו זמנית.",
  },
  it: {
    label: "Livello di prestazioni",
    light: "Leggero",
    standard: "Standard",
    strong: "Potente",
    memory: "questo computer ha {gb} GB di memoria",
    cores: "questo computer ha {cores} core di processore",
    free: "all’avvio c’era poca memoria libera ({free} GB)",
    fits: "questo computer ha {gb} GB di memoria e {cores} core",
    chosen: "l’hai scelto tu",
    planLight:
      "Lavora l’IA di un collega alla volta e gli altri aspettano il proprio turno. Nessun preavvio, meno movimento.",
    planMemory: "La memoria libera decide quanti lavorano insieme, fino al tuo numero.",
    auto: "Automatico (consigliato)",
    autoMore: "Chiudi le altre app e più colleghi potranno lavorare insieme.",
    nowLine:
      "Ora possono lavorare in {n}: {claude} con Claude, {shared} con IA condivise. {gb} GB sono liberi.",
    mixHint:
      "Tutta la tua squadra usa Claude, e ogni collega Claude ha bisogno di un programma suo. Un collega con un'altra IA richiede molta meno memoria, quindi possono lavorare in più insieme.",
  },
  ja: {
    label: "パフォーマンスレベル",
    light: "軽量",
    standard: "標準",
    strong: "高性能",
    memory: "このコンピュータのメモリは {gb} GB です",
    cores: "このコンピュータのプロセッサコアは {cores} 個です",
    free: "起動時に空きメモリが少なかったため({free} GB)",
    fits: "このコンピュータはメモリ {gb} GB、コア {cores} 個です",
    chosen: "あなたが選びました",
    planLight:
      "同時に動く同僚の AI は 1 人分で、ほかは順番を待ちます。事前準備はせず、動きも少なめです。",
    planMemory: "同時に働ける人数は空きメモリで決まります（設定した数まで）。",
    auto: "自動(おすすめ)",
    autoMore: "ほかのアプリを閉じると、同時に働ける同僚が増えます。",
    nowLine: "今は{n}人が働けます: Claude {claude}人、共有AI {shared}人。空き {gb} GB。",
    mixHint:
      "チーム全員がClaudeを使っていて、Claudeの同僚は1人ごとに専用のプログラムが必要です。ほかのAIの同僚はメモリがずっと少なくて済むため、同時に働ける人数が増えます。",
  },
  ko: {
    label: "성능 수준",
    light: "가벼움",
    standard: "표준",
    strong: "강력",
    memory: "이 컴퓨터의 메모리는 {gb} GB입니다",
    cores: "이 컴퓨터의 프로세서 코어는 {cores}개입니다",
    free: "시작할 때 여유 메모리가 적었습니다({free} GB)",
    fits: "이 컴퓨터는 메모리 {gb} GB, 코어 {cores}개입니다",
    chosen: "직접 선택했습니다",
    planLight:
      "한 번에 동료 한 명의 AI만 일하고 나머지는 차례를 기다립니다. 미리 준비하지 않고 움직임도 줄입니다.",
    planMemory: "동시에 일하는 수는 남은 메모리가 정하며, 설정한 수까지입니다.",
    auto: "자동(권장)",
    autoMore: "다른 앱을 닫으면 더 많은 동료가 동시에 일할 수 있습니다.",
    nowLine:
      "지금 {n}명이 일할 수 있습니다: Claude {claude}명, 공유 AI {shared}명. {gb} GB가 비어 있습니다.",
    mixHint:
      "팀 전체가 Claude를 쓰고 있고, Claude 동료는 각자 자기 프로그램이 필요합니다. 다른 AI를 쓰는 동료는 메모리가 훨씬 적게 들어 더 많은 동료가 동시에 일할 수 있습니다.",
  },
  nl: {
    label: "Prestatieniveau",
    light: "Licht",
    standard: "Standaard",
    strong: "Sterk",
    memory: "deze computer heeft {gb} GB geheugen",
    cores: "deze computer heeft {cores} processorkernen",
    free: "bij het starten was er weinig geheugen vrij ({free} GB)",
    fits: "deze computer heeft {gb} GB geheugen en {cores} kernen",
    chosen: "jij hebt het gekozen",
    planLight:
      "De AI van één collega werkt tegelijk en de anderen wachten op hun beurt. Geen opwarmen, minder beweging.",
    planMemory: "Het vrije geheugen bepaalt hoeveel er tegelijk werken, tot jouw aantal.",
    auto: "Automatisch (aanbevolen)",
    autoMore: "Sluit andere apps en er kunnen meer collega's tegelijk werken.",
    nowLine:
      "Nu kunnen er {n} werken: {claude} met Claude, {shared} met gedeelde AI's. {gb} GB is vrij.",
    mixHint:
      "Je hele team gebruikt Claude, en elke Claude-collega heeft een eigen programma nodig. Een collega met een andere AI heeft veel minder geheugen nodig, dus kunnen er meer tegelijk werken.",
  },
  pl: {
    label: "Poziom wydajności",
    light: "Lekki",
    standard: "Standardowy",
    strong: "Mocny",
    memory: "ten komputer ma {gb} GB pamięci",
    cores: "ten komputer ma {cores} rdzeni procesora",
    free: "przy starcie było mało wolnej pamięci ({free} GB)",
    fits: "ten komputer ma {gb} GB pamięci i {cores} rdzeni",
    chosen: "wybrałeś go",
    planLight:
      "Naraz pracuje AI jednego współpracownika, pozostali czekają na swoją kolej. Bez rozgrzewki, mniej ruchu.",
    planMemory: "Wolna pamięć decyduje, ilu pracuje naraz, do Twojej liczby.",
    auto: "Automatycznie (zalecane)",
    autoMore: "Zamknij inne aplikacje, a więcej współpracowników będzie mogło pracować naraz.",
    nowLine:
      "Teraz może pracować {n}: {claude} na Claude, {shared} na współdzielonych AI. Wolne: {gb} GB.",
    mixHint:
      "Cały Twój zespół używa Claude, a każdy współpracownik na Claude potrzebuje własnego programu. Współpracownik na innym AI potrzebuje znacznie mniej pamięci, więc naraz może pracować więcej.",
  },
  pt: {
    label: "Nível de desempenho",
    light: "Leve",
    standard: "Padrão",
    strong: "Forte",
    memory: "este computador tem {gb} GB de memória",
    cores: "este computador tem {cores} núcleos de processador",
    free: "havia pouca memória livre ao iniciar ({free} GB)",
    fits: "este computador tem {gb} GB de memória e {cores} núcleos",
    chosen: "você escolheu",
    planLight:
      "A IA de um colega trabalha por vez e os outros esperam a vez. Sem pré-aquecimento, menos movimento.",
    planMemory: "A memória livre decide quantos trabalham ao mesmo tempo, até o seu número.",
    auto: "Automático (recomendado)",
    autoMore: "Feche outros apps e mais colegas poderão trabalhar ao mesmo tempo.",
    nowLine:
      "Agora podem trabalhar {n}: {claude} no Claude, {shared} em IAs compartilhadas. {gb} GB livres.",
    mixHint:
      "Toda a sua equipe usa o Claude, e cada colega no Claude precisa de um programa próprio. Um colega em outra IA precisa de muito menos memória, então mais podem trabalhar ao mesmo tempo.",
  },
  ru: {
    label: "Уровень производительности",
    light: "Лёгкий",
    standard: "Обычный",
    strong: "Мощный",
    memory: "у этого компьютера {gb} ГБ памяти",
    cores: "у этого компьютера {cores} ядер процессора",
    free: "при запуске было мало свободной памяти ({free} ГБ)",
    fits: "у этого компьютера {gb} ГБ памяти и {cores} ядер",
    chosen: "вы выбрали его",
    planLight:
      "Одновременно работает ИИ одного коллеги, остальные ждут своей очереди. Без предзапуска, меньше движения.",
    planMemory: "Свободная память решает, сколько работают одновременно, до вашего числа.",
    auto: "Автоматически (рекомендуется)",
    autoMore: "Закройте другие приложения, и одновременно смогут работать больше коллег.",
    nowLine:
      "Сейчас могут работать {n}: {claude} на Claude, {shared} на общих ИИ. Свободно {gb} ГБ.",
    mixHint:
      "Вся ваша команда на Claude, а каждому коллеге на Claude нужна своя программа. Коллеге на другом ИИ нужно гораздо меньше памяти, поэтому одновременно могут работать больше.",
  },
  tr: {
    label: "Performans seviyesi",
    light: "Hafif",
    standard: "Standart",
    strong: "Güçlü",
    memory: "bu bilgisayarın {gb} GB belleği var",
    cores: "bu bilgisayarın {cores} işlemci çekirdeği var",
    free: "açılışta az bellek boştu ({free} GB)",
    fits: "bu bilgisayarın {gb} GB belleği ve {cores} çekirdeği var",
    chosen: "siz seçtiniz",
    planLight:
      "Aynı anda bir iş arkadaşının yapay zekâsı çalışır, diğerleri sırasını bekler. Ön hazırlık yok, daha az hareket.",
    planMemory:
      "Aynı anda kaç kişinin çalışacağını boş bellek belirler, en fazla senin sayın kadar.",
    auto: "Otomatik (önerilen)",
    autoMore: "Diğer uygulamaları kapatın, aynı anda daha çok iş arkadaşı çalışabilir.",
    nowLine:
      "Şimdi {n} kişi çalışabilir: Claude'da {claude}, paylaşılan yapay zekâlarda {shared}. {gb} GB boş.",
    mixHint:
      "Tüm ekibin Claude kullanıyor ve her Claude çalışanının kendi programı gerekir. Başka bir yapay zekâdaki çalışan çok daha az bellek ister, böylece aynı anda daha fazlası çalışabilir.",
  },
  zh: {
    label: "性能级别",
    light: "轻量",
    standard: "标准",
    strong: "高性能",
    memory: "本机内存为 {gb} GB",
    cores: "本机有 {cores} 个处理器核心",
    free: "启动时空闲内存较少({free} GB)",
    fits: "本机内存 {gb} GB,核心 {cores} 个",
    chosen: "由你选择",
    planLight: "同一时间只有一位同事的 AI 在工作,其他人按顺序等待。不预热,动画更少。",
    planMemory: "同时工作的人数由空闲内存决定，最多到你设定的数字。",
    auto: "自动(推荐)",
    autoMore: "关闭其他应用,就能有更多同事同时工作。",
    nowLine: "现在可以有 {n} 位工作：{claude} 位用 Claude，{shared} 位用共享 AI。空闲 {gb} GB。",
    mixHint:
      "你的整个团队都用 Claude，而每位 Claude 同事都需要自己的程序。用其他 AI 的同事需要的内存少得多，因此可以有更多同事同时工作。",
  },
};
