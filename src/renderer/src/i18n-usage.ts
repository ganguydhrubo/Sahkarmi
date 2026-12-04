/** Settings > About: the one switch for anonymous usage data, and what it means. */
export const usageEn = {
  usageDataLabel: "Send anonymous usage data",
  usageDataHelp:
    "On by default. Sahkarmi sends counts only: opens and updates, setup steps, which AI and model ran, how long tasks took, token numbers, which features and kinds of tools were used, limits reached, crashes, and the app's processor and memory use. Never your chats, prompts, file names, paths, keys, account names or email. Switch it off and nothing is sent from that moment.",
};

export type UsageDictionary = Record<keyof typeof usageEn, string>;

export const usageHi: UsageDictionary = {
  usageDataLabel: "बिना नाम का इस्तेमाल डेटा भेजें",
  usageDataHelp:
    "शुरू से चालू रहता है। Sahkarmi सिर्फ़ गिनती भेजता है: ऐप खुलना और अपडेट, सेटअप के स्टेप, कौन-सा AI और मॉडल चला, काम में कितना समय लगा, टोकन की संख्या, कौन-से फ़ीचर और किस तरह के टूल इस्तेमाल हुए, लिमिट पहुँचना, क्रैश, और ऐप का प्रोसेसर और मेमोरी इस्तेमाल। आपकी चैट, प्रॉम्प्ट, फ़ाइलों के नाम, पाथ, की, अकाउंट के नाम या ईमेल कभी नहीं। इसे बंद करते ही उसी पल से कुछ नहीं भेजा जाता।",
};

export const usageBn: UsageDictionary = {
  usageDataLabel: "নাম ছাড়া ব্যবহারের ডেটা পাঠান",
  usageDataHelp:
    "শুরু থেকেই চালু থাকে। Sahkarmi শুধু গণনা পাঠায়: অ্যাপ খোলা ও আপডেট, সেটআপের ধাপ, কোন AI ও মডেল চলেছে, কাজে কত সময় লেগেছে, টোকেনের সংখ্যা, কোন ফিচার ও কোন ধরনের টুল ব্যবহার হয়েছে, লিমিটে পৌঁছানো, ক্র্যাশ, আর অ্যাপের প্রসেসর ও মেমরি ব্যবহার। আপনার চ্যাট, প্রম্পট, ফাইলের নাম, পাথ, কী, অ্যাকাউন্টের নাম বা ইমেল কখনও নয়। বন্ধ করলে সেই মুহূর্ত থেকে আর কিছুই পাঠানো হয় না।",
};

/** The 14 world languages (merged into each world pack when it loads). */
export const usageWorld: Record<string, UsageDictionary> = {
  ar: {
    usageDataLabel: "إرسال بيانات استخدام مجهولة",
    usageDataHelp:
      "مفعّل افتراضيًا. يرسل Sahkarmi أعدادًا فقط: مرات الفتح والتحديثات، خطوات الإعداد، أي ذكاء اصطناعي ونموذج عمل، مدة المهام، أعداد الرموز (tokens)، الميزات وأنواع الأدوات المستخدمة، بلوغ الحدود، الأعطال، واستخدام التطبيق للمعالج والذاكرة. لا يرسل أبدًا محادثاتك أو طلباتك أو أسماء الملفات أو المسارات أو المفاتيح أو أسماء الحسابات أو البريد الإلكتروني. أوقفه ولن يُرسل أي شيء من تلك اللحظة.",
  },
  de: {
    usageDataLabel: "Anonyme Nutzungsdaten senden",
    usageDataHelp:
      "Standardmäßig an. Sahkarmi sendet nur Zahlen: Starts und Updates, Einrichtungsschritte, welche KI und welches Modell lief, wie lange Aufgaben dauerten, Token-Zahlen, welche Funktionen und Arten von Werkzeugen genutzt wurden, erreichte Limits, Abstürze sowie Prozessor- und Speichernutzung der App. Niemals deine Chats, Prompts, Dateinamen, Pfade, Schlüssel, Kontonamen oder E-Mail. Schalte es aus, und ab diesem Moment wird nichts mehr gesendet.",
  },
  es: {
    usageDataLabel: "Enviar datos de uso anónimos",
    usageDataHelp:
      "Activado por defecto. Sahkarmi envía solo recuentos: aperturas y actualizaciones, pasos de configuración, qué IA y modelo se usó, cuánto tardaron las tareas, números de tokens, qué funciones y tipos de herramientas se usaron, límites alcanzados, fallos y el uso de procesador y memoria de la app. Nunca tus chats, instrucciones, nombres de archivos, rutas, claves, nombres de cuentas ni correo. Desactívalo y desde ese momento no se envía nada.",
  },
  fr: {
    usageDataLabel: "Envoyer des données d'utilisation anonymes",
    usageDataHelp:
      "Activé par défaut. Sahkarmi n'envoie que des chiffres : ouvertures et mises à jour, étapes de configuration, quelle IA et quel modèle ont tourné, durée des tâches, nombres de tokens, fonctions et types d'outils utilisés, limites atteintes, plantages, et l'usage du processeur et de la mémoire par l'application. Jamais vos discussions, vos demandes, les noms de fichiers, les chemins, les clés, les noms de comptes ni votre e-mail. Désactivez-le et plus rien n'est envoyé dès cet instant.",
  },
  he: {
    usageDataLabel: "שליחת נתוני שימוש אנונימיים",
    usageDataHelp:
      "מופעל כברירת מחדל. Sahkarmi שולחת ספירות בלבד: פתיחות ועדכונים, שלבי ההגדרה, איזו בינה מלאכותית ואיזה מודל פעלו, כמה זמן ארכו משימות, מספרי טוקנים, אילו תכונות וסוגי כלים היו בשימוש, הגעה למגבלות, קריסות, ושימוש האפליקציה במעבד ובזיכרון. לעולם לא הצ'אטים, ההנחיות, שמות הקבצים, הנתיבים, המפתחות, שמות החשבונות או האימייל שלך. כבה את זה ומאותו רגע לא נשלח דבר.",
  },
  it: {
    usageDataLabel: "Invia dati di utilizzo anonimi",
    usageDataHelp:
      "Attivo per impostazione predefinita. Sahkarmi invia solo conteggi: aperture e aggiornamenti, passaggi della configurazione, quale IA e quale modello hanno lavorato, quanto sono durate le attività, numeri di token, quali funzioni e tipi di strumenti sono stati usati, limiti raggiunti, arresti anomali e l'uso di processore e memoria dell'app. Mai le tue chat, le richieste, i nomi dei file, i percorsi, le chiavi, i nomi degli account o l'email. Disattivalo e da quel momento non viene inviato nulla.",
  },
  ja: {
    usageDataLabel: "匿名の利用データを送信する",
    usageDataHelp:
      "初期設定でオンです。Sahkarmiが送るのは数だけです。起動と更新、セットアップの手順、使われたAIとモデル、タスクにかかった時間、トークン数、使われた機能とツールの種類、上限への到達、クラッシュ、アプリのCPUとメモリの使用量。チャット、プロンプト、ファイル名、パス、キー、アカウント名、メールアドレスは決して送りません。オフにすると、その時点から何も送信されません。",
  },
  ko: {
    usageDataLabel: "익명 사용 데이터 보내기",
    usageDataHelp:
      "기본으로 켜져 있습니다. Sahkarmi는 숫자만 보냅니다: 앱 실행과 업데이트, 설정 단계, 어떤 AI와 모델이 실행됐는지, 작업에 걸린 시간, 토큰 수, 사용한 기능과 도구 종류, 한도 도달, 충돌, 앱의 프로세서와 메모리 사용량. 채팅, 프롬프트, 파일 이름, 경로, 키, 계정 이름, 이메일은 절대 보내지 않습니다. 끄면 그 순간부터 아무것도 보내지 않습니다.",
  },
  nl: {
    usageDataLabel: "Anonieme gebruiksgegevens verzenden",
    usageDataHelp:
      "Staat standaard aan. Sahkarmi stuurt alleen aantallen: openen en updates, installatiestappen, welke AI en welk model draaide, hoe lang taken duurden, aantallen tokens, welke functies en soorten tools zijn gebruikt, bereikte limieten, crashes en het processor- en geheugengebruik van de app. Nooit je chats, prompts, bestandsnamen, paden, sleutels, accountnamen of e-mail. Zet het uit en vanaf dat moment wordt er niets meer verzonden.",
  },
  pl: {
    usageDataLabel: "Wysyłaj anonimowe dane o użyciu",
    usageDataHelp:
      "Domyślnie włączone. Sahkarmi wysyła tylko liczby: uruchomienia i aktualizacje, kroki konfiguracji, która AI i który model działały, ile trwały zadania, liczby tokenów, których funkcji i rodzajów narzędzi użyto, osiągnięte limity, awarie oraz użycie procesora i pamięci przez aplikację. Nigdy twoich czatów, poleceń, nazw plików, ścieżek, kluczy, nazw kont ani e-maila. Wyłącz to, a od tej chwili nic nie jest wysyłane.",
  },
  pt: {
    usageDataLabel: "Enviar dados de uso anônimos",
    usageDataHelp:
      "Ligado por padrão. O Sahkarmi envia apenas contagens: aberturas e atualizações, etapas da configuração, qual IA e modelo rodou, quanto tempo as tarefas levaram, números de tokens, quais recursos e tipos de ferramentas foram usados, limites atingidos, falhas e o uso de processador e memória do app. Nunca suas conversas, prompts, nomes de arquivos, caminhos, chaves, nomes de contas ou e-mail. Desligue e, a partir desse momento, nada é enviado.",
  },
  ru: {
    usageDataLabel: "Отправлять анонимные данные об использовании",
    usageDataHelp:
      "По умолчанию включено. Sahkarmi отправляет только числа: запуски и обновления, шаги настройки, какой ИИ и какая модель работали, сколько длились задачи, количество токенов, какие функции и виды инструментов использовались, достижение лимитов, сбои, а также использование процессора и памяти приложением. Никогда не отправляются ваши чаты, запросы, имена файлов, пути, ключи, имена аккаунтов или e-mail. Выключите — и с этого момента ничего не отправляется.",
  },
  tr: {
    usageDataLabel: "Anonim kullanım verisi gönder",
    usageDataHelp:
      "Varsayılan olarak açıktır. Sahkarmi yalnızca sayıları gönderir: açılışlar ve güncellemeler, kurulum adımları, hangi yapay zekâ ve modelin çalıştığı, görevlerin ne kadar sürdüğü, token sayıları, hangi özelliklerin ve araç türlerinin kullanıldığı, ulaşılan sınırlar, çökmeler ve uygulamanın işlemci ve bellek kullanımı. Sohbetleriniz, istemleriniz, dosya adları, yollar, anahtarlar, hesap adları veya e-postanız asla gönderilmez. Kapatın, o andan itibaren hiçbir şey gönderilmez.",
  },
  zh: {
    usageDataLabel: "发送匿名使用数据",
    usageDataHelp:
      "默认开启。Sahkarmi 只发送计数：打开和更新次数、设置步骤、运行的是哪个 AI 和模型、任务用了多长时间、token 数量、用了哪些功能和哪类工具、是否达到限额、崩溃，以及应用的处理器和内存占用。绝不发送你的聊天、提示词、文件名、路径、密钥、账户名或电子邮件。关闭后，从那一刻起不再发送任何内容。",
  },
};
