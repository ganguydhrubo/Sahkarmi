/**
 * inspectorWorld: the 14 world languages for i18n-inspector.ts, loaded only with a world
 * language. Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { InspectorDictionary } from "./i18n-inspector";

/** The 14 world languages (merged into each world pack when it loads). */
export const inspectorWorld: Record<string, InspectorDictionary> = {
  ar: {
    inspectorTabsLabel: "لوحة الزميل",
    inspectorSchedule: "الجدول",
    inspectorFilesHint: "ملفات يمكن لكل زميل استخدامها. يحتفظ {name} أيضًا بعمله في مجلده الخاص.",
    inspectorOpenFolder: "فتح مجلد {name}",
    inspectorScheduleHint: "مهام يقوم بها {name} وحده في مواعيد محددة.",
    inspectorNewSchedule: "إعداد جدول جديد",
    cmdInspectorFiles: "ملفات هذه المحادثة",
    cmdInspectorSchedule: "جداول هذا الزميل",
    inspectorFiles: "الملفات",
  },
  de: {
    inspectorTabsLabel: "Kollegen-Bereich",
    inspectorSchedule: "Zeitplan",
    inspectorFilesHint:
      "Dateien, die jeder Kollege nutzen kann. {name} legt seine eigene Arbeit auch in einem eigenen Ordner ab.",
    inspectorOpenFolder: "Ordner von {name} öffnen",
    inspectorScheduleHint: "Aufgaben, die {name} nach Zeitplan selbst erledigt.",
    inspectorNewSchedule: "Neuen Zeitplan anlegen",
    cmdInspectorFiles: "Dateien zu diesem Chat",
    cmdInspectorSchedule: "Zeitpläne dieses Kollegen",
    inspectorFiles: "Dateien",
  },
  es: {
    inspectorTabsLabel: "Panel del compañero",
    inspectorSchedule: "Horario",
    inspectorFilesHint:
      "Archivos que cualquier compañero puede usar. {name} también guarda su trabajo en su propia carpeta.",
    inspectorOpenFolder: "Abrir la carpeta de {name}",
    inspectorScheduleHint: "Tareas que {name} hace solo, según un horario.",
    inspectorNewSchedule: "Crear un horario nuevo",
    cmdInspectorFiles: "Archivos de este chat",
    cmdInspectorSchedule: "Horarios de este compañero",
    inspectorFiles: "Archivos",
  },
  fr: {
    inspectorTabsLabel: "Panneau du collègue",
    inspectorSchedule: "Planning",
    inspectorFilesHint:
      "Des fichiers que chaque collègue peut utiliser. {name} range aussi son travail dans son propre dossier.",
    inspectorOpenFolder: "Ouvrir le dossier de {name}",
    inspectorScheduleHint: "Les tâches que {name} fait seul, selon un planning.",
    inspectorNewSchedule: "Créer un nouveau planning",
    cmdInspectorFiles: "Fichiers de cette discussion",
    cmdInspectorSchedule: "Plannings de ce collègue",
    inspectorFiles: "Fichiers",
  },
  he: {
    inspectorTabsLabel: "לוח העמית",
    inspectorSchedule: "לוח זמנים",
    inspectorFilesHint:
      "קבצים שכל עמית יכול להשתמש בהם. {name} שומר את העבודה שלו גם בתיקייה משלו.",
    inspectorOpenFolder: "פתיחת התיקייה של {name}",
    inspectorScheduleHint: "משימות ש-{name} עושה לבד לפי לוח זמנים.",
    inspectorNewSchedule: "הגדרת לוח זמנים חדש",
    cmdInspectorFiles: "הקבצים של הצ'אט הזה",
    cmdInspectorSchedule: "לוחות הזמנים של העמית הזה",
    inspectorFiles: "קבצים",
  },
  it: {
    inspectorTabsLabel: "Pannello del collega",
    inspectorSchedule: "Programma",
    inspectorFilesHint:
      "File che ogni collega può usare. {name} tiene il proprio lavoro anche in una cartella sua.",
    inspectorOpenFolder: "Apri la cartella di {name}",
    inspectorScheduleHint: "Lavori che {name} fa da solo, secondo un programma.",
    inspectorNewSchedule: "Crea un nuovo programma",
    cmdInspectorFiles: "File di questa chat",
    cmdInspectorSchedule: "Programmi di questo collega",
    inspectorFiles: "File",
  },
  ja: {
    inspectorTabsLabel: "同僚パネル",
    inspectorSchedule: "スケジュール",
    inspectorFilesHint:
      "どの同僚も使えるファイルです。{name} は自分の作業を自分のフォルダーにも保存します。",
    inspectorOpenFolder: "{name} のフォルダーを開く",
    inspectorScheduleHint: "{name} が時間を決めて自動で行う仕事です。",
    inspectorNewSchedule: "新しいスケジュールを作る",
    cmdInspectorFiles: "このチャットのファイル",
    cmdInspectorSchedule: "この同僚のスケジュール",
    inspectorFiles: "ファイル",
  },
  ko: {
    inspectorTabsLabel: "동료 패널",
    inspectorSchedule: "일정",
    inspectorFilesHint:
      "모든 동료가 쓸 수 있는 파일입니다. {name}은(는) 자기 작업을 자기 폴더에도 보관합니다.",
    inspectorOpenFolder: "{name}의 폴더 열기",
    inspectorScheduleHint: "{name}이(가) 정해진 시간에 스스로 하는 작업입니다.",
    inspectorNewSchedule: "새 일정 만들기",
    cmdInspectorFiles: "이 채팅의 파일",
    cmdInspectorSchedule: "이 동료의 일정",
    inspectorFiles: "파일",
  },
  nl: {
    inspectorTabsLabel: "Collegapaneel",
    inspectorSchedule: "Planning",
    inspectorFilesHint:
      "Bestanden die elke collega kan gebruiken. {name} bewaart eigen werk ook in een eigen map.",
    inspectorOpenFolder: "Map van {name} openen",
    inspectorScheduleHint: "Taken die {name} zelf doet volgens een planning.",
    inspectorNewSchedule: "Nieuwe planning maken",
    cmdInspectorFiles: "Bestanden van deze chat",
    cmdInspectorSchedule: "Planningen van deze collega",
    inspectorFiles: "Bestanden",
  },
  pl: {
    inspectorTabsLabel: "Panel współpracownika",
    inspectorSchedule: "Harmonogram",
    inspectorFilesHint:
      "Pliki, z których może korzystać każdy współpracownik. {name} trzyma swoją pracę także we własnym folderze.",
    inspectorOpenFolder: "Otwórz folder: {name}",
    inspectorScheduleHint: "Zadania, które {name} wykonuje sam według harmonogramu.",
    inspectorNewSchedule: "Utwórz nowy harmonogram",
    cmdInspectorFiles: "Pliki tego czatu",
    cmdInspectorSchedule: "Harmonogramy tego współpracownika",
    inspectorFiles: "Pliki",
  },
  pt: {
    inspectorTabsLabel: "Painel do colega",
    inspectorSchedule: "Agenda",
    inspectorFilesHint:
      "Ficheiros que qualquer colega pode usar. {name} também guarda o seu trabalho numa pasta própria.",
    inspectorOpenFolder: "Abrir a pasta de {name}",
    inspectorScheduleHint: "Tarefas que {name} faz sozinho, segundo uma agenda.",
    inspectorNewSchedule: "Criar uma nova agenda",
    cmdInspectorFiles: "Ficheiros desta conversa",
    cmdInspectorSchedule: "Agendas deste colega",
    inspectorFiles: "Ficheiros",
  },
  ru: {
    inspectorTabsLabel: "Панель коллеги",
    inspectorSchedule: "Расписание",
    inspectorFilesHint:
      "Файлы, которыми может пользоваться любой коллега. {name} хранит свою работу и в собственной папке.",
    inspectorOpenFolder: "Открыть папку: {name}",
    inspectorScheduleHint: "Задачи, которые {name} выполняет сам по расписанию.",
    inspectorNewSchedule: "Создать новое расписание",
    cmdInspectorFiles: "Файлы этого чата",
    cmdInspectorSchedule: "Расписания этого коллеги",
    inspectorFiles: "Файлы",
  },
  tr: {
    inspectorTabsLabel: "Çalışma arkadaşı paneli",
    inspectorSchedule: "Program",
    inspectorFilesHint:
      "Her çalışma arkadaşının kullanabileceği dosyalar. {name} kendi işini kendi klasöründe de tutar.",
    inspectorOpenFolder: "{name} klasörünü aç",
    inspectorScheduleHint: "{name} adlı arkadaşın bir programa göre kendi başına yaptığı işler.",
    inspectorNewSchedule: "Yeni program kur",
    cmdInspectorFiles: "Bu sohbetin dosyaları",
    cmdInspectorSchedule: "Bu çalışma arkadaşının programları",
    inspectorFiles: "Dosyalar",
  },
  zh: {
    inspectorTabsLabel: "同事面板",
    inspectorSchedule: "日程",
    inspectorFilesHint: "每位同事都能使用的文件。{name} 也会把自己的工作放在自己的文件夹里。",
    inspectorOpenFolder: "打开 {name} 的文件夹",
    inspectorScheduleHint: "{name} 按日程自己完成的工作。",
    inspectorNewSchedule: "新建日程",
    cmdInspectorFiles: "此聊天的文件",
    cmdInspectorSchedule: "这位同事的日程",
    inspectorFiles: "文件",
  },
};
