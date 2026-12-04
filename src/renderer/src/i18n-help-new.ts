/** Help: questions about the newest features (saved logins, own AI, profiles, Telegram…). */
export const helpNewEn = {
  helpQVault: "How do coworkers sign in to websites without seeing my password?",
  helpAVault:
    "Settings → Saved logins: save a website's login once, or import a CSV file from Chrome, Edge, Firefox, Bitwarden or 1Password. When a coworker reaches that site's sign-in page and asks you, the card shows Fill: one click types it into the page. The coworker never sees it, it never goes into the chat, and it is locked with Windows' own encryption.",
  helpQProfiles: "How do I keep each client's website logins apart?",
  helpAProfiles:
    "Settings → Browser profiles: make one profile for each client or business and choose which browser each coworker uses. Coworkers in one profile share its logins, so sign in once in any of their browsers. Other clients' logins never mix in. A coworker you do not put in a profile keeps its own browser, as before.",
  helpQOwnAi: "Can I use a model on my own PC, or my own API key?",
  helpAOwnAi:
    "Yes. Settings → Your own AI: press Look for AI on this PC to find Ollama or LM Studio, or add any OpenAI-compatible service (OpenRouter, Groq, DeepSeek, your company's server) with your key. Then open a coworker's settings, choose OpenCode as the AI and pick one of those models. Keys are locked and only ever sent to this PC or over https://.",
  helpQTelegramMore: "What can I do from Telegram?",
  helpATelegramMore:
    "Write as in the app, or send photos, files and voice notes: the coworker gets them. Reply to one of its messages to ask about that message. /stop stops what the coworker is doing, /status shows who you are talking to and what waits for you, and the / button lists every command. Answers come with bold text, lists and links.",
  helpQDiagrams: "Can coworkers draw diagrams or write formulas?",
  helpADiagrams:
    "Yes. Ask for a flowchart, timeline, org chart or other diagram and it appears as a picture in the answer. Maths formulas appear written properly, not as code.",
  helpQKeepsGoing: "What if a coworker stops halfway, or will not stop?",
  helpAKeepsGoing:
    "If a coworker ends its turn while steps of its task are still open, Sahkarmi asks it to carry on. If it has not stopped 20 seconds after you press Stop, it is stopped for you. A tool (MCP server) that dropped is connected again by itself.",
  helpQWaiting: "Why is my message waiting in the queue?",
  helpAWaiting:
    "The queue shows the reason under a waiting message: the list is paused, an earlier task is still running, or the AI or a free working slot is not ready yet. It starts by itself as soon as it can.",
  helpQTrigger: "What is a trigger, and where is it?",
  helpATrigger:
    "A trigger is what starts a routine by itself: a time of day, every few minutes, a new file in a folder, or another app calling it. Open More, then Routines, press New routine and choose it under Trigger. After you save, the picture of the routine shows the trigger at the top and each step under it. Run now starts it by hand any time.",
  helpQPlus: "Where are the model, effort and schedule buttons in the message box?",
  helpAPlus:
    "Press the + at the left of the message box. They come up under your words. Press it again to put them away. Sahkarmi remembers what you chose. Attach, speak and send always stay in view.",
  helpQHomeJobs: "Where did the ready jobs on Home go?",
  helpAHomeJobs:
    "Once you have chats, Home first shows the work you can carry on. Press Show ready jobs under it to see them again; Home remembers your choice.",
  helpQSettingsSearch: "How do I find a setting quickly?",
  helpASettingsSearch:
    "Type a word in the search box at the top of Settings, for example telegram or storage. Press Enter to open the first match.",
  helpQHeadsUp: "What is the Heads-up card on Home?",
  helpAHeadsUp:
    "It warns you before a problem stops your work: little free space on the PC, an AI limit that is nearly used, or a device that is not working. Each one says what to do. Press Hide for today if you do not need it.",
  helpQHealth: "What is app health sharing?",
  helpAHealth:
    "A second, separate question after the daily count. If you say yes, Sahkarmi sends only numbers once a day: how many times the app opened and crashed, how long it took to open, which screens were opened, your Windows version, the app language and the memory size as a range. Never your chats, files, names, accounts or websites. Switch it off any time in Settings, About.",
  helpQApprovalDock: "Where do I answer a coworker's request for permission in a chat?",
  helpAApprovalDock:
    "Just above the message box. It stays in one place while the coworker keeps writing, so the buttons do not move. All waiting requests are also on the Approvals page.",
};

type HelpNewDictionary = Record<keyof typeof helpNewEn, string>;

export const helpNewHi: HelpNewDictionary = {
  helpQVault: "सहकर्मी मेरा पासवर्ड देखे बिना वेबसाइट में साइन इन कैसे करते हैं?",
  helpAVault:
    'सेटिंग → सहेजे गए लॉगिन: किसी वेबसाइट का लॉगिन एक बार सहेजें, या Chrome, Edge, Firefox, Bitwarden या 1Password से CSV फ़ाइल लाएँ। जब कोई सहकर्मी उस साइट के साइन-इन पेज पर पहुँचकर आपसे पूछता है, तो कार्ड पर "भरें" दिखता है: एक क्लिक से वह पेज में भर जाता है। सहकर्मी उसे कभी नहीं देखता, वह चैट में नहीं जाता, और Windows के अपने एन्क्रिप्शन से बंद रहता है।',
  helpQProfiles: "हर क्लाइंट के वेबसाइट लॉगिन अलग कैसे रखूँ?",
  helpAProfiles:
    "सेटिंग → ब्राउज़र प्रोफ़ाइल: हर क्लाइंट या कारोबार के लिए एक प्रोफ़ाइल बनाएँ और चुनें कि कौन सहकर्मी कौन सा ब्राउज़र इस्तेमाल करे। एक प्रोफ़ाइल के सहकर्मी उसके लॉगिन साझा करते हैं, इसलिए किसी एक के ब्राउज़र में एक बार साइन इन करें। दूसरे क्लाइंट के लॉगिन कभी नहीं मिलते। जिस सहकर्मी को प्रोफ़ाइल में नहीं रखा, उसका अपना ब्राउज़र पहले जैसा रहता है।",
  helpQOwnAi: "क्या मैं अपने PC का मॉडल या अपनी API key इस्तेमाल कर सकता हूँ?",
  helpAOwnAi:
    'हाँ। सेटिंग → आपका अपना AI: Ollama या LM Studio ढूँढने के लिए "इस PC पर AI खोजें" दबाएँ, या अपनी key के साथ कोई भी OpenAI-compatible सेवा (OpenRouter, Groq, DeepSeek, आपकी कंपनी का सर्वर) जोड़ें। फिर सहकर्मी की सेटिंग खोलें, AI में OpenCode चुनें और इनमें से कोई मॉडल चुनें। Keys बंद रहती हैं और सिर्फ़ इस PC को या https:// पर भेजी जाती हैं।',
  helpQTelegramMore: "Telegram से मैं क्या कर सकता हूँ?",
  helpATelegramMore:
    "ऐप की तरह लिखें, या फ़ोटो, फ़ाइल और वॉइस नोट भेजें: सहकर्मी को मिल जाते हैं। उसके किसी मैसेज का जवाब दें तो वह समझता है कि बात किस मैसेज की है। /stop सहकर्मी का काम रोकता है, /status बताता है कि आप किससे बात कर रहे हैं और क्या आपका इंतज़ार कर रहा है, और / बटन सारे कमांड दिखाता है। जवाब बोल्ड, लिस्ट और लिंक के साथ आते हैं।",
  helpQDiagrams: "क्या सहकर्मी डायग्राम बना सकते हैं या फ़ॉर्मूला लिख सकते हैं?",
  helpADiagrams:
    "हाँ। फ़्लोचार्ट, टाइमलाइन, संगठन चार्ट या कोई और डायग्राम माँगें, वह जवाब में तस्वीर बनकर दिखेगा। गणित के फ़ॉर्मूले ठीक से लिखे हुए दिखते हैं, कोड की तरह नहीं।",
  helpQKeepsGoing: "अगर सहकर्मी काम आधा छोड़ दे, या रुके ही नहीं?",
  helpAKeepsGoing:
    "अगर सहकर्मी काम के कुछ कदम बाकी रहते रुक जाए, तो Sahkarmi उससे आगे बढ़ने को कहता है। Stop दबाने के 20 सेकंड बाद भी न रुके, तो उसे रोक दिया जाता है। जो टूल (MCP सर्वर) कट जाए, वह अपने आप फिर जुड़ जाता है।",
  helpQWaiting: "मेरा मैसेज कतार में इंतज़ार क्यों कर रहा है?",
  helpAWaiting:
    "कतार में इंतज़ार कर रहे मैसेज के नीचे कारण लिखा होता है: सूची रुकी है, पहले का काम अभी चल रहा है, या AI या काम की खाली जगह अभी तैयार नहीं। जैसे ही हो सके, वह अपने आप शुरू हो जाता है।",
  helpQTrigger: "ट्रिगर क्या है, और कहाँ मिलता है?",
  helpATrigger:
    "ट्रिगर वह चीज़ है जो रूटीन को अपने आप शुरू करती है: दिन का कोई समय, हर कुछ मिनट, फ़ोल्डर में नई फ़ाइल, या किसी दूसरे ऐप की पुकार। More, फिर Routines खोलें, New routine दबाएँ और Trigger के नीचे चुनें। सेव करने के बाद रूटीन की तस्वीर में सबसे ऊपर ट्रिगर और उसके नीचे हर कदम दिखता है। Run now से कभी भी हाथ से चलाएँ।",
  helpQPlus: "मैसेज बॉक्स में मॉडल, मेहनत और शेड्यूल के बटन कहाँ हैं?",
  helpAPlus:
    "मैसेज बॉक्स के बाईं ओर + दबाएँ। वे आपके शब्दों के नीचे आ जाते हैं। दोबारा दबाने पर छिप जाते हैं। Sahkarmi आपकी पसंद याद रखता है। फ़ाइल जोड़ना, बोलना और भेजना हमेशा सामने रहते हैं।",
  helpQHomeJobs: "Home के तैयार काम कहाँ गए?",
  helpAHomeJobs:
    "जब आपकी चैट हो जाती हैं, Home पहले वह काम दिखाता है जिसे आप आगे बढ़ा सकते हैं। उसके नीचे Show ready jobs दबाएँ; Home आपकी पसंद याद रखता है।",
  helpQSettingsSearch: "कोई सेटिंग जल्दी कैसे ढूँढूँ?",
  helpASettingsSearch:
    "Settings में सबसे ऊपर खोज बॉक्स में कोई शब्द लिखें, जैसे telegram या storage। पहला नतीजा खोलने के लिए Enter दबाएँ।",
  helpQHeadsUp: "Home का Heads-up कार्ड क्या है?",
  helpAHeadsUp:
    "यह काम रुकने से पहले चेतावनी देता है: PC में कम खाली जगह, AI की सीमा लगभग पूरी, या कोई डिवाइस काम नहीं कर रहा। हर एक में बताया जाता है कि क्या करना है। ज़रूरत न हो तो Hide for today दबाएँ।",
  helpQHealth: "ऐप की सेहत साझा करना क्या है?",
  helpAHealth:
    "रोज़ की गिनती के बाद एक अलग सवाल। हाँ कहने पर Sahkarmi दिन में एक बार सिर्फ़ संख्याएँ भेजता है: ऐप कितनी बार खुला और बंद हुआ, खुलने में कितना समय लगा, कौन-सी स्क्रीन खुलीं, Windows संस्करण, ऐप की भाषा और मेमोरी का दायरा। आपकी चैट, फ़ाइलें, नाम, खाते या वेबसाइट कभी नहीं। Settings, About में कभी भी बंद करें।",
  helpQApprovalDock: "चैट में सहकर्मी की अनुमति का जवाब कहाँ दूँ?",
  helpAApprovalDock:
    "मैसेज बॉक्स के ठीक ऊपर। सहकर्मी लिखता रहे तब भी यह एक जगह टिका रहता है, इसलिए बटन नहीं हिलते। सभी रुकी हुई अनुमतियाँ Approvals पेज पर भी हैं।",
};

export const helpNewBn: HelpNewDictionary = {
  helpQVault: "সহকর্মীরা আমার পাসওয়ার্ড না দেখে কীভাবে ওয়েবসাইটে সাইন ইন করে?",
  helpAVault:
    'সেটিংস → সেভ করা লগইন: কোনো ওয়েবসাইটের লগইন একবার সেভ করুন, বা Chrome, Edge, Firefox, Bitwarden বা 1Password থেকে CSV ফাইল আনুন। কোনো সহকর্মী সেই সাইটের সাইন-ইন পেজে পৌঁছে আপনাকে জিজ্ঞেস করলে কার্ডে "ভরুন" দেখায়: এক ক্লিকে পেজে ভরে যায়। সহকর্মী এটা কখনো দেখে না, চ্যাটে যায় না, আর Windows-এর নিজের এনক্রিপশনে তালা দেওয়া থাকে।',
  helpQProfiles: "প্রতিটা ক্লায়েন্টের ওয়েবসাইট লগইন আলাদা রাখব কীভাবে?",
  helpAProfiles:
    "সেটিংস → ব্রাউজার প্রোফাইল: প্রতিটা ক্লায়েন্ট বা ব্যবসার জন্য একটা প্রোফাইল বানান, আর কোন সহকর্মী কোন ব্রাউজার ব্যবহার করবে বেছে দিন। এক প্রোফাইলের সহকর্মীরা তার লগইন ভাগ করে নেয়, তাই যেকোনো একজনের ব্রাউজারে একবার সাইন ইন করলেই হয়। অন্য ক্লায়েন্টের লগইন কখনো মেশে না। যে সহকর্মীকে কোনো প্রোফাইলে রাখেননি, তার নিজের ব্রাউজার আগের মতোই থাকে।",
  helpQOwnAi: "নিজের PC-র মডেল বা নিজের API key ব্যবহার করা যায়?",
  helpAOwnAi:
    'হ্যাঁ। সেটিংস → আপনার নিজের AI: Ollama বা LM Studio খুঁজতে "এই PC-তে AI খুঁজুন" চাপুন, বা নিজের key দিয়ে যেকোনো OpenAI-compatible সার্ভিস (OpenRouter, Groq, DeepSeek, আপনার কোম্পানির সার্ভার) যোগ করুন। তারপর সহকর্মীর সেটিংস খুলে AI-তে OpenCode বাছুন আর এর মধ্যে থেকে একটা মডেল বাছুন। Key তালা দেওয়া থাকে আর শুধু এই PC-তে বা https:// দিয়ে পাঠানো হয়।',
  helpQTelegramMore: "টেলিগ্রাম থেকে কী কী করা যায়?",
  helpATelegramMore:
    "অ্যাপের মতোই লিখুন, বা ছবি, ফাইল আর ভয়েস নোট পাঠান: সহকর্মী পেয়ে যায়। তার কোনো মেসেজের রিপ্লাই দিলে সে বোঝে কোন মেসেজের কথা হচ্ছে। /stop দিলে সহকর্মীর কাজ থামে, /status দেখায় কার সঙ্গে কথা বলছেন আর কী আপনার অপেক্ষায় আছে, আর / বোতামে সব কমান্ড পাবেন। উত্তর আসে মোটা লেখা, লিস্ট আর লিংক সহ।",
  helpQDiagrams: "সহকর্মী কি ডায়াগ্রাম আঁকতে বা অঙ্কের সূত্র লিখতে পারে?",
  helpADiagrams:
    "হ্যাঁ। ফ্লোচার্ট, টাইমলাইন, সংগঠনের চার্ট বা অন্য কোনো ডায়াগ্রাম চাইলে উত্তরে সেটা ছবি হয়ে দেখায়। অঙ্কের সূত্র ঠিকঠাক লেখা অবস্থায় দেখায়, কোডের মতো নয়।",
  helpQKeepsGoing: "সহকর্মী কাজ অর্ধেক রেখে থেমে গেলে, বা থামতেই না চাইলে?",
  helpAKeepsGoing:
    "কাজের কিছু ধাপ বাকি থাকতে সহকর্মী থেমে গেলে Sahkarmi তাকে কাজ চালিয়ে যেতে বলে। স্টপ চাপার ২০ সেকেন্ড পরেও না থামলে, তাকে থামিয়ে দেওয়া হয়। কোনো টুল (MCP সার্ভার) বিচ্ছিন্ন হলে নিজে থেকেই আবার জুড়ে যায়।",
  helpQWaiting: "আমার মেসেজ সারিতে অপেক্ষা করছে কেন?",
  helpAWaiting:
    "সারিতে অপেক্ষারত মেসেজের নিচে কারণ লেখা থাকে: তালিকা থামানো আছে, আগের কাজ এখনো চলছে, অথবা AI বা কাজের খালি জায়গা এখনো তৈরি নয়। যত তাড়াতাড়ি সম্ভব নিজে থেকেই শুরু হয়।",
  helpQTrigger: "ট্রিগার কী, আর কোথায় পাব?",
  helpATrigger:
    "ট্রিগার হল যা রুটিনকে নিজে থেকে শুরু করে: দিনের একটা সময়, কয়েক মিনিট পর পর, ফোল্ডারে নতুন ফাইল, বা অন্য অ্যাপের ডাক। More, তারপর Routines খুলুন, New routine চাপুন আর Trigger-এর নিচে বেছে নিন। সেভ করার পর রুটিনের ছবিতে সবার উপরে ট্রিগার আর তার নিচে প্রতিটা ধাপ দেখা যায়। Run now দিয়ে যখন খুশি হাতে চালান।",
  helpQPlus: "মেসেজ বাক্সে মডেল, পরিশ্রম আর শিডিউলের বোতাম কোথায়?",
  helpAPlus:
    "মেসেজ বাক্সের বাঁ দিকে + চাপুন। সেগুলো আপনার লেখার নিচে উঠে আসে। আবার চাপলে সরে যায়। Sahkarmi আপনার পছন্দ মনে রাখে। ফাইল জোড়া, বলা আর পাঠানো সবসময় সামনে থাকে।",
  helpQHomeJobs: "Home-এর তৈরি কাজগুলো কোথায় গেল?",
  helpAHomeJobs:
    "আপনার চ্যাট হয়ে গেলে Home আগে দেখায় যে কাজ আপনি এগিয়ে নিতে পারেন। তার নিচে Show ready jobs চাপুন; Home আপনার পছন্দ মনে রাখে।",
  helpQSettingsSearch: "কোনো সেটিং তাড়াতাড়ি কীভাবে খুঁজব?",
  helpASettingsSearch:
    "Settings-এর একদম উপরে খোঁজার বাক্সে একটা শব্দ লিখুন, যেমন telegram বা storage। প্রথম ফল খুলতে Enter চাপুন।",
  helpQHeadsUp: "Home-এর Heads-up কার্ড কী?",
  helpAHeadsUp:
    "কাজ আটকে যাওয়ার আগে এটা সাবধান করে: PC-তে কম খালি জায়গা, AI-এর সীমা প্রায় শেষ, বা কোনো ডিভাইস কাজ করছে না। প্রতিটায় বলা থাকে কী করতে হবে। দরকার না হলে Hide for today চাপুন।",
  helpQHealth: "অ্যাপের স্বাস্থ্য শেয়ার করা কী?",
  helpAHealth:
    "রোজের গণনার পরে একটা আলাদা প্রশ্ন। হ্যাঁ বললে Sahkarmi দিনে একবার শুধু সংখ্যা পাঠায়: অ্যাপ কতবার খুলল ও বন্ধ হয়ে গেল, খুলতে কত সময় লাগল, কোন স্ক্রিন খোলা হল, Windows সংস্করণ, অ্যাপের ভাষা আর মেমোরির সীমা। আপনার চ্যাট, ফাইল, নাম, অ্যাকাউন্ট বা ওয়েবসাইট কখনও নয়। Settings, About থেকে যখন খুশি বন্ধ করুন।",
  helpQApprovalDock: "চ্যাটে সহকর্মীর অনুমতির উত্তর কোথায় দেব?",
  helpAApprovalDock:
    "মেসেজ বাক্সের ঠিক উপরে। সহকর্মী লিখতে থাকলেও এটা এক জায়গায় থাকে, তাই বোতাম নড়ে না। আটকে থাকা সব অনুমতি Approvals পাতাতেও আছে।",
};
