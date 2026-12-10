/** A web page asking the owner for the microphone, camera, screen or notifications. */
export const browserPermissionEn = {
  bpLabel: "A page is asking for permission",
  bpWants: "{site} wants to use your",
  bpFromCoworker: "Asked while {name} was working on this page.",
  bpMicrophone: "Microphone",
  bpCamera: "Camera",
  bpScreen: "Screen",
  bpNotifications: "Notifications",
  bpHint: "Calls and meetings need this. Nothing is used until you say yes.",
  bpAllowOnce: "Allow this time",
  bpAllowAlways: "Always allow on this site",
  bpBlock: "Block",
};

export type BrowserPermissionDictionary = Record<keyof typeof browserPermissionEn, string>;

export const browserPermissionHi: BrowserPermissionDictionary = {
  bpLabel: "एक पेज अनुमति माँग रहा है",
  bpWants: "{site} आपका यह इस्तेमाल करना चाहता है:",
  bpFromCoworker: "{name} इस पेज पर काम कर रहा था, तभी पूछा गया।",
  bpMicrophone: "माइक्रोफ़ोन",
  bpCamera: "कैमरा",
  bpScreen: "स्क्रीन",
  bpNotifications: "सूचनाएँ",
  bpHint: "कॉल और मीटिंग के लिए यह ज़रूरी है। आपके हाँ कहने तक कुछ इस्तेमाल नहीं होगा।",
  bpAllowOnce: "इस बार अनुमति दें",
  bpAllowAlways: "इस साइट पर हमेशा अनुमति दें",
  bpBlock: "रोकें",
};

export const browserPermissionBn: BrowserPermissionDictionary = {
  bpLabel: "একটি পেজ অনুমতি চাইছে",
  bpWants: "{site} আপনার এগুলো ব্যবহার করতে চায়:",
  bpFromCoworker: "{name} এই পেজে কাজ করার সময় চাওয়া হয়েছে।",
  bpMicrophone: "মাইক্রোফোন",
  bpCamera: "ক্যামেরা",
  bpScreen: "স্ক্রিন",
  bpNotifications: "নোটিফিকেশন",
  bpHint: "কল আর মিটিংয়ের জন্য এটা লাগে। আপনি হ্যাঁ না বলা পর্যন্ত কিছুই ব্যবহার হবে না।",
  bpAllowOnce: "এবার অনুমতি দিন",
  bpAllowAlways: "এই সাইটে সবসময় অনুমতি দিন",
  bpBlock: "আটকান",
};
