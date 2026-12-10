/** Who may use each API, app, skill and MCP server, and the Settings > Assignments overview. */
export const assignEn = {
  accessEngines: "Every coworker on an AI engine",
  accessEngine: "All {name} coworkers",
  assignButton: "Assign",
  assignTitle: "Who can use {name}",
  assignEveryoneNote: "Everyone can use it now. Untick to choose who may.",
  assignNobodyNote: "Nobody can use it until you choose who may.",
  assignSave: "Save",
  assignSaved: "Saved. Coworkers get the change at their next message.",
  assignCancel: "Cancel",
  assignSummaryEveryone: "Everyone",
  assignSummaryNobody: "Nobody yet",
  assignSummaryCeo: "CEOs",
  assignSummaryWorkspace: "{name} workspace",
  assignmentsTitle: "Assignments",
  assignmentsIntro:
    "Every API, connected app, skill and MCP server in one place: whether it is connected, who you gave it to, and whether coworkers can use it right now.",
  assignmentsEmpty:
    "Nothing connected yet. Add APIs and apps in Marketplace, skills and MCP servers here in Settings.",
  assignmentsKindApi: "Web APIs",
  assignmentsKindApp: "Connected apps",
  assignmentsKindSkill: "Skills",
  assignmentsKindMcp: "MCP servers",
  assignmentsConnected: "Connected",
  assignmentsNotConnected: "Not connected",
  assignmentsAvailable: "Ready to use",
  assignmentsUnavailable: "Not usable now",
  assignmentsAssignedTo: "Assigned to: {who}",
  assignmentsRefresh: "Refresh",
};

export type AssignDictionary = typeof assignEn;
