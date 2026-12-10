/** Routines: event triggers ("When a file is added to a folder"). */
export const backgroundEn = {
  routineOnFolder: "When a file is added",
  routineFolderLabel: "Folder to watch",
  routineFolderChoose: "Choose folder…",
  routineFolderNone: "No folder chosen yet",
  routineFolderHelp:
    "Runs when a new file appears in this folder or a subfolder, once it has finished copying. Temporary and partly downloaded files are ignored. Works while Sahkarmi is open (or in the tray).",
  routineFolderRequired: "Choose a folder to watch.",
  routineFolderStarts: "When a file is added to {folder}",
  routineTriggerFolder: "New file",
};

export type BackgroundDictionary = Record<keyof typeof backgroundEn, string>;
