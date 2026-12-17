/**
 * handsOnWorld: the 14 world languages for i18n-handson.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { HandsOnDictionary } from "./i18n-handson";

export const handsOnWorld: Record<string, HandsOnDictionary> = {
  ar: {
    alwaysAllow: "السماح دائمًا",
    alwaysAllowHint:
      "سمحت بهذا ثلاث مرات. هل تسمح لهذا الزميل دائمًا بهذا النوع من الخطوات؟ أزله متى شئت من الإعدادات › الأذونات.",
    welcomeTrySample: "جرّبه على ملف نموذجي",
    firstSamplePrompt: "انظر إلى ورقة المبيعات هذه وأخبرني في ثلاثة أسطر قصيرة بما يلفت النظر.",
    firstNextTitle: "هذه أول نتيجة لك. جرّبه الآن على ملفك.",
    firstNextAttach: "اختر ملفًا",
    navAllFeatures: "كل الميزات",
    menuStyleLabel: "القائمة",
    menuStyleHint:
      "بسيطة: الرئيسية والزملاء والعمل والأتمتة وكل الميزات. كاملة: كل الأماكن في القائمة.",
    menuSimple: "بسيطة",
    menuFull: "كاملة",
    lvLive: "مباشر",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  de: {
    alwaysAllow: "Immer erlauben",
    alwaysAllowHint:
      "Du hast das dreimal erlaubt. Diesem Kollegen diese Art Schritt immer erlauben? Jederzeit in Einstellungen › Berechtigungen entfernbar.",
    welcomeTrySample: "Mit einer Beispieldatei ausprobieren",
    firstSamplePrompt:
      "Sieh dir diese Verkaufstabelle an und sag mir in drei kurzen Zeilen, was auffällt.",
    firstNextTitle: "Das ist dein erstes Ergebnis. Probier es jetzt mit deiner eigenen Datei.",
    firstNextAttach: "Datei wählen",
    navAllFeatures: "Alle Funktionen",
    menuStyleLabel: "Menü",
    menuStyleHint:
      "Einfach: Start, Kollegen, Arbeit, Automatisieren und Alle Funktionen. Voll: jeder Ort im Menü.",
    menuSimple: "Einfach",
    menuFull: "Voll",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  es: {
    alwaysAllow: "Permitir siempre",
    alwaysAllowHint:
      "Lo permitiste tres veces. ¿Permitir siempre este tipo de paso a este compañero? Quítalo cuando quieras en Ajustes › Permisos.",
    welcomeTrySample: "Pruébalo con un archivo de ejemplo",
    firstSamplePrompt: "Mira esta hoja de ventas y dime en tres líneas cortas qué destaca.",
    firstNextTitle: "Ese es tu primer resultado. Ahora pruébalo con tu propio archivo.",
    firstNextAttach: "Elegir un archivo",
    navAllFeatures: "Todas las funciones",
    menuStyleLabel: "Menú",
    menuStyleHint:
      "Sencillo: Inicio, Compañeros, Trabajo, Automatizar y Todas las funciones. Completo: todos los lugares.",
    menuSimple: "Sencillo",
    menuFull: "Completo",
    lvLive: "En vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  fr: {
    alwaysAllow: "Toujours autoriser",
    alwaysAllowHint:
      "Vous l'avez autorisé trois fois. Toujours autoriser ce collègue pour ce type d'étape ? Retirez-le quand vous voulez dans Réglages › Autorisations.",
    welcomeTrySample: "Essayer sur un fichier d'exemple",
    firstSamplePrompt:
      "Regarde ce tableau des ventes et dis-moi en trois courtes lignes ce qui ressort.",
    firstNextTitle: "Voici votre premier résultat. Essayez maintenant avec votre fichier.",
    firstNextAttach: "Choisir un fichier",
    navAllFeatures: "Toutes les fonctions",
    menuStyleLabel: "Menu",
    menuStyleHint:
      "Simple : Accueil, Collègues, Travail, Automatiser et Toutes les fonctions. Complet : tous les lieux.",
    menuSimple: "Simple",
    menuFull: "Complet",
    lvLive: "Direct",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  he: {
    alwaysAllow: "לאפשר תמיד",
    alwaysAllowHint:
      "אישרת את זה שלוש פעמים. לאפשר תמיד לעמית הזה צעד מסוג זה? אפשר להסיר בכל עת בהגדרות › הרשאות.",
    welcomeTrySample: "נסה על קובץ לדוגמה",
    firstSamplePrompt: "הסתכל על גיליון המכירות הזה ואמור לי בשלוש שורות קצרות מה בולט.",
    firstNextTitle: "זו התוצאה הראשונה שלך. עכשיו נסה עם קובץ משלך.",
    firstNextAttach: "בחר קובץ",
    navAllFeatures: "כל התכונות",
    menuStyleLabel: "תפריט",
    menuStyleHint: "פשוט: בית, עמיתים, עבודה, אוטומציה וכל התכונות. מלא: כל המקומות בתפריט.",
    menuSimple: "פשוט",
    menuFull: "מלא",
    lvLive: "חי",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  it: {
    alwaysAllow: "Consenti sempre",
    alwaysAllowHint:
      "L'hai consentito tre volte. Consentire sempre a questo collega questo tipo di passo? Rimuovilo quando vuoi in Impostazioni › Permessi.",
    welcomeTrySample: "Provalo su un file di esempio",
    firstSamplePrompt:
      "Guarda questo foglio vendite e dimmi in tre righe brevi cosa salta all'occhio.",
    firstNextTitle: "Ecco il tuo primo risultato. Ora provalo con un tuo file.",
    firstNextAttach: "Scegli un file",
    navAllFeatures: "Tutte le funzioni",
    menuStyleLabel: "Menu",
    menuStyleHint:
      "Semplice: Home, Colleghi, Lavoro, Automatizza e Tutte le funzioni. Completo: ogni luogo nel menu.",
    menuSimple: "Semplice",
    menuFull: "Completo",
    lvLive: "Dal vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ja: {
    alwaysAllow: "常に許可",
    alwaysAllowHint:
      "3回許可しました。この同僚にこの種の操作を常に許可しますか？ 設定 › 権限 でいつでも削除できます。",
    welcomeTrySample: "サンプルファイルで試す",
    firstSamplePrompt: "この売上表を見て、目立つ点を短く3行で教えてください。",
    firstNextTitle: "これが最初の結果です。次は自分のファイルで試しましょう。",
    firstNextAttach: "ファイルを選ぶ",
    navAllFeatures: "すべての機能",
    menuStyleLabel: "メニュー",
    menuStyleHint:
      "シンプル：ホーム、同僚、仕事、自動化、すべての機能。フル：メニューのすべての場所。",
    menuSimple: "シンプル",
    menuFull: "フル",
    lvLive: "ライブ",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ko: {
    alwaysAllow: "항상 허용",
    alwaysAllowHint:
      "세 번 허용하셨습니다. 이 동료에게 이런 단계를 항상 허용할까요? 설정 › 권한에서 언제든 지울 수 있습니다.",
    welcomeTrySample: "샘플 파일로 해 보기",
    firstSamplePrompt: "이 판매 시트를 보고 눈에 띄는 점을 짧게 세 줄로 알려 줘.",
    firstNextTitle: "첫 결과입니다. 이제 내 파일로 해 보세요.",
    firstNextAttach: "파일 선택",
    navAllFeatures: "모든 기능",
    menuStyleLabel: "메뉴",
    menuStyleHint: "간단: 홈, 동료, 일, 자동화, 모든 기능. 전체: 메뉴의 모든 곳.",
    menuSimple: "간단",
    menuFull: "전체",
    lvLive: "라이브",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  nl: {
    alwaysAllow: "Altijd toestaan",
    alwaysAllowHint:
      "Je stond dit drie keer toe. Deze collega dit soort stap altijd toestaan? Verwijder het wanneer je wilt in Instellingen › Machtigingen.",
    welcomeTrySample: "Probeer het met een voorbeeldbestand",
    firstSamplePrompt: "Bekijk dit verkoopoverzicht en vertel in drie korte regels wat opvalt.",
    firstNextTitle: "Dat is je eerste resultaat. Probeer het nu met je eigen bestand.",
    firstNextAttach: "Kies een bestand",
    navAllFeatures: "Alle functies",
    menuStyleLabel: "Menu",
    menuStyleHint:
      "Eenvoudig: Start, Collega's, Werk, Automatiseren en Alle functies. Volledig: elke plek in het menu.",
    menuSimple: "Eenvoudig",
    menuFull: "Volledig",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  pl: {
    alwaysAllow: "Zawsze zezwalaj",
    alwaysAllowHint:
      "Zezwoliłeś na to trzy razy. Zawsze zezwalać temu współpracownikowi na taki krok? Usuń w dowolnej chwili w Ustawienia › Uprawnienia.",
    welcomeTrySample: "Wypróbuj na pliku przykładowym",
    firstSamplePrompt:
      "Spójrz na ten arkusz sprzedaży i powiedz w trzech krótkich linijkach, co się wyróżnia.",
    firstNextTitle: "To twój pierwszy wynik. Teraz spróbuj z własnym plikiem.",
    firstNextAttach: "Wybierz plik",
    navAllFeatures: "Wszystkie funkcje",
    menuStyleLabel: "Menu",
    menuStyleHint:
      "Proste: Start, Współpracownicy, Praca, Automatyzacja i Wszystkie funkcje. Pełne: każde miejsce.",
    menuSimple: "Proste",
    menuFull: "Pełne",
    lvLive: "Na żywo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  pt: {
    alwaysAllow: "Sempre permitir",
    alwaysAllowHint:
      "Você permitiu isto três vezes. Sempre permitir este tipo de passo a este colega? Remova quando quiser em Ajustes › Permissões.",
    welcomeTrySample: "Teste com um arquivo de exemplo",
    firstSamplePrompt:
      "Veja esta planilha de vendas e me diga em três linhas curtas o que chama a atenção.",
    firstNextTitle: "Esse é seu primeiro resultado. Agora teste com seu próprio arquivo.",
    firstNextAttach: "Escolher um arquivo",
    navAllFeatures: "Todos os recursos",
    menuStyleLabel: "Menu",
    menuStyleHint:
      "Simples: Início, Colegas, Trabalho, Automatizar e Todos os recursos. Completo: todos os lugares.",
    menuSimple: "Simples",
    menuFull: "Completo",
    lvLive: "Ao vivo",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  ru: {
    alwaysAllow: "Всегда разрешать",
    alwaysAllowHint:
      "Вы разрешили это три раза. Всегда разрешать этому коллеге такой шаг? Можно убрать в Настройки › Разрешения.",
    welcomeTrySample: "Попробовать на примере",
    firstSamplePrompt:
      "Посмотри эту таблицу продаж и скажи в трёх коротких строках, что выделяется.",
    firstNextTitle: "Это ваш первый результат. Теперь попробуйте со своим файлом.",
    firstNextAttach: "Выбрать файл",
    navAllFeatures: "Все функции",
    menuStyleLabel: "Меню",
    menuStyleHint:
      "Простое: Главная, Коллеги, Работа, Автоматизация и Все функции. Полное: все места в меню.",
    menuSimple: "Простое",
    menuFull: "Полное",
    lvLive: "Live",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  tr: {
    alwaysAllow: "Her zaman izin ver",
    alwaysAllowHint:
      "Buna üç kez izin verdiniz. Bu iş arkadaşına bu tür adımlar için her zaman izin verilsin mi? Ayarlar › İzinler'den istediğiniz zaman kaldırın.",
    welcomeTrySample: "Örnek bir dosyada deneyin",
    firstSamplePrompt: "Bu satış tablosuna bak ve öne çıkanları üç kısa satırda söyle.",
    firstNextTitle: "Bu ilk sonucunuz. Şimdi kendi dosyanızla deneyin.",
    firstNextAttach: "Dosya seçin",
    navAllFeatures: "Tüm özellikler",
    menuStyleLabel: "Menü",
    menuStyleHint:
      "Basit: Ana sayfa, İş arkadaşları, İş, Otomasyon ve Tüm özellikler. Tam: menüdeki her yer.",
    menuSimple: "Basit",
    menuFull: "Tam",
    lvLive: "Canlı",
    lvTitle: "Sahkarmi Hands-on Live",
  },
  zh: {
    alwaysAllow: "始终允许",
    alwaysAllowHint: "你已允许三次。是否始终允许这位同事做这类操作？可随时在 设置 › 权限 中移除。",
    welcomeTrySample: "用示例文件试试",
    firstSamplePrompt: "看看这份销售表，用三行简短的话告诉我有什么突出之处。",
    firstNextTitle: "这是你的第一个结果。现在用你自己的文件试试。",
    firstNextAttach: "选择文件",
    navAllFeatures: "全部功能",
    menuStyleLabel: "菜单",
    menuStyleHint: "简洁：主页、同事、工作、自动化和全部功能。完整：菜单中的所有位置。",
    menuSimple: "简洁",
    menuFull: "完整",
    lvLive: "实时",
    lvTitle: "Sahkarmi Hands-on Live",
  },
};
