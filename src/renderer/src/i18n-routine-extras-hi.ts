/** routineExtrasHi: the Hindi text for i18n-routine-extras.ts, loaded only with Hindi. */
import type { RoutineExtrasDictionary } from "./i18n-routine-extras";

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
