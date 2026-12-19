/** The Muse Glimmer card in Your own AI, in the 17 languages; loads with the card only. */
export interface GlimmerText {
  title: string;
  needs: string;
  thisMac: string;
  thisOther: string;
  can: string;
  stronger: string;
  get: string;
  after: string;
}

export const GLIMMER_TEXT: Record<string, GlimmerText> = {
  en: {
    title: "Muse Glimmer (Meta, open weights)",
    needs:
      "A {size} GB download. Runs on a Mac with Apple silicon and 32 GB of memory or more, or with a graphics card that has 24 GB of its own memory.",
    thisMac: "This computer: a Mac with Apple silicon and {gb} GB of memory.",
    thisOther: "This computer: {gb} GB of memory.",
    can: "This computer can run it.",
    stronger: "Needs a stronger computer",
    get: "Get Muse Glimmer",
    after: "Meta's page has the download. Then add it here with Ollama or LM Studio.",
  },
  bn: {
    title: "Muse Glimmer (Meta, ওপেন ওয়েটস)",
    needs:
      "{size} GB ডাউনলোড। Apple silicon ও ৩২ GB বা বেশি মেমরির Mac-এ চলে, বা এমন গ্রাফিক্স কার্ডে যার নিজের ২৪ GB মেমরি আছে।",
    thisMac: "এই কম্পিউটার: Apple silicon ও {gb} GB মেমরির Mac।",
    thisOther: "এই কম্পিউটার: {gb} GB মেমরি।",
    can: "এই কম্পিউটারে এটি চলবে।",
    stronger: "আরও শক্তিশালী কম্পিউটার লাগবে",
    get: "Muse Glimmer নিন",
    after: "ডাউনলোড Meta-র পেজে আছে। তারপর Ollama বা LM Studio দিয়ে এখানে যোগ করুন।",
  },
  hi: {
    title: "Muse Glimmer (Meta, ओपन वेट्स)",
    needs:
      "{size} GB डाउनलोड। Apple silicon और 32 GB या ज़्यादा मेमोरी वाले Mac पर चलता है, या ऐसे ग्राफ़िक्स कार्ड पर जिसकी अपनी 24 GB मेमोरी हो।",
    thisMac: "यह कंप्यूटर: Apple silicon और {gb} GB मेमोरी वाला Mac।",
    thisOther: "यह कंप्यूटर: {gb} GB मेमोरी।",
    can: "यह कंप्यूटर इसे चला सकता है।",
    stronger: "ज़्यादा ताकतवर कंप्यूटर चाहिए",
    get: "Muse Glimmer लें",
    after: "डाउनलोड Meta के पेज पर है। फिर Ollama या LM Studio से इसे यहाँ जोड़ें।",
  },
  ar: {
    title: "Muse Glimmer (Meta، أوزان مفتوحة)",
    needs:
      "تنزيل بحجم {size} GB. يعمل على Mac بمعالج Apple silicon وذاكرة 32 GB أو أكثر، أو مع بطاقة رسومات لها ذاكرة خاصة بحجم 24 GB.",
    thisMac: "هذا الكمبيوتر: Mac بمعالج Apple silicon وذاكرة {gb} GB.",
    thisOther: "هذا الكمبيوتر: ذاكرة {gb} GB.",
    can: "يستطيع هذا الكمبيوتر تشغيله.",
    stronger: "يحتاج إلى كمبيوتر أقوى",
    get: "احصل على Muse Glimmer",
    after: "التنزيل في صفحة Meta. ثم أضفه هنا عبر Ollama أو LM Studio.",
  },
  de: {
    title: "Muse Glimmer (Meta, offene Gewichte)",
    needs:
      "Ein Download von {size} GB. Läuft auf einem Mac mit Apple Silicon und mindestens 32 GB Arbeitsspeicher oder mit einer Grafikkarte mit 24 GB eigenem Speicher.",
    thisMac: "Dieser Computer: ein Mac mit Apple Silicon und {gb} GB Arbeitsspeicher.",
    thisOther: "Dieser Computer: {gb} GB Arbeitsspeicher.",
    can: "Dieser Computer kann es ausführen.",
    stronger: "Braucht einen stärkeren Computer",
    get: "Muse Glimmer holen",
    after:
      "Den Download gibt es auf Metas Seite. Danach hier mit Ollama oder LM Studio hinzufügen.",
  },
  es: {
    title: "Muse Glimmer (Meta, pesos abiertos)",
    needs:
      "Una descarga de {size} GB. Funciona en un Mac con Apple silicon y 32 GB de memoria o más, o con una tarjeta gráfica con 24 GB de memoria propia.",
    thisMac: "Este equipo: un Mac con Apple silicon y {gb} GB de memoria.",
    thisOther: "Este equipo: {gb} GB de memoria.",
    can: "Este equipo puede ejecutarlo.",
    stronger: "Necesita un equipo más potente",
    get: "Obtener Muse Glimmer",
    after: "La descarga está en la página de Meta. Después, añádelo aquí con Ollama o LM Studio.",
  },
  fr: {
    title: "Muse Glimmer (Meta, poids ouverts)",
    needs:
      "Un téléchargement de {size} Go. Fonctionne sur un Mac avec Apple silicon et au moins 32 Go de mémoire, ou avec une carte graphique dotée de 24 Go de mémoire propre.",
    thisMac: "Cet ordinateur : un Mac avec Apple silicon et {gb} Go de mémoire.",
    thisOther: "Cet ordinateur : {gb} Go de mémoire.",
    can: "Cet ordinateur peut le faire tourner.",
    stronger: "Nécessite un ordinateur plus puissant",
    get: "Obtenir Muse Glimmer",
    after:
      "Le téléchargement est sur la page de Meta. Ajoutez-le ensuite ici avec Ollama ou LM Studio.",
  },
  he: {
    title: "Muse Glimmer (Meta, משקלים פתוחים)",
    needs:
      "הורדה של {size} GB. רץ על Mac עם Apple silicon ו-32 GB זיכרון ומעלה, או עם כרטיס גרפי שיש לו 24 GB זיכרון משלו.",
    thisMac: "המחשב הזה: Mac עם Apple silicon ו-{gb} GB זיכרון.",
    thisOther: "המחשב הזה: {gb} GB זיכרון.",
    can: "המחשב הזה יכול להריץ אותו.",
    stronger: "צריך מחשב חזק יותר",
    get: "השגת Muse Glimmer",
    after: "ההורדה נמצאת בדף של Meta. אחר כך מוסיפים אותו כאן דרך Ollama או LM Studio.",
  },
  it: {
    title: "Muse Glimmer (Meta, pesi aperti)",
    needs:
      "Un download di {size} GB. Funziona su un Mac con Apple silicon e almeno 32 GB di memoria, o con una scheda grafica con 24 GB di memoria propria.",
    thisMac: "Questo computer: un Mac con Apple silicon e {gb} GB di memoria.",
    thisOther: "Questo computer: {gb} GB di memoria.",
    can: "Questo computer può eseguirlo.",
    stronger: "Serve un computer più potente",
    get: "Ottieni Muse Glimmer",
    after: "Il download è sulla pagina di Meta. Poi aggiungilo qui con Ollama o LM Studio.",
  },
  ja: {
    title: "Muse Glimmer(Meta、オープンウェイト)",
    needs:
      "{size} GB のダウンロード。Apple シリコンと 32 GB 以上のメモリを持つ Mac、または専用メモリ 24 GB のグラフィックカードで動きます。",
    thisMac: "このコンピュータ: Apple シリコンと {gb} GB のメモリを持つ Mac。",
    thisOther: "このコンピュータ: メモリ {gb} GB。",
    can: "このコンピュータで動かせます。",
    stronger: "より高性能なコンピュータが必要です",
    get: "Muse Glimmer を入手",
    after:
      "ダウンロードは Meta のページにあります。その後 Ollama か LM Studio でここに追加してください。",
  },
  ko: {
    title: "Muse Glimmer (Meta, 공개 가중치)",
    needs:
      "{size} GB 다운로드. Apple 실리콘과 32 GB 이상 메모리의 Mac, 또는 자체 메모리 24 GB의 그래픽 카드에서 실행됩니다.",
    thisMac: "이 컴퓨터: Apple 실리콘과 {gb} GB 메모리의 Mac.",
    thisOther: "이 컴퓨터: 메모리 {gb} GB.",
    can: "이 컴퓨터에서 실행할 수 있습니다.",
    stronger: "더 강력한 컴퓨터가 필요합니다",
    get: "Muse Glimmer 받기",
    after: "다운로드는 Meta 페이지에 있습니다. 그다음 Ollama나 LM Studio로 여기에 추가하세요.",
  },
  nl: {
    title: "Muse Glimmer (Meta, open gewichten)",
    needs:
      "Een download van {size} GB. Draait op een Mac met Apple silicon en 32 GB geheugen of meer, of met een videokaart met 24 GB eigen geheugen.",
    thisMac: "Deze computer: een Mac met Apple silicon en {gb} GB geheugen.",
    thisOther: "Deze computer: {gb} GB geheugen.",
    can: "Deze computer kan het draaien.",
    stronger: "Heeft een sterkere computer nodig",
    get: "Muse Glimmer ophalen",
    after:
      "De download staat op de pagina van Meta. Voeg het daarna hier toe met Ollama of LM Studio.",
  },
  pl: {
    title: "Muse Glimmer (Meta, otwarte wagi)",
    needs:
      "Pobranie {size} GB. Działa na Macu z Apple silicon i co najmniej 32 GB pamięci albo z kartą graficzną z 24 GB własnej pamięci.",
    thisMac: "Ten komputer: Mac z Apple silicon i {gb} GB pamięci.",
    thisOther: "Ten komputer: {gb} GB pamięci.",
    can: "Ten komputer może go uruchomić.",
    stronger: "Potrzebny mocniejszy komputer",
    get: "Pobierz Muse Glimmer",
    after:
      "Plik do pobrania jest na stronie Meta. Potem dodaj go tutaj przez Ollama lub LM Studio.",
  },
  pt: {
    title: "Muse Glimmer (Meta, pesos abertos)",
    needs:
      "Um download de {size} GB. Roda em um Mac com Apple silicon e 32 GB de memória ou mais, ou com uma placa de vídeo com 24 GB de memória própria.",
    thisMac: "Este computador: um Mac com Apple silicon e {gb} GB de memória.",
    thisOther: "Este computador: {gb} GB de memória.",
    can: "Este computador consegue rodá-lo.",
    stronger: "Precisa de um computador mais potente",
    get: "Obter o Muse Glimmer",
    after: "O download está na página da Meta. Depois, adicione-o aqui com Ollama ou LM Studio.",
  },
  ru: {
    title: "Muse Glimmer (Meta, открытые веса)",
    needs:
      "Загрузка {size} ГБ. Работает на Mac с Apple silicon и памятью от 32 ГБ или с видеокартой, у которой своя память 24 ГБ.",
    thisMac: "Этот компьютер: Mac с Apple silicon и {gb} ГБ памяти.",
    thisOther: "Этот компьютер: {gb} ГБ памяти.",
    can: "Этот компьютер может его запустить.",
    stronger: "Нужен более мощный компьютер",
    get: "Получить Muse Glimmer",
    after: "Загрузка — на странице Meta. Затем добавьте его здесь через Ollama или LM Studio.",
  },
  tr: {
    title: "Muse Glimmer (Meta, açık ağırlıklar)",
    needs:
      "{size} GB indirme. Apple silicon ve en az 32 GB belleği olan bir Mac'te ya da kendi 24 GB belleği olan bir ekran kartıyla çalışır.",
    thisMac: "Bu bilgisayar: Apple silicon ve {gb} GB belleği olan bir Mac.",
    thisOther: "Bu bilgisayar: {gb} GB bellek.",
    can: "Bu bilgisayar onu çalıştırabilir.",
    stronger: "Daha güçlü bir bilgisayar gerekir",
    get: "Muse Glimmer'ı edinin",
    after: "İndirme Meta'nın sayfasında. Sonra Ollama veya LM Studio ile buraya ekleyin.",
  },
  zh: {
    title: "Muse Glimmer(Meta,开放权重)",
    needs:
      "需下载 {size} GB。可在配备 Apple 芯片且内存 32 GB 及以上的 Mac 上运行,或在自带 24 GB 显存的显卡上运行。",
    thisMac: "本机:配备 Apple 芯片、内存 {gb} GB 的 Mac。",
    thisOther: "本机:内存 {gb} GB。",
    can: "本机可以运行。",
    stronger: "需要更强的电脑",
    get: "获取 Muse Glimmer",
    after: "下载在 Meta 的页面上。之后通过 Ollama 或 LM Studio 在这里添加。",
  },
};
