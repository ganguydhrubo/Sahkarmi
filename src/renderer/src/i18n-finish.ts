/** Lines added while finishing 0.41: the shared-login question, sidebar tips, model notes. */
export const finishEn = {
  sharedLoginQuestion:
    "{name} is already signed in to {site} with this account. Put both in one browser profile so they share it?",
  sharedLoginYes: "Yes, share one profile",
  sharedLoginNo: "No, sign in separately",
  sharedLoginDone:
    '{a} and {b} now share the browser profile "{profile}", from the next time their browser opens.',
  sharedLoginProfileName: "{site} (shared)",
  modelNotListed: "not listed now",
};

export type FinishDictionary = Record<keyof typeof finishEn, string>;
