/** Settings > Devices: what is plugged in, drivers and problems, in plain words. */
export const devicesEn = {
  setDevices: "Devices",
  setDescDevices: "What is plugged into this PC, its drivers, and what is not working.",
  devIntro:
    "Everything plugged into this PC: printers, cameras, USB drives, Bluetooth, sound, screens and network. Devices that are not working come first, with what to do.",
  devSafe:
    "Read-only. Sahkarmi never installs drivers or firmware and never needs admin. Coworkers can read this list when you ask them about a device.",
  devUnsupported: "Devices works on Windows for now.",
  devCheck: "Check now",
  devChecking: "Checking… (a few seconds)",
  devCheckedAt: "Checked {when}",
  devNever: "Not checked yet.",
  devProblemsTitle: "Not working",
  devNoProblems: "Every device is working.",
  devMainTitle: "Devices",
  devShowAll: "Show Windows' system devices too",
  devSearch: "Search devices",
  devHistoryTitle: "Plugged in and removed",
  devHistoryEmpty:
    "Nothing yet. Sahkarmi checks now and then and lists devices plugged in, removed or not working.",
  devDriver: "Driver {version}",
  devSigned: "signed by {signer}",
  devUnsigned: "driver not signed",
  devNoDriverInfo: "No driver details",
  devProbNoDriver: "Driver missing.",
  devProbDisabled: "Switched off.",
  devProbRestart: "Needs a restart.",
  devProbBlocked: "Driver blocked by Windows.",
  devProbNotWorking: "Not working.",
  devFixNoDriver:
    "Open Windows Update → Advanced options → Optional updates, or get the driver from the maker's website.",
  devFixDisabled: "Open Device Manager, right-click it and choose Enable device.",
  devFixRestart: "Restart the PC.",
  devFixBlocked:
    "Windows blocked its driver for safety. Get a newer driver from the maker's website.",
  devFixNotWorking:
    "Unplug it and plug it in again. If that does not help, restart the PC and check Windows Update.",
  devEvConnected: "Plugged in",
  devEvRemoved: "Removed",
  devEvProblem: "Stopped working",
  devEvFixed: "Working again",
};

type DevicesDictionary = Record<keyof typeof devicesEn, string>;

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

export const devicesBn: DevicesDictionary = {
  setDevices: "ডিভাইস",
  setDescDevices: "এই PC-তে কী লাগানো আছে, তার ড্রাইভার, আর কী কাজ করছে না।",
  devIntro:
    "এই PC-তে লাগানো সবকিছু: প্রিন্টার, ক্যামেরা, USB ড্রাইভ, Bluetooth, সাউন্ড, স্ক্রিন আর নেটওয়ার্ক। যে ডিভাইস কাজ করছে না, সেগুলো সবার উপরে দেখায়, কী করতে হবে সহ।",
  devSafe:
    "শুধু পড়ে। Sahkarmi কখনো ড্রাইভার বা ফার্মওয়্যার ইনস্টল করে না, অ্যাডমিনও চায় না। কোনো ডিভাইস নিয়ে জিজ্ঞেস করলে সহকর্মীরা এই তালিকা পড়তে পারে।",
  devUnsupported: "ডিভাইস এখন Windows-এ চলে।",
  devCheck: "এখন দেখুন",
  devChecking: "দেখা হচ্ছে… (কয়েক সেকেন্ড)",
  devCheckedAt: "দেখা হয়েছে {when}",
  devNever: "এখনো দেখা হয়নি।",
  devProblemsTitle: "কাজ করছে না",
  devNoProblems: "সব ডিভাইস কাজ করছে।",
  devMainTitle: "ডিভাইস",
  devShowAll: "Windows-এর সিস্টেম ডিভাইসও দেখান",
  devSearch: "ডিভাইস খুঁজুন",
  devHistoryTitle: "লাগানো আর খোলা",
  devHistoryEmpty:
    "এখনো কিছু নেই। Sahkarmi মাঝে মাঝে দেখে, আর লাগানো, খোলা বা বন্ধ হয়ে যাওয়া ডিভাইস এখানে লেখে।",
  devDriver: "ড্রাইভার {version}",
  devSigned: "{signer}-এর সই করা",
  devUnsigned: "ড্রাইভারে সই নেই",
  devNoDriverInfo: "ড্রাইভারের তথ্য নেই",
  devProbNoDriver: "ড্রাইভার নেই।",
  devProbDisabled: "বন্ধ করা আছে।",
  devProbRestart: "রিস্টার্ট দরকার।",
  devProbBlocked: "Windows ড্রাইভার আটকে দিয়েছে।",
  devProbNotWorking: "কাজ করছে না।",
  devFixNoDriver:
    "Windows Update → Advanced options → Optional updates খুলুন, বা যে কোম্পানি বানিয়েছে তার ওয়েবসাইট থেকে ড্রাইভার নিন।",
  devFixDisabled: "Device Manager খুলে ওটার উপর রাইট-ক্লিক করে Enable device বাছুন।",
  devFixRestart: "PC রিস্টার্ট করুন।",
  devFixBlocked:
    "নিরাপত্তার জন্য Windows এর ড্রাইভার আটকে দিয়েছে। যে কোম্পানি বানিয়েছে তার ওয়েবসাইট থেকে নতুন ড্রাইভার নিন।",
  devFixNotWorking: "খুলে আবার লাগান। তাতেও না চললে PC রিস্টার্ট করে Windows Update দেখুন।",
  devEvConnected: "লাগানো হয়েছে",
  devEvRemoved: "খোলা হয়েছে",
  devEvProblem: "কাজ বন্ধ",
  devEvFixed: "আবার কাজ করছে",
};
