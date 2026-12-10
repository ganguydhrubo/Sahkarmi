/** safetyBn: the Bengali text for i18n-safety.ts, loaded only with Bengali. */
import type { SafetyDictionary } from "./i18n-safety";

export const safetyBn: SafetyDictionary = {
  provenanceLabel: "এই অনুরোধ কোথা থেকে এসেছে:",
  provenanceOwner: "আপনি বলেছেন",
  provenanceRemote: "আপনি ফোন থেকে বলেছেন",
  provenanceRoutine: "একটি রুটিন",
  provenanceSchedule: "একটি সময়সূচি",
  provenanceTeamRun: "একটি টিম রান",
  provenanceCoworker: "অন্য একজন সহকর্মী",
  provenanceCoworkerNamed: "অন্য একজন সহকর্মী ({name})",
  provenanceSystem: "সহকর্মী অ্যাপ নিজে",
  provenanceWeb: "সে যে ওয়েব পেজ পড়েছে ({name})",
  provenanceApp: "যুক্ত অ্যাপ বা টুলের উত্তর ({name})",
  provenanceFile: "তার ফোল্ডারের বাইরের একটি ফাইল ({name})",
  budgetTitle: "কাজের সীমা",
  budgetIntro:
    "দিনে নির্দিষ্ট সংখ্যক উত্তরের পরে কোনো সহকর্মীকে, বা নির্দিষ্ট ধাপের পরে টিম রানকে থামান। খালি মানে কোনো সীমা নেই। সহকর্মী পরের উত্তরের আগে থামে, মাঝখানে কখনো নয়।",
  budgetCoworkerLabel: "দিনে উত্তর",
  budgetTeamRunLabel: "প্রতি টিম রানে ধাপ",
  budgetUsedToday: "আজ {used}",
  budgetNoLimit: "কোনো সীমা নেই",
  budgetOff: "Features-এ কাজের সীমা বন্ধ আছে, তাই এই সীমাগুলো প্রযোজ্য নয়।",
  budgetSaved: "সংরক্ষিত",
};
