/**
 * handsOnWorld: the 14 world languages for i18n-handson.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { HandsOnDictionary } from "./i18n-handson";

export const handsOnWorld: Record<string, HandsOnDictionary> = {
  ar: {
    hoEngineTitle: "طريقة التحكم في الكمبيوتر",
    hoStandard: "قياسي",
    hoHandsOn: "Sahkarmi Hands-on (تجريبي)",
    hoGet: "تنزيل ({size})",
    hoGetting: "جارٍ التنزيل… {percent}%",
    hoRemove: "إزالة Hands-on",
    hoHint:
      "يضغط Hands-on ويسحب ويمرر مع شريط صغير على شاشتك. حرّك الفأرة لتستعيد التحكم، واضغط Esc مرتين للإيقاف. الكتابة والمفاتيح تبقى مع الطريقة القياسية.",
    lvLive: "مباشر",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  de: {
    hoEngineTitle: "PC-Steuerung",
    hoStandard: "Standard",
    hoHandsOn: "Sahkarmi Hands-on (Beta)",
    hoGet: "Herunterladen ({size})",
    hoGetting: "Wird geladen… {percent}%",
    hoRemove: "Hands-on entfernen",
    hoHint:
      "Hands-on klickt, zieht und scrollt mit einer kleinen Leiste auf Ihrem Bildschirm. Bewegen Sie die Maus, um zu übernehmen; drücken Sie zweimal Esc, um zu stoppen. Tippen und Tasten bleiben bei Standard.",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  es: {
    hoEngineTitle: "Control del PC",
    hoStandard: "Estándar",
    hoHandsOn: "Sahkarmi Hands-on (beta)",
    hoGet: "Descargar ({size})",
    hoGetting: "Descargando… {percent}%",
    hoRemove: "Quitar Hands-on",
    hoHint:
      "Hands-on hace clic, arrastra y desplaza con una pequeña barra en tu pantalla. Mueve el ratón para tomar el control; pulsa Esc dos veces para detenerlo. Escribir y las teclas siguen con Estándar.",
    lvLive: "En vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  fr: {
    hoEngineTitle: "Contrôle du PC",
    hoStandard: "Standard",
    hoHandsOn: "Sahkarmi Hands-on (bêta)",
    hoGet: "Télécharger ({size})",
    hoGetting: "Téléchargement… {percent}%",
    hoRemove: "Retirer Hands-on",
    hoHint:
      "Hands-on clique, glisse et fait défiler avec une petite barre sur votre écran. Bougez la souris pour reprendre la main ; appuyez deux fois sur Échap pour arrêter. La saisie et les touches restent en Standard.",
    lvLive: "Direct",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  he: {
    hoEngineTitle: "שליטה במחשב",
    hoStandard: "רגיל",
    hoHandsOn: "Sahkarmi Hands-on (בטא)",
    hoGet: "הורדה ({size})",
    hoGetting: "מוריד… {percent}%",
    hoRemove: "הסרת Hands-on",
    hoHint:
      "Hands-on לוחץ, גורר וגולל עם סרגל קטן על המסך. הזיזו את העכבר כדי לקחת שליטה; לחצו פעמיים על Esc כדי לעצור. הקלדה ומקשים נשארים במצב הרגיל.",
    lvLive: "חי",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  it: {
    hoEngineTitle: "Controllo del PC",
    hoStandard: "Standard",
    hoHandsOn: "Sahkarmi Hands-on (beta)",
    hoGet: "Scarica ({size})",
    hoGetting: "Download… {percent}%",
    hoRemove: "Rimuovi Hands-on",
    hoHint:
      "Hands-on fa clic, trascina e scorre con una piccola barra sullo schermo. Muovi il mouse per riprendere il controllo; premi Esc due volte per fermarlo. Digitazione e tasti restano su Standard.",
    lvLive: "Dal vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ja: {
    hoEngineTitle: "PC操作の方式",
    hoStandard: "標準",
    hoHandsOn: "Sahkarmi Hands-on（ベータ）",
    hoGet: "ダウンロード（{size}）",
    hoGetting: "ダウンロード中… {percent}%",
    hoRemove: "Hands-on を削除",
    hoHint:
      "Hands-on は画面上の小さなバーとともにクリック、ドラッグ、スクロールを行います。マウスを動かすと操作を引き継げます。止めるには Esc を2回押します。文字入力とキー操作は標準のままです。",
    lvLive: "ライブ",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ko: {
    hoEngineTitle: "PC 제어 방식",
    hoStandard: "기본",
    hoHandsOn: "Sahkarmi Hands-on (베타)",
    hoGet: "다운로드 ({size})",
    hoGetting: "다운로드 중… {percent}%",
    hoRemove: "Hands-on 제거",
    hoHint:
      "Hands-on은 화면의 작은 막대와 함께 클릭, 드래그, 스크롤을 합니다. 마우스를 움직이면 제어를 가져옵니다. 멈추려면 Esc를 두 번 누르세요. 입력과 키는 기본 방식을 그대로 씁니다.",
    lvLive: "라이브",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  nl: {
    hoEngineTitle: "Pc-besturing",
    hoStandard: "Standaard",
    hoHandsOn: "Sahkarmi Hands-on (bèta)",
    hoGet: "Downloaden ({size})",
    hoGetting: "Downloaden… {percent}%",
    hoRemove: "Hands-on verwijderen",
    hoHint:
      "Hands-on klikt, sleept en scrolt met een kleine balk op je scherm. Beweeg de muis om het over te nemen; druk twee keer op Esc om te stoppen. Typen en toetsen blijven bij Standaard.",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  pl: {
    hoEngineTitle: "Sterowanie komputerem",
    hoStandard: "Standardowe",
    hoHandsOn: "Sahkarmi Hands-on (beta)",
    hoGet: "Pobierz ({size})",
    hoGetting: "Pobieranie… {percent}%",
    hoRemove: "Usuń Hands-on",
    hoHint:
      "Hands-on klika, przeciąga i przewija z małym paskiem na ekranie. Porusz myszą, aby przejąć kontrolę; naciśnij dwa razy Esc, aby zatrzymać. Pisanie i klawisze zostają przy trybie standardowym.",
    lvLive: "Na żywo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  pt: {
    hoEngineTitle: "Controle do PC",
    hoStandard: "Padrão",
    hoHandsOn: "Sahkarmi Hands-on (beta)",
    hoGet: "Baixar ({size})",
    hoGetting: "Baixando… {percent}%",
    hoRemove: "Remover Hands-on",
    hoHint:
      "O Hands-on clica, arrasta e rola com uma pequena barra na sua tela. Mova o mouse para assumir; pressione Esc duas vezes para parar. Digitação e teclas continuam no Padrão.",
    lvLive: "Ao vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ru: {
    hoEngineTitle: "Управление компьютером",
    hoStandard: "Стандартный",
    hoHandsOn: "Sahkarmi Hands-on (бета)",
    hoGet: "Скачать ({size})",
    hoGetting: "Загрузка… {percent}%",
    hoRemove: "Удалить Hands-on",
    hoHint:
      "Hands-on нажимает, перетаскивает и прокручивает с небольшой панелью на экране. Пошевелите мышью, чтобы взять управление; дважды нажмите Esc, чтобы остановить. Ввод текста и клавиши остаются в стандартном режиме.",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  tr: {
    hoEngineTitle: "Bilgisayar kontrolü",
    hoStandard: "Standart",
    hoHandsOn: "Sahkarmi Hands-on (beta)",
    hoGet: "İndir ({size})",
    hoGetting: "İndiriliyor… {percent}%",
    hoRemove: "Hands-on'u kaldır",
    hoHint:
      "Hands-on ekranınızda küçük bir çubukla tıklar, sürükler ve kaydırır. Kontrolü almak için fareyi oynatın; durdurmak için Esc'ye iki kez basın. Yazma ve tuşlar Standart'ta kalır.",
    lvLive: "Canlı",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  zh: {
    hoEngineTitle: "电脑操控方式",
    hoStandard: "标准",
    hoHandsOn: "Sahkarmi Hands-on（测试版）",
    hoGet: "下载（{size}）",
    hoGetting: "正在下载… {percent}%",
    hoRemove: "移除 Hands-on",
    hoHint:
      "Hands-on 会在屏幕上显示一个小工具条，并进行点击、拖动和滚动。移动鼠标即可接管；按两次 Esc 停止。打字和按键仍使用标准方式。",
    lvLive: "实时",
    lvTitle: "Sahkarmi Hands-on Live",
  },
};
