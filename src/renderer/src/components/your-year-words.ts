import { type LanguageCode, language } from "../preferences";

export const YEAR_WORD_KEYS = [
  ...(["title", "tasks", "hours", "best", "since", "private", "save", "saved"] as const),
] as const;

/** The card "Your year" (C7), parts divided by "|". */
export const YEAR_WORDS: Record<LanguageCode, string> = {
  en: "Your year {year}|Tasks done|Hours worked on schedule|Most tasks done|Counted since {date}|Counted on this PC. Nobody sees it unless you share the picture.|Save the picture|Saved.",
  hi: "आपका साल {year}|पूरे हुए काम|शेड्यूल पर काम के घंटे|सबसे ज़्यादा काम|{date} से गिनती|इसी PC पर गिना गया। जब तक आप तस्वीर साझा न करें, कोई नहीं देखता।|तस्वीर सहेजें|सहेजी गई।",
  bn: "আপনার বছর {year}|শেষ হওয়া কাজ|সূচি মেনে কাজের ঘণ্টা|সবচেয়ে বেশি কাজ|{date} থেকে গোনা|এই PC-তেই গোনা। আপনি ছবিটি শেয়ার না করলে কেউ দেখে না।|ছবি সেভ করুন|সেভ হয়েছে।",
  ar: "عامك {year}|مهام أُنجزت|ساعات عمل حسب الجدول|الأكثر إنجازًا للمهام|محسوب منذ {date}|حُسب على هذا الحاسوب. لا يراه أحد إلا إذا شاركت الصورة.|حفظ الصورة|تم الحفظ.",
  de: "Dein Jahr {year}|Erledigte Aufgaben|Stunden Arbeit nach Zeitplan|Meiste Aufgaben|Gezählt seit {date}|Auf diesem PC gezählt. Niemand sieht es, außer du teilst das Bild.|Bild speichern|Gespeichert.",
  es: "Tu año {year}|Tareas hechas|Horas de trabajo programado|Más tareas hechas|Contado desde {date}|Contado en este PC. Nadie lo ve si no compartes la imagen.|Guardar la imagen|Guardada.",
  fr: "Votre année {year}|Tâches terminées|Heures de travail planifié|Le plus de tâches|Compté depuis le {date}|Compté sur ce PC. Personne ne le voit sauf si vous partagez l'image.|Enregistrer l'image|Enregistrée.",
  he: "השנה שלך {year}|משימות שהושלמו|שעות עבודה לפי לוח זמנים|הכי הרבה משימות|נספר מאז {date}|נספר במחשב הזה. איש לא רואה אלא אם תשתפו את התמונה.|שמירת התמונה|נשמר.",
  it: "Il tuo anno {year}|Attività completate|Ore di lavoro programmato|Più attività svolte|Contato dal {date}|Contato su questo PC. Nessuno lo vede se non condividi l'immagine.|Salva l'immagine|Salvata.",
  ja: "あなたの{year}年|完了したタスク|予定どおりに働いた時間|最も多くのタスク|{date}から集計|このPCで集計しました。画像を共有しない限り誰にも見えません。|画像を保存|保存しました。",
  ko: "나의 {year}년|완료한 작업|예약으로 일한 시간|가장 많은 작업|{date}부터 집계|이 PC에서 집계했습니다. 그림을 공유하지 않으면 아무도 볼 수 없습니다.|그림 저장|저장했습니다.",
  nl: "Jouw jaar {year}|Taken gedaan|Uren gewerkt volgens schema|Meeste taken|Geteld sinds {date}|Geteld op deze pc. Niemand ziet het, tenzij je de afbeelding deelt.|Afbeelding opslaan|Opgeslagen.",
  pl: "Twój rok {year}|Wykonane zadania|Godziny pracy według harmonogramu|Najwięcej zadań|Liczone od {date}|Policzone na tym komputerze. Nikt tego nie widzi, dopóki nie udostępnisz obrazu.|Zapisz obraz|Zapisano.",
  pt: "Seu ano {year}|Tarefas concluídas|Horas de trabalho agendado|Mais tarefas feitas|Contado desde {date}|Contado neste PC. Ninguém vê, a menos que você compartilhe a imagem.|Salvar a imagem|Salva.",
  ru: "Ваш {year} год|Выполнено задач|Часов работы по расписанию|Больше всего задач|Считается с {date}|Посчитано на этом ПК. Никто не увидит, пока вы не поделитесь картинкой.|Сохранить картинку|Сохранено.",
  tr: "{year} yılın|Biten görevler|Programlı çalışma saati|En çok görev|{date} tarihinden beri|Bu bilgisayarda sayıldı. Resmi paylaşmadıkça kimse görmez.|Resmi kaydet|Kaydedildi.",
  zh: "你的 {year} 年|完成的任务|按计划工作的小时数|完成任务最多|从 {date} 起统计|在这台电脑上统计。除非你分享图片，否则没有人能看到。|保存图片|已保存。",
};

export function yearWord(
  key: (typeof YEAR_WORD_KEYS)[number],
  values: { year?: number; date?: string } = {},
): string {
  const word = YEAR_WORDS[language()].split("|")[YEAR_WORD_KEYS.indexOf(key)] ?? key;
  return word.replace("{year}", String(values.year ?? "")).replace("{date}", values.date ?? "");
}
