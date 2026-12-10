/** Approval provenance and work limits (Phase 1 safety). */
export const safetyEn = {
  provenanceLabel: "Where this request came from:",
  provenanceOwner: "You asked",
  provenanceRemote: "You asked, from your phone",
  provenanceRoutine: "A routine",
  provenanceSchedule: "A schedule",
  provenanceTeamRun: "A team run",
  provenanceCoworker: "Another coworker",
  provenanceCoworkerNamed: "Another coworker ({name})",
  provenanceSystem: "Sahkarmi itself",
  provenanceWeb: "A web page it read ({name})",
  provenanceApp: "A reply from a connected app or tool ({name})",
  provenanceFile: "A file from outside its folders ({name})",
  budgetTitle: "Work limits",
  budgetIntro:
    "Stop a coworker after a number of replies a day, or a team run after a number of steps. Empty means no limit. The coworker pauses before its next reply, never in the middle of one.",
  budgetCoworkerLabel: "Replies a day",
  budgetTeamRunLabel: "Steps per team run",
  budgetUsedToday: "{used} today",
  budgetNoLimit: "No limit",
  budgetOff: "Work limits are switched off in Features, so these limits are not applied.",
  budgetSaved: "Saved",
};

export type SafetyDictionary = typeof safetyEn;
