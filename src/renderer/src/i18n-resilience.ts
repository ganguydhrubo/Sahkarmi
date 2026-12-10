/** Why a message is waiting, and the note when a backup AI answers for a coworker. */
export const resilienceEn = {
  waitPaused: "Waiting because this list is paused. Press Resume to carry on.",
  waitBusy: "Waiting for the task now running to finish. Then the next one starts by itself.",
  waitSlot:
    "Waiting to start: it begins as soon as the AI is ready and a working slot is free (other coworkers may be busy, or memory is short).",
  backupToastOpen: "Open chat",
  backupToastClose: "Close",
};

export type ResilienceDictionary = Record<keyof typeof resilienceEn, string>;
