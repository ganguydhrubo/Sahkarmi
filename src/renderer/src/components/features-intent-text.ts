/**
 * All features, "What do you want to do?" (Part F7): five intents in the 17 languages. Loads
 * with the All features page only.
 */
export interface IntentText {
  tabIntent: string;
  tabAll: string;
  daily: [string, string];
  team: [string, string];
  watch: [string, string];
  teach: [string, string];
  voice: [string, string];
}

export const INTENT_TEXT: Record<string, IntentText> = {
  en: {
    tabIntent: "What do you want to do?",
    tabAll: "Every feature",
    daily: [
      "Make daily work run by itself",
      "A task at a set time, or a few steps that run one after another.",
    ],
    team: [
      "Give a big task to several coworkers",
      "One coworker splits it, the others take a part each.",
    ],
    watch: [
      "See what everyone is doing",
      "The whole team at a glance: who works, who waits, what is done.",
    ],
    teach: [
      "Teach your team your files",
      "Price lists, policies and notes every coworker can use.",
    ],
    voice: [
      "Work by voice",
      "Talk to a coworker while it sees your screen, or answer from your phone.",
    ],
  },
  bn: {
    tabIntent: "আপনি কী করতে চান?",
    tabAll: "সব ফিচার",
    daily: ["রোজের কাজ নিজে থেকে চলুক", "নির্দিষ্ট সময়ে একটি কাজ, বা পরপর চলা কয়েকটি ধাপ।"],
    team: ["কয়েকজন সহকর্মীকে একটি বড় কাজ দিন", "একজন ভাগ করে, বাকিরা একটি করে অংশ নেয়।"],
    watch: ["সবাই কী করছে দেখুন", "এক নজরে পুরো দল: কে কাজ করছে, কে অপেক্ষায়, কী শেষ।"],
    teach: ["দলকে আপনার ফাইল শেখান", "দামের তালিকা, নীতি ও নোট যা প্রত্যেক সহকর্মী ব্যবহার করতে পারে।"],
    voice: ["কথা বলে কাজ করুন", "স্ক্রিন দেখতে থাকা সহকর্মীর সঙ্গে কথা বলুন, বা ফোন থেকে উত্তর দিন।"],
  },
  hi: {
    tabIntent: "आप क्या करना चाहते हैं?",
    tabAll: "सभी सुविधाएँ",
    daily: ["रोज़ का काम अपने आप चले", "तय समय पर एक काम, या एक के बाद एक चलने वाले कुछ चरण।"],
    team: ["कई सहकर्मियों को एक बड़ा काम दें", "एक सहकर्मी बाँटता है, बाकी एक-एक हिस्सा लेते हैं।"],
    watch: ["देखें सब क्या कर रहे हैं", "एक नज़र में पूरी टीम: कौन काम पर, कौन इंतज़ार में, क्या पूरा हुआ।"],
    teach: ["टीम को अपनी फ़ाइलें सिखाएँ", "दाम सूचियाँ, नीतियाँ और नोट्स जिन्हें हर सहकर्मी इस्तेमाल कर सके।"],
    voice: ["बोलकर काम करें", "स्क्रीन देखते सहकर्मी से बात करें, या फ़ोन से जवाब दें।"],
  },
  ar: {
    tabIntent: "ماذا تريد أن تفعل؟",
    tabAll: "كل الميزات",
    daily: ["اجعل العمل اليومي يجري وحده", "مهمة في وقت محدد، أو بضع خطوات تجري واحدة تلو الأخرى."],
    team: ["أعطِ مهمة كبيرة لعدة زملاء", "يقسمها زميل، ويأخذ الآخرون جزءًا لكل منهم."],
    watch: ["شاهد ما يفعله الجميع", "الفريق كله بنظرة: من يعمل، من ينتظر، وما الذي انتهى."],
    teach: ["علّم فريقك ملفاتك", "قوائم الأسعار والسياسات والملاحظات التي يستخدمها كل زميل."],
    voice: ["اعمل بالصوت", "تحدث إلى زميل وهو يرى شاشتك، أو أجب من هاتفك."],
  },
  de: {
    tabIntent: "Was möchtest du tun?",
    tabAll: "Alle Funktionen",
    daily: [
      "Tägliche Arbeit läuft von selbst",
      "Eine Aufgabe zu fester Zeit oder ein paar Schritte nacheinander.",
    ],
    team: [
      "Eine große Aufgabe an mehrere Kollegen",
      "Einer teilt sie auf, die anderen übernehmen je einen Teil.",
    ],
    watch: [
      "Sehen, was alle tun",
      "Das ganze Team auf einen Blick: wer arbeitet, wer wartet, was fertig ist.",
    ],
    teach: [
      "Dein Team mit deinen Dateien vertraut machen",
      "Preislisten, Regeln und Notizen, die jeder Kollege nutzen kann.",
    ],
    voice: [
      "Mit der Stimme arbeiten",
      "Mit einem Kollegen sprechen, der deinen Bildschirm sieht, oder vom Handy antworten.",
    ],
  },
  es: {
    tabIntent: "¿Qué quieres hacer?",
    tabAll: "Todas las funciones",
    daily: [
      "Que el trabajo diario se haga solo",
      "Una tarea a una hora fija, o unos pasos que se ejecutan uno tras otro.",
    ],
    team: [
      "Dar una tarea grande a varios compañeros",
      "Uno la divide y los demás toman una parte cada uno.",
    ],
    watch: [
      "Ver qué hace cada uno",
      "Todo el equipo de un vistazo: quién trabaja, quién espera, qué está hecho.",
    ],
    teach: [
      "Enseñar tus archivos al equipo",
      "Listas de precios, normas y notas que cualquier compañero puede usar.",
    ],
    voice: [
      "Trabajar con la voz",
      "Habla con un compañero que ve tu pantalla, o responde desde el teléfono.",
    ],
  },
  fr: {
    tabIntent: "Que voulez-vous faire ?",
    tabAll: "Toutes les fonctions",
    daily: [
      "Le travail quotidien se fait tout seul",
      "Une tâche à heure fixe, ou quelques étapes qui s’enchaînent.",
    ],
    team: [
      "Confier une grosse tâche à plusieurs collègues",
      "L’un la découpe, les autres prennent chacun une partie.",
    ],
    watch: [
      "Voir ce que fait chacun",
      "Toute l’équipe d’un coup d’œil : qui travaille, qui attend, ce qui est fait.",
    ],
    teach: [
      "Apprendre vos fichiers à l’équipe",
      "Listes de prix, règles et notes que chaque collègue peut utiliser.",
    ],
    voice: [
      "Travailler à la voix",
      "Parlez à un collègue qui voit votre écran, ou répondez depuis votre téléphone.",
    ],
  },
  he: {
    tabIntent: "מה תרצה לעשות?",
    tabAll: "כל התכונות",
    daily: ["שהעבודה היומית תרוץ מעצמה", "משימה בשעה קבועה, או כמה שלבים שרצים אחד אחרי השני."],
    team: ["לתת משימה גדולה לכמה עמיתים", "אחד מחלק אותה, והשאר לוקחים חלק כל אחד."],
    watch: ["לראות מה כולם עושים", "כל הצוות במבט אחד: מי עובד, מי ממתין, מה הסתיים."],
    teach: ["ללמד את הצוות את הקבצים שלך", "מחירונים, מדיניות והערות שכל עמית יכול להשתמש בהם."],
    voice: ["לעבוד בקול", "לדבר עם עמית שרואה את המסך שלך, או לענות מהטלפון."],
  },
  it: {
    tabIntent: "Cosa vuoi fare?",
    tabAll: "Tutte le funzioni",
    daily: [
      "Il lavoro quotidiano va da solo",
      "Un’attività a un’ora fissa, o alcuni passi che si susseguono.",
    ],
    team: [
      "Dare un grande lavoro a più colleghi",
      "Uno lo divide, gli altri prendono una parte ciascuno.",
    ],
    watch: [
      "Vedere cosa fa ognuno",
      "Tutto il team a colpo d’occhio: chi lavora, chi aspetta, cosa è fatto.",
    ],
    teach: ["Insegnare i tuoi file al team", "Listini, regole e note che ogni collega può usare."],
    voice: [
      "Lavorare con la voce",
      "Parla con un collega che vede il tuo schermo, o rispondi dal telefono.",
    ],
  },
  ja: {
    tabIntent: "何をしたいですか？",
    tabAll: "すべての機能",
    daily: ["毎日の仕事を自動で", "決まった時間のタスクや、順に進むいくつかの手順。"],
    team: ["大きな仕事を複数の同僚に", "一人が分担を決め、ほかの同僚がそれぞれ受け持ちます。"],
    watch: ["みんなの様子を見る", "チーム全体をひと目で：作業中、待機中、完了したもの。"],
    teach: ["チームにファイルを覚えさせる", "価格表、方針、メモを同僚全員が使えます。"],
    voice: ["声で仕事をする", "画面を見ている同僚と話すか、スマートフォンから返事をします。"],
  },
  ko: {
    tabIntent: "무엇을 하고 싶나요?",
    tabAll: "모든 기능",
    daily: ["매일 하는 일을 자동으로", "정해진 시간의 작업이나, 차례로 이어지는 몇 단계."],
    team: ["큰 작업을 여러 동료에게", "한 명이 나누고, 나머지가 한 부분씩 맡습니다."],
    watch: [
      "모두가 하는 일 보기",
      "팀 전체를 한눈에: 누가 일하고, 누가 기다리고, 무엇이 끝났는지.",
    ],
    teach: ["팀에게 내 파일 알려주기", "가격표, 규정, 메모를 모든 동료가 쓸 수 있어요."],
    voice: ["말로 일하기", "화면을 보는 동료와 대화하거나 휴대폰으로 답하세요."],
  },
  nl: {
    tabIntent: "Wat wil je doen?",
    tabAll: "Alle functies",
    daily: [
      "Dagelijks werk loopt vanzelf",
      "Een taak op een vast tijdstip, of een paar stappen na elkaar.",
    ],
    team: [
      "Een grote taak aan meerdere collega’s",
      "Eén verdeelt hem, de anderen nemen elk een deel.",
    ],
    watch: [
      "Zien wat iedereen doet",
      "Het hele team in één blik: wie werkt, wie wacht, wat klaar is.",
    ],
    teach: [
      "Je team je bestanden leren",
      "Prijslijsten, regels en notities die elke collega kan gebruiken.",
    ],
    voice: [
      "Werken met je stem",
      "Praat met een collega die je scherm ziet, of antwoord vanaf je telefoon.",
    ],
  },
  pl: {
    tabIntent: "Co chcesz zrobić?",
    tabAll: "Wszystkie funkcje",
    daily: [
      "Codzienna praca robi się sama",
      "Zadanie o stałej porze albo kilka kroków jeden po drugim.",
    ],
    team: [
      "Duże zadanie dla kilku współpracowników",
      "Jeden je dzieli, pozostali biorą po części.",
    ],
    watch: [
      "Zobacz, co robi każdy",
      "Cały zespół na jeden rzut oka: kto pracuje, kto czeka, co gotowe.",
    ],
    teach: [
      "Naucz zespół swoich plików",
      "Cenniki, zasady i notatki, z których korzysta każdy współpracownik.",
    ],
    voice: [
      "Pracuj głosem",
      "Rozmawiaj ze współpracownikiem, który widzi twój ekran, lub odpowiadaj z telefonu.",
    ],
  },
  pt: {
    tabIntent: "O que você quer fazer?",
    tabAll: "Todos os recursos",
    daily: [
      "O trabalho diário anda sozinho",
      "Uma tarefa num horário fixo, ou alguns passos em sequência.",
    ],
    team: ["Dar uma tarefa grande a vários colegas", "Um divide e os outros pegam uma parte cada."],
    watch: [
      "Ver o que cada um faz",
      "A equipe toda num relance: quem trabalha, quem espera, o que está pronto.",
    ],
    teach: [
      "Ensinar seus arquivos à equipe",
      "Tabelas de preço, regras e notas que qualquer colega pode usar.",
    ],
    voice: ["Trabalhar pela voz", "Fale com um colega que vê sua tela, ou responda pelo celular."],
  },
  ru: {
    tabIntent: "Что вы хотите сделать?",
    tabAll: "Все функции",
    daily: [
      "Ежедневная работа идёт сама",
      "Задача в заданное время или несколько шагов один за другим.",
    ],
    team: ["Большая задача для нескольких коллег", "Один делит её, остальные берут по части."],
    watch: ["Видеть, кто чем занят", "Вся команда сразу: кто работает, кто ждёт, что готово."],
    teach: ["Научить команду вашим файлам", "Прайс-листы, правила и заметки для всех коллег."],
    voice: [
      "Работать голосом",
      "Говорите с коллегой, который видит ваш экран, или отвечайте с телефона.",
    ],
  },
  tr: {
    tabIntent: "Ne yapmak istiyorsunuz?",
    tabAll: "Tüm özellikler",
    daily: [
      "Günlük işler kendiliğinden yürüsün",
      "Belirli saatte bir görev ya da art arda çalışan birkaç adım.",
    ],
    team: ["Büyük bir işi birkaç iş arkadaşına verin", "Biri böler, diğerleri birer parça alır."],
    watch: [
      "Herkesin ne yaptığını görün",
      "Tüm ekip bir bakışta: kim çalışıyor, kim bekliyor, ne bitti.",
    ],
    teach: [
      "Ekibe dosyalarınızı öğretin",
      "Her iş arkadaşının kullanabileceği fiyat listeleri, kurallar ve notlar.",
    ],
    voice: [
      "Sesle çalışın",
      "Ekranınızı gören bir iş arkadaşıyla konuşun ya da telefondan yanıt verin.",
    ],
  },
  zh: {
    tabIntent: "你想做什么？",
    tabAll: "全部功能",
    daily: ["让日常工作自动进行", "在固定时间执行一个任务，或依次运行的几个步骤。"],
    team: ["把大任务交给几位同事", "一位同事拆分，其他人各领一部分。"],
    watch: ["看看每个人在做什么", "一眼看到整个团队：谁在工作、谁在等待、什么已完成。"],
    teach: ["让团队了解你的文件", "价格表、规定和笔记，每位同事都能使用。"],
    voice: ["用声音工作", "和能看到你屏幕的同事对话，或在手机上回复。"],
  },
};
