/** connectorsBn: the Bengali text for i18n-connectors.ts, loaded only with Bengali. */
import type { ConnectorsDictionary } from "./i18n-connectors";

export const connectorsBn: ConnectorsDictionary = {
  mcpcTitle: "তৈরি কানেক্টর",
  mcpcIntro:
    "বিনামূল্যে, যাচাই করা কানেক্টর। যোগ করুন না চাপা পর্যন্ত কিছুই ডাউনলোড বা চালু হয় না, আর প্রতিটি বন্ধ অবস্থায় সেভ হয়: তালিকায় সার্ভার পরীক্ষা চাপুন, তারপর চালু করুন।",
  mcpcAdd: "যোগ করুন",
  mcpcAddOff: "যোগ করুন (বন্ধ থাকবে)",
  mcpcAddNote:
    "বন্ধ অবস্থায় সেভ হয়। প্রথম পরীক্ষা নির্দিষ্ট সংস্করণটি একবার ডাউনলোড করে; তারপর কোনো সহকর্মী ব্যবহার করলেই শুধু চলে।",
  mcpcAddedNotice:
    '"{name}" বন্ধ অবস্থায় যোগ হয়েছে। নিচে সার্ভার পরীক্ষা চাপুন, তারপর বেছে নেওয়া সহকর্মীদের জন্য চালু করুন।',
  mcpcAlreadyAdded: '"{name}" নামে যোগ করা আছে।',
  mcpcHosted: "অনলাইন",
  mcpcVersion: "সংস্করণ {version}",
  mcpcRuntimeNode: "এই পিসিতে চলে (Node.js)",
  mcpcRuntimePython: "এই পিসিতে চলে (uv)",
  mcpcRuntimeRemote: "অনলাইন, কিছু ইনস্টল করতে হবে না",
  mcpcRuntimeProgram: "আপনার ডাউনলোড করা প্রোগ্রাম চালায়",
  mcpcNeedsKeys: "আপনার লাগবে: {keys}।",
  mcpcNeedsNode: "Node.js {min} বা নতুন লাগবে।",
  mcpcNeedsNodeFound: "Node.js {min} বা নতুন লাগবে; এই পিসিতে আছে {found}।",
  mcpcNeedsUv: "uv লাগবে, Python কানেক্টর চালানোর বিনামূল্যের টুল।",
  mcpcNeedsGit: "Git for Windows লাগবে।",
  mcpcNeedsChrome: "Google Chrome লাগবে।",
  mcpcInstallHint: "সহকর্মী এটি আপনার জন্য ইনস্টল করে না: ইনস্টল করুন, তারপর আবার পরীক্ষা চাপুন।",
  mcpcGetIt: "কোথায় পাবেন",
  mcpcSetup: "সেটআপ পেজ খুলুন",
  mcpcNeedsGit_mac: "Git লাগবে।",
};
