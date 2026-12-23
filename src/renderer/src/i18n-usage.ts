/** Settings > About: the one switch for anonymous usage data, and what it means. */
export const usageEn = {
  usageDataLabel: "Send anonymous usage data",
  usageDataHelp:
    "Anonymous counts only: never your chats, files, names, keys or email. It stops the moment you switch it off. If a sponsored line is shown, only that it was seen, clicked or closed is counted.",
};

export type UsageDictionary = Record<keyof typeof usageEn, string>;
