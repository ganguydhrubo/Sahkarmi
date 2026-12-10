/**
 * finishWorld: the 14 world languages for i18n-finish.ts, loaded only with a world language.
 */
import type { FinishDictionary } from "./i18n-finish";

/** The 14 world languages (merged into each world pack when it loads). */
export const finishWorld: Record<string, FinishDictionary> = {
  ar: {
    sharedLoginQuestion:
      "{name} مسجّل الدخول بالفعل إلى {site} بهذا الحساب. هل تضع الاثنين في ملف متصفح واحد ليتشاركاه؟",
    sharedLoginYes: "نعم، ملف واحد مشترك",
    sharedLoginNo: "لا، تسجيل دخول منفصل",
    sharedLoginDone:
      'يتشارك {a} و{b} الآن ملف المتصفح "{profile}"، بدءًا من المرة القادمة التي يُفتح فيها المتصفح.',
    sharedLoginProfileName: "{site} (مشترك)",
    modelNotListed: "غير مدرج الآن",
    railCard: "القائمة",
    railByUseLabel: "رتّب القائمة حسب الاستخدام",
    railByUseHint:
      "بعد 14 يومًا، تنتقل الأماكن التي تفتحها أكثر إلى الأعلى. تبقى الأماكن المثبّتة في مكانها.",
    railPinnedLabel: "الأماكن المثبّتة",
    railPinnedHint: "اضغط على مكان لتثبيته أو إلغاء تثبيته.",
    shortcutTipsLabel: "تلميحات الاختصارات",
    shortcutTipsHint: "عندما تفعل الشيء نفسه بالفأرة مرتين، يظهر تلميح بمفتاحه مرة واحدة.",
    shortcutTip: "تلميح: {keys} يفعل هذا من لوحة المفاتيح.",
  },
  de: {
    sharedLoginQuestion:
      "{name} ist mit diesem Konto bereits bei {site} angemeldet. Beide in ein Browserprofil legen, damit sie es teilen?",
    sharedLoginYes: "Ja, ein Profil teilen",
    sharedLoginNo: "Nein, getrennt anmelden",
    sharedLoginDone:
      "{a} und {b} teilen jetzt das Browserprofil „{profile}“, ab dem nächsten Öffnen ihres Browsers.",
    sharedLoginProfileName: "{site} (geteilt)",
    modelNotListed: "derzeit nicht gelistet",
    railCard: "Menü",
    railByUseLabel: "Menü nach Nutzung ordnen",
    railByUseHint:
      "Nach 14 Tagen rücken die Bereiche, die du am häufigsten öffnest, nach oben. Angeheftete Bereiche bleiben an ihrem Platz.",
    railPinnedLabel: "Angeheftete Bereiche",
    railPinnedHint: "Tippe auf einen Bereich, um ihn anzuheften oder zu lösen.",
    shortcutTipsLabel: "Tastenkürzel-Tipps",
    shortcutTipsHint:
      "Wenn du dasselbe zweimal mit der Maus machst, zeigt ein Tipp einmal die Taste dafür.",
    shortcutTip: "Tipp: {keys} macht das über die Tastatur.",
  },
  es: {
    sharedLoginQuestion:
      "{name} ya ha iniciado sesión en {site} con esta cuenta. ¿Poner a los dos en un mismo perfil del navegador para que la compartan?",
    sharedLoginYes: "Sí, compartir un perfil",
    sharedLoginNo: "No, iniciar sesión por separado",
    sharedLoginDone:
      "{a} y {b} ahora comparten el perfil del navegador «{profile}», desde la próxima vez que se abra su navegador.",
    sharedLoginProfileName: "{site} (compartido)",
    modelNotListed: "no aparece ahora",
    railCard: "Menú",
    railByUseLabel: "Ordenar el menú por uso",
    railByUseHint:
      "Tras 14 días, los lugares que más abres suben. Los lugares fijados mantienen su sitio.",
    railPinnedLabel: "Lugares fijados",
    railPinnedHint: "Toca un lugar para fijarlo o soltarlo.",
    shortcutTipsLabel: "Consejos de atajos",
    shortcutTipsHint:
      "Si haces lo mismo dos veces con el ratón, un consejo muestra su tecla una vez.",
    shortcutTip: "Consejo: {keys} hace esto desde el teclado.",
  },
  fr: {
    sharedLoginQuestion:
      "{name} est déjà connecté à {site} avec ce compte. Mettre les deux dans un même profil de navigateur pour qu'ils le partagent ?",
    sharedLoginYes: "Oui, partager un profil",
    sharedLoginNo: "Non, se connecter séparément",
    sharedLoginDone:
      "{a} et {b} partagent maintenant le profil de navigateur « {profile} », dès la prochaine ouverture de leur navigateur.",
    sharedLoginProfileName: "{site} (partagé)",
    modelNotListed: "absent de la liste",
    railCard: "Menu",
    railByUseLabel: "Trier le menu selon l'usage",
    railByUseHint:
      "Après 14 jours, les endroits que vous ouvrez le plus remontent. Les endroits épinglés gardent leur place.",
    railPinnedLabel: "Endroits épinglés",
    railPinnedHint: "Touchez un endroit pour l'épingler ou le détacher.",
    shortcutTipsLabel: "Astuces de raccourcis",
    shortcutTipsHint:
      "Quand vous faites deux fois la même chose à la souris, une astuce montre sa touche une fois.",
    shortcutTip: "Astuce : {keys} fait cela au clavier.",
  },
  he: {
    sharedLoginQuestion:
      "{name} כבר מחובר ל-{site} עם החשבון הזה. לשים את שניהם בפרופיל דפדפן אחד כדי שישתפו אותו?",
    sharedLoginYes: "כן, לשתף פרופיל אחד",
    sharedLoginNo: "לא, להתחבר בנפרד",
    sharedLoginDone:
      '{a} ו-{b} משתפים עכשיו את פרופיל הדפדפן "{profile}", מהפעם הבאה שהדפדפן ייפתח.',
    sharedLoginProfileName: "{site} (משותף)",
    modelNotListed: "לא ברשימה כרגע",
    railCard: "תפריט",
    railByUseLabel: "לסדר את התפריט לפי שימוש",
    railByUseHint:
      "אחרי 14 יום, המקומות שאתה פותח הכי הרבה עולים למעלה. מקומות מוצמדים נשארים במקומם.",
    railPinnedLabel: "מקומות מוצמדים",
    railPinnedHint: "הקש על מקום כדי להצמיד או לבטל הצמדה.",
    shortcutTipsLabel: "טיפים לקיצורים",
    shortcutTipsHint: "כשאתה עושה את אותו דבר פעמיים עם העכבר, טיפ מציג את המקש שלו פעם אחת.",
    shortcutTip: "טיפ: {keys} עושה את זה מהמקלדת.",
  },
  it: {
    sharedLoginQuestion:
      "{name} ha già effettuato l'accesso a {site} con questo account. Mettere entrambi in un unico profilo del browser per condividerlo?",
    sharedLoginYes: "Sì, condividi un profilo",
    sharedLoginNo: "No, accedi separatamente",
    sharedLoginDone:
      '{a} e {b} ora condividono il profilo del browser "{profile}", dalla prossima apertura del browser.',
    sharedLoginProfileName: "{site} (condiviso)",
    modelNotListed: "non in elenco ora",
    railCard: "Menu",
    railByUseLabel: "Ordina il menu in base all'uso",
    railByUseHint:
      "Dopo 14 giorni, le sezioni che apri di più salgono. Quelle fissate restano al loro posto.",
    railPinnedLabel: "Sezioni fissate",
    railPinnedHint: "Tocca una sezione per fissarla o sbloccarla.",
    shortcutTipsLabel: "Suggerimenti sulle scorciatoie",
    shortcutTipsHint:
      "Se fai la stessa cosa due volte con il mouse, un suggerimento mostra il tasto una volta.",
    shortcutTip: "Suggerimento: {keys} lo fa dalla tastiera.",
  },
  ja: {
    sharedLoginQuestion:
      "{name} はこのアカウントですでに {site} にサインインしています。2人を同じブラウザープロファイルに入れて共有しますか?",
    sharedLoginYes: "はい、1つのプロファイルを共有",
    sharedLoginNo: "いいえ、別々にサインイン",
    sharedLoginDone:
      "{a} と {b} は次にブラウザーを開いたときから、ブラウザープロファイル「{profile}」を共有します。",
    sharedLoginProfileName: "{site}（共有）",
    modelNotListed: "現在一覧にありません",
    railCard: "メニュー",
    railByUseLabel: "使う順にメニューを並べる",
    railByUseHint:
      "14日たつと、よく開く場所が上に移動します。ピン留めした場所は位置が変わりません。",
    railPinnedLabel: "ピン留めした場所",
    railPinnedHint: "場所をタップしてピン留め・解除します。",
    shortcutTipsLabel: "ショートカットのヒント",
    shortcutTipsHint: "同じ操作をマウスで2回すると、そのキーのヒントを1回表示します。",
    shortcutTip: "ヒント: {keys} でキーボードから同じ操作ができます。",
  },
  ko: {
    sharedLoginQuestion:
      "{name}이(가) 이미 이 계정으로 {site}에 로그인되어 있습니다. 둘을 하나의 브라우저 프로필에 넣어 함께 쓰게 할까요?",
    sharedLoginYes: "예, 프로필 하나를 함께 사용",
    sharedLoginNo: "아니요, 따로 로그인",
    sharedLoginDone:
      '{a}와(과) {b}은(는) 다음에 브라우저가 열릴 때부터 브라우저 프로필 "{profile}"을(를) 함께 사용합니다.',
    sharedLoginProfileName: "{site} (공유)",
    modelNotListed: "지금 목록에 없음",
    railCard: "메뉴",
    railByUseLabel: "사용 순서로 메뉴 정렬",
    railByUseHint:
      "14일이 지나면 가장 자주 여는 곳이 위로 올라갑니다. 고정한 곳은 자리를 유지합니다.",
    railPinnedLabel: "고정한 곳",
    railPinnedHint: "곳을 눌러 고정하거나 해제하세요.",
    shortcutTipsLabel: "단축키 팁",
    shortcutTipsHint: "같은 작업을 마우스로 두 번 하면 해당 키 팁이 한 번 표시됩니다.",
    shortcutTip: "팁: {keys}로 키보드에서 할 수 있습니다.",
  },
  nl: {
    sharedLoginQuestion:
      "{name} is met dit account al aangemeld bij {site}. Beide in één browserprofiel zetten zodat ze het delen?",
    sharedLoginYes: "Ja, één profiel delen",
    sharedLoginNo: "Nee, apart aanmelden",
    sharedLoginDone:
      '{a} en {b} delen nu het browserprofiel "{profile}", vanaf de volgende keer dat hun browser opent.',
    sharedLoginProfileName: "{site} (gedeeld)",
    modelNotListed: "nu niet in de lijst",
    railCard: "Menu",
    railByUseLabel: "Menu op gebruik ordenen",
    railByUseHint:
      "Na 14 dagen schuiven de plekken die je het vaakst opent omhoog. Vastgezette plekken houden hun plaats.",
    railPinnedLabel: "Vastgezette plekken",
    railPinnedHint: "Tik op een plek om die vast te zetten of los te maken.",
    shortcutTipsLabel: "Sneltoetstips",
    shortcutTipsHint:
      "Doe je iets twee keer met de muis, dan toont een tip één keer de toets ervoor.",
    shortcutTip: "Tip: {keys} doet dit via het toetsenbord.",
  },
  pl: {
    sharedLoginQuestion:
      "{name} jest już zalogowany w {site} na to konto. Umieścić obu w jednym profilu przeglądarki, aby je współdzielili?",
    sharedLoginYes: "Tak, jeden wspólny profil",
    sharedLoginNo: "Nie, zaloguj osobno",
    sharedLoginDone:
      "{a} i {b} dzielą teraz profil przeglądarki „{profile}”, od następnego otwarcia przeglądarki.",
    sharedLoginProfileName: "{site} (wspólny)",
    modelNotListed: "obecnie poza listą",
    railCard: "Menu",
    railByUseLabel: "Układaj menu według użycia",
    railByUseHint:
      "Po 14 dniach najczęściej otwierane miejsca przesuwają się wyżej. Przypięte miejsca zostają na swoim miejscu.",
    railPinnedLabel: "Przypięte miejsca",
    railPinnedHint: "Dotknij miejsca, aby je przypiąć lub odpiąć.",
    shortcutTipsLabel: "Podpowiedzi skrótów",
    shortcutTipsHint: "Gdy zrobisz to samo dwa razy myszą, raz pojawi się podpowiedź z klawiszem.",
    shortcutTip: "Wskazówka: {keys} robi to z klawiatury.",
  },
  pt: {
    sharedLoginQuestion:
      "{name} já entrou em {site} com esta conta. Colocar os dois num único perfil do navegador para que a partilhem?",
    sharedLoginYes: "Sim, partilhar um perfil",
    sharedLoginNo: "Não, entrar separadamente",
    sharedLoginDone:
      '{a} e {b} partilham agora o perfil do navegador "{profile}", a partir da próxima vez que o navegador abrir.',
    sharedLoginProfileName: "{site} (partilhado)",
    modelNotListed: "não listado agora",
    railCard: "Menu",
    railByUseLabel: "Ordenar o menu pelo uso",
    railByUseHint:
      "Após 14 dias, os locais que mais abre sobem. Os locais fixados mantêm o seu lugar.",
    railPinnedLabel: "Locais fixados",
    railPinnedHint: "Toque num local para o fixar ou soltar.",
    shortcutTipsLabel: "Dicas de atalhos",
    shortcutTipsHint:
      "Quando faz a mesma coisa duas vezes com o rato, uma dica mostra a tecla uma vez.",
    shortcutTip: "Dica: {keys} faz isto pelo teclado.",
  },
  ru: {
    sharedLoginQuestion:
      "{name} уже вошёл на {site} с этим аккаунтом. Поместить обоих в один профиль браузера, чтобы они пользовались им вместе?",
    sharedLoginYes: "Да, один общий профиль",
    sharedLoginNo: "Нет, войти отдельно",
    sharedLoginDone:
      "{a} и {b} теперь пользуются общим профилем браузера «{profile}» — со следующего открытия браузера.",
    sharedLoginProfileName: "{site} (общий)",
    modelNotListed: "сейчас нет в списке",
    railCard: "Меню",
    railByUseLabel: "Упорядочить меню по использованию",
    railByUseHint:
      "Через 14 дней разделы, которые вы открываете чаще, поднимаются выше. Закреплённые остаются на месте.",
    railPinnedLabel: "Закреплённые разделы",
    railPinnedHint: "Нажмите на раздел, чтобы закрепить или открепить его.",
    shortcutTipsLabel: "Подсказки о сочетаниях клавиш",
    shortcutTipsHint:
      "Если сделать одно и то же мышью дважды, один раз появится подсказка с клавишей.",
    shortcutTip: "Совет: {keys} делает это с клавиатуры.",
  },
  tr: {
    sharedLoginQuestion:
      "{name} bu hesapla {site} sitesine zaten giriş yaptı. Paylaşmaları için ikisini tek bir tarayıcı profiline koyalım mı?",
    sharedLoginYes: "Evet, tek profil paylaşılsın",
    sharedLoginNo: "Hayır, ayrı giriş yap",
    sharedLoginDone:
      '{a} ve {b}, tarayıcıları bir sonraki açılışından itibaren "{profile}" tarayıcı profilini paylaşıyor.',
    sharedLoginProfileName: "{site} (paylaşılan)",
    modelNotListed: "şu an listede yok",
    railCard: "Menü",
    railByUseLabel: "Menüyü kullanıma göre sırala",
    railByUseHint:
      "14 gün sonra en çok açtığınız yerler yukarı çıkar. Sabitlenen yerler yerinde kalır.",
    railPinnedLabel: "Sabitlenen yerler",
    railPinnedHint: "Sabitlemek veya kaldırmak için bir yere dokunun.",
    shortcutTipsLabel: "Kısayol ipuçları",
    shortcutTipsHint: "Aynı şeyi fareyle iki kez yaptığınızda, bir ipucu tuşunu bir kez gösterir.",
    shortcutTip: "İpucu: {keys} bunu klavyeden yapar.",
  },
  zh: {
    sharedLoginQuestion:
      "{name} 已用这个账号登录 {site}。要把两位放进同一个浏览器配置文件，让他们共用吗？",
    sharedLoginYes: "是，共用一个配置文件",
    sharedLoginNo: "否，分别登录",
    sharedLoginDone: "从下次打开浏览器起，{a} 和 {b} 共用浏览器配置文件“{profile}”。",
    sharedLoginProfileName: "{site}（共用）",
    modelNotListed: "当前未列出",
    railCard: "菜单",
    railByUseLabel: "按使用频率排列菜单",
    railByUseHint: "14 天后，最常打开的位置会上移。已固定的位置保持不动。",
    railPinnedLabel: "已固定的位置",
    railPinnedHint: "点按某个位置即可固定或取消固定。",
    shortcutTipsLabel: "快捷键提示",
    shortcutTipsHint: "用鼠标做同一件事两次后，会显示一次对应快捷键的提示。",
    shortcutTip: "提示：按 {keys} 可用键盘完成此操作。",
  },
};
