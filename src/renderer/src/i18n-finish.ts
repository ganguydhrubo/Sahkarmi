/** Lines added while finishing 0.41: the shared-login question, sidebar tips, model notes. */
export const finishEn = {
  sharedLoginQuestion:
    "{name} is already signed in to {site} with this account. Put both in one browser profile so they share it?",
  sharedLoginYes: "Yes, share one profile",
  sharedLoginNo: "No, sign in separately",
  sharedLoginDone:
    '{a} and {b} now share the browser profile "{profile}", from the next time their browser opens.',
  sharedLoginProfileName: "{site} (shared)",
  modelNotListed: "Not listed now",
  railCard: "Menu",
  railByUseLabel: "Order the menu by use",
  railByUseHint: "After 14 days, the places you open most move up. Pinned places keep their spot.",
  railPinnedLabel: "Pinned places",
  railPinnedHint: "Tap a place to pin or unpin it.",
  shortcutTipsLabel: "Shortcut tips",
  shortcutTipsHint:
    "When you do the same thing with the mouse twice, a tip shows its keyboard shortcut once.",
  shortcutTip: "Tip: {keys} does this from the keyboard.",
};

export type FinishDictionary = Record<keyof typeof finishEn, string>;
