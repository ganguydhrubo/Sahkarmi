/** Settings › Permissions: which engine moves the mouse when a coworker controls this PC. */
export const handsOnEn = {
  // Sahkarmi Hands-on Live: talk with a coworker while it sees your screen.
  navAllFeatures: "All features",
  menuStyleLabel: "Menu",
  menuStyleHint:
    "Simple: Home, Coworkers, Work, Automate, and All features. Full: every place in the menu.",
  menuSimple: "Simple",
  menuFull: "Full",
  welcomeTrySample: "Try it on a sample file",
  firstSamplePrompt: "Look at this sales sheet and tell me in three short lines what stands out.",
  firstNextTitle: "That is your first result. Now try it with your own file.",
  firstNextAttach: "Choose a file",
  firstSampleFailed: "Could not open the sample file. Try again.",
  homeSampleTitle: "Try your first job on a sample",
  homeSampleLine:
    "Three months of tea and coffee sales. {name} reads them and tells you what stands out.",
  homeSampleRun: "Run sample",
  homeSampleRunning: "Opening sample…",
  alwaysAllow: "Always allow",
  alwaysAllowHint:
    "You allowed this three times. Always allow this coworker to do this kind of step? Remove it any time in Settings › Permissions.",
  engineInterruptedMore: "and {count} more interrupted task(s)",
  engineDismissAll: "Dismiss all",
  lvLive: "Live",
  lvTitle: "Sahkarmi Hands-on Live",
  topWhere: "Where you are",
  topHandsOn: "Hands-on",
  topNotices: "Notifications",
  topNoticesWaiting: "Notifications: {count} waiting for you",
};

export type HandsOnDictionary = Record<keyof typeof handsOnEn, string>;
