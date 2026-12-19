/** Settings > Storage, and the chat's "Load earlier" button. */
export const storageEn = {
  loadEarlier: "Show {count} earlier messages",
  setStorage: "Storage",
  storageIntro:
    "How much space Sahkarmi uses on this computer, and what can be removed safely. Your chats, coworkers and documents are never removed here.",
  storageRefresh: "Measure again",
  storageMeasuring: "Measuring…",
  storageTotal: "Total: {size}",
  storageAtLeast: "at least {size}",
  storageBrowser: "Coworker browsers",
  storageBrowserHint: "Sign-ins and page data of each coworker's browser.",
  storageRuntimes: "AI tools",
  storageRuntimesHint:
    "Copies of Claude Code, Codex, OpenCode and Google's agent that Sahkarmi downloaded.",
  storageAccounts: "Google accounts",
  storageAccountsHint: "Sign-in folders of the extra Google accounts used for Gemini.",
  storageAttachments: "Files sent in chats",
  storageAttachmentsHint: "Files you and your coworkers attached to messages.",
  storageKnowledge: "Knowledge bases",
  storageKnowledgeHint:
    "Search indexes of your documents. The documents themselves stay where they are.",
  storageLogs: "Logs",
  storageLogsHint: "The app's own log files, used to find problems.",
  storageMailboxArchive: "Old messages",
  storageMailboxArchiveHint: "Messages older than 30 days, kept so old chats stay readable.",
  storageCleanBrowser: "Delete old coworker data",
  storageCleanRuntimes: "Remove old versions",
  storageCleanAccounts: "Delete old account data",
  storageCleanLogs: "Remove old logs",
  storageCleanAttachments: "Remove files older than",
  storageDays: "days",
  storageConfirmBrowser:
    "Remove the browser data of coworkers you deleted? Your current coworkers keep their sign-ins.",
  storageConfirmRuntimes:
    "Remove AI tool versions Sahkarmi no longer uses? The version in use, and the last working one, stay.",
  storageConfirmAccounts:
    "Remove the folders of Google accounts you removed? Accounts still listed keep their sign-in.",
  storageConfirmLogs: "Remove the older log files? The current log stays.",
  storageConfirmAttachments:
    "Remove files sent in chats more than {days} days ago? The messages stay, but those files can no longer be opened. This cannot be undone.",
  storageCleaned: "Freed {size} ({count} items).",
  storageCleanedOne: "Freed {size} (1 item).",
  storageNothing: "Nothing to remove.",
  storageSkipped: "{count} items are still in use and will be removed at the next start.",
};

export type StorageDictionary = Record<keyof typeof storageEn, string>;
