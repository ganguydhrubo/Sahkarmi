/** devicesHi: the Hindi text for i18n-devices.ts, loaded only with Hindi. */
import type { DevicesDictionary } from "./i18n-devices";

export const devicesHi: DevicesDictionary = {
  setDevices: "डिवाइस",
  setDescDevices: "इस PC में क्या लगा है, उसके ड्राइवर, और क्या काम नहीं कर रहा।",
  devIntro:
    "इस PC में लगी हर चीज़: प्रिंटर, कैमरा, USB ड्राइव, Bluetooth, साउंड, स्क्रीन और नेटवर्क। जो डिवाइस काम नहीं कर रहे, वे सबसे ऊपर दिखते हैं, साथ में क्या करना है।",
  devSafe:
    "सिर्फ़ पढ़ता है। Sahkarmi कभी ड्राइवर या फ़र्मवेयर इंस्टॉल नहीं करता और एडमिन नहीं माँगता। आप किसी डिवाइस के बारे में पूछें तो सहकर्मी यह सूची पढ़ सकते हैं।",
  devUnsupported: "डिवाइस अभी Windows पर चलता है।",
  devCheck: "अभी जाँचें",
  devChecking: "जाँच हो रही है… (कुछ सेकंड)",
  devCheckedAt: "जाँचा गया {when}",
  devNever: "अभी जाँचा नहीं गया।",
  devProblemsTitle: "काम नहीं कर रहे",
  devNoProblems: "हर डिवाइस काम कर रहा है।",
  devMainTitle: "डिवाइस",
  devShowAll: "Windows के सिस्टम डिवाइस भी दिखाएँ",
  devSearch: "डिवाइस खोजें",
  devHistoryTitle: "लगाए और निकाले गए",
  devHistoryEmpty:
    "अभी कुछ नहीं। Sahkarmi बीच-बीच में जाँचता है और लगाए, निकाले या बंद पड़े डिवाइस यहाँ लिखता है।",
  devDriver: "ड्राइवर {version}",
  devSigned: "{signer} द्वारा साइन किया",
  devUnsigned: "ड्राइवर साइन नहीं है",
  devNoDriverInfo: "ड्राइवर की जानकारी नहीं",
  devProbNoDriver: "ड्राइवर नहीं है।",
  devProbDisabled: "बंद किया हुआ है।",
  devProbRestart: "रीस्टार्ट चाहिए।",
  devProbBlocked: "Windows ने ड्राइवर रोका है।",
  devProbNotWorking: "काम नहीं कर रहा।",
  devFixNoDriver:
    "Windows Update → Advanced options → Optional updates खोलें, या बनाने वाली कंपनी की वेबसाइट से ड्राइवर लें।",
  devFixDisabled: "Device Manager खोलें, उस पर राइट-क्लिक करें और Enable device चुनें।",
  devFixRestart: "PC रीस्टार्ट करें।",
  devFixBlocked:
    "सुरक्षा के लिए Windows ने इसका ड्राइवर रोका है। बनाने वाली कंपनी की वेबसाइट से नया ड्राइवर लें।",
  devFixNotWorking: "इसे निकालकर फिर लगाएँ। फिर भी न चले तो PC रीस्टार्ट करें और Windows Update देखें।",
  devEvConnected: "लगाया गया",
  devEvRemoved: "निकाला गया",
  devEvProblem: "काम करना बंद",
  devEvFixed: "फिर से काम कर रहा",
};
