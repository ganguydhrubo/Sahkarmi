/** Settings > About: the one switch for anonymous usage data, and what it means. */
export const usageEn = {
  usageDataLabel: "Send anonymous usage data",
  usageDataHelp:
    "On by default. Sahkarmi sends counts only: opens and updates, setup steps, which AI and model ran, how long tasks took, token numbers, which features and kinds of tools were used, limits reached, crashes, and the app's processor and memory use. Never your chats, prompts, file names, paths, keys, account names or email. Switch it off and nothing is sent from that moment.",
};

export type UsageDictionary = Record<keyof typeof usageEn, string>;
