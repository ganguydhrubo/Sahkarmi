import type { LanguageCode } from "../preferences";

/** Words of the share and add sheet, in the order of KEYS. Loaded with the sheet. */
const KEYS = [
  "share",
  "add",
  "inside",
  "instructions",
  "ways",
  "routines",
  "rules",
  "skills",
  "apps",
  "yourName",
  "never",
  "save",
  "saved",
  "from",
  "noName",
  "off",
  "addTo",
  "cancel",
  "close",
  "look",
] as const;
export type PackWord = (typeof KEYS)[number];

const RAW: Record<LanguageCode, string> = {
  en: "Share {name}|Add from a file|What is in the file|Instructions|Ways of working|Routines|Automatic rules|Skills|Works with|Your name (optional)|Never in the file: sign-ins, passwords, keys, chats, files, memory, folders and mail ids. Read the text once more before you send it.|Save the file|Saved. Send the file any way you like.|Made by {name}. Sahkarmi has not checked who that is.|The maker gave no name.|Nothing runs now. Routines and commands arrive switched off.|Add to {name}|Cancel|Close|Read all of it",
  hi: "{name} को साझा करें|फ़ाइल से जोड़ें|फ़ाइल में क्या है|निर्देश|काम करने के तरीके|रूटीन|अपने आप चलने वाले नियम|स्किल|इनके साथ काम करता है|आपका नाम (वैकल्पिक)|फ़ाइल में कभी नहीं: साइन-इन, पासवर्ड, कुंजियाँ, चैट, फ़ाइलें, मेमोरी, फ़ोल्डर और मेल आईडी। भेजने से पहले एक बार फिर पढ़ लें।|फ़ाइल सहेजें|सहेज ली गई। जैसे चाहें भेजें।|{name} ने बनाया। Sahkarmi ने जाँचा नहीं कि यह कौन है।|बनाने वाले ने नाम नहीं दिया।|अभी कुछ नहीं चलता। रूटीन और कमांड बंद आते हैं।|{name} में जोड़ें|रद्द करें|बंद करें|पूरा पढ़ें",
  bn: "{name}-কে শেয়ার করুন|ফাইল থেকে যোগ করুন|ফাইলে যা আছে|নির্দেশ|কাজের ধরন|রুটিন|নিজে চলা নিয়ম|স্কিল|যার সঙ্গে কাজ করে|আপনার নাম (ঐচ্ছিক)|ফাইলে কখনো থাকে না: সাইন-ইন, পাসওয়ার্ড, কী, চ্যাট, ফাইল, মেমরি, ফোল্ডার আর মেইল আইডি। পাঠানোর আগে লেখাটা আরেকবার পড়ুন।|ফাইল সেভ করুন|সেভ হয়েছে। যেভাবে খুশি পাঠান।|বানিয়েছেন {name}। তিনি কে, Sahkarmi তা যাচাই করেনি।|যিনি বানিয়েছেন তিনি নাম দেননি।|এখন কিছুই চলবে না। রুটিন আর কমান্ড বন্ধ অবস্থায় আসে।|{name}-এ যোগ করুন|বাতিল|বন্ধ করুন|পুরোটা পড়ুন",
  ar: "مشاركة {name}|إضافة من ملف|ما في الملف|التعليمات|طرق العمل|الروتينات|القواعد التلقائية|المهارات|يعمل مع|اسمك (اختياري)|لا يدخل الملف أبدًا: تسجيلات الدخول وكلمات المرور والمفاتيح والمحادثات والملفات والذاكرة والمجلدات وعناوين البريد. اقرأ النص مرة أخرى قبل إرساله.|حفظ الملف|تم الحفظ. أرسل الملف بأي طريقة تريد.|صنعه {name}. لم يتحقق Sahkarmi من هويته.|لم يذكر الصانع اسمًا.|لا شيء يعمل الآن. تصل الروتينات والأوامر متوقفة.|إضافة إلى {name}|إلغاء|إغلاق|اقرأ كل شيء",
  de: "{name} teilen|Aus einer Datei hinzufügen|Was in der Datei ist|Anweisungen|Arbeitsweisen|Routinen|Automatische Regeln|Skills|Arbeitet mit|Dein Name (optional)|Nie in der Datei: Anmeldungen, Passwörter, Schlüssel, Chats, Dateien, Gedächtnis, Ordner und Mailadressen. Lies den Text noch einmal, bevor du ihn sendest.|Datei speichern|Gespeichert. Sende die Datei, wie du möchtest.|Erstellt von {name}. Sahkarmi hat nicht geprüft, wer das ist.|Ohne Namen erstellt.|Jetzt läuft nichts. Routinen und Befehle kommen ausgeschaltet an.|Zu {name} hinzufügen|Abbrechen|Schließen|Alles lesen",
  es: "Compartir {name}|Añadir desde un archivo|Qué hay en el archivo|Instrucciones|Formas de trabajar|Rutinas|Reglas automáticas|Habilidades|Funciona con|Tu nombre (opcional)|Nunca en el archivo: inicios de sesión, contraseñas, claves, chats, archivos, memoria, carpetas ni correos. Lee el texto otra vez antes de enviarlo.|Guardar el archivo|Guardado. Envía el archivo como quieras.|Hecho por {name}. Sahkarmi no ha comprobado quién es.|El autor no dio su nombre.|Ahora no se ejecuta nada. Las rutinas y los comandos llegan desactivados.|Añadir a {name}|Cancelar|Cerrar|Leerlo todo",
  fr: "Partager {name}|Ajouter depuis un fichier|Ce que contient le fichier|Instructions|Façons de travailler|Routines|Règles automatiques|Compétences|Fonctionne avec|Votre nom (facultatif)|Jamais dans le fichier : connexions, mots de passe, clés, chats, fichiers, mémoire, dossiers et adresses mail. Relisez le texte avant de l'envoyer.|Enregistrer le fichier|Enregistré. Envoyez le fichier comme vous voulez.|Créé par {name}. Sahkarmi n'a pas vérifié qui c'est.|L'auteur n'a pas donné de nom.|Rien ne s'exécute maintenant. Les routines et commandes arrivent désactivées.|Ajouter à {name}|Annuler|Fermer|Tout lire",
  he: "שיתוף {name}|הוספה מקובץ|מה יש בקובץ|הוראות|דרכי עבודה|שגרות|כללים אוטומטיים|מיומנויות|עובד עם|השם שלך (לא חובה)|אף פעם לא בקובץ: התחברויות, סיסמאות, מפתחות, צ'אטים, קבצים, זיכרון, תיקיות וכתובות מייל. כדאי לקרוא שוב לפני השליחה.|שמירת הקובץ|נשמר. אפשר לשלוח את הקובץ בכל דרך.|נוצר על ידי {name}. Sahkarmi לא בדק מי זה.|היוצר לא נתן שם.|שום דבר לא רץ עכשיו. שגרות ופקודות מגיעות כבויות.|הוספה אל {name}|ביטול|סגירה|לקרוא הכול",
  it: "Condividi {name}|Aggiungi da un file|Cosa c'è nel file|Istruzioni|Modi di lavorare|Routine|Regole automatiche|Competenze|Funziona con|Il tuo nome (facoltativo)|Mai nel file: accessi, password, chiavi, chat, file, memoria, cartelle e indirizzi email. Rileggi il testo prima di inviarlo.|Salva il file|Salvato. Invia il file come preferisci.|Creato da {name}. Sahkarmi non ha verificato chi sia.|L'autore non ha dato un nome.|Ora non parte nulla. Routine e comandi arrivano spenti.|Aggiungi a {name}|Annulla|Chiudi|Leggi tutto",
  ja: "{name} を共有|ファイルから追加|ファイルの中身|指示|仕事のやり方|ルーティン|自動ルール|スキル|連携先|あなたの名前（任意）|ファイルに入らないもの：サインイン、パスワード、キー、チャット、ファイル、メモリー、フォルダー、メールアドレス。送る前にもう一度読んでください。|ファイルを保存|保存しました。好きな方法で送ってください。|作成者：{name}。Sahkarmi は本人か確認していません。|作成者の名前はありません。|今は何も実行されません。ルーティンとコマンドはオフで届きます。|{name} に追加|キャンセル|閉じる|すべて読む",
  ko: "{name} 공유|파일에서 추가|파일 내용|지시|일하는 방식|루틴|자동 규칙|스킬|함께 쓰는 앱|내 이름 (선택)|파일에 절대 없는 것: 로그인, 비밀번호, 키, 채팅, 파일, 메모리, 폴더, 메일 주소. 보내기 전에 한 번 더 읽으세요.|파일 저장|저장했습니다. 원하는 방법으로 보내세요.|{name} 님이 만들었습니다. Sahkarmi는 누구인지 확인하지 않았습니다.|만든 사람이 이름을 남기지 않았습니다.|지금은 아무것도 실행되지 않습니다. 루틴과 명령은 꺼진 채로 옵니다.|{name}에 추가|취소|닫기|전부 읽기",
  nl: "{name} delen|Toevoegen uit een bestand|Wat er in het bestand zit|Instructies|Werkwijzen|Routines|Automatische regels|Vaardigheden|Werkt met|Je naam (optioneel)|Nooit in het bestand: aanmeldingen, wachtwoorden, sleutels, chats, bestanden, geheugen, mappen en mailadressen. Lees de tekst nog eens voor je hem stuurt.|Bestand opslaan|Opgeslagen. Stuur het bestand zoals je wilt.|Gemaakt door {name}. Sahkarmi heeft niet gecontroleerd wie dat is.|De maker gaf geen naam.|Er draait nu niets. Routines en opdrachten komen uitgeschakeld binnen.|Toevoegen aan {name}|Annuleren|Sluiten|Alles lezen",
  pl: "Udostępnij: {name}|Dodaj z pliku|Co jest w pliku|Instrukcje|Sposoby pracy|Rutyny|Reguły automatyczne|Umiejętności|Działa z|Twoje imię (opcjonalnie)|Nigdy w pliku: logowania, hasła, klucze, czaty, pliki, pamięć, foldery i adresy e-mail. Przeczytaj tekst jeszcze raz przed wysłaniem.|Zapisz plik|Zapisano. Wyślij plik, jak chcesz.|Autor: {name}. Sahkarmi nie sprawdził, kto to jest.|Autor nie podał nazwy.|Teraz nic się nie uruchomi. Rutyny i polecenia przychodzą wyłączone.|Dodaj do: {name}|Anuluj|Zamknij|Przeczytaj całość",
  pt: "Compartilhar {name}|Adicionar de um arquivo|O que há no arquivo|Instruções|Jeitos de trabalhar|Rotinas|Regras automáticas|Habilidades|Funciona com|Seu nome (opcional)|Nunca no arquivo: logins, senhas, chaves, conversas, arquivos, memória, pastas e e-mails. Leia o texto de novo antes de enviar.|Salvar o arquivo|Salvo. Envie o arquivo como quiser.|Feito por {name}. O Sahkarmi não verificou quem é.|O autor não deu um nome.|Nada roda agora. Rotinas e comandos chegam desligados.|Adicionar a {name}|Cancelar|Fechar|Ler tudo",
  ru: "Поделиться: {name}|Добавить из файла|Что в файле|Инструкции|Способы работы|Рутины|Автоматические правила|Навыки|Работает с|Ваше имя (необязательно)|Никогда не попадает в файл: входы, пароли, ключи, чаты, файлы, память, папки и адреса почты. Прочтите текст ещё раз перед отправкой.|Сохранить файл|Сохранено. Отправьте файл любым способом.|Автор: {name}. Sahkarmi не проверял, кто это.|Автор не указал имя.|Сейчас ничего не запускается. Рутины и команды приходят выключенными.|Добавить в {name}|Отмена|Закрыть|Прочитать всё",
  tr: "{name} paylaş|Dosyadan ekle|Dosyada ne var|Talimatlar|Çalışma yolları|Rutinler|Otomatik kurallar|Beceriler|Birlikte çalıştıkları|Adınız (isteğe bağlı)|Dosyada asla olmaz: girişler, parolalar, anahtarlar, sohbetler, dosyalar, bellek, klasörler ve e-posta adresleri. Göndermeden önce metni bir daha okuyun.|Dosyayı kaydet|Kaydedildi. Dosyayı istediğiniz yolla gönderin.|Yapan: {name}. Sahkarmi kim olduğunu denetlemedi.|Yapan ad vermedi.|Şimdi hiçbir şey çalışmaz. Rutinler ve komutlar kapalı gelir.|{name} içine ekle|Vazgeç|Kapat|Hepsini oku",
  zh: "分享 {name}|从文件添加|文件里有什么|说明|工作方法|例程|自动规则|技能|可配合使用|你的名字（可选）|文件里绝不会有：登录信息、密码、密钥、聊天、文件、记忆、文件夹和邮箱地址。发送前请再读一遍。|保存文件|已保存。用你喜欢的方式发送即可。|由 {name} 制作。Sahkarmi 没有核实对方身份。|制作者没有留下名字。|现在什么都不会运行。例程和命令到达时是关闭的。|添加到 {name}|取消|关闭|阅读全部",
};

export const PACK_LANGUAGES = Object.keys(RAW) as LanguageCode[];
export const PACK_WORD_COUNT = KEYS.length;
export const rawPackWords = (language: LanguageCode) => RAW[language].split("|");

export function packWord(language: LanguageCode, key: PackWord, name = ""): string {
  const words = (RAW[language] ?? RAW.en).split("|");
  return (words[KEYS.indexOf(key)] ?? key).replace("{name}", () => name);
}
