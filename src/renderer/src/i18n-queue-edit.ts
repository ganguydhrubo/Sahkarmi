/** Waiting messages: change the words, or move them up and down, before they start. */
export const queueEditEn = {
  queueEdit: "Edit",
  queueEditHint: "Change the words before this message starts",
  queueEditTitle: "Change this waiting message",
  queueEditSave: "Save",
  queueEditKeep: "Keep as it was",
  queueMoveUp: "Move up",
  queueMoveDown: "Move down",
};

export type QueueEditDictionary = Record<keyof typeof queueEditEn, string>;
