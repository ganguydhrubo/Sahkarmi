/** Model usage page: one row per own AI, and what "nothing reported" means. */
export const usageOwnAiEn = {
  usageOwnAiHeading: "Your own AIs",
  usageOwnAiHint:
    "Counted from the token numbers the AI tool reports after each task with that AI. Cost is not shown: each company bills you directly.",
  usageOwnAiTasks: "{count} tasks",
  usageOwnAiRemoved: "An AI you removed",
  usageOwnAiNone: "No task has used one of your own AIs in the last 30 days.",
  usageQuietHint:
    "These AIs have not sent Sahkarmi any usage numbers. Some never do, so nothing is guessed.",
};

export type UsageOwnAiDictionary = Record<keyof typeof usageOwnAiEn, string>;
