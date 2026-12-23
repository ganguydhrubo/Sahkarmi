import { type LanguageCode, language } from "./preferences";

export const TOOL_WORD_KEYS = ["failed", "web", "none", "web-line", "none-line"] as const;
export type ToolWordKey = (typeof TOOL_WORD_KEYS)[number];

/** Which of the owner's tools an AI cannot use, parts divided by "|". */
export const TOOL_WORDS: Record<LanguageCode, string> = {
  en: "{tool} could not start, so this chat works without it. Test it in Settings.|{ai} cannot use {tool}, which is reached by a web address. These AIs can: {can}.|{ai} takes no outside tools, so it works without {tool}. These AIs can use it: {can}.|{ai} takes only tools that run on this PC, not ones from a web address.|{ai} takes no outside tools.",
  hi: "{tool} शुरू नहीं हो सका, इसलिए यह चैट उसके बिना काम करती है। सेटिंग्स में उसे जाँचें।|{ai} {tool} इस्तेमाल नहीं कर सकता, जो वेब पते से चलता है। ये AI कर सकते हैं: {can}।|{ai} बाहर के टूल नहीं लेता, इसलिए {tool} के बिना काम करता है। ये AI उसे इस्तेमाल कर सकते हैं: {can}।|{ai} केवल इस PC पर चलने वाले टूल लेता है, वेब पते वाले नहीं।|{ai} बाहर के टूल नहीं लेता।",
  bn: "{tool} চালু হয়নি, তাই এই চ্যাট সেটি ছাড়া কাজ করছে। সেটিংসে গিয়ে পরীক্ষা করুন।|{ai} {tool} ব্যবহার করতে পারে না, কারণ সেটি ওয়েব ঠিকানা দিয়ে চলে। এই AI-গুলো পারে: {can}।|{ai} বাইরের টুল নেয় না, তাই {tool} ছাড়া কাজ করছে। এই AI-গুলো সেটি ব্যবহার করতে পারে: {can}।|{ai} শুধু এই PC-তে চলা টুল নেয়, ওয়েব ঠিকানার টুল নয়।|{ai} বাইরের টুল নেয় না।",
  ar: "تعذّر تشغيل {tool}، لذا تعمل هذه المحادثة بدونه. اختبره في الإعدادات.|لا يستطيع {ai} استخدام {tool} لأنه يعمل عبر عنوان ويب. يمكن لهذه النماذج ذلك: {can}.|لا يقبل {ai} أدوات خارجية، لذا يعمل بدون {tool}. يمكن لهذه النماذج استخدامه: {can}.|يقبل {ai} الأدوات التي تعمل على هذا الحاسوب فقط، لا التي تعمل عبر عنوان ويب.|لا يقبل {ai} أدوات خارجية.",
  de: "{tool} konnte nicht starten, dieser Chat arbeitet ohne es. Teste es in den Einstellungen.|{ai} kann {tool} nicht nutzen, weil es über eine Webadresse läuft. Diese KIs können es: {can}.|{ai} nimmt keine fremden Werkzeuge und arbeitet ohne {tool}. Diese KIs können es nutzen: {can}.|{ai} nimmt nur Werkzeuge, die auf diesem PC laufen, keine über eine Webadresse.|{ai} nimmt keine fremden Werkzeuge.",
  es: "{tool} no pudo iniciarse y este chat trabaja sin ella. Pruébala en Ajustes.|{ai} no puede usar {tool}, que funciona por una dirección web. Estas IA sí pueden: {can}.|{ai} no admite herramientas externas y trabaja sin {tool}. Estas IA pueden usarla: {can}.|{ai} solo admite herramientas que funcionan en este PC, no las de una dirección web.|{ai} no admite herramientas externas.",
  fr: "{tool} n'a pas pu démarrer, ce chat travaille sans lui. Testez-le dans les réglages.|{ai} ne peut pas utiliser {tool}, qui passe par une adresse web. Ces IA le peuvent : {can}.|{ai} n'accepte pas d'outils extérieurs et travaille sans {tool}. Ces IA peuvent l'utiliser : {can}.|{ai} n'accepte que les outils qui tournent sur ce PC, pas ceux d'une adresse web.|{ai} n'accepte pas d'outils extérieurs.",
  he: "{tool} לא הצליח להתחיל, ולכן הצ'אט הזה עובד בלעדיו. בדקו אותו בהגדרות.|{ai} לא יכול להשתמש ב-{tool}, שפועל דרך כתובת אינטרנט. אלה יכולים: {can}.|{ai} לא מקבל כלים חיצוניים, ולכן עובד בלי {tool}. אלה יכולים להשתמש בו: {can}.|{ai} מקבל רק כלים שפועלים במחשב הזה, לא כאלה מכתובת אינטרנט.|{ai} לא מקבל כלים חיצוניים.",
  it: "{tool} non si è avviato, quindi questa chat lavora senza. Provalo nelle impostazioni.|{ai} non può usare {tool}, che passa da un indirizzo web. Queste IA possono: {can}.|{ai} non accetta strumenti esterni e lavora senza {tool}. Queste IA possono usarlo: {can}.|{ai} accetta solo strumenti che girano su questo PC, non quelli da un indirizzo web.|{ai} non accetta strumenti esterni.",
  ja: "{tool} を開始できなかったため、このチャットはそれなしで動きます。設定でテストしてください。|{ai} は、ウェブアドレスで動く {tool} を使えません。使えるAI：{can}。|{ai} は外部ツールに対応していないため、{tool} なしで動きます。使えるAI：{can}。|{ai} が使えるのはこのPCで動くツールだけで、ウェブアドレスのツールは使えません。|{ai} は外部ツールに対応していません。",
  ko: "{tool}을(를) 시작하지 못해 이 채팅은 그것 없이 일합니다. 설정에서 테스트하세요.|{ai}은(는) 웹 주소로 작동하는 {tool}을(를) 쓸 수 없습니다. 쓸 수 있는 AI: {can}.|{ai}은(는) 외부 도구를 받지 않아 {tool} 없이 일합니다. 쓸 수 있는 AI: {can}.|{ai}은(는) 이 PC에서 실행되는 도구만 받고 웹 주소 도구는 받지 않습니다.|{ai}은(는) 외부 도구를 받지 않습니다.",
  nl: "{tool} kon niet starten, dus deze chat werkt zonder. Test het in Instellingen.|{ai} kan {tool} niet gebruiken, want dat loopt via een webadres. Deze AI's kunnen het wel: {can}.|{ai} neemt geen externe hulpmiddelen en werkt zonder {tool}. Deze AI's kunnen het gebruiken: {can}.|{ai} neemt alleen hulpmiddelen die op deze pc draaien, niet via een webadres.|{ai} neemt geen externe hulpmiddelen.",
  pl: "Nie udało się uruchomić {tool}, więc ten czat działa bez niego. Sprawdź je w Ustawieniach.|{ai} nie może użyć {tool}, bo działa ono przez adres internetowy. Te AI mogą: {can}.|{ai} nie przyjmuje zewnętrznych narzędzi i działa bez {tool}. Te AI mogą go użyć: {can}.|{ai} przyjmuje tylko narzędzia działające na tym komputerze, nie przez adres internetowy.|{ai} nie przyjmuje zewnętrznych narzędzi.",
  pt: "{tool} não conseguiu iniciar, então este chat trabalha sem ela. Teste em Configurações.|{ai} não pode usar {tool}, que funciona por um endereço web. Estas IAs podem: {can}.|{ai} não aceita ferramentas externas e trabalha sem {tool}. Estas IAs podem usá-la: {can}.|{ai} só aceita ferramentas que rodam neste PC, não as de um endereço web.|{ai} não aceita ferramentas externas.",
  ru: "{tool} не удалось запустить, поэтому этот чат работает без него. Проверьте его в настройках.|{ai} не может использовать {tool}: он работает через веб-адрес. Эти ИИ могут: {can}.|{ai} не принимает внешние инструменты и работает без {tool}. Эти ИИ могут его использовать: {can}.|{ai} принимает только инструменты, работающие на этом ПК, а не через веб-адрес.|{ai} не принимает внешние инструменты.",
  tr: "{tool} başlatılamadı, bu sohbet onsuz çalışıyor. Ayarlar'da test edin.|{ai}, web adresiyle çalışan {tool} aracını kullanamaz. Şu yapay zekâlar kullanabilir: {can}.|{ai} dış araç kabul etmez, bu yüzden {tool} olmadan çalışıyor. Şu yapay zekâlar kullanabilir: {can}.|{ai} yalnızca bu bilgisayarda çalışan araçları kabul eder, web adresindekileri değil.|{ai} dış araç kabul etmez.",
  zh: "{tool} 无法启动，因此本聊天在没有它的情况下工作。请在设置中测试。|{ai} 无法使用通过网址运行的 {tool}。这些 AI 可以：{can}。|{ai} 不接受外部工具，因此在没有 {tool} 的情况下工作。这些 AI 可以使用它：{can}。|{ai} 只接受在这台电脑上运行的工具，不接受网址工具。|{ai} 不接受外部工具。",
};

export function toolWord(
  key: ToolWordKey,
  values: { ai?: string; names?: string[]; can?: string[] },
): string {
  const word = TOOL_WORDS[language()].split("|")[TOOL_WORD_KEYS.indexOf(key)] ?? key;
  const list = (names: string[] = []) =>
    new Intl.ListFormat(language(), { type: "conjunction" }).format(names);
  return word
    .replace("{ai}", values.ai ?? "")
    .replace("{tool}", list(values.names))
    .replace("{can}", list(values.can));
}
