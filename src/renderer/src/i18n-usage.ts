/** Settings > About: the one switch for anonymous usage data, and what it means. */
export const usageEn = {
  usageDataLabel: "Send anonymous usage data",
  usageDataHelp:
    "Anonymous counts only: never your chats, files, names, keys or email. Off from the moment you switch it off.",
};

export type UsageDictionary = Record<keyof typeof usageEn, string>;
