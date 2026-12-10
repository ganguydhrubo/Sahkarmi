/** devicesBn: the Bengali text for i18n-devices.ts, loaded only with Bengali. */
import type { DevicesDictionary } from "./i18n-devices";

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
