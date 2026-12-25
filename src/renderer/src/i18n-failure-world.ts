/**
 * failureWorld: the 14 world languages for i18n-failure.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { FailureDictionary } from "./i18n-failure";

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
    failWhyAiSilent: "لم يبدأ الذكاء الاصطناعي بالرد.",
    failWhyAiRefused:
      "رفض الذكاء الاصطناعي القيام بذلك. الخطوة التالية: اطلب الأمر بكلمات أخرى، أو اختر نموذجًا آخر.",
    fixOtherModel: "اختر نموذجًا آخر",
    aiStillStarting: "ما زال {provider} يبدأ التشغيل. قد يستغرق الرد الأول دقيقة أو دقيقتين.",
    failWhyModelGone: "النموذج المختار لم يعد متاحًا. الخطوة التالية: اختر نموذجًا آخر لهذا الزميل.",
    failWhyChatTooLong:
      "أصبحت هذه المحادثة طويلة جدًا على الذكاء الاصطناعي. الخطوة التالية: ابدأ محادثة جديدة مع هذا الزميل.",
    failWhyPlanTooSmall:
      "خطة الذكاء الاصطناعي هذه أصغر من أن تكفي لعمل زميل: فهي تسمح في الدقيقة بكلمات أقل مما تحتاجه مهمة واحدة. الخطوة التالية: اختر نموذجًا آخر أو خطة أكبر من Settings → AI and models.",
    failWhyToolServer:
      'تعذّر تشغيل خادم أدوات. الخطوة التالية: أصلحه باستخدام "Test server" في Settings → MCP Servers.',
    workStopped: "توقف العمل قبل أن يكتمل. عند الاستئناف يستمر من حيث توقف.",
    goOnFromThere: "تابع من حيث توقفت. انظر أولًا إلى ما تم إنجازه، ولا تكرره.",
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
    failWhyAiSilent: "Die KI hat nicht zu antworten begonnen.",
    failWhyAiRefused:
      "Die KI hat das abgelehnt. Nächster Schritt: Formulieren Sie es anders oder wählen Sie ein anderes Modell.",
    fixOtherModel: "Anderes Modell wählen",
    aiStillStarting: "{provider} startet noch. Die erste Antwort kann ein bis zwei Minuten dauern.",
    failWhyModelGone:
      "Das gewählte Modell ist nicht mehr verfügbar. Nächster Schritt: ein anderes Modell für diesen Kollegen wählen.",
    failWhyChatTooLong:
      "Dieser Chat ist für die KI zu lang geworden. Nächster Schritt: einen neuen Chat mit diesem Kollegen beginnen.",
    failWhyPlanTooSmall:
      "Dieser KI-Tarif ist zu klein für die Arbeit eines Kollegen: Er erlaubt pro Minute weniger Wörter, als ein Auftrag braucht. Nächster Schritt: unter Settings → AI and models ein anderes Modell oder einen größeren Tarif wählen.",
    failWhyToolServer:
      'Ein Tool-Server konnte nicht starten. Nächster Schritt: mit "Test server" unter Settings → MCP Servers beheben.',
    workStopped:
      "Die Arbeit hat aufgehört, bevor sie fertig war. Beim Fortsetzen geht es dort weiter, wo sie stand.",
    goOnFromThere:
      "Bitte mach dort weiter, wo du aufgehört hast. Sieh zuerst nach, was schon erledigt ist, und mach es nicht noch einmal.",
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
    failWhyAiSilent: "La IA no empezó a responder.",
    failWhyAiRefused:
      "La IA se negó a hacer esto. Siguiente paso: dilo con otras palabras o elige otro modelo.",
    fixOtherModel: "Elegir otro modelo",
    aiStillStarting:
      "{provider} aún se está iniciando. La primera respuesta puede tardar uno o dos minutos.",
    failWhyModelGone:
      "El modelo elegido ya no está disponible. Siguiente paso: elige otro modelo para este compañero.",
    failWhyChatTooLong:
      "Este chat se ha vuelto demasiado largo para la IA. Siguiente paso: empieza un chat nuevo con este compañero.",
    failWhyPlanTooSmall:
      "Este plan de IA es demasiado pequeño para el trabajo de un compañero: permite menos palabras por minuto de las que necesita una sola tarea. Siguiente paso: elige otro modelo o un plan mayor en Settings → AI and models.",
    failWhyToolServer:
      'No se pudo iniciar un servidor de herramientas. Siguiente paso: arréglalo con "Test server" en Settings → MCP Servers.',
    workStopped: "El trabajo se detuvo antes de terminar. Al reanudarlo, sigue desde donde estaba.",
    goOnFromThere:
      "Sigue desde donde te detuviste. Mira primero lo que ya está hecho y no lo repitas.",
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
    failWhyAiSilent: "L'IA n'a pas commencé à répondre.",
    failWhyAiRefused:
      "L'IA a refusé de le faire. Étape suivante : dites-le autrement ou choisissez un autre modèle.",
    fixOtherModel: "Choisir un autre modèle",
    aiStillStarting:
      "{provider} démarre encore. La première réponse peut prendre une à deux minutes.",
    failWhyModelGone:
      "Le modèle choisi n'est plus disponible. Étape suivante : choisissez un autre modèle pour ce collègue.",
    failWhyChatTooLong:
      "Cette discussion est devenue trop longue pour l'IA. Étape suivante : commencez une nouvelle discussion avec ce collègue.",
    failWhyPlanTooSmall:
      "Ce forfait d'IA est trop petit pour le travail d'un collègue : il autorise moins de mots par minute qu'une seule tâche n'en demande. Étape suivante : choisissez un autre modèle ou un forfait plus grand dans Settings → AI and models.",
    failWhyToolServer:
      "Un serveur d'outils n'a pas pu démarrer. Étape suivante : réparez-le avec \"Test server\" dans Settings → MCP Servers.",
    workStopped:
      "Le travail s'est arrêté avant la fin. À la reprise, il continue là où il en était.",
    goOnFromThere:
      "Reprends là où tu t'es arrêté. Regarde d'abord ce qui est déjà fait et ne le refais pas.",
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
    failWhyAiSilent: "ה-AI לא התחיל לענות.",
    failWhyAiRefused: "ה-AI סירב לבצע את זה. השלב הבא: נסחו את הבקשה אחרת, או בחרו מודל אחר.",
    fixOtherModel: "בחירת מודל אחר",
    aiStillStarting: "{provider} עדיין מופעל. התשובה הראשונה יכולה להגיע תוך דקה או שתיים.",
    failWhyModelGone: "המודל שנבחר כבר לא זמין. הצעד הבא: בחרו מודל אחר לעמית הזה.",
    failWhyChatTooLong: "השיחה הזו ארוכה מדי בשביל ה-AI. הצעד הבא: התחילו שיחה חדשה עם העמית הזה.",
    failWhyPlanTooSmall:
      "תוכנית ה-AI הזו קטנה מדי לעבודה של עמית: היא מאפשרת בדקה פחות מילים ממה שמשימה אחת צריכה. הצעד הבא: בחרו מודל אחר או תוכנית גדולה יותר ב-Settings → AI and models.",
    failWhyToolServer:
      'שרת כלים לא הצליח לעלות. הצעד הבא: תקנו אותו עם "Test server" ב-Settings → MCP Servers.',
    workStopped: "העבודה נעצרה לפני שהסתיימה. בהמשך היא תימשך מהמקום שבו נעצרה.",
    goOnFromThere:
      "נא להמשיך מהמקום שבו העבודה נעצרה. קודם יש לבדוק מה כבר נעשה, ולא לעשות זאת שוב.",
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
    failWhyAiSilent: "L'IA non ha iniziato a rispondere.",
    failWhyAiRefused:
      "L'IA si è rifiutata di farlo. Prossimo passo: dillo con altre parole o scegli un altro modello.",
    fixOtherModel: "Scegli un altro modello",
    aiStillStarting:
      "{provider} si sta ancora avviando. La prima risposta può richiedere uno o due minuti.",
    failWhyModelGone:
      "Il modello scelto non è più disponibile. Passo successivo: scegli un altro modello per questo collega.",
    failWhyChatTooLong:
      "Questa chat è diventata troppo lunga per l'IA. Passo successivo: inizia una nuova chat con questo collega.",
    failWhyPlanTooSmall:
      "Questo piano di IA è troppo piccolo per il lavoro di un collega: consente meno parole al minuto di quante ne serva un solo incarico. Prossimo passo: scegli un altro modello o un piano più grande in Settings → AI and models.",
    failWhyToolServer:
      'Un server di strumenti non è partito. Passo successivo: sistemalo con "Test server" in Settings → MCP Servers.',
    workStopped: "Il lavoro si è fermato prima della fine. Riprendendolo, continua da dove era.",
    goOnFromThere:
      "Continua da dove ti sei fermato. Guarda prima che cosa è già fatto e non rifarlo.",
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
    failWhyAiSilent: "AI が答え始めませんでした。",
    failWhyAiRefused:
      "AI がこの依頼を断りました。次の手順: 別の言い方で伝えるか、別のモデルを選んでください。",
    fixOtherModel: "別のモデルを選ぶ",
    aiStillStarting: "{provider} はまだ起動中です。最初の返事まで 1〜2 分かかることがあります。",
    failWhyModelGone:
      "選んだモデルはもう使えません。次の一歩: この同僚に別のモデルを選んでください。",
    failWhyChatTooLong:
      "このチャットは AI には長くなりすぎました。次の一歩: この同僚と新しいチャットを始めてください。",
    failWhyPlanTooSmall:
      "この AI プランは同僚の仕事には小さすぎます。1 分あたりに使える語数が、1 件の仕事に必要な量より少ないためです。次のステップ: Settings → AI and models で別のモデルか、より大きなプランを選んでください。",
    failWhyToolServer:
      'ツールサーバーを起動できませんでした。次の一歩: Settings → MCP Servers の "Test server" で直してください。',
    workStopped: "作業が終わる前に止まりました。再開すると、止まったところから続きます。",
    goOnFromThere:
      "止まったところから続けてください。まず済んでいることを確認し、同じことを繰り返さないでください。",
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
    failWhyAiSilent: "AI가 답을 시작하지 않았습니다.",
    failWhyAiRefused:
      "AI가 이 요청을 거절했습니다. 다음 단계: 다른 말로 요청하거나 다른 모델을 선택하세요.",
    fixOtherModel: "다른 모델 선택",
    aiStillStarting: "{provider}이(가) 아직 시작하는 중입니다. 첫 답변까지 1~2분 걸릴 수 있습니다.",
    failWhyModelGone:
      "선택한 모델을 더 이상 쓸 수 없습니다. 다음 단계: 이 동료에게 다른 모델을 고르세요.",
    failWhyChatTooLong:
      "이 대화가 AI에게 너무 길어졌습니다. 다음 단계: 이 동료와 새 대화를 시작하세요.",
    failWhyPlanTooSmall:
      "이 AI 요금제는 동료의 작업에 비해 너무 작습니다. 한 작업에 필요한 양보다 분당 허용 단어 수가 적습니다. 다음 단계: Settings → AI and models에서 다른 모델이나 더 큰 요금제를 선택하세요.",
    failWhyToolServer:
      '도구 서버를 시작하지 못했습니다. 다음 단계: Settings → MCP Servers의 "Test server"로 고치세요.',
    workStopped: "작업이 끝나기 전에 멈췄습니다. 다시 시작하면 멈춘 곳부터 이어집니다.",
    goOnFromThere:
      "멈춘 곳부터 이어서 해 주세요. 먼저 이미 끝난 일을 확인하고, 같은 일을 다시 하지 마세요.",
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
    failWhyAiSilent: "De AI begon niet te antwoorden.",
    failWhyAiRefused:
      "De AI weigerde dit te doen. Volgende stap: zeg het in andere woorden of kies een ander model.",
    fixOtherModel: "Ander model kiezen",
    aiStillStarting:
      "{provider} is nog aan het opstarten. Het eerste antwoord kan een of twee minuten duren.",
    failWhyModelGone:
      "Het gekozen model is niet meer beschikbaar. Volgende stap: kies een ander model voor deze collega.",
    failWhyChatTooLong:
      "Deze chat is te lang geworden voor de AI. Volgende stap: begin een nieuwe chat met deze collega.",
    failWhyPlanTooSmall:
      "Dit AI-abonnement is te klein voor het werk van een collega: het staat per minuut minder woorden toe dan één opdracht nodig heeft. Volgende stap: kies onder Settings → AI and models een ander model of een groter abonnement.",
    failWhyToolServer:
      'Een toolserver kon niet starten. Volgende stap: los het op met "Test server" onder Settings → MCP Servers.',
    workStopped:
      "Het werk stopte voordat het klaar was. Bij hervatten gaat het verder waar het was.",
    goOnFromThere:
      "Ga verder waar je gestopt bent. Kijk eerst wat al gedaan is en doe dat niet opnieuw.",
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
    failWhyAiSilent: "AI nie zaczęła odpowiadać.",
    failWhyAiRefused:
      "AI odmówiła wykonania tego. Następny krok: napisz to innymi słowami albo wybierz inny model.",
    fixOtherModel: "Wybierz inny model",
    aiStillStarting:
      "{provider} jeszcze się uruchamia. Pierwsza odpowiedź może zająć minutę lub dwie.",
    failWhyModelGone:
      "Wybrany model nie jest już dostępny. Następny krok: wybierz inny model dla tego współpracownika.",
    failWhyChatTooLong:
      "Ta rozmowa stała się za długa dla AI. Następny krok: zacznij nową rozmowę z tym współpracownikiem.",
    failWhyPlanTooSmall:
      "Ten plan AI jest za mały na pracę współpracownika: pozwala na mniej słów na minutę, niż potrzebuje jedno zadanie. Następny krok: wybierz inny model lub większy plan w Settings → AI and models.",
    failWhyToolServer:
      'Serwer narzędzi nie mógł się uruchomić. Następny krok: napraw go przyciskiem "Test server" w Settings → MCP Servers.',
    workStopped:
      "Praca zatrzymała się przed końcem. Po wznowieniu ruszy od miejsca, w którym stanęła.",
    goOnFromThere:
      "Kontynuuj od miejsca, w którym praca stanęła. Najpierw sprawdź, co jest już zrobione, i nie rób tego ponownie.",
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
    failWhyAiSilent: "A IA não começou a responder.",
    failWhyAiRefused:
      "A IA se recusou a fazer isso. Próximo passo: diga com outras palavras ou escolha outro modelo.",
    fixOtherModel: "Escolher outro modelo",
    aiStillStarting:
      "{provider} ainda está iniciando. A primeira resposta pode levar um ou dois minutos.",
    failWhyModelGone:
      "O modelo escolhido não está mais disponível. Próximo passo: escolha outro modelo para este colega.",
    failWhyChatTooLong:
      "Este chat ficou longo demais para a IA. Próximo passo: comece um chat novo com este colega.",
    failWhyPlanTooSmall:
      "Este plano de IA é pequeno demais para o trabalho de um colega: permite menos palavras por minuto do que uma única tarefa precisa. Próximo passo: escolha outro modelo ou um plano maior em Settings → AI and models.",
    failWhyToolServer:
      'Um servidor de ferramentas não conseguiu iniciar. Próximo passo: corrija com "Test server" em Settings → MCP Servers.',
    workStopped: "O trabalho parou antes de terminar. Ao retomar, ele continua de onde estava.",
    goOnFromThere:
      "Continue de onde você parou. Veja primeiro o que já está feito e não faça de novo.",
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
    failWhyAiSilent: "ИИ не начал отвечать.",
    failWhyAiRefused:
      "ИИ отказался это делать. Следующий шаг: скажите другими словами или выберите другую модель.",
    fixOtherModel: "Выбрать другую модель",
    aiStillStarting: "{provider} ещё запускается. Первый ответ может занять одну-две минуты.",
    failWhyModelGone:
      "Выбранная модель больше недоступна. Следующий шаг: выберите для этого коллеги другую модель.",
    failWhyChatTooLong:
      "Этот чат стал слишком длинным для ИИ. Следующий шаг: начните новый чат с этим коллегой.",
    failWhyPlanTooSmall:
      "Этот тариф ИИ слишком мал для работы сотрудника: он разрешает в минуту меньше слов, чем нужно одному заданию. Следующий шаг: выберите другую модель или больший тариф в Settings → AI and models.",
    failWhyToolServer:
      'Сервер инструментов не запустился. Следующий шаг: исправьте его кнопкой "Test server" в Settings → MCP Servers.',
    workStopped:
      "Работа остановилась, не дойдя до конца. После возобновления она продолжится с того же места.",
    goOnFromThere:
      "Продолжи с того места, где работа остановилась. Сначала посмотри, что уже сделано, и не делай это снова.",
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
    failWhyAiSilent: "Yapay zekâ yanıt vermeye başlamadı.",
    failWhyAiRefused:
      "Yapay zekâ bunu yapmayı reddetti. Sonraki adım: başka sözcüklerle söyleyin ya da başka bir model seçin.",
    fixOtherModel: "Başka bir model seç",
    aiStillStarting: "{provider} hâlâ başlatılıyor. İlk yanıt bir iki dakika sürebilir.",
    failWhyModelGone:
      "Seçilen model artık kullanılamıyor. Sonraki adım: bu çalışma arkadaşı için başka bir model seçin.",
    failWhyChatTooLong:
      "Bu sohbet yapay zekâ için fazla uzadı. Sonraki adım: bu çalışma arkadaşıyla yeni bir sohbet başlatın.",
    failWhyPlanTooSmall:
      "Bu yapay zekâ planı bir çalışma arkadaşının işi için çok küçük: dakikada izin verdiği kelime sayısı tek bir işin gerektirdiğinden az. Sonraki adım: Settings → AI and models altından başka bir model veya daha büyük bir plan seçin.",
    failWhyToolServer:
      'Bir araç sunucusu başlatılamadı. Sonraki adım: Settings → MCP Servers içindeki "Test server" ile düzeltin.',
    workStopped: "İş bitmeden durdu. Sürdürünce kaldığı yerden devam eder.",
    goOnFromThere:
      "Lütfen kaldığın yerden devam et. Önce nelerin yapıldığına bak ve onları tekrar yapma.",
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
    failWhyAiSilent: "AI 没有开始回答。",
    failWhyAiRefused: "AI 拒绝执行此请求。下一步：换一种说法，或选择其他模型。",
    fixOtherModel: "选择另一个模型",
    aiStillStarting: "{provider} 仍在启动。第一次回答可能需要一两分钟。",
    failWhyModelGone: "所选模型已不可用。下一步：为这位同事选择另一个模型。",
    failWhyChatTooLong: "这段对话对 AI 来说太长了。下一步：与这位同事开始一段新对话。",
    failWhyPlanTooSmall:
      "这个 AI 套餐太小，不够一位同事完成工作：它每分钟允许的字数少于一项工作所需。下一步：在 Settings → AI and models 中选择其他模型或更大的套餐。",
    failWhyToolServer:
      '一个工具服务器无法启动。下一步：在 Settings → MCP Servers 中用 "Test server" 修复。',
    workStopped: "工作在完成之前停下了。继续后会从停下的地方接着做。",
    goOnFromThere: "请从停下的地方继续。先看看哪些已经做完，不要重复做。",
    failWhyAiError: "AI 因错误而停止。下一步：重新发送这条消息。AI 自己的原话在下面。",
  },
};
