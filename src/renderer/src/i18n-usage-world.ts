/**
 * usageWorld: the 14 world languages for i18n-usage.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { UsageDictionary } from "./i18n-usage";

/** The 14 world languages (merged into each world pack when it loads). */
export const usageWorld: Record<string, UsageDictionary> = {
  ar: {
    usageDataLabel: "إرسال بيانات استخدام مجهولة",
    usageDataHelp:
      "أعداد مجهولة فقط: أبدًا لا محادثاتك ولا ملفاتك ولا أسماؤك ولا مفاتيحك ولا بريدك. يتوقف فور إيقافه.",
  },
  de: {
    usageDataLabel: "Anonyme Nutzungsdaten senden",
    usageDataHelp:
      "Nur anonyme Zahlen: nie Chats, Dateien, Namen, Schlüssel oder E-Mail. Aus, sobald du es ausschaltest.",
  },
  es: {
    usageDataLabel: "Enviar datos de uso anónimos",
    usageDataHelp:
      "Solo recuentos anónimos: nunca tus chats, archivos, nombres, claves ni correo. Se detiene en cuanto lo apagas.",
  },
  fr: {
    usageDataLabel: "Envoyer des données d'utilisation anonymes",
    usageDataHelp:
      "Seulement des comptes anonymes : jamais vos discussions, fichiers, noms, clés ou e-mail. Arrêt dès que vous le désactivez.",
  },
  he: {
    usageDataLabel: "שליחת נתוני שימוש אנונימיים",
    usageDataHelp:
      "רק ספירות אנונימיות: לעולם לא הצ'אטים, הקבצים, השמות, המפתחות או האימייל שלכם. נפסק ברגע שמכבים.",
  },
  it: {
    usageDataLabel: "Invia dati di utilizzo anonimi",
    usageDataHelp:
      "Solo conteggi anonimi: mai le tue chat, file, nomi, chiavi o email. Si ferma appena lo spegni.",
  },
  ja: {
    usageDataLabel: "匿名の利用データを送信する",
    usageDataHelp:
      "匿名の件数のみ。チャット、ファイル、名前、キー、メールは決して送りません。オフにした瞬間から止まります。",
  },
  ko: {
    usageDataLabel: "익명 사용 데이터 보내기",
    usageDataHelp:
      "익명 집계만 보냅니다. 채팅, 파일, 이름, 키, 이메일은 절대 보내지 않습니다. 끄는 순간부터 멈춥니다.",
  },
  nl: {
    usageDataLabel: "Anonieme gebruiksgegevens verzenden",
    usageDataHelp:
      "Alleen anonieme tellingen: nooit je chats, bestanden, namen, sleutels of e-mail. Uit zodra je het uitzet.",
  },
  pl: {
    usageDataLabel: "Wysyłaj anonimowe dane o użyciu",
    usageDataHelp:
      "Tylko anonimowe liczby: nigdy twoje czaty, pliki, nazwy, klucze ani e-mail. Wyłączone od chwili wyłączenia.",
  },
  pt: {
    usageDataLabel: "Enviar dados de uso anônimos",
    usageDataHelp:
      "Só contagens anónimas: nunca as suas conversas, ficheiros, nomes, chaves ou e-mail. Para assim que desligar.",
  },
  ru: {
    usageDataLabel: "Отправлять анонимные данные об использовании",
    usageDataHelp:
      "Только анонимные счётчики: никогда ваши чаты, файлы, имена, ключи или почту. Прекращается, как только вы выключите.",
  },
  tr: {
    usageDataLabel: "Anonim kullanım verisi gönder",
    usageDataHelp:
      "Yalnızca anonim sayımlar: sohbetleriniz, dosyalarınız, adlarınız, anahtarlarınız veya e-postanız asla. Kapattığınız anda durur.",
  },
  zh: {
    usageDataLabel: "发送匿名使用数据",
    usageDataHelp: "只发送匿名计数：绝不发送你的聊天、文件、名字、密钥或邮箱。关闭后立即停止。",
  },
};
