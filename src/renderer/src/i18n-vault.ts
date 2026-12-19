/** Saved logins (the vault): Settings section and the "Fill from vault" choice on sign-in cards. */
export const vaultEn = {
  setVault: "Saved logins",
  setDescVault: "Logins coworkers can use on sign-in pages, filled only when you click.",
  vaultIntro:
    "Save a website's login once. When a coworker reaches that site's sign-in page and asks you, the request card offers it: one click types it into the page. The coworker never sees it, and it never goes into the chat.",
  vaultPrivacy:
    "Locked with your computer's own encryption: only your account on this computer can open it. Nothing is sent anywhere.",
  vaultUnavailable: "This computer cannot lock passwords right now, so logins cannot be saved.",
  vaultAdd: "Add a login",
  vaultEditTitle: "Change this login",
  vaultAddress: "Website address",
  vaultLabel: "Name (optional)",
  vaultUsername: "Login ID or email",
  vaultPassword: "Password",
  vaultKeepPassword: "Leave empty to keep the saved password",
  vaultSave: "Save",
  vaultCancel: "Cancel",
  vaultEdit: "Change",
  vaultDelete: "Delete",
  vaultDeleteConfirm: "Delete this saved login? Coworkers will ask you to type it next time.",
  vaultImport: "Import from a CSV file",
  vaultImportHint: "Chrome, Edge, Firefox, Bitwarden and 1Password can all export logins as CSV.",
  vaultImportDone: "{added} added, {skipped} already saved or skipped.",
  vaultImportDelete: "Delete the CSV file afterwards: it holds your passwords as plain text.",
  vaultEmpty: "No saved logins yet.",
  vaultLocked: "Saved on another computer: cannot be used here",
  vaultLastUsed: "Last used {when}",
  vaultNeverUsed: "Not used yet.",
  vaultFillFrom: "From your saved logins",
  vaultFill: "Fill",
};

export type VaultDictionary = Record<keyof typeof vaultEn, string>;
