/** Ctrl+K "Do or find anything": command labels and the groups they are shown under. */
export const commandsEn = {
  cmdPaletteTitle: "Do or find anything",
  cmdPaletteHint: "Type what you want to do or find",
  cmdHeading: "Do",
  cmdSearchButton: "Search and commands (Ctrl+K)",
  cmdGroupGoTo: "Go to",
  cmdGroupCoworker: "Coworker",
  cmdGroupChat: "Chat",
  cmdGroupApp: "App",
  cmdMute: "Mute {name}",
  cmdUnmute: "Unmute {name}",
  cmdMarkUnread: "Mark {name} as unread",
  cmdEditCoworker: "Edit {name}",
  cmdCoworkerSettings: "Coworker settings",
  cmdExportChat: "Export this chat",
  cmdToggleSidebar: "Hide or show the sidebar",
  cmdFinishSoundOn: "Turn on the finish sound",
  cmdFinishSoundOff: "Turn off the finish sound",
  cmdKeepAwakeOff: "Let this PC sleep",
  cmdLanguage: "Language: {name}",
  cmdRefreshModels: "Refresh AI models",
  pillNewModels: "{count} new AI models",
  pillToolUpdate: "AI tool update",
  pillOpenUpdates: "{status}. Open Updates",
};

export type CommandsDictionary = Record<keyof typeof commandsEn, string>;
