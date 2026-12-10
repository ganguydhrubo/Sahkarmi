import type { TurnErrorReason } from "../../shared/turn-failure";

/**
 * The plain line the chat shows above an AI's own error: what went wrong and one next step.
 * One key per reason in shared/turn-failure.ts (TURN_ERROR_REASONS).
 */
export const failureEn = {
  failWhyFreeLimit:
    "The free AI's limit is used up for now. Next step: try again in a while, or connect another AI under Settings → AI and models.",
  failWhyUsageLimit:
    "This AI's usage limit is reached. Next step: wait for it to reset, or switch this coworker to another AI.",
  failWhySignIn:
    "The AI did not accept the sign-in or the key. Next step: sign in again or check the key under Settings → AI and models.",
  failWhyNetwork:
    "The connection to the AI dropped. Next step: check your internet, then send the message again.",
  failWhyAiSilent:
    "The AI did not start answering. Next step: send the message again; if it happens again, switch this coworker to another model.",
  failWhyModelGone:
    "The chosen model is no longer available. Next step: pick another model for this coworker.",
  failWhyChatTooLong:
    "This chat has become too long for the AI. Next step: start a new chat with this coworker.",
  failWhyToolServer:
    'A tool server could not start. Next step: fix it with "Test server" in Settings → MCP Servers.',
  failWhyAiError:
    "The AI stopped with an error. Next step: send the message again. The AI's own words are below.",
};

export type FailureDictionary = Record<keyof typeof failureEn, string>;

export const failureHi: FailureDictionary = {
  failWhyFreeLimit:
    "मुफ़्त AI की सीमा अभी खत्म हो गई है। अगला कदम: थोड़ी देर बाद फिर कोशिश करें, या Settings → AI and models में कोई दूसरा AI जोड़ें।",
  failWhyUsageLimit:
    "इस AI की इस्तेमाल सीमा पूरी हो गई है। अगला कदम: सीमा फिर से शुरू होने तक रुकें, या इस साथी को दूसरे AI पर बदलें।",
  failWhySignIn:
    "AI ने साइन-इन या की स्वीकार नहीं की। अगला कदम: Settings → AI and models में फिर से साइन इन करें या की जाँचें।",
  failWhyNetwork: "AI से कनेक्शन टूट गया। अगला कदम: अपना इंटरनेट जाँचें, फिर संदेश दोबारा भेजें।",
  failWhyAiSilent:
    "AI ने जवाब देना शुरू नहीं किया। अगला कदम: संदेश दोबारा भेजें; फिर से ऐसा हो तो इस साथी को दूसरे मॉडल पर बदलें।",
  failWhyModelGone: "चुना हुआ मॉडल अब उपलब्ध नहीं है। अगला कदम: इस साथी के लिए कोई दूसरा मॉडल चुनें।",
  failWhyChatTooLong: "यह चैट AI के लिए बहुत लंबी हो गई है। अगला कदम: इस साथी के साथ नई चैट शुरू करें।",
  failWhyToolServer:
    'एक टूल सर्वर शुरू नहीं हो सका। अगला कदम: Settings → MCP Servers में "Test server" से इसे ठीक करें।',
  failWhyAiError: "AI एक गड़बड़ी के साथ रुक गया। अगला कदम: संदेश दोबारा भेजें। AI के अपने शब्द नीचे हैं।",
};

export const failureBn: FailureDictionary = {
  failWhyFreeLimit:
    "ফ্রি AI-এর সীমা এখনকার মতো শেষ। পরের ধাপ: একটু পরে আবার চেষ্টা করুন, অথবা Settings → AI and models-এ অন্য একটি AI যোগ করুন।",
  failWhyUsageLimit:
    "এই AI-এর ব্যবহারের সীমা পূর্ণ হয়ে গেছে। পরের ধাপ: সীমা আবার চালু হওয়া পর্যন্ত অপেক্ষা করুন, অথবা এই সহকর্মীকে অন্য AI-তে বদলে দিন।",
  failWhySignIn:
    "AI সাইন-ইন বা কী গ্রহণ করেনি। পরের ধাপ: Settings → AI and models-এ আবার সাইন ইন করুন বা কী-টি দেখে নিন।",
  failWhyNetwork: "AI-এর সঙ্গে সংযোগ কেটে গেছে। পরের ধাপ: ইন্টারনেট দেখে নিন, তারপর মেসেজটি আবার পাঠান।",
  failWhyAiSilent:
    "AI উত্তর দেওয়া শুরু করেনি। পরের ধাপ: মেসেজটি আবার পাঠান; আবার এমন হলে এই সহকর্মীকে অন্য মডেলে বদলে দিন।",
  failWhyModelGone:
    "বেছে নেওয়া মডেলটি আর পাওয়া যাচ্ছে না। পরের ধাপ: এই সহকর্মীর জন্য অন্য একটি মডেল বেছে নিন।",
  failWhyChatTooLong: "এই চ্যাট AI-এর জন্য খুব লম্বা হয়ে গেছে। পরের ধাপ: এই সহকর্মীর সঙ্গে নতুন চ্যাট শুরু করুন।",
  failWhyToolServer:
    'একটি টুল সার্ভার চালু হতে পারেনি। পরের ধাপ: Settings → MCP Servers-এ "Test server" দিয়ে এটি ঠিক করুন।',
  failWhyAiError: "AI একটি ত্রুটি নিয়ে থেমে গেছে। পরের ধাপ: মেসেজটি আবার পাঠান। AI-এর নিজের কথা নিচে আছে।",
};

/** Which line each failure reason shows (shared/turn-failure.ts TURN_ERROR_REASONS). */
export const FAIL_WHY_KEYS = {
  "free-limit": "failWhyFreeLimit",
  "usage-limit": "failWhyUsageLimit",
  "sign-in": "failWhySignIn",
  network: "failWhyNetwork",
  "ai-silent": "failWhyAiSilent",
  "model-gone": "failWhyModelGone",
  "chat-too-long": "failWhyChatTooLong",
  "tool-server": "failWhyToolServer",
  "ai-error": "failWhyAiError",
} as const satisfies Record<TurnErrorReason, keyof typeof failureEn>;
