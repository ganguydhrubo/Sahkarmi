/** Why a message is waiting, and the note when a backup AI answers for a coworker. */
export const resilienceEn = {
  waitPaused: "Waiting because this list is paused. Press Resume to carry on.",
  waitBusy: "Waiting for the task now running to finish. Then the next one starts by itself.",
  waitSlot:
    "Waiting to start: it begins as soon as the AI is ready and a working slot is free (other coworkers may be busy, or memory is short).",
  backupToastOpen: "Open chat",
  backupToastClose: "Close",
};

type ResilienceDictionary = Record<keyof typeof resilienceEn, string>;

export const resilienceHi: ResilienceDictionary = {
  waitPaused: "यह सूची रुकी हुई है, इसलिए इंतज़ार है। आगे बढ़ाने के लिए Resume दबाएँ।",
  waitBusy: "अभी चल रहा काम पूरा होने का इंतज़ार है। उसके बाद अगला अपने आप शुरू होगा।",
  waitSlot:
    "शुरू होने का इंतज़ार: AI तैयार होते ही और काम की जगह खाली होते ही यह शुरू होगा (दूसरे सहकर्मी व्यस्त हो सकते हैं, या मेमोरी कम है)।",
  backupToastOpen: "चैट खोलें",
  backupToastClose: "बंद करें",
};

export const resilienceBn: ResilienceDictionary = {
  waitPaused: "এই লিস্ট থামানো আছে, তাই অপেক্ষা করছে। চালু করতে Resume চাপুন।",
  waitBusy: "এখন চলা কাজটা শেষ হওয়ার অপেক্ষা। তারপর পরেরটা নিজে থেকে শুরু হবে।",
  waitSlot:
    "শুরুর অপেক্ষা: AI তৈরি হলে আর কাজের জায়গা খালি হলেই শুরু হবে (অন্য সহকর্মীরা ব্যস্ত থাকতে পারে, বা মেমরি কম)।",
  backupToastOpen: "চ্যাট খুলুন",
  backupToastClose: "বন্ধ করুন",
};
