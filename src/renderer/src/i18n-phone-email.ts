/** Settings > Phone: Telegram, email (the owner's own mailbox), or the same Wi-Fi / Tailscale. */
export const phoneEmailEn = {
  setPhone: "Phone",
  setDescPhone: "Results and approvals on your phone: Telegram, email, or the same Wi-Fi.",
  phoneIntro: "Get results, the morning brief and approvals away from your desk. Pick one way:",
  phoneTelegram: "Telegram",
  phoneEmail: "Email",
  phoneWifi: "Same Wi-Fi or Tailscale",
  emailIntro:
    "Use your own mailbox, any provider. Sahkarmi signs in with an app password and reads only your replies to its own mails. Mail can take a few seconds to a minute.",
  emailProvider: "Mail provider",
  emailProviderOther: "Other (type the servers)",
  emailAddress: "Your email address",
  emailPassword: "App password",
  emailAppPasswordHow: "Make an app password here (2-step sign-in must be on):",
  emailImap: "Incoming server (IMAP)",
  emailSmtp: "Outgoing server (SMTP)",
  emailPort: "Port",
  emailConnect: "Connect",
  emailConnecting: "Connecting…",
  emailRemove: "Disconnect email",
  emailRemoveConfirm: "Disconnect email? The saved app password is deleted from this computer.",
  emailConnected:
    "Connected as {address}. A welcome mail was sent: reply to it with a task for your coworker.",
  emailNotConnected: "Not connected right now. Sahkarmi keeps trying.",
  emailCoworker: "Coworker who answers your mail",
  emailCoworkerAuto: "The CEO, or the first coworker",
  emailSafety:
    "Only replies from your own address to Sahkarmi's mails are read; other mail is never opened. Approvals need the 6-digit code from the mail. Payments and messages to other people can only be approved on your computer. The app password stays locked on this computer.",
  emailOutlookNote:
    "Outlook, Hotmail and Microsoft 365 no longer allow app passwords for this. They need a Microsoft sign-in that Sahkarmi does not have yet. Please use Gmail, Yahoo, Zoho or another mailbox.",
};

export type PhoneEmailDictionary = Record<keyof typeof phoneEmailEn, string>;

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

export const phoneEmailBn: PhoneEmailDictionary = {
  setPhone: "ফোন",
  setDescPhone: "ফল আর অনুমোদন ফোনে: Telegram, ইমেল বা একই Wi-Fi।",
  phoneIntro: "ডেস্কে না থেকেও ফল, সকালের রিপোর্ট আর অনুমোদন পান। একটা উপায় বেছে নিন:",
  phoneTelegram: "Telegram",
  phoneEmail: "ইমেল",
  phoneWifi: "একই Wi-Fi বা Tailscale",
  emailIntro:
    "নিজের মেলবক্সই ব্যবহার করুন, যেকোনো কোম্পানির। Sahkarmi অ্যাপ পাসওয়ার্ড দিয়ে সাইন ইন করে আর শুধু নিজের মেলে আপনার উত্তরগুলোই পড়ে। মেল আসতে কয়েক সেকেন্ড থেকে এক মিনিট লাগতে পারে।",
  emailProvider: "মেল কোম্পানি",
  emailProviderOther: "অন্য (সার্ভার লিখুন)",
  emailAddress: "আপনার ইমেল ঠিকানা",
  emailPassword: "অ্যাপ পাসওয়ার্ড",
  emailAppPasswordHow: "অ্যাপ পাসওয়ার্ড এখানে বানান (২-ধাপ সাইন-ইন চালু থাকতে হবে):",
  emailImap: "আসা মেলের সার্ভার (IMAP)",
  emailSmtp: "যাওয়া মেলের সার্ভার (SMTP)",
  emailPort: "পোর্ট",
  emailConnect: "যুক্ত করুন",
  emailConnecting: "যুক্ত করছি…",
  emailRemove: "ইমেল সরান",
  emailRemoveConfirm: "ইমেল সরাবেন? সেভ করা অ্যাপ পাসওয়ার্ড এই কম্পিউটার থেকে মুছে যাবে।",
  emailConnected:
    "{address} দিয়ে যুক্ত হয়েছে। একটা স্বাগত মেল পাঠানো হয়েছে: সহকর্মীর জন্য কাজ লিখে তার উত্তর দিন।",
  emailNotConnected: "এখন যুক্ত নেই। Sahkarmi চেষ্টা চালিয়ে যাচ্ছে।",
  emailCoworker: "আপনার মেলের উত্তর দেবে যে সহকর্মী",
  emailCoworkerAuto: "CEO, বা প্রথম সহকর্মী",
  emailSafety:
    "শুধু আপনার নিজের ঠিকানা থেকে Sahkarmi-র মেলের উত্তরই পড়া হয়; অন্য মেল কখনো খোলা হয় না। অনুমোদনের জন্য মেলের ৬ অঙ্কের কোড লাগে। টাকা পাঠানো আর অন্যকে মেসেজ শুধু কম্পিউটারেই অনুমোদন করা যায়। অ্যাপ পাসওয়ার্ড এই কম্পিউটারেই তালাবন্ধ থাকে।",
  emailOutlookNote:
    "Outlook, Hotmail আর Microsoft 365 এখন এর জন্য অ্যাপ পাসওয়ার্ড মানে না। ওদের Microsoft সাইন-ইন লাগে, যা Sahkarmi-তে এখনো নেই। Gmail, Yahoo, Zoho বা অন্য কোনো মেলবক্স ব্যবহার করুন।",
};
