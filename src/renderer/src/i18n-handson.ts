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
  lvLive: "Live",
  lvTitle: "Sahkarmi Hands-on Live",
};

export type HandsOnDictionary = Record<keyof typeof handsOnEn, string>;
