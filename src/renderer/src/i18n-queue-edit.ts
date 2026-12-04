/** Waiting messages: change the words, or move them up and down, before they start. */
export const queueEditEn = {
  queueEdit: "Edit",
  queueEditHint: "Change the words before this message starts",
  queueEditTitle: "Change this waiting message",
  queueEditSave: "Save",
  queueEditKeep: "Keep as it was",
  queueMoveUp: "Move up",
  queueMoveDown: "Move down",
};

type QueueEditDictionary = Record<keyof typeof queueEditEn, string>;

export const queueEditHi: QueueEditDictionary = {
  queueEdit: "बदलें",
  queueEditHint: "यह संदेश शुरू होने से पहले इसके शब्द बदलें",
  queueEditTitle: "इंतज़ार कर रहा संदेश बदलें",
  queueEditSave: "सहेजें",
  queueEditKeep: "जैसा था वैसा रखें",
  queueMoveUp: "ऊपर करें",
  queueMoveDown: "नीचे करें",
};

export const queueEditBn: QueueEditDictionary = {
  queueEdit: "বদলান",
  queueEditHint: "এই মেসেজ শুরু হওয়ার আগে এর কথা বদলান",
  queueEditTitle: "অপেক্ষায় থাকা মেসেজ বদলান",
  queueEditSave: "সেভ করুন",
  queueEditKeep: "যেমন ছিল রাখুন",
  queueMoveUp: "উপরে নিন",
  queueMoveDown: "নিচে নিন",
};
