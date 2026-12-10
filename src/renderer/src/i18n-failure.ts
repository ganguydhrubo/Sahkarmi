import type { TurnErrorReason } from "../../shared/turn-failure";

/**
 * The plain line the chat shows above an AI's own error: what went wrong and one next step.
 * One key per reason in shared/turn-failure.ts (TURN_ERROR_REASONS).
 */
export const failureEn = {
  failWhyFreeLimit:
    "The free AI's limit is used up for now. Next step: try again in a while, or connect another AI under Settings → AI and models.",
  failWhyUsageLimit:
    "This AI's usage limit is reached. Next step: wait for it to reset, or switch this coworker to another AI.",
  failWhySignIn:
    "The AI did not accept the sign-in or the key. Next step: sign in again or check the key under Settings → AI and models.",
  failWhyNetwork:
    "The connection to the AI dropped. Next step: check your internet, then send the message again.",
  failWhyAiSilent:
    "The AI did not start answering. Next step: send the message again; if it happens again, switch this coworker to another model.",
  failWhyModelGone:
    "The chosen model is no longer available. Next step: pick another model for this coworker.",
  failWhyChatTooLong:
    "This chat has become too long for the AI. Next step: start a new chat with this coworker.",
  failWhyToolServer:
    'A tool server could not start. Next step: fix it with "Test server" in Settings → MCP Servers.',
  failWhyAiError:
    "The AI stopped with an error. Next step: send the message again. The AI's own words are below.",
};

export type FailureDictionary = Record<keyof typeof failureEn, string>;

export const failureHi: FailureDictionary = {
  failWhyFreeLimit:
    "मुफ़्त AI की सीमा अभी खत्म हो गई है। अगला कदम: थोड़ी देर बाद फिर कोशिश करें, या Settings → AI and models में कोई दूसरा AI जोड़ें।",
  failWhyUsageLimit:
    "इस AI की इस्तेमाल सीमा पूरी हो गई है। अगला कदम: सीमा फिर से शुरू होने तक रुकें, या इस साथी को दूसरे AI पर बदलें।",
  failWhySignIn:
    "AI ने साइन-इन या की स्वीकार नहीं की। अगला कदम: Settings → AI and models में फिर से साइन इन करें या की जाँचें।",
  failWhyNetwork: "AI से कनेक्शन टूट गया। अगला कदम: अपना इंटरनेट जाँचें, फिर संदेश दोबारा भेजें।",
  failWhyAiSilent:
    "AI ने जवाब देना शुरू नहीं किया। अगला कदम: संदेश दोबारा भेजें; फिर से ऐसा हो तो इस साथी को दूसरे मॉडल पर बदलें।",
  failWhyModelGone: "चुना हुआ मॉडल अब उपलब्ध नहीं है। अगला कदम: इस साथी के लिए कोई दूसरा मॉडल चुनें।",
  failWhyChatTooLong: "यह चैट AI के लिए बहुत लंबी हो गई है। अगला कदम: इस साथी के साथ नई चैट शुरू करें।",
  failWhyToolServer:
    'एक टूल सर्वर शुरू नहीं हो सका। अगला कदम: Settings → MCP Servers में "Test server" से इसे ठीक करें।',
  failWhyAiError: "AI एक गड़बड़ी के साथ रुक गया। अगला कदम: संदेश दोबारा भेजें। AI के अपने शब्द नीचे हैं।",
};

export const failureBn: FailureDictionary = {
  failWhyFreeLimit:
    "ফ্রি AI-এর সীমা এখনকার মতো শেষ। পরের ধাপ: একটু পরে আবার চেষ্টা করুন, অথবা Settings → AI and models-এ অন্য একটি AI যোগ করুন।",
  failWhyUsageLimit:
    "এই AI-এর ব্যবহারের সীমা পূর্ণ হয়ে গেছে। পরের ধাপ: সীমা আবার চালু হওয়া পর্যন্ত অপেক্ষা করুন, অথবা এই সহকর্মীকে অন্য AI-তে বদলে দিন।",
  failWhySignIn:
    "AI সাইন-ইন বা কী গ্রহণ করেনি। পরের ধাপ: Settings → AI and models-এ আবার সাইন ইন করুন বা কী-টি দেখে নিন।",
  failWhyNetwork: "AI-এর সঙ্গে সংযোগ কেটে গেছে। পরের ধাপ: ইন্টারনেট দেখে নিন, তারপর মেসেজটি আবার পাঠান।",
  failWhyAiSilent:
    "AI উত্তর দেওয়া শুরু করেনি। পরের ধাপ: মেসেজটি আবার পাঠান; আবার এমন হলে এই সহকর্মীকে অন্য মডেলে বদলে দিন।",
  failWhyModelGone:
    "বেছে নেওয়া মডেলটি আর পাওয়া যাচ্ছে না। পরের ধাপ: এই সহকর্মীর জন্য অন্য একটি মডেল বেছে নিন।",
  failWhyChatTooLong: "এই চ্যাট AI-এর জন্য খুব লম্বা হয়ে গেছে। পরের ধাপ: এই সহকর্মীর সঙ্গে নতুন চ্যাট শুরু করুন।",
  failWhyToolServer:
    'একটি টুল সার্ভার চালু হতে পারেনি। পরের ধাপ: Settings → MCP Servers-এ "Test server" দিয়ে এটি ঠিক করুন।',
  failWhyAiError: "AI একটি ত্রুটি নিয়ে থেমে গেছে। পরের ধাপ: মেসেজটি আবার পাঠান। AI-এর নিজের কথা নিচে আছে।",
};

/** The 14 world languages (merged into each world pack when it loads). */
export const failureWorld: Record<string, FailureDictionary> = {
  ar: {
    failWhyFreeLimit:
      "انتهى حد الذكاء الاصطناعي المجاني حاليًا. الخطوة التالية: حاول مرة أخرى بعد قليل، أو اربط ذكاءً اصطناعيًا آخر من Settings → AI and models.",
    failWhyUsageLimit:
      "تم بلوغ حد استخدام هذا الذكاء الاصطناعي. الخطوة التالية: انتظر حتى يُعاد ضبطه، أو انقل هذا الزميل إلى ذكاء اصطناعي آخر.",
    failWhySignIn:
      "لم يقبل الذكاء الاصطناعي تسجيل الدخول أو المفتاح. الخطوة التالية: سجّل الدخول مرة أخرى أو تحقّق من المفتاح في Settings → AI and models.",
    failWhyNetwork:
      "انقطع الاتصال بالذكاء الاصطناعي. الخطوة التالية: تحقّق من الإنترنت، ثم أرسل الرسالة مرة أخرى.",
    failWhyAiSilent:
      "لم يبدأ الذكاء الاصطناعي بالرد. الخطوة التالية: أرسل الرسالة مرة أخرى؛ وإذا تكرر ذلك، انقل هذا الزميل إلى نموذج آخر.",
    failWhyModelGone: "النموذج المختار لم يعد متاحًا. الخطوة التالية: اختر نموذجًا آخر لهذا الزميل.",
    failWhyChatTooLong:
      "أصبحت هذه المحادثة طويلة جدًا على الذكاء الاصطناعي. الخطوة التالية: ابدأ محادثة جديدة مع هذا الزميل.",
    failWhyToolServer:
      'تعذّر تشغيل خادم أدوات. الخطوة التالية: أصلحه باستخدام "Test server" في Settings → MCP Servers.',
    failWhyAiError:
      "توقف الذكاء الاصطناعي بسبب خطأ. الخطوة التالية: أرسل الرسالة مرة أخرى. كلمات الذكاء الاصطناعي نفسه في الأسفل.",
  },
  de: {
    failWhyFreeLimit:
      "Das Limit der kostenlosen KI ist vorerst aufgebraucht. Nächster Schritt: später erneut versuchen oder unter Settings → AI and models eine andere KI verbinden.",
    failWhyUsageLimit:
      "Das Nutzungslimit dieser KI ist erreicht. Nächster Schritt: warten, bis es zurückgesetzt wird, oder diesen Kollegen auf eine andere KI umstellen.",
    failWhySignIn:
      "Die KI hat die Anmeldung oder den Schlüssel nicht angenommen. Nächster Schritt: unter Settings → AI and models neu anmelden oder den Schlüssel prüfen.",
    failWhyNetwork:
      "Die Verbindung zur KI ist abgebrochen. Nächster Schritt: Internet prüfen und die Nachricht erneut senden.",
    failWhyAiSilent:
      "Die KI hat nicht zu antworten begonnen. Nächster Schritt: die Nachricht erneut senden; passiert es wieder, diesen Kollegen auf ein anderes Modell umstellen.",
    failWhyModelGone:
      "Das gewählte Modell ist nicht mehr verfügbar. Nächster Schritt: ein anderes Modell für diesen Kollegen wählen.",
    failWhyChatTooLong:
      "Dieser Chat ist für die KI zu lang geworden. Nächster Schritt: einen neuen Chat mit diesem Kollegen beginnen.",
    failWhyToolServer:
      'Ein Tool-Server konnte nicht starten. Nächster Schritt: mit "Test server" unter Settings → MCP Servers beheben.',
    failWhyAiError:
      "Die KI hat mit einem Fehler aufgehört. Nächster Schritt: die Nachricht erneut senden. Die eigenen Worte der KI stehen darunter.",
  },
  es: {
    failWhyFreeLimit:
      "El límite de la IA gratuita se ha agotado por ahora. Siguiente paso: inténtalo de nuevo en un rato o conecta otra IA en Settings → AI and models.",
    failWhyUsageLimit:
      "Se alcanzó el límite de uso de esta IA. Siguiente paso: espera a que se reinicie o cambia este compañero a otra IA.",
    failWhySignIn:
      "La IA no aceptó el inicio de sesión ni la clave. Siguiente paso: vuelve a iniciar sesión o revisa la clave en Settings → AI and models.",
    failWhyNetwork:
      "Se cortó la conexión con la IA. Siguiente paso: revisa tu internet y vuelve a enviar el mensaje.",
    failWhyAiSilent:
      "La IA no empezó a responder. Siguiente paso: vuelve a enviar el mensaje; si se repite, cambia este compañero a otro modelo.",
    failWhyModelGone:
      "El modelo elegido ya no está disponible. Siguiente paso: elige otro modelo para este compañero.",
    failWhyChatTooLong:
      "Este chat se ha vuelto demasiado largo para la IA. Siguiente paso: empieza un chat nuevo con este compañero.",
    failWhyToolServer:
      'No se pudo iniciar un servidor de herramientas. Siguiente paso: arréglalo con "Test server" en Settings → MCP Servers.',
    failWhyAiError:
      "La IA se detuvo con un error. Siguiente paso: vuelve a enviar el mensaje. Las palabras de la propia IA están abajo.",
  },
  fr: {
    failWhyFreeLimit:
      "La limite de l'IA gratuite est atteinte pour le moment. Étape suivante : réessayez dans un moment ou connectez une autre IA dans Settings → AI and models.",
    failWhyUsageLimit:
      "La limite d'utilisation de cette IA est atteinte. Étape suivante : attendez sa remise à zéro ou passez ce collègue à une autre IA.",
    failWhySignIn:
      "L'IA n'a pas accepté la connexion ou la clé. Étape suivante : reconnectez-vous ou vérifiez la clé dans Settings → AI and models.",
    failWhyNetwork:
      "La connexion avec l'IA a été coupée. Étape suivante : vérifiez votre internet, puis renvoyez le message.",
    failWhyAiSilent:
      "L'IA n'a pas commencé à répondre. Étape suivante : renvoyez le message ; si cela se reproduit, passez ce collègue à un autre modèle.",
    failWhyModelGone:
      "Le modèle choisi n'est plus disponible. Étape suivante : choisissez un autre modèle pour ce collègue.",
    failWhyChatTooLong:
      "Cette discussion est devenue trop longue pour l'IA. Étape suivante : commencez une nouvelle discussion avec ce collègue.",
    failWhyToolServer:
      "Un serveur d'outils n'a pas pu démarrer. Étape suivante : réparez-le avec \"Test server\" dans Settings → MCP Servers.",
    failWhyAiError:
      "L'IA s'est arrêtée avec une erreur. Étape suivante : renvoyez le message. Les mots de l'IA elle-même sont ci-dessous.",
  },
  he: {
    failWhyFreeLimit:
      "המגבלה של ה-AI החינמי נוצלה לעת עתה. הצעד הבא: נסו שוב בעוד זמן מה, או חברו AI אחר ב-Settings → AI and models.",
    failWhyUsageLimit:
      "הגעתם למגבלת השימוש של ה-AI הזה. הצעד הבא: חכו שהיא תתאפס, או העבירו את העמית הזה ל-AI אחר.",
    failWhySignIn:
      "ה-AI לא קיבל את הכניסה או את המפתח. הצעד הבא: התחברו שוב או בדקו את המפתח ב-Settings → AI and models.",
    failWhyNetwork: "החיבור ל-AI נותק. הצעד הבא: בדקו את האינטרנט ושלחו את ההודעה שוב.",
    failWhyAiSilent:
      "ה-AI לא התחיל לענות. הצעד הבא: שלחו את ההודעה שוב; אם זה חוזר, העבירו את העמית הזה למודל אחר.",
    failWhyModelGone: "המודל שנבחר כבר לא זמין. הצעד הבא: בחרו מודל אחר לעמית הזה.",
    failWhyChatTooLong: "השיחה הזו ארוכה מדי בשביל ה-AI. הצעד הבא: התחילו שיחה חדשה עם העמית הזה.",
    failWhyToolServer:
      'שרת כלים לא הצליח לעלות. הצעד הבא: תקנו אותו עם "Test server" ב-Settings → MCP Servers.',
    failWhyAiError:
      "ה-AI נעצר עם שגיאה. הצעד הבא: שלחו את ההודעה שוב. המילים של ה-AI עצמו מופיעות למטה.",
  },
  it: {
    failWhyFreeLimit:
      "Il limite dell'IA gratuita è esaurito per ora. Passo successivo: riprova tra un po' o collega un'altra IA in Settings → AI and models.",
    failWhyUsageLimit:
      "Il limite di utilizzo di questa IA è stato raggiunto. Passo successivo: aspetta che si azzeri o passa questo collega a un'altra IA.",
    failWhySignIn:
      "L'IA non ha accettato l'accesso o la chiave. Passo successivo: accedi di nuovo o controlla la chiave in Settings → AI and models.",
    failWhyNetwork:
      "La connessione con l'IA si è interrotta. Passo successivo: controlla internet e invia di nuovo il messaggio.",
    failWhyAiSilent:
      "L'IA non ha iniziato a rispondere. Passo successivo: invia di nuovo il messaggio; se succede ancora, passa questo collega a un altro modello.",
    failWhyModelGone:
      "Il modello scelto non è più disponibile. Passo successivo: scegli un altro modello per questo collega.",
    failWhyChatTooLong:
      "Questa chat è diventata troppo lunga per l'IA. Passo successivo: inizia una nuova chat con questo collega.",
    failWhyToolServer:
      'Un server di strumenti non è partito. Passo successivo: sistemalo con "Test server" in Settings → MCP Servers.',
    failWhyAiError:
      "L'IA si è fermata con un errore. Passo successivo: invia di nuovo il messaggio. Le parole dell'IA sono qui sotto.",
  },
  ja: {
    failWhyFreeLimit:
      "無料 AI の上限に今は達しています。次の一歩: しばらくしてからもう一度試すか、Settings → AI and models で別の AI をつなげてください。",
    failWhyUsageLimit:
      "この AI の利用上限に達しました。次の一歩: リセットを待つか、この同僚を別の AI に切り替えてください。",
    failWhySignIn:
      "AI がサインインまたはキーを受け付けませんでした。次の一歩: Settings → AI and models でサインインし直すか、キーを確認してください。",
    failWhyNetwork:
      "AI との接続が切れました。次の一歩: インターネットを確認してから、メッセージをもう一度送ってください。",
    failWhyAiSilent:
      "AI が答え始めませんでした。次の一歩: メッセージをもう一度送ってください。また起きたら、この同僚を別のモデルに切り替えてください。",
    failWhyModelGone:
      "選んだモデルはもう使えません。次の一歩: この同僚に別のモデルを選んでください。",
    failWhyChatTooLong:
      "このチャットは AI には長くなりすぎました。次の一歩: この同僚と新しいチャットを始めてください。",
    failWhyToolServer:
      'ツールサーバーを起動できませんでした。次の一歩: Settings → MCP Servers の "Test server" で直してください。',
    failWhyAiError:
      "AI がエラーで止まりました。次の一歩: メッセージをもう一度送ってください。AI 自身の言葉は下にあります。",
  },
  ko: {
    failWhyFreeLimit:
      "무료 AI 한도를 지금은 다 썼습니다. 다음 단계: 잠시 후 다시 시도하거나 Settings → AI and models에서 다른 AI를 연결하세요.",
    failWhyUsageLimit:
      "이 AI의 사용 한도에 도달했습니다. 다음 단계: 한도가 초기화될 때까지 기다리거나 이 동료를 다른 AI로 바꾸세요.",
    failWhySignIn:
      "AI가 로그인 또는 키를 받아들이지 않았습니다. 다음 단계: Settings → AI and models에서 다시 로그인하거나 키를 확인하세요.",
    failWhyNetwork:
      "AI와의 연결이 끊어졌습니다. 다음 단계: 인터넷을 확인한 뒤 메시지를 다시 보내세요.",
    failWhyAiSilent:
      "AI가 답을 시작하지 않았습니다. 다음 단계: 메시지를 다시 보내세요. 또 그러면 이 동료를 다른 모델로 바꾸세요.",
    failWhyModelGone:
      "선택한 모델을 더 이상 쓸 수 없습니다. 다음 단계: 이 동료에게 다른 모델을 고르세요.",
    failWhyChatTooLong:
      "이 대화가 AI에게 너무 길어졌습니다. 다음 단계: 이 동료와 새 대화를 시작하세요.",
    failWhyToolServer:
      '도구 서버를 시작하지 못했습니다. 다음 단계: Settings → MCP Servers의 "Test server"로 고치세요.',
    failWhyAiError:
      "AI가 오류로 멈췄습니다. 다음 단계: 메시지를 다시 보내세요. AI가 직접 한 말은 아래에 있습니다.",
  },
  nl: {
    failWhyFreeLimit:
      "De limiet van de gratis AI is voorlopig op. Volgende stap: probeer het straks opnieuw of koppel een andere AI onder Settings → AI and models.",
    failWhyUsageLimit:
      "De gebruikslimiet van deze AI is bereikt. Volgende stap: wacht tot die wordt gereset of zet deze collega over op een andere AI.",
    failWhySignIn:
      "De AI accepteerde de aanmelding of de sleutel niet. Volgende stap: meld je opnieuw aan of controleer de sleutel onder Settings → AI and models.",
    failWhyNetwork:
      "De verbinding met de AI viel weg. Volgende stap: controleer je internet en stuur het bericht opnieuw.",
    failWhyAiSilent:
      "De AI begon niet te antwoorden. Volgende stap: stuur het bericht opnieuw; gebeurt het weer, zet deze collega dan over op een ander model.",
    failWhyModelGone:
      "Het gekozen model is niet meer beschikbaar. Volgende stap: kies een ander model voor deze collega.",
    failWhyChatTooLong:
      "Deze chat is te lang geworden voor de AI. Volgende stap: begin een nieuwe chat met deze collega.",
    failWhyToolServer:
      'Een toolserver kon niet starten. Volgende stap: los het op met "Test server" onder Settings → MCP Servers.',
    failWhyAiError:
      "De AI stopte met een fout. Volgende stap: stuur het bericht opnieuw. De eigen woorden van de AI staan hieronder.",
  },
  pl: {
    failWhyFreeLimit:
      "Limit darmowej AI jest na razie wyczerpany. Następny krok: spróbuj ponownie za chwilę albo podłącz inną AI w Settings → AI and models.",
    failWhyUsageLimit:
      "Osiągnięto limit użycia tej AI. Następny krok: poczekaj, aż się odnowi, albo przełącz tego współpracownika na inną AI.",
    failWhySignIn:
      "AI nie przyjęła logowania ani klucza. Następny krok: zaloguj się ponownie lub sprawdź klucz w Settings → AI and models.",
    failWhyNetwork:
      "Połączenie z AI zostało przerwane. Następny krok: sprawdź internet i wyślij wiadomość ponownie.",
    failWhyAiSilent:
      "AI nie zaczęła odpowiadać. Następny krok: wyślij wiadomość ponownie; jeśli to się powtórzy, przełącz tego współpracownika na inny model.",
    failWhyModelGone:
      "Wybrany model nie jest już dostępny. Następny krok: wybierz inny model dla tego współpracownika.",
    failWhyChatTooLong:
      "Ta rozmowa stała się za długa dla AI. Następny krok: zacznij nową rozmowę z tym współpracownikiem.",
    failWhyToolServer:
      'Serwer narzędzi nie mógł się uruchomić. Następny krok: napraw go przyciskiem "Test server" w Settings → MCP Servers.',
    failWhyAiError:
      "AI zatrzymała się z błędem. Następny krok: wyślij wiadomość ponownie. Własne słowa AI są poniżej.",
  },
  pt: {
    failWhyFreeLimit:
      "O limite da IA gratuita acabou por agora. Próximo passo: tente de novo daqui a pouco ou conecte outra IA em Settings → AI and models.",
    failWhyUsageLimit:
      "O limite de uso desta IA foi atingido. Próximo passo: espere ele reiniciar ou troque este colega para outra IA.",
    failWhySignIn:
      "A IA não aceitou o login ou a chave. Próximo passo: entre de novo ou confira a chave em Settings → AI and models.",
    failWhyNetwork:
      "A conexão com a IA caiu. Próximo passo: confira sua internet e envie a mensagem de novo.",
    failWhyAiSilent:
      "A IA não começou a responder. Próximo passo: envie a mensagem de novo; se acontecer outra vez, troque este colega para outro modelo.",
    failWhyModelGone:
      "O modelo escolhido não está mais disponível. Próximo passo: escolha outro modelo para este colega.",
    failWhyChatTooLong:
      "Este chat ficou longo demais para a IA. Próximo passo: comece um chat novo com este colega.",
    failWhyToolServer:
      'Um servidor de ferramentas não conseguiu iniciar. Próximo passo: corrija com "Test server" em Settings → MCP Servers.',
    failWhyAiError:
      "A IA parou com um erro. Próximo passo: envie a mensagem de novo. As palavras da própria IA estão abaixo.",
  },
  ru: {
    failWhyFreeLimit:
      "Лимит бесплатного ИИ пока исчерпан. Следующий шаг: попробуйте позже или подключите другой ИИ в Settings → AI and models.",
    failWhyUsageLimit:
      "Достигнут лимит использования этого ИИ. Следующий шаг: дождитесь сброса или переключите этого коллегу на другой ИИ.",
    failWhySignIn:
      "ИИ не принял вход или ключ. Следующий шаг: войдите снова или проверьте ключ в Settings → AI and models.",
    failWhyNetwork:
      "Связь с ИИ прервалась. Следующий шаг: проверьте интернет и отправьте сообщение ещё раз.",
    failWhyAiSilent:
      "ИИ не начал отвечать. Следующий шаг: отправьте сообщение ещё раз; если это повторится, переключите этого коллегу на другую модель.",
    failWhyModelGone:
      "Выбранная модель больше недоступна. Следующий шаг: выберите для этого коллеги другую модель.",
    failWhyChatTooLong:
      "Этот чат стал слишком длинным для ИИ. Следующий шаг: начните новый чат с этим коллегой.",
    failWhyToolServer:
      'Сервер инструментов не запустился. Следующий шаг: исправьте его кнопкой "Test server" в Settings → MCP Servers.',
    failWhyAiError:
      "ИИ остановился с ошибкой. Следующий шаг: отправьте сообщение ещё раз. Собственные слова ИИ ниже.",
  },
  tr: {
    failWhyFreeLimit:
      "Ücretsiz yapay zekânın sınırı şimdilik doldu. Sonraki adım: biraz sonra tekrar deneyin veya Settings → AI and models altında başka bir yapay zekâ bağlayın.",
    failWhyUsageLimit:
      "Bu yapay zekânın kullanım sınırına ulaşıldı. Sonraki adım: sıfırlanmasını bekleyin veya bu çalışma arkadaşını başka bir yapay zekâya geçirin.",
    failWhySignIn:
      "Yapay zekâ girişi veya anahtarı kabul etmedi. Sonraki adım: Settings → AI and models altında yeniden giriş yapın veya anahtarı kontrol edin.",
    failWhyNetwork:
      "Yapay zekâ ile bağlantı koptu. Sonraki adım: internetinizi kontrol edin, sonra mesajı yeniden gönderin.",
    failWhyAiSilent:
      "Yapay zekâ yanıt vermeye başlamadı. Sonraki adım: mesajı yeniden gönderin; tekrar olursa bu çalışma arkadaşını başka bir modele geçirin.",
    failWhyModelGone:
      "Seçilen model artık kullanılamıyor. Sonraki adım: bu çalışma arkadaşı için başka bir model seçin.",
    failWhyChatTooLong:
      "Bu sohbet yapay zekâ için fazla uzadı. Sonraki adım: bu çalışma arkadaşıyla yeni bir sohbet başlatın.",
    failWhyToolServer:
      'Bir araç sunucusu başlatılamadı. Sonraki adım: Settings → MCP Servers içindeki "Test server" ile düzeltin.',
    failWhyAiError:
      "Yapay zekâ bir hatayla durdu. Sonraki adım: mesajı yeniden gönderin. Yapay zekânın kendi sözleri aşağıda.",
  },
  zh: {
    failWhyFreeLimit:
      "免费 AI 的额度暂时用完了。下一步：稍后再试，或在 Settings → AI and models 中连接另一个 AI。",
    failWhyUsageLimit:
      "这个 AI 的使用额度已达上限。下一步：等待额度重置，或把这位同事换成另一个 AI。",
    failWhySignIn:
      "AI 没有接受登录或密钥。下一步：在 Settings → AI and models 中重新登录或检查密钥。",
    failWhyNetwork: "与 AI 的连接断开了。下一步：检查网络，然后重新发送这条消息。",
    failWhyAiSilent:
      "AI 没有开始回答。下一步：重新发送这条消息；如果再次发生，请把这位同事换成另一个模型。",
    failWhyModelGone: "所选模型已不可用。下一步：为这位同事选择另一个模型。",
    failWhyChatTooLong: "这段对话对 AI 来说太长了。下一步：与这位同事开始一段新对话。",
    failWhyToolServer:
      '一个工具服务器无法启动。下一步：在 Settings → MCP Servers 中用 "Test server" 修复。',
    failWhyAiError: "AI 因错误而停止。下一步：重新发送这条消息。AI 自己的原话在下面。",
  },
};

/** Which line each failure reason shows (shared/turn-failure.ts TURN_ERROR_REASONS). */
export const FAIL_WHY_KEYS = {
  "free-limit": "failWhyFreeLimit",
  "usage-limit": "failWhyUsageLimit",
  "sign-in": "failWhySignIn",
  network: "failWhyNetwork",
  "ai-silent": "failWhyAiSilent",
  "model-gone": "failWhyModelGone",
  "chat-too-long": "failWhyChatTooLong",
  "tool-server": "failWhyToolServer",
  "ai-error": "failWhyAiError",
} as const satisfies Record<TurnErrorReason, keyof typeof failureEn>;
