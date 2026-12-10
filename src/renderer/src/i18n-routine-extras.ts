/** Routines: start from another app (webhook), and earlier versions to restore. */
export const routineExtrasEn = {
  routineOnWebhook: "When another app calls it",
  routineWebhookStarts: "When another app calls its address",
  routineTriggerWebhook: "Another app",
  routineWebhookHelp:
    "Another program on this computer (a script, Tally export, n8n, AutoHotkey…) starts the routine by sending a POST to a private address. What it sends becomes the first step's input. Only this computer can reach the address (127.0.0.1), and it needs its secret key. Works while Sahkarmi is open (or in the tray).",
  routineWebhookTitle: "Address for other apps",
  routineWebhookSaveFirst: "Save the routine and switch it on to get its address.",
  routineWebhookOff: "Switch the routine on to use its address.",
  routineWebhookCopy: "Copy address",
  routineWebhookCopied: "Copied",
  routineWebhookNewKey: "New key",
  routineWebhookNewKeyConfirm:
    "Make a new key? The old address stops working, so update the apps that use it.",
  routineWebhookExample: "Example (PowerShell):",
  routineWebhookPrivate:
    "Keep this address private: anyone with it on this computer can start the routine.",
  routineVersions: "Earlier versions",
  routineVersionsHide: "Hide earlier versions",
  routineVersionsNone:
    "No earlier versions yet. Each time you save a change, the version before it is kept here (the last 10).",
  routineVersionSteps: "{count} steps",
  routineVersionRestore: "Restore",
  routineVersionRestoreConfirm:
    "Put this earlier version back? The routine as it is now is kept as a version too.",
  routineVersionRestored: "Earlier version restored.",
};

export type RoutineExtrasDictionary = Record<keyof typeof routineExtrasEn, string>;
