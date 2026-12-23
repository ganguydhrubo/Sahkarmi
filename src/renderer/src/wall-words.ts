import { type LanguageCode, language } from "./preferences";

export const WALL_WORD_KEYS = ["older", "sharedSignIns"] as const;
export type WallWordKey = (typeof WALL_WORD_KEYS)[number];

/** The lines about what workspaces keep apart, parts divided by "|". */
export const WALL_WORDS: Record<LanguageCode, string> = {
  en: "Files from before each workspace had its own folder are kept in the first workspace.|Used in more than one workspace: they share these sign-ins.",
  hi: "हर वर्कस्पेस का अपना फ़ोल्डर बनने से पहले की फ़ाइलें पहले वर्कस्पेस में रखी हैं।|एक से ज़्यादा वर्कस्पेस में इस्तेमाल: वे ये साइन-इन साझा करते हैं।",
  bn: "প্রতিটি ওয়ার্কস্পেসের নিজের ফোল্ডার হওয়ার আগের ফাইলগুলো প্রথম ওয়ার্কস্পেসে রাখা আছে।|একাধিক ওয়ার্কস্পেসে ব্যবহার হচ্ছে: তারা এই সাইন-ইনগুলো ভাগ করে নেয়।",
  ar: "الملفات التي سبقت حصول كل مساحة عمل على مجلدها محفوظة في مساحة العمل الأولى.|مستخدم في أكثر من مساحة عمل: تتشارك عمليات تسجيل الدخول هذه.",
  de: "Dateien aus der Zeit, bevor jeder Arbeitsbereich einen eigenen Ordner hatte, liegen im ersten Arbeitsbereich.|In mehr als einem Arbeitsbereich benutzt: Sie teilen sich diese Anmeldungen.",
  es: "Los archivos de antes de que cada espacio de trabajo tuviera su carpeta están en el primer espacio.|Se usa en más de un espacio de trabajo: comparten estos inicios de sesión.",
  fr: "Les fichiers d'avant que chaque espace de travail ait son dossier sont gardés dans le premier espace.|Utilisé dans plusieurs espaces de travail : ils partagent ces connexions.",
  he: "קבצים מלפני שלכל סביבת עבודה הייתה תיקייה משלה שמורים בסביבת העבודה הראשונה.|בשימוש ביותר מסביבת עבודה אחת: הן חולקות את הכניסות האלה.",
  it: "I file di prima che ogni area di lavoro avesse la sua cartella sono nella prima area.|Usato in più di un'area di lavoro: condividono questi accessi.",
  ja: "各ワークスペースが専用フォルダを持つ前のファイルは、最初のワークスペースにあります。|複数のワークスペースで使用中：これらのサインインを共有します。",
  ko: "작업 공간마다 폴더가 생기기 전의 파일은 첫 번째 작업 공간에 있습니다.|둘 이상의 작업 공간에서 사용 중: 이 로그인을 함께 씁니다.",
  nl: "Bestanden van voordat elke werkruimte een eigen map had, staan in de eerste werkruimte.|Gebruikt in meer dan één werkruimte: ze delen deze aanmeldingen.",
  pl: "Pliki sprzed czasu, gdy każdy obszar roboczy miał własny folder, są w pierwszym obszarze.|Używany w więcej niż jednym obszarze roboczym: dzielą te logowania.",
  pt: "Os arquivos de antes de cada espaço de trabalho ter a sua pasta estão no primeiro espaço.|Usado em mais de um espaço de trabalho: eles compartilham estes logins.",
  ru: "Файлы, созданные до того, как у каждого рабочего пространства появилась своя папка, лежат в первом пространстве.|Используется в нескольких рабочих пространствах: у них общие входы.",
  tr: "Her çalışma alanının kendi klasörü olmadan önceki dosyalar ilk çalışma alanında duruyor.|Birden çok çalışma alanında kullanılıyor: bu oturumları paylaşıyorlar.",
  zh: "各工作区拥有自己的文件夹之前的文件保存在第一个工作区。|用于多个工作区：它们共享这些登录。",
};

export function wallWord(key: WallWordKey): string {
  return WALL_WORDS[language()].split("|")[WALL_WORD_KEYS.indexOf(key)] ?? key;
}
