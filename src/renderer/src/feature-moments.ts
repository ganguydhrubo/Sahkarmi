import type { OfferId } from "./next-steps";

/**
 * C0 and A19 point 7: every feature of 0.43 with the moment it is offered, where its one line
 * and its button come from. `offer` is a line of the quiet next-step offer (one at a time, "Not
 * now" remembered); `in` is the file that shows its own line at that moment.
 */
export interface FeatureMoment {
  feature: string;
  moment: string;
  offer?: OfferId;
  in?: string;
}

export const FEATURE_MOMENTS: readonly FeatureMoment[] = [
  { feature: "Open Dive", moment: "Six long typed requests, never opened", offer: "dive-voice" },
  {
    feature: "Board",
    moment: "Three results wait and the Board is not open",
    offer: "board-results",
  },
  {
    feature: "Schedules",
    moment: "The same request three times in a week",
    offer: "schedule-repeat",
  },
  { feature: "Workflows", moment: "Two team runs in a week", offer: "workflow-team" },
  { feature: "Office", moment: "Three coworkers work at once", offer: "office-busy" },
  { feature: "Shared files", moment: "The same file attached again", offer: "library-file" },
  { feature: "Phone", moment: "A long task ran while the owner was away", offer: "phone-away" },
  { feature: "Skills", moment: "The same long instruction again", offer: "skill-repeat" },
  { feature: "Automatic rules", moment: "Three refusals in a week", offer: "rule-guard" },
  { feature: "Compress chat", moment: "A chat of 150 messages", offer: "chat-long" },
  { feature: "Team AI sheet", moment: "The AI changed twice in a week", offer: "team-ai" },
  { feature: "Money leaks", moment: "Three bills or lists attached", offer: "money-leaks" },
  { feature: "Mailbox", moment: "Three requests about mail in a week", offer: "mail-connect" },
  { feature: "Goals", moment: "A very long request", offer: "goal-big" },
  { feature: "Dashboards", moment: "Two tables attached", offer: "dashboard" },
  { feature: "Check-ins", moment: "Ten tasks finished", offer: "checkin" },
  { feature: "Sharing", moment: "Twenty-five tasks finished", offer: "share-coworker" },
  { feature: "Value page", moment: "Forty tasks finished", offer: "value-page" },
  { feature: "Performance", moment: "Thirty tasks, three coworkers", offer: "performance" },
  { feature: "Ready jobs", moment: "Home of a new person", in: "components/ReadyJobs.tsx" },
  {
    feature: "Team in 60 seconds",
    moment: "Home of a new person",
    in: "components/TeamFromLine.tsx",
  },
  { feature: "Helpers", moment: "A coworker splits its work", in: "components/HelperLines.tsx" },
  { feature: "Undo", moment: "A finished task changed files", in: "components/TaskChanges.tsx" },
  { feature: "Proof of work", moment: "A task is finished", in: "components/TaskProof.tsx" },
  { feature: "Checked results", moment: "A result was checked", in: "components/ReviewPoints.tsx" },
  {
    feature: "App suggestions",
    moment: "A message names a missing app",
    in: "components/SuggestionChip.tsx",
  },
  {
    feature: "What work needs",
    moment: "A step needs a missing app",
    in: "components/WorkNeeds.tsx",
  },
  { feature: "Who fits", moment: "A task is given to someone", in: "components/WhoFits.tsx" },
  {
    feature: "Another AI when slow",
    moment: "An AI takes 20 seconds to start",
    in: "components/AiStartLine.tsx",
  },
  {
    feature: "Faster Open Dive helper",
    moment: "First work on this PC by voice",
    in: "components/DiveHelperOffer.tsx",
  },
  {
    feature: "Learn a file",
    moment: "A file with many facts was read",
    in: "components/LearnCard.tsx",
  },
  {
    feature: "Learned this week",
    moment: "Home, when something was learned",
    in: "components/LearnedWeek.tsx",
  },
  { feature: "Memory", moment: "Many old memories", in: "components/MemoryLine.tsx" },
  {
    feature: "Sales chances and warnings",
    moment: "Home, when the records show one",
    in: "components/MoneyOnHome.tsx",
  },
  { feature: "Interrupted work", moment: "After a restart", in: "components/RecoveryLine.tsx" },
  { feature: "Morning list", moment: "Home before noon", in: "components/MorningThree.tsx" },
  { feature: "Your year", moment: "15 December to 31 January", in: "components/YourYear.tsx" },
  { feature: "Cost by kind of task", moment: "The usage page", in: "components/AiCostByTask.tsx" },
];
