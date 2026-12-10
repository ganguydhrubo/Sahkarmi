/** Settings > About: the one switch for anonymous usage data, and what it means. */
export const usageEn = {
  usageDataLabel: "Send anonymous usage data",
  usageDataHelp:
    "On by default. Sahkarmi sends counts only: opens and updates, setup steps, which AI and model ran, how long tasks took, token numbers, which features and kinds of tools were used, limits reached, crashes, and the app's processor and memory use. Never your chats, prompts, file names, paths, keys, account names or email. Switch it off and nothing is sent from that moment.",
};

export type UsageDictionary = Record<keyof typeof usageEn, string>;

export const usageHi: UsageDictionary = {
  usageDataLabel: "बिना नाम का इस्तेमाल डेटा भेजें",
  usageDataHelp:
    "शुरू से चालू रहता है। Sahkarmi सिर्फ़ गिनती भेजता है: ऐप खुलना और अपडेट, सेटअप के स्टेप, कौन-सा AI और मॉडल चला, काम में कितना समय लगा, टोकन की संख्या, कौन-से फ़ीचर और किस तरह के टूल इस्तेमाल हुए, लिमिट पहुँचना, क्रैश, और ऐप का प्रोसेसर और मेमोरी इस्तेमाल। आपकी चैट, प्रॉम्प्ट, फ़ाइलों के नाम, पाथ, की, अकाउंट के नाम या ईमेल कभी नहीं। इसे बंद करते ही उसी पल से कुछ नहीं भेजा जाता।",
};

export const usageBn: UsageDictionary = {
  usageDataLabel: "নাম ছাড়া ব্যবহারের ডেটা পাঠান",
  usageDataHelp:
    "শুরু থেকেই চালু থাকে। Sahkarmi শুধু গণনা পাঠায়: অ্যাপ খোলা ও আপডেট, সেটআপের ধাপ, কোন AI ও মডেল চলেছে, কাজে কত সময় লেগেছে, টোকেনের সংখ্যা, কোন ফিচার ও কোন ধরনের টুল ব্যবহার হয়েছে, লিমিটে পৌঁছানো, ক্র্যাশ, আর অ্যাপের প্রসেসর ও মেমরি ব্যবহার। আপনার চ্যাট, প্রম্পট, ফাইলের নাম, পাথ, কী, অ্যাকাউন্টের নাম বা ইমেল কখনও নয়। বন্ধ করলে সেই মুহূর্ত থেকে আর কিছুই পাঠানো হয় না।",
};
