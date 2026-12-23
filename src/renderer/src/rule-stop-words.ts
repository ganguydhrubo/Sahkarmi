import type { RuleAction } from "../../shared/automatic-rules";
import { type LanguageCode, language } from "./preferences";

export const RULE_STOP_WORD_KEYS = [
  ...(["stopped", "once", "off", "allowed", "is-off"] as const),
  ...(["send", "post", "pay", "submit", "delete", "command"] as const satisfies RuleAction[]),
] as const;

/** A rule of the owner stopped a step: the line in the chat and its two buttons, by "|". */
export const RULE_STOP_WORDS: Record<LanguageCode, string> = {
  en: "Your rule “{rule}” stopped this: {what}.|Allow once|Turn this rule off|Allowed once.|This rule is off now.|sending a message|posting something|a payment|sending a form|deleting a file|running a command",
  hi: "आपके नियम “{rule}” ने इसे रोका: {what}।|एक बार अनुमति दें|यह नियम बंद करें|एक बार अनुमति दी गई।|यह नियम अब बंद है।|संदेश भेजना|कुछ पोस्ट करना|भुगतान|फ़ॉर्म भेजना|फ़ाइल हटाना|कमांड चलाना",
  bn: "আপনার নিয়ম “{rule}” এটি থামিয়েছে: {what}।|একবার অনুমতি দিন|এই নিয়ম বন্ধ করুন|একবার অনুমতি দেওয়া হল।|এই নিয়ম এখন বন্ধ।|বার্তা পাঠানো|কিছু পোস্ট করা|টাকা দেওয়া|ফর্ম পাঠানো|ফাইল মোছা|কমান্ড চালানো",
  ar: "أوقفت قاعدتك “{rule}” هذا: {what}.|السماح مرة واحدة|إيقاف هذه القاعدة|سُمح به مرة واحدة.|هذه القاعدة متوقفة الآن.|إرسال رسالة|نشر شيء|دفعة|إرسال نموذج|حذف ملف|تشغيل أمر",
  de: "Deine Regel “{rule}” hat das gestoppt: {what}.|Einmal erlauben|Regel ausschalten|Einmal erlaubt.|Diese Regel ist jetzt aus.|eine Nachricht senden|etwas posten|eine Zahlung|ein Formular senden|eine Datei löschen|einen Befehl ausführen",
  es: "Tu regla “{rule}” detuvo esto: {what}.|Permitir una vez|Desactivar esta regla|Permitido una vez.|Esta regla está desactivada.|enviar un mensaje|publicar algo|un pago|enviar un formulario|borrar un archivo|ejecutar un comando",
  fr: "Votre règle “{rule}” a arrêté ceci : {what}.|Autoriser une fois|Désactiver cette règle|Autorisé une fois.|Cette règle est désactivée.|envoyer un message|publier quelque chose|un paiement|envoyer un formulaire|supprimer un fichier|lancer une commande",
  he: "הכלל שלך “{rule}” עצר את זה: {what}.|לאשר פעם אחת|לכבות את הכלל|אושר פעם אחת.|הכלל כבוי עכשיו.|שליחת הודעה|פרסום|תשלום|שליחת טופס|מחיקת קובץ|הרצת פקודה",
  it: "La tua regola “{rule}” ha fermato questo: {what}.|Consenti una volta|Disattiva questa regola|Consentito una volta.|Questa regola ora è disattivata.|inviare un messaggio|pubblicare qualcosa|un pagamento|inviare un modulo|eliminare un file|eseguire un comando",
  ja: "ルール「{rule}」がこれを止めました：{what}。|一度だけ許可|このルールをオフにする|一度だけ許可しました。|このルールはオフです。|メッセージの送信|投稿|支払い|フォームの送信|ファイルの削除|コマンドの実行",
  ko: "규칙 “{rule}”이(가) 이 작업을 멈췄습니다: {what}.|한 번 허용|이 규칙 끄기|한 번 허용했습니다.|이 규칙이 꺼졌습니다.|메시지 보내기|게시하기|결제|양식 보내기|파일 삭제|명령 실행",
  nl: "Je regel “{rule}” hield dit tegen: {what}.|Eén keer toestaan|Deze regel uitzetten|Eén keer toegestaan.|Deze regel staat nu uit.|een bericht sturen|iets plaatsen|een betaling|een formulier versturen|een bestand verwijderen|een opdracht uitvoeren",
  pl: "Twoja reguła “{rule}” to zatrzymała: {what}.|Zezwól raz|Wyłącz tę regułę|Zezwolono raz.|Ta reguła jest teraz wyłączona.|wysłanie wiadomości|publikacja|płatność|wysłanie formularza|usunięcie pliku|uruchomienie polecenia",
  pt: "Sua regra “{rule}” parou isto: {what}.|Permitir uma vez|Desligar esta regra|Permitido uma vez.|Esta regra está desligada agora.|enviar uma mensagem|publicar algo|um pagamento|enviar um formulário|excluir um arquivo|executar um comando",
  ru: "Ваше правило “{rule}” остановило это: {what}.|Разрешить один раз|Выключить это правило|Разрешено один раз.|Это правило теперь выключено.|отправка сообщения|публикация|платёж|отправка формы|удаление файла|запуск команды",
  tr: "“{rule}” kuralın bunu durdurdu: {what}.|Bir kez izin ver|Bu kuralı kapat|Bir kez izin verildi.|Bu kural artık kapalı.|mesaj gönderme|paylaşım yapma|ödeme|form gönderme|dosya silme|komut çalıştırma",
  zh: "你的规则“{rule}”阻止了这一步：{what}。|允许一次|关闭此规则|已允许一次。|此规则现已关闭。|发送消息|发布内容|付款|提交表单|删除文件|运行命令",
};

export function ruleStopWord(
  key: (typeof RULE_STOP_WORD_KEYS)[number],
  values: { rule?: string; what?: string } = {},
): string {
  const word = RULE_STOP_WORDS[language()].split("|")[RULE_STOP_WORD_KEYS.indexOf(key)] ?? key;
  return word.replace("{rule}", () => values.rule ?? "").replace("{what}", values.what ?? "");
}
