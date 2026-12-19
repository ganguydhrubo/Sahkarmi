/**
 * Settings › About: what the usage switch counts and what is never sent, in the 17 languages.
 * Kept apart from the start-up text: it loads with Settings only.
 */
export const USAGE_WHAT: Record<string, { counted: string; never: string }> = {
  en: {
    counted:
      "that the app was opened today, which pages and settings are opened, how many jobs start, finish or fail (with a short reason code), which features are used, start-up time and memory in rough bands, crashes, and the app version, system, language and country.",
    never:
      "your messages or anything you type, file names or paths, web addresses, coworker or workspace names, prompts, screenshots, email, keys or passwords. Only a random install number links the counts; switch it off and nothing more is sent.",
  },
  bn: {
    counted:
      "আজ অ্যাপ খোলা হয়েছে কি না, কোন পাতা ও সেটিং খোলা হয়, কতগুলি কাজ শুরু, শেষ বা ব্যর্থ হয় (ছোট কারণ-কোডসহ), কোন ফিচার ব্যবহার হয়, চালু হওয়ার সময় ও মেমরি মোটা দাগে, ক্র্যাশ, এবং অ্যাপের সংস্করণ, সিস্টেম, ভাষা ও দেশ।",
    never:
      "আপনার বার্তা বা যা টাইপ করেন, ফাইলের নাম বা পথ, ওয়েব ঠিকানা, সহকর্মী বা ওয়ার্কস্পেসের নাম, প্রম্পট, স্ক্রিনশট, ইমেল, কী বা পাসওয়ার্ড। শুধু একটি এলোমেলো ইনস্টল নম্বর গণনাগুলি জোড়ে; বন্ধ করলে আর কিছু পাঠানো হয় না।",
  },
  hi: {
    counted:
      "आज ऐप खोला गया या नहीं, कौन से पेज और सेटिंग खोले गए, कितने काम शुरू, पूरे या विफल हुए (छोटे कारण-कोड के साथ), कौन सी सुविधाएँ इस्तेमाल हुईं, शुरू होने का समय और मेमोरी मोटे दायरों में, क्रैश, और ऐप का संस्करण, सिस्टम, भाषा और देश।",
    never:
      "आपके संदेश या जो कुछ आप टाइप करते हैं, फ़ाइल के नाम या पथ, वेब पते, सहकर्मी या वर्कस्पेस के नाम, प्रॉम्प्ट, स्क्रीनशॉट, ईमेल, कुंजियाँ या पासवर्ड। गिनतियों को सिर्फ़ एक यादृच्छिक इंस्टॉल नंबर जोड़ता है; बंद करते ही आगे कुछ नहीं भेजा जाता।",
  },
  ar: {
    counted:
      "أن التطبيق فُتح اليوم، والصفحات والإعدادات التي تُفتح، وعدد المهام التي تبدأ أو تنتهي أو تفشل (مع رمز سبب قصير)، والميزات المستخدمة، ووقت البدء والذاكرة في نطاقات تقريبية، والأعطال، وإصدار التطبيق والنظام واللغة والبلد.",
    never:
      "رسائلك أو أي شيء تكتبه، أسماء الملفات أو مساراتها، عناوين الويب، أسماء الزملاء أو مساحات العمل، التعليمات، لقطات الشاشة، البريد، المفاتيح أو كلمات المرور. رقم تثبيت عشوائي فقط يربط الأعداد؛ أوقفه ولن يُرسل شيء بعد ذلك.",
  },
  de: {
    counted:
      "dass die App heute geöffnet wurde, welche Seiten und Einstellungen geöffnet werden, wie viele Aufgaben starten, enden oder scheitern (mit kurzem Grundcode), welche Funktionen genutzt werden, Startzeit und Speicher in groben Stufen, Abstürze sowie App-Version, System, Sprache und Land.",
    never:
      "deine Nachrichten oder was du tippst, Dateinamen oder Pfade, Webadressen, Namen von Kollegen oder Arbeitsbereichen, Prompts, Bildschirmfotos, E-Mail, Schlüssel oder Passwörter. Nur eine zufällige Installationsnummer verbindet die Zählungen; ausgeschaltet wird nichts mehr gesendet.",
  },
  es: {
    counted:
      "que la app se abrió hoy, qué páginas y ajustes se abren, cuántos trabajos empiezan, terminan o fallan (con un código de motivo breve), qué funciones se usan, el tiempo de inicio y la memoria en rangos aproximados, los cierres inesperados, y la versión, el sistema, el idioma y el país.",
    never:
      "tus mensajes o lo que escribes, nombres o rutas de archivos, direcciones web, nombres de compañeros o espacios, instrucciones, capturas, correo, claves o contraseñas. Solo un número de instalación aleatorio une los conteos; apágalo y no se envía nada más.",
  },
  fr: {
    counted:
      "que l’app a été ouverte aujourd’hui, les pages et réglages ouverts, le nombre de travaux lancés, terminés ou échoués (avec un court code de raison), les fonctions utilisées, le temps de démarrage et la mémoire par tranches, les plantages, ainsi que la version, le système, la langue et le pays.",
    never:
      "vos messages ou ce que vous tapez, noms ou chemins de fichiers, adresses web, noms de collègues ou d’espaces, consignes, captures d’écran, e-mail, clés ou mots de passe. Seul un numéro d’installation aléatoire relie les comptes ; désactivez-le et plus rien n’est envoyé.",
  },
  he: {
    counted:
      "שהאפליקציה נפתחה היום, אילו דפים והגדרות נפתחים, כמה משימות מתחילות, מסתיימות או נכשלות (עם קוד סיבה קצר), באילו תכונות משתמשים, זמן הפעלה וזיכרון בטווחים גסים, קריסות, וגרסה, מערכת, שפה ומדינה.",
    never:
      "ההודעות שלך או כל מה שאתה מקליד, שמות קבצים או נתיבים, כתובות אינטרנט, שמות עמיתים או סביבות עבודה, הנחיות, צילומי מסך, דואר אלקטרוני, מפתחות או סיסמאות. רק מספר התקנה אקראי מקשר בין הספירות; כבה ושום דבר נוסף לא יישלח.",
  },
  it: {
    counted:
      "che l’app è stata aperta oggi, quali pagine e impostazioni vengono aperte, quanti lavori iniziano, finiscono o falliscono (con un breve codice di motivo), quali funzioni si usano, tempo di avvio e memoria per fasce, arresti anomali, e versione, sistema, lingua e paese.",
    never:
      "i tuoi messaggi o ciò che scrivi, nomi o percorsi di file, indirizzi web, nomi di colleghi o spazi, istruzioni, schermate, email, chiavi o password. Solo un numero di installazione casuale collega i conteggi; disattiva e non viene inviato altro.",
  },
  ja: {
    counted:
      "今日アプリを開いたか、開いたページと設定、開始・完了・失敗した仕事の数（短い理由コード付き）、使った機能、起動時間とメモリの大まかな範囲、クラッシュ、アプリのバージョン・システム・言語・国。",
    never:
      "あなたのメッセージや入力した内容、ファイル名やパス、ウェブアドレス、同僚やワークスペースの名前、指示文、スクリーンショット、メール、キーやパスワード。数をつなぐのはランダムなインストール番号だけで、オフにすればそれ以上何も送られません。",
  },
  ko: {
    counted:
      "오늘 앱을 열었는지, 열어 본 페이지와 설정, 시작·완료·실패한 작업 수(짧은 이유 코드 포함), 사용한 기능, 시작 시간과 메모리(대략적 구간), 충돌, 앱 버전·시스템·언어·국가.",
    never:
      "내 메시지나 입력한 내용, 파일 이름이나 경로, 웹 주소, 동료나 워크스페이스 이름, 프롬프트, 스크린샷, 이메일, 키나 비밀번호. 집계는 무작위 설치 번호로만 연결되며, 끄면 더 이상 아무것도 보내지 않습니다.",
  },
  nl: {
    counted:
      "dat de app vandaag is geopend, welke pagina’s en instellingen worden geopend, hoeveel taken starten, eindigen of mislukken (met een korte redencode), welke functies worden gebruikt, opstarttijd en geheugen in ruwe stappen, crashes, en app-versie, systeem, taal en land.",
    never:
      "je berichten of wat je typt, bestandsnamen of paden, webadressen, namen van collega’s of werkruimtes, prompts, schermafbeeldingen, e-mail, sleutels of wachtwoorden. Alleen een willekeurig installatienummer verbindt de tellingen; zet het uit en er wordt niets meer verzonden.",
  },
  pl: {
    counted:
      "że aplikację otwarto dziś, które strony i ustawienia są otwierane, ile zadań się zaczyna, kończy lub nie udaje (z krótkim kodem przyczyny), których funkcji używasz, czas startu i pamięć w przybliżonych przedziałach, awarie oraz wersja, system, język i kraj.",
    never:
      "twoje wiadomości ani nic, co wpisujesz, nazwy plików ani ścieżki, adresy stron, nazwy współpracowników ani obszarów, polecenia, zrzuty ekranu, e-maile, klucze ani hasła. Liczby łączy tylko losowy numer instalacji; wyłącz, a nic więcej nie zostanie wysłane.",
  },
  pt: {
    counted:
      "que o app foi aberto hoje, quais páginas e ajustes são abertos, quantos trabalhos começam, terminam ou falham (com um código de motivo curto), quais recursos são usados, tempo de início e memória em faixas aproximadas, travamentos, e versão, sistema, idioma e país.",
    never:
      "suas mensagens ou o que você digita, nomes ou caminhos de arquivos, endereços web, nomes de colegas ou espaços, instruções, capturas de tela, e-mail, chaves ou senhas. Só um número de instalação aleatório liga as contagens; desligue e nada mais é enviado.",
  },
  ru: {
    counted:
      "что приложение открывали сегодня, какие страницы и настройки открываются, сколько задач начато, завершено или не удалось (с коротким кодом причины), какие функции используются, время запуска и память в грубых диапазонах, сбои, а также версия, система, язык и страна.",
    never:
      "ваши сообщения и всё, что вы вводите, имена и пути файлов, веб-адреса, имена коллег и пространств, запросы, снимки экрана, почта, ключи и пароли. Счётчики связывает только случайный номер установки; выключите — и больше ничего не отправится.",
  },
  tr: {
    counted:
      "uygulamanın bugün açıldığı, hangi sayfa ve ayarların açıldığı, kaç işin başlayıp bittiği veya başarısız olduğu (kısa bir neden koduyla), hangi özelliklerin kullanıldığı, başlatma süresi ve bellek kaba aralıklarla, çökmeler ve uygulama sürümü, sistem, dil ve ülke.",
    never:
      "mesajlarınız veya yazdığınız hiçbir şey, dosya adları veya yolları, web adresleri, iş arkadaşı veya çalışma alanı adları, istemler, ekran görüntüleri, e-posta, anahtarlar veya parolalar. Sayıları yalnızca rastgele bir kurulum numarası bağlar; kapatın, başka hiçbir şey gönderilmez.",
  },
  zh: {
    counted:
      "今天是否打开过应用、打开了哪些页面和设置、有多少工作开始、完成或失败（附简短原因代码）、使用了哪些功能、启动时间和内存的大致区间、崩溃，以及应用版本、系统、语言和国家。",
    never:
      "你的消息或你输入的任何内容、文件名或路径、网址、同事或工作区名称、提示词、截图、邮件、密钥或密码。只有一个随机安装编号把这些计数连在一起；关闭后不再发送任何内容。",
  },
};
