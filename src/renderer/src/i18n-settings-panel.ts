/**
 * The coworker settings panel (Conversation.tsx) and the setup review screen (InitialSetup.tsx).
 * English ships at start-up; the 16 other languages are in i18n-settings-panel-world.ts.
 */
export const settingsPanelEn = {
  spResize: "Resize right panel",
  spEditLook: "Change the coworker's look",
  spRoleHint: "What this coworker does",
  spAbout: "Description",
  spAboutHint: "What this coworker is for",
  spAiHint: "Choose the AI for this coworker",
  spNotifyHint: "Tell me when this coworker finishes or needs me",
  isEyebrow: "Sahkarmi setup",
  isTitle: "AI and permissions",
  isIntro: "Choose the AI for new coworkers.",
  isDefaultAi: "Default AI",
  isDefaultAiHint: "Used for new coworkers. You can change it for each coworker later.",
  isSaveChanges: "Save changes",
  isMacTitle: "Mac permissions",
  isMacHint: "Optional. Coworkers need both to control this Mac.",
  isScreenHint: "Lets coworkers see what is on your screen.",
  isAccessHint: "Lets coworkers control apps on this Mac.",
  isRestricted: "Restricted",
  isAllow: "Allow",
  isReadFailed: "Could not reach the Mac permissions.",
};

export type SettingsPanelDictionary = Record<keyof typeof settingsPanelEn, string>;
