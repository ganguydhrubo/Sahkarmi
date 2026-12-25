/** failureBn: the Bengali text for i18n-failure.ts, loaded only with Bengali. */
import type { FailureDictionary } from "./i18n-failure";

export const failureBn: FailureDictionary = {
  failWhyFreeLimit:
    "ফ্রি AI-এর সীমা এখনকার মতো শেষ। পরের ধাপ: একটু পরে আবার চেষ্টা করুন, অথবা Settings → AI and models-এ অন্য একটি AI যোগ করুন।",
  failWhyUsageLimit:
    "এই AI-এর ব্যবহারের সীমা পূর্ণ হয়ে গেছে। পরের ধাপ: সীমা আবার চালু হওয়া পর্যন্ত অপেক্ষা করুন, অথবা এই সহকর্মীকে অন্য AI-তে বদলে দিন।",
  failWhySignIn:
    "AI সাইন-ইন বা কী গ্রহণ করেনি। পরের ধাপ: Settings → AI and models-এ আবার সাইন ইন করুন বা কী-টি দেখে নিন।",
  failWhyNetwork: "AI-এর সঙ্গে সংযোগ কেটে গেছে। পরের ধাপ: ইন্টারনেট দেখে নিন, তারপর মেসেজটি আবার পাঠান।",
  failWhyAiSilent: "AI উত্তর দেওয়া শুরু করেনি।",
  failWhyAiRefused: "AI এই কাজটি করতে রাজি হয়নি। পরের ধাপ: কথাটা অন্যভাবে লিখুন, অথবা অন্য মডেল বাছুন।",
  fixOtherModel: "অন্য মডেল বাছুন",
  aiStillStarting: "{provider} এখনও চালু হচ্ছে। প্রথম উত্তর আসতে এক-দুই মিনিট লাগতে পারে।",
  failWhyModelGone:
    "বেছে নেওয়া মডেলটি আর পাওয়া যাচ্ছে না। পরের ধাপ: এই সহকর্মীর জন্য অন্য একটি মডেল বেছে নিন।",
  failWhyChatTooLong: "এই চ্যাট AI-এর জন্য খুব লম্বা হয়ে গেছে। পরের ধাপ: এই সহকর্মীর সঙ্গে নতুন চ্যাট শুরু করুন।",
  failWhyPlanTooSmall:
    "এই AI প্ল্যান একজন সহকর্মীর কাজের জন্য খুব ছোট: এক মিনিটে একটা কাজের যত শব্দ লাগে, তত দেয় না। পরের ধাপ: Settings → AI and models-এ অন্য মডেল বা বড় প্ল্যান বেছে নিন।",
  failWhyToolServer:
    'একটি টুল সার্ভার চালু হতে পারেনি। পরের ধাপ: Settings → MCP Servers-এ "Test server" দিয়ে এটি ঠিক করুন।',
  workStopped: "কাজটা শেষ হওয়ার আগেই থেমে গেছে। আবার চালু করলে যেখানে থেমেছিল, সেখান থেকেই চলবে।",
  goOnFromThere:
    "যেখানে থেমেছিলেন, সেখান থেকে কাজটা চালিয়ে যান। আগে দেখে নিন কী কী হয়ে গেছে, সেগুলো আবার করবেন না।",
  failWhyAiError: "AI একটি ত্রুটি নিয়ে থেমে গেছে। পরের ধাপ: মেসেজটি আবার পাঠান। AI-এর নিজের কথা নিচে আছে।",
};
