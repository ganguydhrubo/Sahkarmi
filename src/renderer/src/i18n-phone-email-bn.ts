/** phoneEmailBn: the Bengali text for i18n-phone-email.ts, loaded only with Bengali. */
import type { PhoneEmailDictionary } from "./i18n-phone-email";

export const phoneEmailBn: PhoneEmailDictionary = {
  setPhone: "ফোন",
  setDescPhone: "ফল আর অনুমোদন ফোনে: Telegram, ইমেল বা একই Wi-Fi।",
  phoneIntro: "ডেস্কে না থেকেও ফল, সকালের রিপোর্ট আর অনুমোদন পান। একটা উপায় বেছে নিন:",
  phoneTelegram: "Telegram",
  phoneEmail: "ইমেল",
  phoneWifi: "একই Wi-Fi বা Tailscale",
  emailIntro:
    "নিজের মেলবক্সই ব্যবহার করুন, যেকোনো কোম্পানির। Sahkarmi অ্যাপ পাসওয়ার্ড দিয়ে সাইন ইন করে। মেল আসতে কয়েক সেকেন্ড থেকে এক মিনিট লাগতে পারে।",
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
  emailReaders: "এই মেলবক্স কে ব্যবহার করতে পারে",
  emailReadersNone: "কেউ না",
  emailReadersAll: "সব সহকর্মী",
  emailReadersNote:
    "তারা মেল খুঁজতে, পড়তে, গুছাতে আর খসড়া লিখতে পারে। কিছু পাঠানোর আগে আপনি পুরো মেলটা দেখে হ্যাঁ বলেন।",
  emailSafety:
    "শুধু আপনার নিজের ঠিকানা থেকে Sahkarmi-র মেলের উত্তরই পড়া হয়; অন্য মেল খোলা হয় শুধু আপনি উপরে অনুমতি দিলে, বা আপনার কোনো ওয়ার্কফ্লো ইমেল থেকে শুরু হলে। অনুমোদনের জন্য মেলের ৬ অঙ্কের কোড লাগে। টাকা পাঠানো আর অন্যকে মেসেজ শুধু কম্পিউটারেই অনুমোদন করা যায়। অ্যাপ পাসওয়ার্ড এই কম্পিউটারেই তালাবন্ধ থাকে।",
  emailOutlookNote:
    "Outlook, Hotmail আর Microsoft 365 এখন এর জন্য অ্যাপ পাসওয়ার্ড মানে না। ওদের Microsoft সাইন-ইন লাগে, যা Sahkarmi-তে এখনো নেই। Gmail, Yahoo, Zoho বা অন্য কোনো মেলবক্স ব্যবহার করুন।",
  emGuideShow: "অ্যাপ পাসওয়ার্ড কীভাবে পাবেন, ধাপে ধাপে দেখান ({count} ধাপ, প্রায় ২ মিনিট)",
  emGuideWhy:
    "অ্যাপ পাসওয়ার্ড হলো ১৬ অক্ষরের আলাদা একটা পাসওয়ার্ড, যা আপনার মেল কোম্পানি শুধু Sahkarmi-র জন্য বানায়। আপনার আসল পাসওয়ার্ড এখানে কখনও লেখা হয় না, আর অ্যাপ পাসওয়ার্ড যখন খুশি মুছে ফেলা যায়।",
  emGuideOpen: "{name}-এর অ্যাপ-পাসওয়ার্ড পাতা খুলুন",
  emGuideGmail1Title: "আপনার Google অ্যাকাউন্ট খুলুন, তারপর Security",
  emGuideGmail1Text:
    "myaccount.google.com-এ যান, বাঁ দিকে Security বেছে নিন আর “How you sign in to Google” খুঁজুন।",
  emGuideGmail2Title: "2-Step Verification চালু করুন",
  emGuideGmail2Text:
    "Off লেখা থাকলে সেটা চেপে ফোন দিয়ে Google-এর ধাপগুলো শেষ করুন। এটা চালু থাকলে তবেই অ্যাপ পাসওয়ার্ড দেখা যায়। আগে থেকেই চালু? এগিয়ে যান।",
  emGuideGmail3Title: "App passwords খুলে নাম দিন Sahkarmi",
  emGuideGmail3Text:
    "ওপরের বোতাম চাপুন (বা Google অ্যাকাউন্ট পাতার ওপরের খোঁজার ঘরে “App passwords” লিখুন)। নাম Sahkarmi লিখে Create চাপুন।",
  emGuideGmail4Title: "১৬টা অক্ষর কপি করুন",
  emGuideGmail4Text:
    "Google পাসওয়ার্ডটা একবারই দেখায়, চার অক্ষরের চারটে ভাগে। এখনই কপি করুন; মাঝের ফাঁকা জায়গা ধরা হয় না।",
  emGuideGmail5Title: "Sahkarmi-তে পেস্ট করে Connect চাপুন",
  emGuideGmail5Text:
    "এখানে ফিরে এসে নিচের App password ঘরে ১৬টা অক্ষর পেস্ট করুন আর Connect চাপুন। Sahkarmi সাইন ইন করে আপনাকে একটা স্বাগত মেল পাঠাবে।",
  emGuideYahoo1Title: "Account security খুলুন",
  emGuideYahoo1Text:
    "login.yahoo.com-এ যান, Account info খুলুন, তারপর Account security। two-step verification বন্ধ থাকলে চালু করুন।",
  emGuideYahoo2Title: "Sahkarmi নামে অ্যাপ পাসওয়ার্ড বানান",
  emGuideYahoo2Text:
    "“Generate and manage app passwords” চাপুন, Sahkarmi লিখুন আর Generate password চাপুন।",
  emGuideYahoo3Title: "পাসওয়ার্ডটা কপি করুন",
  emGuideYahoo3Text: "Yahoo এটা একবারই দেখায়। এখনই কপি করুন।",
  emGuideYahoo4Title: "Sahkarmi-তে পেস্ট করে Connect চাপুন",
  emGuideYahoo4Text: "নিচের App password ঘরে পেস্ট করে Connect চাপুন।",
  emGuideOther1Title: "আপনার মেল কোম্পানির নিরাপত্তা সেটিংস খুলুন",
  emGuideOther1Text:
    "কোম্পানির ওয়েবসাইটে সাইন ইন করুন, অ্যাকাউন্ট বা নিরাপত্তার পাতা খুলুন আর two-step verification বন্ধ থাকলে চালু করুন।",
  emGuideOther2Title: "Sahkarmi নামে একটা অ্যাপ পাসওয়ার্ড বানান",
  emGuideOther2Text:
    "“App passwords” খুঁজুন (কখনও “Passwords for apps” বা “Third-party app access”)। Sahkarmi-র জন্য একটা বানিয়ে কপি করুন।",
  emGuideOther3Title: "Sahkarmi-তে পেস্ট করে Connect চাপুন",
  emGuideOther3Text:
    "নিচের App password ঘরে পেস্ট করে Connect চাপুন। কোম্পানি অ্যাপ পাসওয়ার্ড না দিলে সেটা এখনও এখানে চলবে না।",
  emGuideDone:
    "আটকে গেছেন? ওপরের বোতাম চাপুন: সেটা ঠিক পাতাটাই খোলে। অ্যাপ পাসওয়ার্ড শুধু Sahkarmi-র জন্য; আপনার মেল পাসওয়ার্ড আপনারই থাকে।",
};
