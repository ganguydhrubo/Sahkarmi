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
  },
  zh: {
    sharedLoginQuestion:
      "{name} 已用这个账号登录 {site}。要把两位放进同一个浏览器配置文件，让他们共用吗？",
    sharedLoginYes: "是，共用一个配置文件",
    sharedLoginNo: "否，分别登录",
    sharedLoginDone: "从下次打开浏览器起，{a} 和 {b} 共用浏览器配置文件“{profile}”。",
    sharedLoginProfileName: "{site}（共用）",
    modelNotListed: "当前未列出",
  },
};
