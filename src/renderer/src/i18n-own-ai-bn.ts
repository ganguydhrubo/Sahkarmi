/** ownAiBn: the Bengali text for i18n-own-ai.ts, loaded only with Bengali. */
import type { OwnAiDictionary } from "./i18n-own-ai";

export const ownAiBn: OwnAiDictionary = {
  setOwnAi: "আপনার নিজের AI",
  setDescOwnAi: "এই PC-তে চলা মডেল (Ollama, LM Studio) বা নিজের key দিয়ে যেকোনো সার্ভিস।",
  ownAiIntro:
    "সহকর্মীরা এই PC-তে চলা মডেল, বা নিজের key দিয়ে যেকোনো OpenAI-compatible সার্ভিস (OpenRouter, Groq, DeepSeek, Together, আপনার কোম্পানির সার্ভার) ব্যবহার করতে পারে। এটা Sahkarmi-র ভেতরের OpenCode দিয়ে চলে, একই টুল, অনুমোদন আর অনুমতি নিয়ে।",
  ownAiHowTo:
    "ব্যবহার করতে: কোনো সহকর্মীর সেটিংস খুলুন, AI-তে OpenCode বাছুন, তারপর এর মধ্যে থেকে একটা মডেল বাছুন।",
  ownAiDetect: "এই PC-তে AI খুঁজুন",
  ownAiDetecting: "খুঁজছি…",
  ownAiFoundNone: "এখন এই PC-তে Ollama বা LM Studio চলছে না।",
  ownAiFound: "{name} এখানে {count}টা মডেল নিয়ে চলছে।",
  ownAiAddFound: "যোগ করুন",
  ownAiAdd: "নিজের AI যোগ করুন",
  ownAiOpen: "লোকাল মডেল বা নিজের key যোগ করুন",
  ownAiEditTitle: "এই AI বদলান",
  ownAiKind: "ধরন",
  ownAiKindOllama: "Ollama",
  ownAiKindLmStudio: "LM Studio",
  ownAiKindOther: "AI কোম্পানি (OpenAI, Claude, Gemini, DeepSeek…)",
  ownAiName: "নাম (না দিলেও চলে)",
  ownAiAddress: "ঠিকানা",
  ownAiKey: "API key",
  ownAiKeyLocal: "এই PC-র মডেলের জন্য লাগে না",
  ownAiKeyKeep: "সেভ করা key রাখতে খালি রাখুন",
  ownAiKeyClear: "সেভ করা key মুছুন",
  ownAiModels: "মডেলের নাম (প্রতি লাইনে একটা)",
  ownAiFindModels: "মডেল খুঁজুন",
  ownAiFindingModels: "জিজ্ঞেস করছি…",
  ownAiModelsFound: "{count}টা মডেল পাওয়া গেছে।",
  ownAiSave: "সেভ করুন",
  ownAiCancel: "বাতিল",
  ownAiEdit: "বদলান",
  ownAiDelete: "মুছুন",
  ownAiDeleteConfirm: "এই AI সরাবেন? এর মডেলে থাকা সহকর্মীরা OpenCode-এর ডিফল্ট মডেলে ফিরে যাবে।",
  ownAiEmpty: "এখনো কিছু যোগ করা হয়নি।",
  ownAiKeySaved: "key সেভ করা",
  ownAiModelCount: "{count}টা মডেল",
  ownAiModelCountOne: "১টি মডেল",
  ownAiPrivacy:
    "Key Windows-এর নিজের এনক্রিপশনে তালা দেওয়া থাকে আর শুধু OpenCode-কে দেওয়া হয়। Key শুধু এই PC-র সার্ভিসে বা https:// সার্ভিসে পাঠানো হয়।",
  ownAiQuickTitle: "Key পেস্ট করুন। বাকিটা Sahkarmi করবে।",
  ownAiQuickWhy:
    "Groq, OpenAI, Claude, Gemini, DeepSeek, OpenRouter আর অন্যরা: key দেখেই কোম্পানি বোঝা যায়। Sahkarmi মডেল খোঁজে, সেরাটা বাছে, পরীক্ষা করে আর সেভ করে।",
  ownAiQuickPlaceholder: "আপনার API key পেস্ট করুন",
  ownAiQuickConnect: "যুক্ত করুন",
  ownAiQuickWorking: "সেরা মডেল খোঁজা হচ্ছে…",
  ownAiQuickDone:
    "{name}-এর সঙ্গে যুক্ত হয়েছে। বাছাই করা মডেল: {model}। OpenCode-এ থাকা সহকর্মীরা এখন এটা ব্যবহার করতে পারবে।",
  ownAiQuickUnknown: "এই key-র ধরন দেখে কোম্পানি বোঝা যাচ্ছে না। নিচে কোম্পানি বেছে নিন বা ঠিকানা লিখুন।",
  ownAiQuickNoModel: "কোম্পানি এই key-র জন্য কোনো মডেল দেখায়নি।",
};
