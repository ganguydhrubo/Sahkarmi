/** Model usage page: one row per own AI, and what "nothing reported" means. */
export const usageOwnAiEn = {
  usageOwnAiHeading: "Your own AIs",
  usageOwnAiHint:
    "Counted from the token numbers OpenCode reports after each task with that AI. Cost is not shown: each company bills you directly.",
  usageOwnAiTasks: "{count} tasks",
  usageOwnAiRemoved: "An AI you removed",
  usageOwnAiNone: "No task has used one of your own AIs in the last 30 days.",
  usageQuietHint:
    "These AIs have not sent Sahkarmi any usage numbers. Some never do, so nothing is guessed.",
};

export type UsageOwnAiDictionary = Record<keyof typeof usageOwnAiEn, string>;

export const usageOwnAiHi: UsageOwnAiDictionary = {
  usageOwnAiHeading: "आपके अपने AI",
  usageOwnAiHint:
    "हर काम के बाद OpenCode जो टोकन संख्या बताता है, उसी से गिना गया। खर्च नहीं दिखाया जाता: हर कंपनी आपसे सीधे पैसे लेती है।",
  usageOwnAiTasks: "{count} काम",
  usageOwnAiRemoved: "हटाया गया AI",
  usageOwnAiNone: "पिछले 30 दिनों में किसी काम ने आपका अपना AI इस्तेमाल नहीं किया।",
  usageQuietHint:
    "इन AI ने Sahkarmi को इस्तेमाल की कोई संख्या नहीं भेजी। कुछ कभी नहीं भेजते, इसलिए कुछ भी अंदाज़े से नहीं लिखा जाता।",
};

export const usageOwnAiBn: UsageOwnAiDictionary = {
  usageOwnAiHeading: "আপনার নিজের AI",
  usageOwnAiHint:
    "প্রতিটা কাজের পরে OpenCode যে টোকেন-সংখ্যা জানায়, তা থেকে গোনা। খরচ দেখানো হয় না: প্রতিটা কোম্পানি সরাসরি আপনার কাছ থেকে টাকা নেয়।",
  usageOwnAiTasks: "{count}টা কাজ",
  usageOwnAiRemoved: "মুছে ফেলা একটা AI",
  usageOwnAiNone: "গত ৩০ দিনে কোনো কাজে আপনার নিজের AI ব্যবহার হয়নি।",
  usageQuietHint:
    "এই AI-গুলো Sahkarmi-কে ব্যবহারের কোনো সংখ্যা পাঠায়নি। কিছু AI কখনোই পাঠায় না, তাই আন্দাজে কিছু লেখা হয় না।",
};

/** The 14 world languages (merged into each world pack when it loads). */
export const usageOwnAiWorld: Record<string, UsageOwnAiDictionary> = {
  ar: {
    usageOwnAiHeading: "نماذجك الخاصة",
    usageOwnAiHint:
      "محسوبة من أعداد الرموز التي يبلّغ عنها OpenCode بعد كل مهمة مع ذلك النموذج. لا تُعرض التكلفة: كل شركة تحاسبك مباشرة.",
    usageOwnAiTasks: "{count} مهمة",
    usageOwnAiRemoved: "ذكاء اصطناعي أزلته",
    usageOwnAiNone: "لم تستخدم أي مهمة أحد نماذجك الخاصة في آخر 30 يومًا.",
    usageQuietHint:
      "لم ترسل هذه النماذج أي أرقام استخدام إلى Sahkarmi. بعضها لا يرسل أبدًا، لذلك لا يُخمَّن أي شيء.",
  },
  de: {
    usageOwnAiHeading: "Deine eigenen KIs",
    usageOwnAiHint:
      "Gezählt aus den Token-Zahlen, die OpenCode nach jeder Aufgabe mit dieser KI meldet. Kosten werden nicht gezeigt: Jeder Anbieter rechnet direkt mit dir ab.",
    usageOwnAiTasks: "{count} Aufgaben",
    usageOwnAiRemoved: "Eine entfernte KI",
    usageOwnAiNone: "In den letzten 30 Tagen hat keine Aufgabe eine deiner eigenen KIs genutzt.",
    usageQuietHint:
      "Diese KIs haben Sahkarmi keine Nutzungszahlen gesendet. Manche tun das nie, daher wird nichts geschätzt.",
  },
  es: {
    usageOwnAiHeading: "Tus propias IA",
    usageOwnAiHint:
      "Contado a partir de los tokens que OpenCode informa tras cada tarea con esa IA. No se muestra el coste: cada empresa te cobra directamente.",
    usageOwnAiTasks: "{count} tareas",
    usageOwnAiRemoved: "Una IA que quitaste",
    usageOwnAiNone: "Ninguna tarea ha usado una de tus propias IA en los últimos 30 días.",
    usageQuietHint:
      "Estas IA no han enviado cifras de uso a Sahkarmi. Algunas nunca lo hacen, así que no se inventa nada.",
  },
  fr: {
    usageOwnAiHeading: "Vos propres IA",
    usageOwnAiHint:
      "Compté à partir des jetons qu'OpenCode signale après chaque tâche avec cette IA. Le coût n'est pas affiché : chaque fournisseur vous facture directement.",
    usageOwnAiTasks: "{count} tâches",
    usageOwnAiRemoved: "Une IA supprimée",
    usageOwnAiNone: "Aucune tâche n'a utilisé l'une de vos propres IA ces 30 derniers jours.",
    usageQuietHint:
      "Ces IA n'ont envoyé aucun chiffre d'utilisation à Sahkarmi. Certaines ne le font jamais, donc rien n'est deviné.",
  },
  he: {
    usageOwnAiHeading: "ה-AI שלכם",
    usageOwnAiHint:
      "נספר לפי מספרי הטוקנים ש-OpenCode מדווח אחרי כל משימה עם ה-AI הזה. העלות לא מוצגת: כל חברה מחייבת אתכם ישירות.",
    usageOwnAiTasks: "{count} משימות",
    usageOwnAiRemoved: "AI שהסרתם",
    usageOwnAiNone: "אף משימה לא השתמשה ב-AI משלכם ב-30 הימים האחרונים.",
    usageQuietHint:
      "ה-AI האלה לא שלחו ל-Sahkarmi נתוני שימוש. חלקם אף פעם לא שולחים, ולכן שום דבר לא מנוחש.",
  },
  it: {
    usageOwnAiHeading: "Le tue IA",
    usageOwnAiHint:
      "Contato dai token che OpenCode segnala dopo ogni attività con quell'IA. Il costo non è mostrato: ogni fornitore ti addebita direttamente.",
    usageOwnAiTasks: "{count} attività",
    usageOwnAiRemoved: "Un'IA rimossa",
    usageOwnAiNone: "Nessuna attività ha usato una delle tue IA negli ultimi 30 giorni.",
    usageQuietHint:
      "Queste IA non hanno inviato numeri di utilizzo a Sahkarmi. Alcune non lo fanno mai, quindi non si indovina nulla.",
  },
  ja: {
    usageOwnAiHeading: "あなた自身の AI",
    usageOwnAiHint:
      "その AI での各タスクの後に OpenCode が報告するトークン数から数えています。費用は表示しません: 各社があなたに直接請求します。",
    usageOwnAiTasks: "{count} 件のタスク",
    usageOwnAiRemoved: "削除した AI",
    usageOwnAiNone: "過去 30 日間、あなた自身の AI を使ったタスクはありません。",
    usageQuietHint:
      "これらの AI は Sahkarmi に使用量を送っていません。決して送らない AI もあるため、推測はしません。",
  },
  ko: {
    usageOwnAiHeading: "내 AI",
    usageOwnAiHint:
      "그 AI로 한 작업마다 OpenCode가 알려 주는 토큰 수로 셉니다. 비용은 표시하지 않습니다: 각 회사가 직접 청구합니다.",
    usageOwnAiTasks: "작업 {count}개",
    usageOwnAiRemoved: "삭제한 AI",
    usageOwnAiNone: "지난 30일 동안 내 AI를 사용한 작업이 없습니다.",
    usageQuietHint:
      "이 AI들은 Sahkarmi에 사용량 숫자를 보내지 않았습니다. 절대 보내지 않는 AI도 있어서 짐작하지 않습니다.",
  },
  nl: {
    usageOwnAiHeading: "Je eigen AI's",
    usageOwnAiHint:
      "Geteld uit de tokens die OpenCode na elke taak met die AI meldt. Kosten worden niet getoond: elke aanbieder rekent direct met je af.",
    usageOwnAiTasks: "{count} taken",
    usageOwnAiRemoved: "Een verwijderde AI",
    usageOwnAiNone: "Geen enkele taak gebruikte de afgelopen 30 dagen een van je eigen AI's.",
    usageQuietHint:
      "Deze AI's hebben Sahkarmi geen gebruikscijfers gestuurd. Sommige doen dat nooit, dus er wordt niets gegokt.",
  },
  pl: {
    usageOwnAiHeading: "Twoje własne AI",
    usageOwnAiHint:
      "Liczone z tokenów, które OpenCode podaje po każdym zadaniu z tym AI. Koszt nie jest pokazywany: każda firma rozlicza się z Tobą bezpośrednio.",
    usageOwnAiTasks: "Zadania: {count}",
    usageOwnAiRemoved: "Usunięte AI",
    usageOwnAiNone: "W ostatnich 30 dniach żadne zadanie nie użyło Twojego własnego AI.",
    usageQuietHint:
      "Te AI nie wysłały do Sahkarmi żadnych liczb użycia. Niektóre nigdy tego nie robią, więc nic nie jest zgadywane.",
  },
  pt: {
    usageOwnAiHeading: "Suas próprias IAs",
    usageOwnAiHint:
      "Contado pelos tokens que o OpenCode informa após cada tarefa com essa IA. O custo não aparece: cada empresa cobra você diretamente.",
    usageOwnAiTasks: "{count} tarefas",
    usageOwnAiRemoved: "Uma IA removida",
    usageOwnAiNone: "Nenhuma tarefa usou uma das suas próprias IAs nos últimos 30 dias.",
    usageQuietHint:
      "Estas IAs não enviaram números de uso ao Sahkarmi. Algumas nunca enviam, então nada é adivinhado.",
  },
  ru: {
    usageOwnAiHeading: "Ваши собственные ИИ",
    usageOwnAiHint:
      "Посчитано по токенам, которые OpenCode сообщает после каждой задачи с этим ИИ. Стоимость не показана: каждая компания выставляет счёт вам напрямую.",
    usageOwnAiTasks: "Задач: {count}",
    usageOwnAiRemoved: "Удалённый ИИ",
    usageOwnAiNone: "За последние 30 дней ни одна задача не использовала ваш собственный ИИ.",
    usageQuietHint:
      "Эти ИИ не присылали Sahkarmi данных об использовании. Некоторые не присылают никогда, поэтому ничего не угадывается.",
  },
  tr: {
    usageOwnAiHeading: "Kendi yapay zekâlarınız",
    usageOwnAiHint:
      "O yapay zekâyla yapılan her görevden sonra OpenCode'un bildirdiği token sayılarından sayılır. Maliyet gösterilmez: her şirket size doğrudan fatura keser.",
    usageOwnAiTasks: "{count} görev",
    usageOwnAiRemoved: "Kaldırdığınız bir yapay zekâ",
    usageOwnAiNone: "Son 30 günde hiçbir görev kendi yapay zekâlarınızdan birini kullanmadı.",
    usageQuietHint:
      "Bu yapay zekâlar Sahkarmi'ye kullanım sayısı göndermedi. Bazıları hiç göndermez, bu yüzden hiçbir şey tahmin edilmez.",
  },
  zh: {
    usageOwnAiHeading: "你自己的 AI",
    usageOwnAiHint:
      "按 OpenCode 在每次用该 AI 完成任务后报告的 token 数统计。不显示费用:各服务商直接向你收费。",
    usageOwnAiTasks: "{count} 个任务",
    usageOwnAiRemoved: "已删除的 AI",
    usageOwnAiNone: "过去 30 天内没有任务使用你自己的 AI。",
    usageQuietHint: "这些 AI 没有向 Sahkarmi 发送任何用量数字。有些从不发送,所以不做任何猜测。",
  },
};
