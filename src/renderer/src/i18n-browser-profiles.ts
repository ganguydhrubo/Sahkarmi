/** Settings > Browser profiles: separate website sign-ins per client or business. */
export const browserProfilesEn = {
  setBrowserProfiles: "Browser profiles",
  setDescBrowserProfiles: "Separate website logins for each client or business.",
  bpIntro:
    "Every coworker has a browser of its own. Make a profile for a client or business and add the coworkers who work for that client: they share that profile's website logins, and other clients' logins never mix in.",
  bpHowTo:
    "Sign in once in the browser of any coworker in the profile; the others are signed in too.",
  bpAdd: "New profile",
  bpName: "Profile name",
  bpNamePlaceholder: "For example: Sharma Traders",
  bpColour: "Colour",
  bpSave: "Save",
  bpCancel: "Cancel",
  bpRename: "Rename",
  bpDelete: "Delete",
  bpDeleteConfirm:
    "Delete this profile and its website logins? Its coworkers go back to their own browsers.",
  bpEmpty: "No profiles yet. Each coworker uses its own browser.",
  bpCoworkers: "Which browser each coworker uses",
  bpOwn: "Its own browser",
  bpMembers: "{count} coworkers",
  bpMembersOne: "1 coworker",
  bpChanged: "Pages not in use switch now; a page in use switches when it is next opened.",
};

export type BrowserProfilesDictionary = Record<keyof typeof browserProfilesEn, string>;
