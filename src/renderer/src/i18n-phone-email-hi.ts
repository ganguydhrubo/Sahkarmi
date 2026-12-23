/** phoneEmailHi: the Hindi text for i18n-phone-email.ts, loaded only with Hindi. */
import type { PhoneEmailDictionary } from "./i18n-phone-email";

export const phoneEmailHi: PhoneEmailDictionary = {
  setPhone: "फ़ोन",
  setDescPhone: "नतीजे और मंज़ूरियाँ फ़ोन पर: Telegram, ईमेल या एक ही Wi-Fi।",
  phoneIntro: "डेस्क से दूर रहकर भी नतीजे, सुबह की रिपोर्ट और मंज़ूरियाँ पाएँ। एक तरीका चुनें:",
  phoneTelegram: "Telegram",
  phoneEmail: "ईमेल",
  phoneWifi: "एक ही Wi-Fi या Tailscale",
  emailIntro:
    "अपना ही मेलबॉक्स इस्तेमाल करें, कोई भी कंपनी। Sahkarmi ऐप पासवर्ड से साइन इन करता है। मेल आने में कुछ सेकंड से एक मिनट लग सकता है।",
  emailProvider: "मेल कंपनी",
  emailProviderOther: "दूसरी (सर्वर लिखें)",
  emailAddress: "आपका ईमेल पता",
  emailPassword: "ऐप पासवर्ड",
  emailAppPasswordHow: "ऐप पासवर्ड यहाँ बनाएँ (2-स्टेप साइन-इन चालू होना चाहिए):",
  emailImap: "आने वाला सर्वर (IMAP)",
  emailSmtp: "जाने वाला सर्वर (SMTP)",
  emailPort: "पोर्ट",
  emailConnect: "जोड़ें",
  emailConnecting: "जोड़ रहे हैं…",
  emailRemove: "ईमेल हटाएँ",
  emailRemoveConfirm: "ईमेल हटाएँ? सेव किया ऐप पासवर्ड इस कंप्यूटर से मिट जाएगा।",
  emailConnected: "{address} से जुड़ गया। एक स्वागत मेल भेजा गया है: सहकर्मी के लिए काम लिखकर उसका जवाब दें।",
  emailNotConnected: "अभी जुड़ा नहीं है। Sahkarmi कोशिश करता रहेगा।",
  emailCoworker: "आपके मेल का जवाब देने वाला सहकर्मी",
  emailCoworkerAuto: "CEO, या पहला सहकर्मी",
  emailReaders: "यह मेलबॉक्स कौन इस्तेमाल कर सकता है",
  emailReadersNone: "कोई नहीं",
  emailReadersAll: "हर सहकर्मी",
  emailReadersNote:
    "वे मेल खोज, पढ़ और छाँट सकते हैं और ड्राफ़्ट लिख सकते हैं। कुछ भी भेजने से पहले आप पूरा मेल देखकर हाँ कहते हैं।",
  emailSafety:
    "सिर्फ़ आपके अपने पते से Sahkarmi के मेल पर आए जवाब पढ़े जाते हैं; दूसरे मेल तभी खुलते हैं जब आप ऊपर इजाज़त दें, या आपका कोई वर्कफ़्लो ईमेल से शुरू हो। मंज़ूरी के लिए मेल का 6 अंकों का कोड चाहिए। भुगतान और दूसरों को संदेश सिर्फ़ कंप्यूटर पर मंज़ूर हो सकते हैं। ऐप पासवर्ड इसी कंप्यूटर पर ताले में रहता है।",
  emailOutlookNote:
    "Outlook, Hotmail और Microsoft 365 अब इसके लिए ऐप पासवर्ड नहीं मानते। उन्हें Microsoft साइन-इन चाहिए जो Sahkarmi में अभी नहीं है। Gmail, Yahoo, Zoho या कोई दूसरा मेलबॉक्स इस्तेमाल करें।",
  emGuideShow: "ऐप पासवर्ड कैसे लें, क़दम-दर-क़दम दिखाएँ ({count} क़दम, करीब 2 मिनट)",
  emGuideWhy:
    "ऐप पासवर्ड 16 अक्षरों का एक अलग पासवर्ड है जो आपकी मेल कंपनी सिर्फ़ Sahkarmi के लिए बनाती है। आपका असली पासवर्ड यहाँ कभी नहीं लिखा जाता, और ऐप पासवर्ड आप कभी भी हटा सकते हैं।",
  emGuideOpen: "{name} का ऐप-पासवर्ड पेज खोलें",
  emGuideGmail1Title: "अपना Google खाता खोलें, फिर Security",
  emGuideGmail1Text:
    "myaccount.google.com पर जाएँ, बाईं ओर Security चुनें और “How you sign in to Google” ढूँढें।",
  emGuideGmail2Title: "2-Step Verification चालू करें",
  emGuideGmail2Text:
    "अगर Off लिखा है तो उसे दबाकर फ़ोन के साथ Google के क़दम पूरे करें। ऐप पासवर्ड तभी दिखते हैं जब यह चालू हो। पहले से चालू है? आगे बढ़ें।",
  emGuideGmail3Title: "App passwords खोलें और नाम Sahkarmi रखें",
  emGuideGmail3Text:
    "ऊपर का बटन दबाएँ (या Google खाते के पेज में ऊपर खोज बॉक्स में “App passwords” लिखें)। नाम Sahkarmi लिखकर Create दबाएँ।",
  emGuideGmail4Title: "16 अक्षर कॉपी करें",
  emGuideGmail4Text:
    "Google पासवर्ड एक ही बार दिखाता है, चार-चार अक्षरों के चार हिस्सों में। अभी कॉपी कर लें; बीच की जगह मायने नहीं रखती।",
  emGuideGmail5Title: "Sahkarmi में चिपकाएँ और Connect दबाएँ",
  emGuideGmail5Text:
    "यहाँ वापस आएँ, नीचे App password बॉक्स में 16 अक्षर चिपकाएँ और Connect दबाएँ। Sahkarmi साइन इन करके आपको स्वागत मेल भेजेगा।",
  emGuideYahoo1Title: "Account security खोलें",
  emGuideYahoo1Text:
    "login.yahoo.com पर जाएँ, Account info खोलें, फिर Account security। two-step verification बंद हो तो चालू करें।",
  emGuideYahoo2Title: "Sahkarmi नाम का ऐप पासवर्ड बनाएँ",
  emGuideYahoo2Text:
    "“Generate and manage app passwords” दबाएँ, Sahkarmi लिखें और Generate password दबाएँ।",
  emGuideYahoo3Title: "पासवर्ड कॉपी करें",
  emGuideYahoo3Text: "Yahoo इसे एक ही बार दिखाता है। अभी कॉपी कर लें।",
  emGuideYahoo4Title: "Sahkarmi में चिपकाएँ और Connect दबाएँ",
  emGuideYahoo4Text: "नीचे App password बॉक्स में चिपकाएँ और Connect दबाएँ।",
  emGuideOther1Title: "अपनी मेल कंपनी की सुरक्षा सेटिंग खोलें",
  emGuideOther1Text:
    "कंपनी की वेबसाइट पर साइन इन करें, खाते या सुरक्षा का पेज खोलें और two-step verification बंद हो तो चालू करें।",
  emGuideOther2Title: "Sahkarmi नाम का ऐप पासवर्ड बनाएँ",
  emGuideOther2Text:
    "“App passwords” ढूँढें (कभी “Passwords for apps” या “Third-party app access”)। Sahkarmi के लिए एक बनाएँ और कॉपी करें।",
  emGuideOther3Title: "Sahkarmi में चिपकाएँ और Connect दबाएँ",
  emGuideOther3Text:
    "नीचे App password बॉक्स में चिपकाएँ और Connect दबाएँ। अगर कंपनी ऐप पासवर्ड नहीं देती, तो वह अभी यहाँ नहीं चल सकती।",
  emGuideDone:
    "अटक गए? ऊपर का बटन दबाएँ: वह सही पेज खोलता है। ऐप पासवर्ड सिर्फ़ Sahkarmi के लिए है; आपका मेल पासवर्ड आपका ही रहता है।",
};
