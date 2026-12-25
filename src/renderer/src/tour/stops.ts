import { openDiveOn } from "../../../shared/open-dive";
import type { CenterView } from "../components/Sidebar";
import { hubOf, tabOn } from "../hubs";
import type { MessageKey } from "../i18n";
import type { SettingsSection } from "../settings-section";
import type { TourWord } from "./tour-words";

/** The guided tour (A21): every part of the app, in the order of a working day. */
export type Chapter = "start" | "work" | "team" | "automate" | "business" | "settings";

export const CHAPTERS: Array<{ id: Chapter; label: MessageKey }> = [
  { id: "start", label: "helpGroupStart" },
  { id: "work", label: "hubWork" },
  { id: "team", label: "team" },
  { id: "automate", label: "hubAutomate" },
  { id: "business", label: "navBusiness" },
  { id: "settings", label: "settings" },
];

/** A question and its answer, or the number of a question of help-043-words.ts. */
export type StopAnswer = [question: MessageKey, answer: MessageKey] | number;
/** What is still to be done at this stop; the button leaves the tour and opens it. */
export type StopAction = "connect" | "task" | "browser" | "tools" | "routine";
type Text = { key: MessageKey } | { word: TourWord } | { fresh: number };

export interface Stop {
  id: string;
  chapter: Chapter;
  /** The screen it stands on; "chat" is the open coworker's chat, none is any screen. */
  view?: CenterView | "chat";
  section?: SettingsSection;
  /** CSS selectors of the part to light, the best first. */
  targets: string[];
  /** The first selector is there only when there is something to show. */
  needsData?: boolean;
  /** Of several such parts, the last one: a chat grows downward. */
  newest?: boolean;
  title: Text;
  body: Text;
  more?: StopAnswer[];
  action?: StopAction;
}

const key = (name: MessageKey): Text => ({ key: name });
const word = (name: TourWord): Text => ({ word: name });
/** A Settings place: its own name and line, its own panel head. */
const setting = (
  section: SettingsSection,
  title: MessageKey,
  body: MessageKey,
  more: StopAnswer[] = [],
  action?: StopAction,
): Stop => ({
  id: `set-${section}`,
  chapter: "settings",
  view: "settings",
  section,
  targets: [`#settings-${section} .settings-panel-header`, `#settings-tab-${section}`],
  title: key(title),
  body: key(body),
  more,
  action,
});

export const STOPS: Stop[] = [
  {
    id: "menu",
    chapter: "start",
    targets: [".simple-rail-places", ".app-rail-links"],
    title: word("menu"),
    body: word("menuBody"),
    more: [["helpQPlaces", "helpAPlaces"]],
  },
  {
    id: "workspace",
    chapter: "start",
    targets: [".workspace-button", ".simple-rail-places", ".app-rail-links"],
    title: key("workspaceTeam"),
    body: key("workspaceCeoHint"),
    more: [
      ["helpQCeo", "helpTipCeo"],
      ["helpQDeleteWorkspace", "helpTipDeleteWorkspace"],
    ],
  },
  {
    id: "home",
    chapter: "start",
    view: "home",
    targets: [".home-ask-bar", ".home-ask", ".home-header"],
    title: key("navHome"),
    body: key("helpAHome"),
    more: [
      ["helpQHome", "helpAHome"],
      ["helpQPreview", "helpAPreview"],
      ["helpQHomeJobs", "helpAHomeJobs"],
      ["helpQFree", "helpAFree"],
    ],
  },
  {
    id: "warnings",
    chapter: "start",
    view: "home",
    targets: [".heads-up-card", ".home-ask", ".home-header"],
    needsData: true,
    title: key("headsTitle"),
    body: key("helpAHeadsUp"),
    more: [
      ["helpQHeadsUp", "helpAHeadsUp"],
      ["helpQFreeLimit", "helpAFreeLimit"],
    ],
  },
  {
    id: "message",
    chapter: "work",
    view: "chat",
    targets: ['[data-tour="composer"]'],
    title: key("tourComposerTitle"),
    body: key("tourComposerBody"),
    more: [
      ["helpQFirstTask", "helpAFirstTask"],
      ["team", "screenCoworker"],
      ["checkTask", "checkTaskHint"],
      ["helpQVoice", "helpAVoice"],
      ["helpQAddNow", "helpAAddNow"],
      ["helpQWaiting", "helpAWaiting"],
      ["helpQInterrupted", "helpAInterrupted"],
      ["helpQSide", "helpASide"],
    ],
    action: "task",
  },
  {
    id: "plus",
    chapter: "work",
    view: "chat",
    targets: [".composer-more", '[data-tour="composer"]'],
    title: key("composerMore"),
    body: key("helpAPlus"),
    more: [["helpQPlus", "helpAPlus"]],
  },
  {
    id: "model",
    chapter: "work",
    view: "chat",
    targets: [".ai-outcome-current", ".composer-more", '[data-tour="composer"]'],
    title: key("aiChoiceLabel"),
    body: key("helpAPickModel"),
    more: [
      ["helpQPickModel", "helpAPickModel"],
      ["helpQModels", "helpAModels"],
      ["helpQChooseAi", "helpAChooseAi"],
    ],
  },
  {
    id: "answer",
    chapter: "work",
    view: "chat",
    targets: [".tool-group-header", '[data-tour="composer"]'],
    newest: true,
    needsData: true,
    title: word("atWork"),
    body: key("helpADoing"),
    more: [
      ["helpQDoing", "helpADoing"],
      ["helpQKeepsGoing", "helpAKeepsGoing"],
      ["helpQThumbs", "helpAThumbs"],
      ["helpQPin", "helpAPin"],
      ["helpQClear", "helpAClear"],
      ["helpQDiagrams", "helpADiagrams"],
      ["helpQErrors", "helpTipErrors"],
    ],
  },
  {
    id: "undo",
    chapter: "work",
    view: "chat",
    targets: ["[data-turn-files]", '[data-tour="composer"]'],
    needsData: true,
    title: key("undoButton"),
    body: { fresh: 1 },
    more: [1],
  },
  {
    id: "compress",
    chapter: "work",
    view: "chat",
    targets: ['[data-tour="compress"]', ".conversation-header"],
    title: key("compressTitle"),
    body: key("compressHint"),
    more: [3],
  },
  {
    id: "browser",
    chapter: "work",
    view: "chat",
    targets: ['[data-tour="browser"]', ".conversation-header"],
    title: key("tourBrowserTitle"),
    body: key("tourBrowserBody"),
    more: [
      ["checkBrowser", "checkBrowserHint"],
      ["helpQBrowser", "helpTipBrowser"],
      ["helpQTakeover", "helpATakeover"],
      ["helpQTeach", "helpATeach"],
    ],
    action: "browser",
  },
  {
    id: "dive",
    chapter: "work",
    view: "chat",
    targets: [".app-top-handson"],
    title: key("topHandsOn"),
    body: key("helpADive"),
    more: [
      ["helpQDive", "helpADive"],
      ["helpQDiveLanguage", "helpADiveLanguage"],
    ],
  },
  {
    id: "approvals",
    chapter: "work",
    view: "approvals",
    targets: [".approval-card", ".approvals-tabs", '[data-tour="approvals"]'],
    needsData: true,
    title: key("tourApprovalsTitle"),
    body: key("screenApprovals"),
    more: [
      ["approvals", "tourApprovalsBody"],
      ["helpQApprove", "helpAApprove"],
      ["helpQApprovalDock", "helpAApprovalDock"],
      ["helpQApprovals", "helpAApprovals"],
      ["helpQPublishing", "helpTipPublishing"],
    ],
  },
  {
    id: "board",
    chapter: "work",
    view: "board",
    targets: [".board-column", ".board-toolbar"],
    title: key("navBoard"),
    body: key("boardWelcomeBody"),
  },
  {
    id: "tasks",
    chapter: "work",
    view: "tasks",
    targets: [".tasks-view .center-view-header", ".center-view-header"],
    title: key("navTasks"),
    body: key("screenTasks"),
  },
  {
    id: "office",
    chapter: "work",
    view: "office",
    targets: [".office-room", ".office-stage"],
    title: key("navOffice"),
    body: key("screenOffice"),
  },
  {
    id: "activity",
    chapter: "work",
    view: "activity",
    targets: [".activity-log-card", ".center-view-header"],
    title: key("navActivity"),
    body: key("screenActivity"),
  },
  {
    id: "coworkers",
    chapter: "team",
    view: "coworker",
    targets: [".coworker-card", ".coworkers-head"],
    title: key("navCoworkers"),
    body: word("teamBody"),
    more: [
      ["helpQCrew", "helpTipCrew"],
      ["helpQQuiet", "helpAQuiet"],
    ],
  },
  {
    id: "add",
    chapter: "team",
    view: "coworker",
    targets: [".coworkers-head .button-primary", ".coworkers-head", ".column-team-new"],
    title: key("newCoworker"),
    body: key("tipMarketplace"),
  },
  {
    id: "project",
    chapter: "team",
    view: "orchestrator",
    targets: [".orch-form", ".orch-header"],
    title: key("navOrchestrator"),
    body: key("screenOrchestrator"),
    more: [
      ["helpQTeamProject", "helpATeamProject"],
      ["helpQAutoTeam", "helpAAutoTeam"],
    ],
  },
  {
    id: "marketplace",
    chapter: "team",
    view: "marketplace",
    targets: [".marketplace-card", ".marketplace-toolbar"],
    title: key("navMarketplace"),
    body: key("screenMarketplace"),
  },
  {
    id: "connections",
    chapter: "team",
    view: "connections",
    targets: [".marketplace-toolbar", ".center-view-header"],
    title: key("setGroupConnections"),
    body: key("checkToolsHint"),
    more: [
      ["checkTools", "checkToolsHint"],
      ["helpQAssign", "helpTipAssign"],
      ["helpQMcp", "helpTipMcp"],
    ],
    action: "tools",
  },
  {
    id: "knowledge",
    chapter: "team",
    view: "knowledge",
    targets: [".knowledge-card-head", ".knowledge-view .center-view-header", ".center-view-header"],
    title: key("navKnowledge"),
    body: key("screenKnowledge"),
  },
  {
    id: "memory",
    chapter: "team",
    view: "memory",
    targets: [".memory-card", ".memory-view .center-view-header", ".center-view-header"],
    title: key("navMemory"),
    body: key("screenMemory"),
  },
  {
    id: "files",
    chapter: "team",
    view: "files",
    targets: [".files-row", ".center-view-header"],
    title: key("sharedFiles"),
    body: key("screenFiles"),
  },
  {
    id: "schedules",
    chapter: "automate",
    view: "schedules",
    targets: [".schedule-calendar", ".center-view-header"],
    title: key("navSchedules"),
    body: key("screenSchedules"),
    more: [
      ["helpQRunLate", "helpARunLate"],
      ["helpQRepeat", "helpARepeat"],
    ],
  },
  {
    id: "routines",
    chapter: "automate",
    view: "routines",
    targets: [".routines-start", ".routines-tabs", ".center-view-header"],
    title: key("navRoutines"),
    body: key("helpARoutine"),
    more: [
      ["helpQRoutine", "helpARoutine"],
      ["checkWorkflow", "screenRoutines"],
      ["helpQTrigger", "helpATrigger"],
      ["helpQDescribe", "helpADescribe"],
      ["helpQReadyMade", "helpAReadyMade"],
      ["helpQSteps", "helpASteps"],
      ["helpQRerun", "helpARerun"],
      ["helpQPhoneRun", "helpAPhoneRun"],
    ],
    action: "routine",
  },
  {
    id: "workflows",
    chapter: "automate",
    view: "workflows",
    targets: [".workflows-view .wf-new", ".center-view-header"],
    title: key("navWorkflows"),
    body: key("wfTagline"),
  },
  {
    id: "money",
    chapter: "business",
    view: "money",
    targets: [".money-tabs", ".center-view-header"],
    title: key("navMoney"),
    body: key("screenMoney"),
    more: [0],
  },
  {
    id: "targets",
    chapter: "business",
    view: "business",
    targets: [".target-card", ".center-view-header"],
    title: key("navBusiness"),
    body: key("screenBusiness"),
  },
  {
    id: "usage",
    chapter: "business",
    view: "usage",
    targets: [".usage-section", ".center-view-header"],
    title: key("navUsage"),
    body: key("screenUsage"),
  },
  {
    id: "performance",
    chapter: "business",
    view: "performance",
    targets: [".performance-head", ".performance-view"],
    title: key("performanceTitle"),
    body: key("performanceIntro"),
  },
  {
    id: "intelligence",
    chapter: "business",
    view: "intelligence",
    targets: [".intel-team", ".center-view-header"],
    title: key("learnedTitle"),
    body: key("setDescIntelligence"),
  },
  setting("general", "settings", "screenSettings", [
    ["helpQSettingsSearch", "helpASettingsSearch"],
  ]),
  setting(
    "ai",
    "setAi",
    "setDescAi",
    [
      ["checkProvider", "checkProviderHint"],
      ["helpQAiAccounts", "helpAAiAccounts"],
      ["helpQSwitchAccount", "helpASwitchAccount"],
      ["helpQBackup", "helpABackup"],
      ["helpQSwitchKeepsWork", "helpASwitchKeepsWork"],
    ],
    "connect",
  ),
  setting("ownai", "setOwnAi", "setDescOwnAi", [
    ["helpQOwnAi", "helpAOwnAi"],
    ["helpQMuse", "helpAMuse"],
  ]),
  setting("permissions", "setPermissions", "setDescPermissions", [2]),
  setting("vault", "setVault", "setDescVault", [["helpQVault", "helpAVault"]]),
  setting("profiles", "setBrowserProfiles", "setDescBrowserProfiles", [
    ["helpQProfiles", "helpAProfiles"],
  ]),
  setting("telegram", "setPhone", "setDescPhone", [
    ["helpQTelegram", "helpAPhone"],
    ["helpQTelegramMore", "helpATelegramMore"],
  ]),
  setting("features", "setFeatures", "setDescFeatures", [
    ["navAllFeatures", "teamOptFeaturesLine"],
    ["helpQFitComputer", "helpAFitComputer"],
    ["helpQSlow", "helpTipMemory"],
  ]),
  setting("data", "dataPrivacy", "setDescData", [["helpQPrivacy", "helpAPrivacy"]]),
  setting("updates", "updates", "setDescUpdates"),
  setting("about", "about", "setDescAbout", [["usageDataLabel", "usageDataHelp"]]),
  {
    id: "support",
    chapter: "settings",
    targets: [".rail-support-place", "[data-help-button]"],
    title: key("helpQContact"),
    body: word("contactBody"),
    more: [
      ["helpQContact", "helpAContact"],
      ["helpQTalk", "helpATalkTeam"],
    ],
  },
];

/** The stops of this copy now: a screen switched off in Settings, Features is left out. */
export function shownStops(): Stop[] {
  return STOPS.filter(
    (stop) =>
      (stop.id !== "dive" || openDiveOn()) &&
      (!stop.view || stop.view === "chat" || hubOf(stop.view) === null || tabOn(stop.view)),
  );
}

/** The stop that stands for a screen, for "Start here". */
export function stopForScreen(view: CenterView, inChat: boolean): string | null {
  const wanted = view === "coworker" && inChat ? "chat" : view;
  return shownStops().find((stop) => stop.view === wanted)?.id ?? null;
}
