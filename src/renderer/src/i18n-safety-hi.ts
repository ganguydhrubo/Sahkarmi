/** safetyHi: the Hindi text for i18n-safety.ts, loaded only with Hindi. */
import type { SafetyDictionary } from "./i18n-safety";

export const safetyHi: SafetyDictionary = {
  provenanceLabel: "यह अनुरोध कहाँ से आया:",
  provenanceOwner: "आपने कहा",
  provenanceRemote: "आपने अपने फ़ोन से कहा",
  provenanceRoutine: "एक रूटीन",
  provenanceSchedule: "एक शेड्यूल",
  provenanceTeamRun: "एक टीम रन",
  provenanceCoworker: "दूसरा सहकर्मी",
  provenanceCoworkerNamed: "दूसरा सहकर्मी ({name})",
  provenanceSystem: "खुद सहकर्मी ऐप",
  provenanceWeb: "उसने जो वेब पेज पढ़ा ({name})",
  provenanceApp: "जुड़े हुए ऐप या टूल का जवाब ({name})",
  provenanceFile: "उसके फ़ोल्डरों के बाहर की फ़ाइल ({name})",
  budgetTitle: "काम की सीमा",
  budgetIntro:
    "किसी सहकर्मी को दिन में तय जवाबों के बाद, या टीम रन को तय चरणों के बाद रोकें। खाली का मतलब कोई सीमा नहीं। सहकर्मी अगले जवाब से पहले रुकता है, बीच में कभी नहीं।",
  budgetCoworkerLabel: "दिन में जवाब",
  budgetTeamRunLabel: "हर टीम रन में चरण",
  budgetUsedToday: "आज {used}",
  budgetNoLimit: "कोई सीमा नहीं",
  budgetOff: "Features में काम की सीमा बंद है, इसलिए ये सीमाएँ लागू नहीं होतीं।",
  budgetSaved: "सहेजा गया",
};
