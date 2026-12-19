/**
 * usageOwnAiWorld: the 14 world languages for i18n-usage-own-ai.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { UsageOwnAiDictionary } from "./i18n-usage-own-ai";

/** The 14 world languages (merged into each world pack when it loads). */
export const usageOwnAiWorld: Record<string, UsageOwnAiDictionary> = {
  ar: {
    usageOwnAiTasksOne: "مهمة واحدة",
    usageOwnAiHeading: "نماذجك الخاصة",
    usageOwnAiHint:
      "يُحسب من أعداد الرموز التي تُبلغ عنها أداة الذكاء الاصطناعي بعد كل مهمة. لا تظهر التكلفة: كل شركة تُرسل لك فاتورتها مباشرة.",
    usageOwnAiTasks: "{count} مهمة",
    usageOwnAiRemoved: "ذكاء اصطناعي أزلته",
    usageOwnAiNone: "لم تستخدم أي مهمة أحد نماذجك الخاصة في آخر 30 يومًا.",
    usageQuietHint:
      "لم ترسل هذه النماذج أي أرقام استخدام إلى Sahkarmi. بعضها لا يرسل أبدًا، لذلك لا يُخمَّن أي شيء.",
  },
  de: {
    usageOwnAiTasksOne: "1 Aufgabe",
    usageOwnAiHeading: "Deine eigenen KIs",
    usageOwnAiHint:
      "Gezählt aus den Token-Zahlen, die das KI-Werkzeug nach jeder Aufgabe meldet. Kosten werden nicht gezeigt: Jede Firma rechnet direkt mit dir ab.",
    usageOwnAiTasks: "{count} Aufgaben",
    usageOwnAiRemoved: "Eine entfernte KI",
    usageOwnAiNone: "In den letzten 30 Tagen hat keine Aufgabe eine deiner eigenen KIs genutzt.",
    usageQuietHint:
      "Diese KIs haben Sahkarmi keine Nutzungszahlen gesendet. Manche tun das nie, daher wird nichts geschätzt.",
  },
  es: {
    usageOwnAiTasksOne: "1 tarea",
    usageOwnAiHeading: "Tus propias IA",
    usageOwnAiHint:
      "Se cuenta con los números de tokens que la herramienta de IA informa tras cada tarea. No se muestra el coste: cada empresa te factura directamente.",
    usageOwnAiTasks: "{count} tareas",
    usageOwnAiRemoved: "Una IA que quitaste",
    usageOwnAiNone: "Ninguna tarea ha usado una de tus propias IA en los últimos 30 días.",
    usageQuietHint:
      "Estas IA no han enviado cifras de uso a Sahkarmi. Algunas nunca lo hacen, así que no se inventa nada.",
  },
  fr: {
    usageOwnAiTasksOne: "1 tâche",
    usageOwnAiHeading: "Vos propres IA",
    usageOwnAiHint:
      "Compté à partir des nombres de jetons que l'outil d'IA indique après chaque tâche. Le coût n'est pas affiché : chaque société vous facture directement.",
    usageOwnAiTasks: "{count} tâches",
    usageOwnAiRemoved: "Une IA supprimée",
    usageOwnAiNone: "Aucune tâche n'a utilisé l'une de vos propres IA ces 30 derniers jours.",
    usageQuietHint:
      "Ces IA n'ont envoyé aucun chiffre d'utilisation à Sahkarmi. Certaines ne le font jamais, donc rien n'est deviné.",
  },
  he: {
    usageOwnAiTasksOne: "משימה אחת",
    usageOwnAiHeading: "ה-AI שלכם",
    usageOwnAiHint:
      "נספר לפי מספרי הטוקנים שכלי הבינה המלאכותית מדווח אחרי כל משימה. העלות לא מוצגת: כל חברה מחייבת אותך ישירות.",
    usageOwnAiTasks: "{count} משימות",
    usageOwnAiRemoved: "AI שהסרתם",
    usageOwnAiNone: "אף משימה לא השתמשה ב-AI משלכם ב-30 הימים האחרונים.",
    usageQuietHint:
      "ה-AI האלה לא שלחו ל-Sahkarmi נתוני שימוש. חלקם אף פעם לא שולחים, ולכן שום דבר לא מנוחש.",
  },
  it: {
    usageOwnAiTasksOne: "1 attività",
    usageOwnAiHeading: "Le tue IA",
    usageOwnAiHint:
      "Contato dai numeri di token che lo strumento di IA indica dopo ogni attività. Il costo non è mostrato: ogni azienda ti fattura direttamente.",
    usageOwnAiTasks: "{count} attività",
    usageOwnAiRemoved: "Un'IA rimossa",
    usageOwnAiNone: "Nessuna attività ha usato una delle tue IA negli ultimi 30 giorni.",
    usageQuietHint:
      "Queste IA non hanno inviato numeri di utilizzo a Sahkarmi. Alcune non lo fanno mai, quindi non si indovina nulla.",
  },
  ja: {
    usageOwnAiTasksOne: "1 件のタスク",
    usageOwnAiHeading: "あなた自身の AI",
    usageOwnAiHint:
      "各タスクの後に AI ツールが報告するトークン数から数えます。費用は表示しません。各社があなたに直接請求します。",
    usageOwnAiTasks: "{count} 件のタスク",
    usageOwnAiRemoved: "削除した AI",
    usageOwnAiNone: "過去 30 日間、あなた自身の AI を使ったタスクはありません。",
    usageQuietHint:
      "これらの AI は Sahkarmi に使用量を送っていません。決して送らない AI もあるため、推測はしません。",
  },
  ko: {
    usageOwnAiTasksOne: "작업 1개",
    usageOwnAiHeading: "내 AI",
    usageOwnAiHint:
      "각 작업 후 AI 도구가 알려 주는 토큰 수로 셉니다. 비용은 표시하지 않습니다. 각 회사가 직접 청구합니다.",
    usageOwnAiTasks: "작업 {count}개",
    usageOwnAiRemoved: "삭제한 AI",
    usageOwnAiNone: "지난 30일 동안 내 AI를 사용한 작업이 없습니다.",
    usageQuietHint:
      "이 AI들은 Sahkarmi에 사용량 숫자를 보내지 않았습니다. 절대 보내지 않는 AI도 있어서 짐작하지 않습니다.",
  },
  nl: {
    usageOwnAiTasksOne: "1 taak",
    usageOwnAiHeading: "Je eigen AI's",
    usageOwnAiHint:
      "Geteld uit de tokenaantallen die de AI-tool na elke taak meldt. Kosten worden niet getoond: elk bedrijf factureert je rechtstreeks.",
    usageOwnAiTasks: "{count} taken",
    usageOwnAiRemoved: "Een verwijderde AI",
    usageOwnAiNone: "Geen enkele taak gebruikte de afgelopen 30 dagen een van je eigen AI's.",
    usageQuietHint:
      "Deze AI's hebben Sahkarmi geen gebruikscijfers gestuurd. Sommige doen dat nooit, dus er wordt niets gegokt.",
  },
  pl: {
    usageOwnAiTasksOne: "1 zadanie",
    usageOwnAiHeading: "Twoje własne AI",
    usageOwnAiHint:
      "Liczone z liczby tokenów, którą narzędzie AI podaje po każdym zadaniu. Koszt nie jest pokazywany: każda firma rozlicza się z tobą bezpośrednio.",
    usageOwnAiTasks: "Zadania: {count}",
    usageOwnAiRemoved: "Usunięte AI",
    usageOwnAiNone: "W ostatnich 30 dniach żadne zadanie nie użyło Twojego własnego AI.",
    usageQuietHint:
      "Te AI nie wysłały do Sahkarmi żadnych liczb użycia. Niektóre nigdy tego nie robią, więc nic nie jest zgadywane.",
  },
  pt: {
    usageOwnAiTasksOne: "1 tarefa",
    usageOwnAiHeading: "Suas próprias IAs",
    usageOwnAiHint:
      "Contado a partir dos números de tokens que a ferramenta de IA informa após cada tarefa. O custo não é mostrado: cada empresa cobra você diretamente.",
    usageOwnAiTasks: "{count} tarefas",
    usageOwnAiRemoved: "Uma IA removida",
    usageOwnAiNone: "Nenhuma tarefa usou uma das suas próprias IAs nos últimos 30 dias.",
    usageQuietHint:
      "Estas IAs não enviaram números de uso ao Sahkarmi. Algumas nunca enviam, então nada é adivinhado.",
  },
  ru: {
    usageOwnAiTasksOne: "1 задача",
    usageOwnAiHeading: "Ваши собственные ИИ",
    usageOwnAiHint:
      "Считается по числу токенов, которое инструмент ИИ сообщает после каждой задачи. Стоимость не показывается: каждая компания выставляет счёт напрямую.",
    usageOwnAiTasks: "Задач: {count}",
    usageOwnAiRemoved: "Удалённый ИИ",
    usageOwnAiNone: "За последние 30 дней ни одна задача не использовала ваш собственный ИИ.",
    usageQuietHint:
      "Эти ИИ не присылали Sahkarmi данных об использовании. Некоторые не присылают никогда, поэтому ничего не угадывается.",
  },
  tr: {
    usageOwnAiTasksOne: "1 görev",
    usageOwnAiHeading: "Kendi yapay zekâlarınız",
    usageOwnAiHint:
      "Her görevden sonra yapay zekâ aracının bildirdiği token sayılarından sayılır. Maliyet gösterilmez: her şirket sizi doğrudan faturalandırır.",
    usageOwnAiTasks: "{count} görev",
    usageOwnAiRemoved: "Kaldırdığınız bir yapay zekâ",
    usageOwnAiNone: "Son 30 günde hiçbir görev kendi yapay zekâlarınızdan birini kullanmadı.",
    usageQuietHint:
      "Bu yapay zekâlar Sahkarmi'ye kullanım sayısı göndermedi. Bazıları hiç göndermez, bu yüzden hiçbir şey tahmin edilmez.",
  },
  zh: {
    usageOwnAiTasksOne: "1 个任务",
    usageOwnAiHeading: "你自己的 AI",
    usageOwnAiHint: "按 AI 工具在每项任务后报告的令牌数统计。不显示费用：各公司会直接向你收费。",
    usageOwnAiTasks: "{count} 个任务",
    usageOwnAiRemoved: "已删除的 AI",
    usageOwnAiNone: "过去 30 天内没有任务使用你自己的 AI。",
    usageQuietHint: "这些 AI 没有向 Sahkarmi 发送任何用量数字。有些从不发送,所以不做任何猜测。",
  },
};
