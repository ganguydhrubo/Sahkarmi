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
    "अपना ही मेलबॉक्स इस्तेमाल करें, कोई भी कंपनी। Sahkarmi ऐप पासवर्ड से साइन इन करता है और सिर्फ़ अपने मेल पर आपके जवाब पढ़ता है। मेल आने में कुछ सेकंड से एक मिनट लग सकता है।",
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
  emailSafety:
    "सिर्फ़ आपके अपने पते से Sahkarmi के मेल पर आए जवाब पढ़े जाते हैं; दूसरे मेल कभी नहीं खोले जाते। मंज़ूरी के लिए मेल का 6 अंकों का कोड चाहिए। भुगतान और दूसरों को संदेश सिर्फ़ कंप्यूटर पर मंज़ूर हो सकते हैं। ऐप पासवर्ड इसी कंप्यूटर पर ताले में रहता है।",
  emailOutlookNote:
    "Outlook, Hotmail और Microsoft 365 अब इसके लिए ऐप पासवर्ड नहीं मानते। उन्हें Microsoft साइन-इन चाहिए जो Sahkarmi में अभी नहीं है। Gmail, Yahoo, Zoho या कोई दूसरा मेलबॉक्स इस्तेमाल करें।",
};
