/** File cards under a chat message: preview, open, and show the file where it is saved. */
export const attachmentsEn = {
  attachmentPreview: "Preview {name}",
  attachmentOpen: "Open",
  /** macOS: the file manager is called Finder. */
  attachmentShowInFinder: "Show in Finder",
  /** Windows and Linux: opens the folder in the system file manager. */
  attachmentShowInFolder: "Show in folder",
};

export type AttachmentsDictionary = Record<keyof typeof attachmentsEn, string>;
