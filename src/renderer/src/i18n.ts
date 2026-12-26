import { createSignal } from "solid-js";
import { apisEn } from "./i18n-apis";
import { assignEn } from "./i18n-assign";
import { attachmentsEn } from "./i18n-attachments";
import { backgroundEn } from "./i18n-background";
import { boardEn } from "./i18n-board";
import { browserPermissionEn } from "./i18n-browser-permission";
import { browserProfilesEn } from "./i18n-browser-profiles";
import { commandsEn } from "./i18n-commands";
import { connectorsEn } from "./i18n-connectors";
import { devicesEn } from "./i18n-devices";
import { engineEn } from "./i18n-engine";
import { extensionsEn } from "./i18n-extensions";
import { extrasEn } from "./i18n-extras";
import { failureEn } from "./i18n-failure";
import { finishEn } from "./i18n-finish";
import { habitEn } from "./i18n-habit";
import { handsOnEn } from "./i18n-handson";
import { headsUpEn } from "./i18n-heads-up";
import type { HelpNewDictionary } from "./i18n-help-new";
import { hostEn } from "./i18n-host";
import { hubsEn } from "./i18n-hubs";
import { inspectorEn } from "./i18n-inspector";
import { intelligenceEn } from "./i18n-intelligence";
import { licenceEn } from "./i18n-licence";
import { marketplaceEn } from "./i18n-marketplace";
import { mcpEn } from "./i18n-mcp";
import { memoryEn } from "./i18n-memory";
import { myChromeEn } from "./i18n-my-chrome";
import { officeEn } from "./i18n-office";
import { onboardingEn } from "./i18n-onboarding";
import { ownAiEn } from "./i18n-own-ai";
import { ownAiPresetsEn } from "./i18n-own-ai-presets";
import { phoneEmailEn } from "./i18n-phone-email";
import { queueEditEn } from "./i18n-queue-edit";
import { resilienceEn } from "./i18n-resilience";
import { revampEn } from "./i18n-revamp";
import { routineExtrasEn } from "./i18n-routine-extras";
import { safetyEn } from "./i18n-safety";
import { securityEn } from "./i18n-security";
import { settingsPanelEn } from "./i18n-settings-panel";
import { skillPacksEn } from "./i18n-skill-packs";
import { storageEn } from "./i18n-storage";
import { todayEn } from "./i18n-today";
import { usageEn } from "./i18n-usage";
import { usageOwnAiEn } from "./i18n-usage-own-ai";
import { uxp2En } from "./i18n-uxp2";
import { vaultEn } from "./i18n-vault";
import { workflowEn } from "./i18n-workflow";
import { workspaceEn } from "./i18n-workspace";
import { type LanguageCode, language } from "./preferences";
import { lateEnglish, loadLateEnglish, loadWordTables } from "./word-tables";

const en = {
  workspaceTeam: "Team and CEO",
  workspaceCeo: "CEO of this workspace",
  workspaceNoCeo: "No CEO",
  workspaceCeoHint:
    "The CEO hands out work to everyone else here, collects their results and reports to you. You stay in charge.",
  approvalAuthority: "Approvals the CEO may decide",
  approvalAuthorityHint:
    "The CEO decides nothing unless you tick it here, for 24 hours at a time. It can pass part of this to another coworker, never more. You can still decide everything yourself.",
  approvalAuthorityGrant: "Give this authority",
  approvalAuthorityRevoke: "Take back",
  approvalRouted: "A coworker with your authority was told about this. You can still decide.",
  approvalDecidedByCoworker: "Decided by a coworker with your authority.",
  publishingAccounts: "Accounts coworkers may publish as",
  publishingAccountsUnbind: "Remove",
  deleteWorkspace: "Delete workspace",
  deleteWorkspaceOnlyOne: "This is your only workspace, so it cannot be deleted.",
  deleteWorkspaceHint: "Files your coworkers saved always stay on your computer.",
  deleteWorkspaceCoworkers: "Its coworkers",
  deleteWorkspaceMoveTo: "Move to",
  deleteWorkspaceDeleteCoworkers: "Delete them too",
  deleteWorkspaceConfirmMove:
    "Delete this workspace and move its coworkers? The CEO role and approval authority given here end.",
  deleteWorkspaceConfirmDelete:
    "Delete this workspace and its coworkers? Their chats, schedules, routines and browser sign-ins are removed for good.",
  deleteWorkspaceConfirm: "Yes, delete",
  brandName: "Sahkarmi",
  brandNative: "सहकर्मी",
  tagline: "Your AI team.",
  workspace: "Workspace",
  newWorkspace: "New workspace",
  renameWorkspace: "Rename workspace",
  workspaceNamePrompt: "Workspace name",
  team: "Team",
  newCoworker: "New coworker",
  sharedFiles: "Shared files",
  approvals: "Approvals",
  settings: "Settings",
  searchTeam: "Search team",
  noMatches: "Nothing matched.",
  noCoworkers: "No coworkers in this workspace yet",
  statusIdle: "Idle",
  statusWorking: "Working",
  statusWaiting: "Waiting for you",
  statusError: "Needs attention",
  editCoworker: "Edit coworker",
  deleteCoworker: "Delete coworker",
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
  pause: "Pause",
  resume: "Resume",
  cancel: "Cancel",
  stop: "Stop",
  paused: "Paused",
  taskQueue: "Task queue",
  queueEmpty: "No tasks yet.",
  freeAiWaking: "Waking the free AI…",
  showAll: "Show all",
  showLess: "Show fewer",
  toolRunning: "Running",
  toolDone: "Done",
  toolFailed: "Failed",
  input: "Input",
  output: "Output",
  attachFile: "Attach file",
  voiceInput: "Voice input",
  voiceListening: "Listening… tap to stop",
  voiceUnsupported: "Voice input is not available on this device.",
  runOnSchedule: "Run on schedule",
  scheduleOnce: "Once",
  scheduleHourly: "Every hour",
  scheduleDaily: "Every day",
  scheduleWeekdays: "Weekdays (Mon to Fri)",
  scheduleWeekly: "Every week",
  scheduleAt: "at",
  scheduleOn: "on",
  scheduleSaved: "Scheduled",
  schedules: "Schedules",
  noSchedules: "No scheduled tasks for this coworker.",
  nextRun: "Next run",
  runNow: "Run now",
  enable: "Enable",
  disable: "Disable",
  delete: "Delete",
  sendLabel: "Send",
  scheduleLabel: "Schedule",
  browser: "Browser",
  showBrowser: "Show browser",
  hideBrowser: "Hide browser",
  takeOver: "Take over",
  handBack: "Hand back",
  youAreInControl: "You are in control. Coworkers are paused in the browser.",
  takeoverRequested: "asks you to take over",
  takeoverDone: "Done, carry on",
  helpDoneSignIn: "Signed in? Go on",
  helpSeen: "Seen, that step is done. {name} goes on.",
  helpByApp: "This page needs you: a sign-in or a check",
  browserWaits: "Waiting for the result…",
  takeoverDecline: "Not needed",
  secureTitlePassword: "Enter your password",
  secureTitleOtp: "Enter the one-time code",
  secureTitlePin: "Enter your PIN",
  secureTitleUsername: "Enter your username",
  secureTitleOther: "Enter the value",
  secureSubmitOnce: "Submit once to {origin}",
  secureSignInPage: "Sign-in page",
  secureNotInChat: "This value is not added to chat.",
  secureSubmit: "Submit",
  secureShow: "Show",
  secureHide: "Hide",
  secureClose: "Close request",
  jumpToLatest: "Go to the latest message",
  browserExpand: "Expand browser",
  browserRestore: "Restore browser size",
  browserCompact: "Shrink to preview",
  browserOpen: "Open",
  browserPreviewUnavailable: "Preview unavailable",
  browserPages: "Browser pages",
  browserNewPage: "New page",
  browserOpenPage: "Open page",
  browserClosePage: "Close page",
  menuOpenBrowser: "Open browser",
  menuOpenFiles: "Open files",
  menuOpenTasks: "Open tasks",
  menuOpenSettings: "Open coworker settings",
  menuOpenVoice: "Open voice",
  starterTitle: "Try asking",
  agentConnecting: "Connecting to your AI tools…",
  sending: "Sending…",
  showEarlier: "Show {count} earlier messages",
  toolCreateCoworker: "Create coworker {name}",
  toolMessageTo: "Message to {name}",
  toolSaveMemory: "Save to memory",
  toolSearchMemory: "Search memory",
  toolListMemories: "List memories",
  toolSearchChats: "Search past chats",
  toolListSkills: "List skills",
  toolReadSkill: "Read skill {name}",
  toolSaveSkill: "Save skill {name}",
  toolListKnowledge: "List knowledge bases",
  toolSearchKnowledge: "Search documents",
  toolReadDocument: "Read document",
  toolEditFile: "Edited {name}",
  toolWriteFile: "Made {name}",
  toolReadFile: "Read {name}",
  toolFile: "File {name}",
  toolCommand: "Command",
  toolCoworker: "coworker",
  toolRanSteps: "Ran {count} steps",
  toolRunningStep: "Running step {current} of {total}",
  toolKindCommandOne: "1 command",
  toolKindCommandMany: "{count} commands",
  toolKindFileOne: "1 file",
  toolKindFileMany: "{count} files",
  toolKindWebOne: "1 web action",
  toolKindWebMany: "{count} web actions",
  toolKindCoworkerOne: "1 coworker message",
  toolKindCoworkerMany: "{count} coworker messages",
  toolKindApprovalOne: "1 approval",
  toolKindApprovalMany: "{count} approvals",
  toolKindToolOne: "1 app action",
  toolKindToolMany: "{count} app actions",
  approvalKeys: "Enter allows once · Esc does not allow",
  planTitle: "Plan",
  planProgress: "{done} of {total} done",
  planStatus_pending: "Not started",
  planStatus_in_progress: "In progress",
  planStatus_completed: "Done",
  sendNow: "Add to this task now",
  sendNowHint:
    "Gives this message to the coworker now. It pauses for a moment, reads it, and carries on with the same task using your instruction.",
  stopHint: "Stop (Esc)",
  queueHint: "Send: it waits until the current task is done",
  steerHint: "Send: the coworker reads it while it works and adjusts, without stopping",
  agentSetupRequired: "AI set-up needed",
  agentSetupHint: "Connect ChatGPT or Claude in Settings › AI & models, then try again.",
  agentSetupGuide: "Setup guide",
  afterThisTurn: "After this reply",
  branchFromHere: "Make a copy from here",
  branchedFrom: "Copy of {name}",
  branchedFromDeleted: "Branched from a coworker that was deleted",
  openSource: "Open",
  branchWait: "Wait for the coworker to finish, then make a copy.",
  instructions: "Instructions",
  instructionsHint: "Standing rules this coworker follows, kept in its folder",
  instructionsEmpty: "No rules yet. Edit to add some, or ask the coworker to remember one.",
  instructionsConflict: "The file changed since you opened it. Save again to replace that version.",
  showInFolder: "Show in folder",
  edit: "Edit",
  save: "Save",
  saveAnyway: "Save anyway",
  newFolder: "New folder",
  newFolderInside: "New folder inside",
  renameFolder: "Rename folder",
  deleteFolder: "Delete folder",
  moveUp: "Move up",
  moveDown: "Move down",
  moveOutOfFolder: "Move out of this folder",
  moveToFolder: "Move to folder",
  noFolder: "No folder",
  folderNamePrompt: "Folder name",
  folderMenu: "Folder menu",
  afterThisTurnDetail: "{current} finishes this reply. {next} starts with the next one.",
  providerSilent: "{provider} has sent no update for {duration}.",
  noInternet: "No internet connection",
  noInternetDetail: "{provider} cannot reply until this computer is online again.",
  minuteOne: "1 minute",
  minutesMany: "{count} minutes",
  handBackNote: "Note for the coworker (optional)",
  approvalsEmpty:
    "Nothing waiting. Coworkers ask here before paying, sending, publishing or submitting.",
  pending: "Pending",
  history: "History",
  approve: "Approve",
  reject: "Reject",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
  addNote: "Add a note (optional)",
  categoryPayment: "Payment",
  categoryMessage: "Message to customer/vendor",
  categorySubmission: "Form submission",
  categoryData: "Data",
  categoryOther: "Other",
  sharedFilesIntro: "Every coworker can read and write this folder.",
  addFiles: "Add files",
  openFolder: "Show in folder",
  open: "Open",
  emptyFolder: "This folder is empty.",
  up: "Up",
  appearance: "Theme",
  themeSystem: "System",
  themeLight: "Paper (light)",
  themeDark: "Night (dark)",
  languageLabel: "Language",
  uiSizeLabel: "Interface size",
  uiSizeCompact: "Compact",
  uiSizeNormal: "Normal",
  sendKeyLabel: "Send key",
  sendKeyEnter: "Enter · Shift+Enter for a new line",
  sendKeyCtrlEnter: "Ctrl+Enter · Enter for a new line",
  shortcutsLabel: "Keyboard shortcuts",
  shortcutsHint:
    "Ctrl+K search · Ctrl+1–9 open a coworker · Ctrl+N new coworker · Ctrl+, settings · Esc close",
  searchEverything: "Search coworkers and messages",
  searchEverythingHint: "Type a name, a role or any words from a message…",
  searchCoworkers: "Coworkers",
  searchMessages: "Messages",
  searchNothing: "Nothing matched.",
  searching: "Searching…",
  you: "You",
  deletedCoworker: "Deleted {name}",
  undo: "Undo",
  sendAgain: "Send again",
  dangerZone: "Danger zone",
  deleteCoworkerConfirm: "Delete {name} and all its messages?",
  providers: "AI",
  providersHint: "Choose ChatGPT or Claude and review what coworkers may do.",
  manage: "Manage",
  dataPrivacy: "Data & privacy",
  exportData: "Export my data",
  exportDiagnostics: "Export diagnostics",
  updates: "Updates",
  checkUpdates: "Check for updates",
  updateChecking: "Checking for updates…",
  updateDownloading: "Downloading update",
  updateRestart: "Restart to update",
  updateInstalling: "Installing update…",
  updateDownload: "Download update",
  updateRetry: "Retry update",
  updateCurrent: "You're up to date.",
  updateAutomatic: "Updates download in the background and install when you quit.",
  updateActionFailed: "Could not update. Check the internet and try again.",
  about: "About",
  aboutTagline: "Your own AI team, free to use, whatever your work.",
  aboutFounder: "Founder",
  aboutFounderLine:
    "Building Sahkarmi so one person with an idea can run like a full team, in their own language.",
  aboutContact: "Talk to the founder",
  aboutEmail: "Email",
  aboutFollow: "Follow Sahkarmi",
  aboutBody:
    "Sahkarmi runs on your computer. Coworkers use the AI you connect; there is no Sahkarmi account.",
  attribution: "Sahkarmi: your AI coworker team.",
  stopAll: "Stop all coworkers",
  role: "Role",
  messagePlaceholder: "Message {name}",
  schedulePlaceholder: "What should {name} do on schedule?",
  close: "Close",
  ...workspaceEn,
  ...marketplaceEn,
  ...extensionsEn,
  ...storageEn,
  ...backgroundEn,
  ...memoryEn,
  ...securityEn,
  ...apisEn,
  ...engineEn,
  ...safetyEn,
  ...assignEn,
  ...intelligenceEn,
  ...extrasEn,
  ...mcpEn,
  ...connectorsEn,
  ...skillPacksEn,
  ...onboardingEn,
  ...hostEn,
  ...myChromeEn,
  ...queueEditEn,
  ...attachmentsEn,
  ...commandsEn,
  ...hubsEn,
  ...todayEn,
  ...inspectorEn,
  ...finishEn,
  ...resilienceEn,
  ...vaultEn,
  ...ownAiEn,
  ...ownAiPresetsEn,
  ...phoneEmailEn,
  ...browserProfilesEn,
  ...devicesEn,
  ...headsUpEn,
  ...licenceEn,
  ...usageEn,
  ...usageOwnAiEn,
  ...officeEn,
  ...failureEn,
  ...habitEn,
  ...browserPermissionEn,
  ...handsOnEn,
  ...boardEn,
  ...workflowEn,
  ...uxp2En,
  ...routineExtrasEn,
  ...revampEn,
  ...settingsPanelEn,
};

/**
 * The Help panel's own words load with the panel (loadHelpWords), not in the first screen's
 * script; their keys are part of the dictionary all the same.
 */
export type Dictionary = typeof en & HelpNewDictionary;
export type MessageKey = keyof Dictionary;

export const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "bn", label: "বাংলা" },
  { code: "ar", label: "العربية" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "he", label: "עברית" },
  { code: "it", label: "Italiano" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "nl", label: "Nederlands" },
  { code: "pl", label: "Polski" },
  { code: "pt", label: "Português" },
  { code: "ru", label: "Русский" },
  { code: "tr", label: "Türkçe" },
  { code: "zh", label: "简体中文" },
];

type Pack = Partial<Dictionary>;

/**
 * Only English ships in the first renderer bundle. Every other language is its own chunk,
 * fetched when it becomes the app language (index.tsx waits for it before the first render).
 */
type WorldCode = Exclude<LanguageCode, "en" | "hi" | "bn">;

/**
 * Text that had only English until 0.42, one file per language (only the person's own loads).
 * Spread first, so every translation in the main packs wins over it.
 */
const GAP: Record<WorldCode, () => Promise<{ default: Record<string, string> }>> = {
  ar: () => import("./i18n-gap/ar"),
  de: () => import("./i18n-gap/de"),
  es: () => import("./i18n-gap/es"),
  fr: () => import("./i18n-gap/fr"),
  he: () => import("./i18n-gap/he"),
  it: () => import("./i18n-gap/it"),
  ja: () => import("./i18n-gap/ja"),
  ko: () => import("./i18n-gap/ko"),
  nl: () => import("./i18n-gap/nl"),
  pl: () => import("./i18n-gap/pl"),
  pt: () => import("./i18n-gap/pt"),
  ru: () => import("./i18n-gap/ru"),
  tr: () => import("./i18n-gap/tr"),
  zh: () => import("./i18n-gap/zh"),
};

/** A world language: its main pack, plus the text of newer features kept in a file of its own. */
function worldPack(code: WorldCode): Promise<Pack> {
  return Promise.all([
    GAP[code](),
    import("./i18n-world"),
    import("./i18n-world-features"),
    import("./i18n-heads-up-world"),
    import("./i18n-licence-world"),
    import("./i18n-usage-world"),
    import("./i18n-office-world"),
    import("./i18n-failure-world"),
    import("./i18n-habit-world"),
    import("./i18n-own-ai-presets-world"),
    import("./i18n-usage-own-ai-world"),
    import("./i18n-phone-email-world"),
    import("./i18n-board-world"),
    import("./i18n-workflow-world"),
    import("./i18n-browser-permission-world"),
    import("./i18n-attachments-world"),
    import("./i18n-uxp2-world"),
    import("./i18n-commands-world"),
    import("./i18n-hubs-world"),
    import("./i18n-today-world"),
    import("./i18n-inspector-world"),
    import("./i18n-finish-world"),
    import("./i18n-handson-world"),
    import("./i18n-settings-panel-world"),
  ]).then(
    ([
      gap,
      main,
      features,
      headsUp,
      licence,
      usage,
      office,
      failure,
      habit,
      ownAiPresets,
      usageOwnAi,
      phoneEmail,
      board,
      workflow,
      browserPermission,
      attachments,
      uxp2,
      commands,
      hubs,
      today,
      inspector,
      finish,
      handsOn,
      settingsPanel,
    ]) => ({
      ...(gap.default as Partial<Pack>),
      ...main[code],
      ...features.worldFeatures[code],
      ...headsUp.headsUpWorld[code],
      ...licence.licenceWorld[code],
      ...usage.usageWorld[code],
      ...office.officeWorld[code],
      ...failure.failureWorld[code],
      ...habit.habitWorld[code],
      ...ownAiPresets.ownAiPresetsWorld[code],
      ...usageOwnAi.usageOwnAiWorld[code],
      ...phoneEmail.phoneEmailWorld[code],
      ...board.boardWorld[code],
      ...workflow.workflowWorld[code],
      ...browserPermission.browserPermissionWorld[code],
      ...attachments.attachmentsWorld[code],
      ...uxp2.uxp2World[code],
      ...commands.commandsWorld[code],
      ...hubs.hubsWorld[code],
      ...today.todayWorld[code],
      ...inspector.inspectorWorld[code],
      ...finish.finishWorld[code],
      ...handsOn.handsOnWorld[code],
      ...settingsPanel.settingsPanelWorld[code],
    }),
  );
}

const LOADERS: Record<Exclude<LanguageCode, "en">, () => Promise<Pack>> = {
  hi: () => import("./i18n-hi").then((pack) => pack.hi),
  bn: () => import("./i18n-bn").then((pack) => pack.bn),
  ar: () => worldPack("ar"),
  de: () => worldPack("de"),
  es: () => worldPack("es"),
  fr: () => worldPack("fr"),
  he: () => worldPack("he"),
  it: () => worldPack("it"),
  ja: () => worldPack("ja"),
  ko: () => worldPack("ko"),
  nl: () => worldPack("nl"),
  pl: () => worldPack("pl"),
  pt: () => worldPack("pt"),
  ru: () => worldPack("ru"),
  tr: () => worldPack("tr"),
  zh: () => worldPack("zh"),
};

const [packs, setPacks] = createSignal<Partial<Record<LanguageCode, Pack>>>({ en });
const [helpWords, setHelpWords] = createSignal<Partial<HelpNewDictionary>>({});
let helpLoading: Promise<void> | null = null;

/** The English Help words, loaded when Help opens; t() re-renders with them when they arrive. */
export function loadHelpWords(): Promise<void> {
  helpLoading ??= import("./i18n-help-new")
    .then((module) => {
      setHelpWords(module.helpNewEn);
    })
    .catch(() => {
      helpLoading = null;
    });
  return helpLoading;
}

/** English words for a key: the first-screen dictionary, then Help's own (once loaded). */
function english(key: MessageKey): string | undefined {
  const known =
    (en as Partial<Dictionary>)[key] ??
    lateEnglish()[key] ??
    helpWords()[key as keyof HelpNewDictionary];
  if (known === undefined) loadLateEnglish();
  return known;
}
loadLateEnglish();
const pending = new Map<LanguageCode, Promise<void>>();

/** Loads a language pack once; t() re-renders with it when it arrives. */
export function loadLanguage(code: LanguageCode): Promise<void> {
  if (code === "en" || packs()[code]) return Promise.resolve();
  const existing = pending.get(code);
  if (existing) return existing;
  const loading = Promise.all([LOADERS[code](), loadWordTables(code)])
    .then(([pack]) => {
      setPacks((current) => ({ ...current, [code]: pack }));
    })
    .catch(() => {
      // English stays on screen; the next t() call for this language tries again.
      pending.delete(code);
    });
  pending.set(code, loading);
  return loading;
}

/** Reactive translation: reads the current language signal (English until its pack loads). */
export function t(key: MessageKey, values: Record<string, string> = {}): string {
  const code = language();
  const dict = packs()[code];
  if (!dict) void loadLanguage(code);
  const mac =
    typeof document !== "undefined" && document.documentElement.dataset.platform === "darwin";
  const template = (mac ? macTwin(dict, key) : undefined) ?? dict?.[key] ?? english(key) ?? "";
  const text = template.replace(/\{(\w+)\}/g, (_match, name: string) => values[name] ?? "");
  return mac ? macWording(text) : text;
}

/**
 * A count text with a form for one: "<key>One" when the count is 1 (when that key exists),
 * otherwise "<key>" with the number. `name` is the placeholder the number fills.
 */
export function tCount(
  key: MessageKey,
  count: number,
  values: Record<string, string> = {},
  name = "count",
): string {
  const one = `${key}One`;
  const chosen =
    count === 1 && english(one as MessageKey) !== undefined ? (one as MessageKey) : key;
  return t(chosen, { [name]: String(count), ...values });
}

/** The English words of a key, whatever the app language (Ctrl+K also matches English). */
export function tEnglish(key: MessageKey, values: Record<string, string> = {}): string {
  return (english(key) ?? "").replace(/\{(\w+)\}/g, (_match, name: string) => values[name] ?? "");
}

/**
 * A sentence that names Windows (its PATH, the Microsoft Store, a 260-character limit) cannot be
 * fixed by swapping one word, so it has a Mac twin under "<key>_mac". The twin of the chosen
 * language is used; English's twin when that language has no words for the key at all.
 */
function macTwin(dict: Pack | undefined, key: MessageKey): string | undefined {
  const twin = `${key}_mac` as MessageKey;
  return dict?.[twin] ?? (dict?.[key] === undefined ? english(twin) : undefined);
}

/**
 * The words were written for Windows. On a Mac "this PC" reads "this Mac" and the shortcuts
 * show the Command key (the app takes Command wherever it takes Ctrl).
 */
export function macWording(text: string): string {
  return text.replace(/\bCtrl\s?\+\s?/g, "⌘").replace(/\bPC\b/g, "Mac");
}
