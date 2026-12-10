/** Model usage page: one row per own AI, and what "nothing reported" means. */
export const usageOwnAiEn = {
  usageOwnAiHeading: "Your own AIs",
  usageOwnAiHint:
    "Counted from the token numbers OpenCode reports after each task with that AI. Cost is not shown: each company bills you directly.",
  usageOwnAiTasks: "{count} tasks",
  usageOwnAiRemoved: "An AI you removed",
  usageOwnAiNone: "No task has used one of your own AIs in the last 30 days.",
  usageQuietHint:
    "These AIs have not sent Sahkarmi any usage numbers. Some never do, so nothing is guessed.",
};

export type UsageOwnAiDictionary = Record<keyof typeof usageOwnAiEn, string>;

export const usageOwnAiHi: UsageOwnAiDictionary = {
  usageOwnAiHeading: "आपके अपने AI",
  usageOwnAiHint:
    "हर काम के बाद OpenCode जो टोकन संख्या बताता है, उसी से गिना गया। खर्च नहीं दिखाया जाता: हर कंपनी आपसे सीधे पैसे लेती है।",
  usageOwnAiTasks: "{count} काम",
  usageOwnAiRemoved: "हटाया गया AI",
  usageOwnAiNone: "पिछले 30 दिनों में किसी काम ने आपका अपना AI इस्तेमाल नहीं किया।",
  usageQuietHint:
    "इन AI ने Sahkarmi को इस्तेमाल की कोई संख्या नहीं भेजी। कुछ कभी नहीं भेजते, इसलिए कुछ भी अंदाज़े से नहीं लिखा जाता।",
};

export const usageOwnAiBn: UsageOwnAiDictionary = {
  usageOwnAiHeading: "আপনার নিজের AI",
  usageOwnAiHint:
    "প্রতিটা কাজের পরে OpenCode যে টোকেন-সংখ্যা জানায়, তা থেকে গোনা। খরচ দেখানো হয় না: প্রতিটা কোম্পানি সরাসরি আপনার কাছ থেকে টাকা নেয়।",
  usageOwnAiTasks: "{count}টা কাজ",
  usageOwnAiRemoved: "মুছে ফেলা একটা AI",
  usageOwnAiNone: "গত ৩০ দিনে কোনো কাজে আপনার নিজের AI ব্যবহার হয়নি।",
  usageQuietHint:
    "এই AI-গুলো Sahkarmi-কে ব্যবহারের কোনো সংখ্যা পাঠায়নি। কিছু AI কখনোই পাঠায় না, তাই আন্দাজে কিছু লেখা হয় না।",
};
