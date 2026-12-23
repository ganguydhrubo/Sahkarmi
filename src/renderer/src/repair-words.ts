import type { StepRepair } from "../../shared/step-repair";
import { type LanguageCode, language } from "./preferences";

export const REPAIR_KEYS = [
  "fault",
  "waited",
  "again",
  "app",
  "page",
  "reader",
  "picture",
  "checked",
  "unchecked",
  "kept",
  "restore",
] as const;

/** How a failed step was put right (F7), parts divided by "|". */
export const REPAIR_WORDS: Record<LanguageCode, string> = {
  en: "Failed first: {fault}|Put right by waiting and trying again|Put right by doing the missing part|Put right through the connected app or the file|Put right by finding the button by its name|Put right by reading the page like a screen reader|Put right by looking at a picture of the page|The result was checked|The result could not be checked, so the step stays as it was|This way is used first from now on|Restore",
  hi: "पहले विफल: {fault}|रुककर फिर कोशिश से ठीक हुआ|छूटा हिस्सा करके ठीक हुआ|जुड़े ऐप या फ़ाइल से ठीक हुआ|बटन को नाम से ढूँढकर ठीक हुआ|पेज को स्क्रीन रीडर की तरह पढ़कर ठीक हुआ|पेज की तस्वीर देखकर ठीक हुआ|नतीजा जाँचा गया|नतीजा जाँचा नहीं जा सका, इसलिए चरण पहले जैसा है|अब से पहले यही तरीका|वापस लाएँ",
  bn: "আগে ব্যর্থ: {fault}|অপেক্ষা করে আবার চেষ্টায় ঠিক হয়েছে|বাকি অংশ করে ঠিক হয়েছে|যুক্ত অ্যাপ বা ফাইল দিয়ে ঠিক হয়েছে|নাম দিয়ে বোতাম খুঁজে ঠিক হয়েছে|স্ক্রিন রিডারের মতো পাতা পড়ে ঠিক হয়েছে|পাতার ছবি দেখে ঠিক হয়েছে|ফল যাচাই করা হয়েছে|ফল যাচাই করা যায়নি, তাই ধাপ আগের মতোই আছে|এখন থেকে আগে এই পথ|ফেরান",
  ar: "فشل أولًا: {fault}|أُصلح بالانتظار والمحاولة مجددًا|أُصلح بإكمال الجزء الناقص|أُصلح عبر التطبيق المتصل أو الملف|أُصلح بإيجاد الزر باسمه|أُصلح بقراءة الصفحة كقارئ الشاشة|أُصلح بالنظر إلى صورة الصفحة|تم التحقق من النتيجة|تعذر التحقق من النتيجة، فبقيت الخطوة كما كانت|تُستخدم هذه الطريقة أولًا من الآن|استعادة",
  de: "Zuerst gescheitert: {fault}|Behoben durch Warten und neuen Versuch|Behoben: fehlender Teil nachgeholt|Behoben über die verbundene App oder die Datei|Behoben: Schaltfläche über ihren Namen gefunden|Behoben: Seite wie ein Screenreader gelesen|Behoben mit einem Bild der Seite|Das Ergebnis wurde geprüft|Das Ergebnis war nicht prüfbar, der Schritt bleibt wie er war|Dieser Weg wird ab jetzt zuerst genutzt|Wiederherstellen",
  es: "Falló primero: {fault}|Arreglado esperando y probando de nuevo|Arreglado haciendo la parte que faltaba|Arreglado con la app conectada o el archivo|Arreglado buscando el botón por su nombre|Arreglado leyendo la página como un lector de pantalla|Arreglado mirando una imagen de la página|El resultado se comprobó|No se pudo comprobar el resultado; el paso queda como estaba|Desde ahora se usa primero esta vía|Restaurar",
  fr: "Échec d'abord : {fault}|Réparé en attendant puis en réessayant|Réparé en faisant la partie manquante|Réparé par l'application connectée ou le fichier|Réparé en trouvant le bouton par son nom|Réparé en lisant la page comme un lecteur d'écran|Réparé en regardant une image de la page|Le résultat a été vérifié|Résultat non vérifiable : l'étape reste comme avant|Cette voie est désormais utilisée en premier|Restaurer",
  he: "נכשל תחילה: {fault}|תוקן בהמתנה ובניסיון נוסף|תוקן בהשלמת החלק החסר|תוקן דרך האפליקציה המחוברת או הקובץ|תוקן במציאת הכפתור לפי שמו|תוקן בקריאת הדף כמו קורא מסך|תוקן בהסתכלות על תמונת הדף|התוצאה נבדקה|לא ניתן לבדוק את התוצאה, לכן השלב נשאר כפי שהיה|מעכשיו משתמשים קודם בדרך זו|שחזור",
  it: "Prima fallito: {fault}|Risolto aspettando e riprovando|Risolto facendo la parte mancante|Risolto con l'app collegata o il file|Risolto trovando il pulsante dal nome|Risolto leggendo la pagina come uno screen reader|Risolto guardando un'immagine della pagina|Il risultato è stato verificato|Risultato non verificabile: il passo resta com'era|D'ora in poi si usa prima questa via|Ripristina",
  ja: "最初の失敗：{fault}|待って再試行し直しました|足りない部分を行い直しました|連携アプリまたはファイルで直しました|ボタンを名前で見つけて直しました|画面読み上げのようにページを読んで直しました|ページの画像を見て直しました|結果を確認しました|結果を確認できないため、手順は元のままです|今後はこの方法を先に使います|元に戻す",
  ko: "처음 실패: {fault}|기다렸다가 다시 시도해 해결|빠진 부분을 해서 해결|연결된 앱이나 파일로 해결|이름으로 버튼을 찾아 해결|화면 낭독기처럼 페이지를 읽어 해결|페이지 그림을 보고 해결|결과를 확인함|결과를 확인할 수 없어 단계는 그대로입니다|이제부터 이 방법을 먼저 사용|되돌리기",
  nl: "Eerst mislukt: {fault}|Opgelost door te wachten en opnieuw te proberen|Opgelost door het ontbrekende deel te doen|Opgelost via de gekoppelde app of het bestand|Opgelost door de knop op naam te vinden|Opgelost door de pagina als een schermlezer te lezen|Opgelost met een afbeelding van de pagina|Het resultaat is gecontroleerd|Resultaat niet te controleren, dus de stap blijft zoals hij was|Deze weg wordt voortaan eerst gebruikt|Herstellen",
  pl: "Najpierw błąd: {fault}|Naprawione przez odczekanie i ponowną próbę|Naprawione przez zrobienie brakującej części|Naprawione przez połączoną aplikację lub plik|Naprawione przez znalezienie przycisku po nazwie|Naprawione przez czytanie strony jak czytnik ekranu|Naprawione dzięki obrazowi strony|Wynik sprawdzono|Wyniku nie dało się sprawdzić, krok pozostaje bez zmian|Ta droga jest odtąd używana jako pierwsza|Przywróć",
  pt: "Falhou primeiro: {fault}|Corrigido esperando e tentando de novo|Corrigido fazendo a parte que faltava|Corrigido pelo app conectado ou pelo arquivo|Corrigido achando o botão pelo nome|Corrigido lendo a página como um leitor de tela|Corrigido olhando uma imagem da página|O resultado foi verificado|Não deu para verificar o resultado; a etapa fica como estava|De agora em diante este caminho vem primeiro|Restaurar",
  ru: "Сначала сбой: {fault}|Исправлено: подождали и повторили|Исправлено: сделана недостающая часть|Исправлено через подключённое приложение или файл|Исправлено: кнопка найдена по названию|Исправлено: страница прочитана как экранным диктором|Исправлено по снимку страницы|Результат проверен|Результат проверить нельзя, шаг остался прежним|Теперь сначала используется этот путь|Вернуть",
  tr: "Önce başarısız: {fault}|Bekleyip yeniden deneyerek düzeldi|Eksik kısım yapılarak düzeldi|Bağlı uygulama veya dosyayla düzeldi|Düğme adıyla bulunarak düzeldi|Sayfa ekran okuyucu gibi okunarak düzeldi|Sayfanın resmine bakılarak düzeldi|Sonuç kontrol edildi|Sonuç kontrol edilemedi, adım olduğu gibi kaldı|Bundan sonra önce bu yol kullanılır|Geri al",
  zh: "最初失败：{fault}|等待后重试已解决|补做缺少的部分已解决|通过已连接的应用或文件已解决|按名称找到按钮已解决|像读屏软件一样读取页面已解决|查看页面图片已解决|结果已检查|结果无法检查，因此步骤保持不变|今后优先使用此方式|恢复",
};

export function repairWord(key: (typeof REPAIR_KEYS)[number], fault = ""): string {
  const word = REPAIR_WORDS[language()].split("|")[REPAIR_KEYS.indexOf(key)] ?? key;
  return word.replace("{fault}", () => fault);
}

export const repairLines = (repair: StepRepair): string[] => [
  repairWord("fault", repair.fault),
  repairWord(repair.how),
  repairWord(repair.checked ? "checked" : "unchecked"),
  ...(repair.kept ? [repairWord("kept")] : []),
];
