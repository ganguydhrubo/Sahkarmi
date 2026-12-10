/** Team memory (the Memory view): workspace scope, search, editing and paging. */
export const memoryEn = {
  memoryScopeNote:
    "Only this workspace's coworkers see these notes. Up to three that match your message are added to it automatically (Settings > Features).",
  memoryEdit: "Edit",
  memoryEditTitle: "Edit memory",
  memoryLoadMore: "Show more",
  memoryShowing: "Showing {shown} of {total}",
  memoryNoMatch: "No memory matches that search.",
  memoryByCoworker: "Saved by {name}",
  memorySaveFailed: "Could not save: {error}",
  memoryDeleteFailed: "Could not delete: {error}",
};

export type MemoryDictionary = Record<keyof typeof memoryEn, string>;
