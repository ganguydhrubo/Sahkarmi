/** Routines: start from another app (webhook), and earlier versions to restore. */
export const routineExtrasEn = {
  routineOnWebhook: "When another app calls it",
  routineWebhookStarts: "When another app calls its address",
  routineTriggerWebhook: "Another app",
  routineWebhookHelp:
    "Another program on this computer (a script, Tally export, n8n, AutoHotkey…) starts the routine by sending a POST to a private address. What it sends becomes the first step's input. Only this computer can reach the address (127.0.0.1), and it needs its secret key. Works while Sahkarmi is open (or in the tray).",
  routineWebhookTitle: "Address for other apps",
  routineWebhookSaveFirst: "Save the routine and switch it on to get its address.",
  routineWebhookOff: "Switch the routine on to use its address.",
  routineWebhookCopy: "Copy address",
  routineWebhookCopied: "Copied",
  routineWebhookNewKey: "New key",
  routineWebhookNewKeyConfirm:
    "Make a new key? The old address stops working, so update the apps that use it.",
  routineWebhookExample: "Example (PowerShell):",
  routineWebhookPrivate:
    "Keep this address private: anyone with it on this computer can start the routine.",
  routineVersions: "Earlier versions",
  routineVersionsHide: "Hide earlier versions",
  routineVersionsNone:
    "No earlier versions yet. Each time you save a change, the version before it is kept here (the last 10).",
  routineVersionSteps: "{count} steps",
  routineVersionRestore: "Restore",
  routineVersionRestoreConfirm:
    "Put this earlier version back? The routine as it is now is kept as a version too.",
  routineVersionRestored: "Earlier version restored.",
};

type RoutineExtrasDictionary = Record<keyof typeof routineExtrasEn, string>;

export const routineExtrasHi: RoutineExtrasDictionary = {
  routineOnWebhook: "जब कोई दूसरा ऐप बुलाए",
  routineWebhookStarts: "जब कोई दूसरा ऐप इसका पता बुलाए",
  routineTriggerWebhook: "दूसरा ऐप",
  routineWebhookHelp:
    "इस कंप्यूटर का कोई दूसरा प्रोग्राम (स्क्रिप्ट, Tally एक्सपोर्ट, n8n, AutoHotkey…) एक निजी पते पर POST भेजकर रूटीन शुरू करता है। जो वह भेजता है, वह पहले चरण का इनपुट बनता है। यह पता सिर्फ़ इसी कंप्यूटर से (127.0.0.1) और गुप्त कुंजी के साथ खुलता है। Sahkarmi खुला (या ट्रे में) रहने पर चलता है।",
  routineWebhookTitle: "दूसरे ऐप के लिए पता",
  routineWebhookSaveFirst: "पता पाने के लिए रूटीन सहेजें और चालू करें।",
  routineWebhookOff: "पता इस्तेमाल करने के लिए रूटीन चालू करें।",
  routineWebhookCopy: "पता कॉपी करें",
  routineWebhookCopied: "कॉपी हो गया",
  routineWebhookNewKey: "नई कुंजी",
  routineWebhookNewKeyConfirm:
    "नई कुंजी बनाएँ? पुराना पता काम करना बंद कर देगा, इसलिए उसे इस्तेमाल करने वाले ऐप बदलें।",
  routineWebhookExample: "उदाहरण (PowerShell):",
  routineWebhookPrivate: "यह पता निजी रखें: इस कंप्यूटर पर जिसके पास यह है, वह रूटीन शुरू कर सकता है।",
  routineVersions: "पिछले संस्करण",
  routineVersionsHide: "पिछले संस्करण छिपाएँ",
  routineVersionsNone:
    "अभी कोई पिछला संस्करण नहीं। हर बार बदलाव सहेजने पर उससे पहले वाला संस्करण यहाँ रखा जाता है (आख़िरी 10)।",
  routineVersionSteps: "{count} चरण",
  routineVersionRestore: "वापस लाएँ",
  routineVersionRestoreConfirm:
    "यह पिछला संस्करण वापस लाएँ? अभी वाला रूटीन भी एक संस्करण के रूप में रखा जाएगा।",
  routineVersionRestored: "पिछला संस्करण वापस आ गया।",
};

export const routineExtrasBn: RoutineExtrasDictionary = {
  routineOnWebhook: "যখন অন্য কোনো অ্যাপ ডাকে",
  routineWebhookStarts: "যখন অন্য কোনো অ্যাপ এর ঠিকানা ডাকে",
  routineTriggerWebhook: "অন্য অ্যাপ",
  routineWebhookHelp:
    "এই কম্পিউটারের অন্য কোনো প্রোগ্রাম (স্ক্রিপ্ট, Tally এক্সপোর্ট, n8n, AutoHotkey…) একটা গোপন ঠিকানায় POST পাঠিয়ে রুটিন চালু করে। যা পাঠায় সেটা প্রথম ধাপের ইনপুট হয়। ঠিকানাটা শুধু এই কম্পিউটার থেকে (127.0.0.1) আর গোপন চাবি দিয়ে খোলে। Sahkarmi খোলা (বা ট্রে-তে) থাকলে কাজ করে।",
  routineWebhookTitle: "অন্য অ্যাপের জন্য ঠিকানা",
  routineWebhookSaveFirst: "ঠিকানা পেতে রুটিনটা সেভ করে চালু করুন।",
  routineWebhookOff: "ঠিকানা ব্যবহার করতে রুটিনটা চালু করুন।",
  routineWebhookCopy: "ঠিকানা কপি করুন",
  routineWebhookCopied: "কপি হয়েছে",
  routineWebhookNewKey: "নতুন চাবি",
  routineWebhookNewKeyConfirm:
    "নতুন চাবি বানাবেন? পুরনো ঠিকানা আর কাজ করবে না, তাই যে অ্যাপগুলো এটা ব্যবহার করে সেগুলো বদলে নিন।",
  routineWebhookExample: "উদাহরণ (PowerShell):",
  routineWebhookPrivate: "ঠিকানাটা গোপন রাখুন: এই কম্পিউটারে যার কাছে এটা আছে সে রুটিন চালু করতে পারে।",
  routineVersions: "আগের সংস্করণ",
  routineVersionsHide: "আগের সংস্করণ লুকান",
  routineVersionsNone:
    "এখনও কোনো আগের সংস্করণ নেই। প্রতিবার বদল সেভ করলে তার আগেরটা এখানে রাখা হয় (শেষ 10টা)।",
  routineVersionSteps: "{count}টা ধাপ",
  routineVersionRestore: "ফিরিয়ে আনুন",
  routineVersionRestoreConfirm:
    "এই আগের সংস্করণ ফিরিয়ে আনবেন? এখনকার রুটিনটাও একটা সংস্করণ হিসেবে রাখা থাকবে।",
  routineVersionRestored: "আগের সংস্করণ ফিরে এসেছে।",
};
