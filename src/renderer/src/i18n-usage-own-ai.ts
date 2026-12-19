/** Model usage page: one row per own AI, and what "nothing reported" means. */
export const usageOwnAiEn = {
  usageOwnAiHeading: "Your own AIs",
  usageOwnAiHint:
    "Counted from the token numbers the AI reports after each task. Cost is not shown: each service bills you directly.",
  usageOwnAiTasks: "{count} tasks",
  usageOwnAiTasksOne: "1 task",
  usageOwnAiRemoved: "An AI you removed",
  usageOwnAiNone: "No task has used one of your own AIs in the last 30 days.",
  usageQuietHint:
    "These AIs have not sent Sahkarmi any usage numbers. Some never do, so nothing is guessed.",
};

export type UsageOwnAiDictionary = Record<keyof typeof usageOwnAiEn, string>;
