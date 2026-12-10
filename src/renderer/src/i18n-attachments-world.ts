/**
 * attachmentsWorld: the 14 world languages for i18n-attachments.ts, loaded only with a world
 * language. Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { AttachmentsDictionary } from "./i18n-attachments";

/** The 14 world languages (merged into each world pack when it loads). */
export const attachmentsWorld: Record<string, AttachmentsDictionary> = {
  ar: {
    attachmentPreview: "معاينة {name}",
    attachmentOpen: "فتح",
    attachmentShowInFinder: "إظهار في Finder",
    attachmentShowInFolder: "إظهار في المجلد",
  },
  de: {
    attachmentPreview: "Vorschau: {name}",
    attachmentOpen: "Öffnen",
    attachmentShowInFinder: "Im Finder zeigen",
    attachmentShowInFolder: "Im Ordner zeigen",
  },
  es: {
    attachmentPreview: "Vista previa de {name}",
    attachmentOpen: "Abrir",
    attachmentShowInFinder: "Mostrar en Finder",
    attachmentShowInFolder: "Mostrar en la carpeta",
  },
  fr: {
    attachmentPreview: "Aperçu de {name}",
    attachmentOpen: "Ouvrir",
    attachmentShowInFinder: "Afficher dans le Finder",
    attachmentShowInFolder: "Afficher dans le dossier",
  },
  he: {
    attachmentPreview: "תצוגה מקדימה של {name}",
    attachmentOpen: "פתיחה",
    attachmentShowInFinder: "הצגה ב-Finder",
    attachmentShowInFolder: "הצגה בתיקייה",
  },
  it: {
    attachmentPreview: "Anteprima di {name}",
    attachmentOpen: "Apri",
    attachmentShowInFinder: "Mostra nel Finder",
    attachmentShowInFolder: "Mostra nella cartella",
  },
  ja: {
    attachmentPreview: "{name} をプレビュー",
    attachmentOpen: "開く",
    attachmentShowInFinder: "Finder で表示",
    attachmentShowInFolder: "フォルダーで表示",
  },
  ko: {
    attachmentPreview: "{name} 미리 보기",
    attachmentOpen: "열기",
    attachmentShowInFinder: "Finder에서 보기",
    attachmentShowInFolder: "폴더에서 보기",
  },
  nl: {
    attachmentPreview: "Voorbeeld van {name}",
    attachmentOpen: "Openen",
    attachmentShowInFinder: "Toon in Finder",
    attachmentShowInFolder: "Toon in map",
  },
  pl: {
    attachmentPreview: "Podgląd: {name}",
    attachmentOpen: "Otwórz",
    attachmentShowInFinder: "Pokaż w Finderze",
    attachmentShowInFolder: "Pokaż w folderze",
  },
  pt: {
    attachmentPreview: "Pré-visualizar {name}",
    attachmentOpen: "Abrir",
    attachmentShowInFinder: "Mostrar no Finder",
    attachmentShowInFolder: "Mostrar na pasta",
  },
  ru: {
    attachmentPreview: "Просмотр: {name}",
    attachmentOpen: "Открыть",
    attachmentShowInFinder: "Показать в Finder",
    attachmentShowInFolder: "Показать в папке",
  },
  tr: {
    attachmentPreview: "{name} önizle",
    attachmentOpen: "Aç",
    attachmentShowInFinder: "Finder'da göster",
    attachmentShowInFolder: "Klasörde göster",
  },
  zh: {
    attachmentPreview: "预览 {name}",
    attachmentOpen: "打开",
    attachmentShowInFinder: "在 Finder 中显示",
    attachmentShowInFolder: "在文件夹中显示",
  },
};
