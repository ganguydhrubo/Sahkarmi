import type { Suggestion } from "../backend/suggest/matcher";
import type { MEMORY_CATEGORIES, MemoryAct, MemoryMore } from "./agent-memory";
import type { AutomaticRule } from "./automatic-rules";
import type { BoardDesktopApi, BoardState } from "./board";
import type { BusinessSource, FileProposal, MaybeSame, TableChoice } from "./business";
import type { CardAnswer, CardReport, Sensitivity } from "./cards";
import type { ArchivedGoal, GoalBrief, GoalClosing, MadeForGoal } from "./goal";
import type { HelperView } from "./helpers";
import type { IntelligenceDesktopApi } from "./intelligence";
import type { FindingState, LeakReport, LeakSettings } from "./leaks";
import type { PacksApi } from "./pack";
import type { PerformanceReport } from "./performance";
import type { Proof, ProofSummary, Recovery, UnknownAction } from "./proof";
import type { PracticeJob } from "./ready-jobs";
import type { ResourceAccess, ResourceKind } from "./resource-access";
import type { TeachStep } from "./teach";
import type { TurnErrorReason, TurnFailReason } from "./turn-failure";
import type { ValueAsk, ValueChange, ValueReport } from "./value";
export const IPC_CHANNELS = {
  setTheme: "app:set-theme",
  readClipboardText: "app:read-clipboard-text",
  getAppInfo: "app:get-info",
  /** Main → window: every service has started, IPC requests can begin. */
  appReady: "app:ready",
  /** Window → main (invoke): has every service started? Registered before anything else. */
  appIsReady: "app:is-ready",
  /** Window → main (send): the first screen is on with its data (startup timings). */
  appFirstScreen: "app:first-screen",
  getSetupState: "app:get-setup-state",
  saveSetup: "app:save-setup",
  getMacPermissions: "app:get-mac-permissions",
  requestMacPermission: "app:request-mac-permission",
  openExternal: "app:open-external",
  openUrl: "app:open-url",
  usageCountGet: "app:usage-count-get",
  usageCountSet: "app:usage-count-set",
  sponsorShow: "sponsor:show",
  sponsorNote: "sponsor:note",
  usageSignalsGet: "app:usage-signals-get",
  usageSignalsSet: "app:usage-signals-set",
  usageSignalsNote: "app:usage-signals-note",
  usageShareLink: "app:usage-share-link",
  siteNotesGet: "site-notes:get",
  siteNotesAnswer: "site-notes:answer",
  siteNotesSkip: "site-notes:skip",
  siteNotesNote: "site-notes:note",
  siteNotesPro: "site-notes:pro",
  siteNotesWaitlist: "site-notes:waitlist",
  updateGetStatus: "update:get-status",
  updateCheck: "update:check",
  updateDownload: "update:download",
  updateInstall: "update:install",
  updateEvent: "update:event",
  aiRuntimeGetStatus: "ai-runtime:get-status",
  aiRuntimeCheck: "ai-runtime:check",
  aiRuntimeUpdate: "ai-runtime:update",
  aiRuntimeEvent: "ai-runtime:event",
  maintenanceExportData: "maintenance:export-data",
  maintenanceExportDiagnostics: "maintenance:export-diagnostics",
  maintenanceStorageUsage: "maintenance:storage-usage",
  maintenanceDiskFree: "maintenance:disk-free",
  maintenanceStorageClean: "maintenance:storage-clean",
  agentGetStatus: "agent:get-status",
  agentGetUsage: "agent:get-usage",
  agentListModels: "agent:list-models",
  agentRefreshModels: "agent:refresh-models",
  agentProbeProviders: "agent:probe-providers",
  agentWarmFreeAi: "agent:warm-free-ai",
  agentOnScreen: "agent:on-screen",
  agentListBots: "agent:list-bots",
  agentCreateBot: "agent:create-bot",
  agentUpdateBot: "agent:update-bot",
  agentDeleteBot: "agent:delete-bot",
  agentReadConversation: "agent:read-conversation",
  agentSearchMessages: "agent:search-messages",
  agentSendMessage: "agent:send-message",
  agentSetMessageReaction: "agent:set-message-reaction",
  agentHideMessage: "agent:hide-message",
  agentClearConversation: "agent:clear-conversation",
  agentChooseAttachments: "agent:choose-attachments",
  agentImportAttachments: "agent:import-attachments",
  agentDiscardDraftAttachment: "agent:discard-draft-attachment",
  agentOpenAttachment: "agent:open-attachment",
  agentDashboardPdf: "agent:dashboard-pdf",
  agentPreviewDocument: "agent:preview-document",
  previewLinkAsked: "preview:link-asked",
  agentReadInstructions: "agent:read-instructions",
  agentSaveInstructions: "agent:save-instructions",
  agentRevealInstructions: "agent:reveal-instructions",
  agentBranchConversation: "agent:branch-conversation",
  knowledgeList: "knowledge:list",
  knowledgeCreate: "knowledge:create",
  knowledgeUpdate: "knowledge:update",
  knowledgeDelete: "knowledge:delete",
  knowledgeAddFiles: "knowledge:add-files",
  knowledgeAddFolder: "knowledge:add-folder",
  knowledgeRemoveFolder: "knowledge:remove-folder",
  knowledgeRemoveSource: "knowledge:remove-source",
  knowledgeSetSourceEnabled: "knowledge:set-source-enabled",
  knowledgeSync: "knowledge:sync",
  knowledgeSearch: "knowledge:search",
  knowledgeOpenSource: "knowledge:open-source",
  knowledgeSemanticStatus: "knowledge:semantic-status",
  knowledgeSemanticInstall: "knowledge:semantic-install",
  knowledgeSemanticRemove: "knowledge:semantic-remove",
  agentListQueue: "agent:list-queue",
  agentCancelQueuedMessage: "agent:cancel-queued-message",
  agentSendQueuedNow: "agent:send-queued-now",
  agentEditQueuedMessage: "agent:edit-queued-message",
  agentMoveQueuedMessage: "agent:move-queued-message",
  agentSetQueuePaused: "agent:set-queue-paused",
  agentInterrupt: "agent:interrupt",
  agentRespondToPrompt: "agent:respond-to-prompt",
  agentEvent: "agent:event",
  browserOpen: "browser:open",
  browserActivate: "browser:activate",
  browserNavigate: "browser:navigate",
  browserClose: "browser:close",
  browserListTabs: "browser:list-tabs",
  browserGetControlState: "browser:get-control-state",
  browserSetVisible: "browser:set-visible",
  browserGetTakeover: "browser:get-takeover",
  browserTakeOver: "browser:take-over",
  browserHandBack: "browser:hand-back",
  browserDeclineTakeover: "browser:decline-takeover",
  browserPreview: "browser:preview",
  browserRecentlyClosed: "browser:recently-closed",
  browserTidiedSeen: "browser:tidied-seen",
  browserAnswerShow: "browser:answer-show",
  secureInputList: "secure-input:list",
  browserPermissionList: "browser:permission-list",
  browserPermissionAnswer: "browser:permission-answer",
  secureInputSubmit: "secure-input:submit",
  secureInputDismiss: "secure-input:dismiss",
  secureInputTakeOver: "secure-input:take-over",
  secureInputFillFromVault: "secure-input:fill-from-vault",
  vaultList: "vault:list",
  vaultSave: "vault:save",
  vaultRemove: "vault:remove",
  vaultImport: "vault:import",
  ownAiList: "own-ai:list",
  ownAiSave: "own-ai:save",
  ownAiRemove: "own-ai:remove",
  ownAiFindModels: "own-ai:find-models",
  ownAiDetect: "own-ai:detect",
  ownAiTestKey: "own-ai:test-key",
  browserProfilesList: "browser-profiles:list",
  browserProfilesSave: "browser-profiles:save",
  browserProfilesRemove: "browser-profiles:remove",
  browserProfilesAssign: "browser-profiles:assign",
  devicesState: "devices:state",
  devicesRefresh: "devices:refresh",
  teamListWorkspaces: "team:list-workspaces",
  teamCreateWorkspace: "team:create-workspace",
  teamRenameWorkspace: "team:rename-workspace",
  teamSetActiveWorkspace: "team:set-active-workspace",
  teamDeleteWorkspace: "team:delete-workspace",
  teamSetWorkspaceCeo: "team:set-workspace-ceo",
  teamUnbindPublishingAccount: "team:unbind-publishing-account",
  teamCreateFolder: "team:create-folder",
  teamRenameFolder: "team:rename-folder",
  teamMoveFolder: "team:move-folder",
  teamReorderFolder: "team:reorder-folder",
  teamDeleteFolder: "team:delete-folder",
  teamSetBotFolder: "team:set-bot-folder",
  approvalsListAuthority: "approvals:list-authority",
  approvalsGrantAuthority: "approvals:grant-authority",
  approvalsRevokeAuthority: "approvals:revoke-authority",
  approvalsList: "approvals:list",
  approvalsDecide: "approvals:decide",
  schedulesList: "schedules:list",
  schedulesCreate: "schedules:create",
  schedulesSetEnabled: "schedules:set-enabled",
  schedulesDelete: "schedules:delete",
  schedulesRunNow: "schedules:run-now",
  schedulesSetSendToPhone: "schedules:set-send-to-phone",
  packsDraft: "packs:draft",
  packsSave: "packs:save",
  packsOpen: "packs:open",
  packsWaiting: "packs:waiting",
  packsWaitingEvent: "packs:waiting-event",
  packsAdd: "packs:add",
  rulesList: "rules:list",
  rulesSave: "rules:save",
  rulesDelete: "rules:delete",
  rulesAnswerStop: "rules:answer-stop",
  routinesList: "routines:list",
  routinesSave: "routines:save",
  routinesDelete: "routines:delete",
  routinesSetEnabled: "routines:set-enabled",
  routinesRunNow: "routines:run-now",
  routinesRerunFrom: "routines:rerun-from",
  routinesVersions: "routines:versions",
  routinesRestoreVersion: "routines:restore-version",
  routinesWebhook: "routines:webhook",
  routinesNewWebhookKey: "routines:new-webhook-key",
  routinesDesign: "routines:design",
  routinesPickFolder: "routines:pick-folder",
  filesList: "files:list",
  filesAdd: "files:add",
  filesOpen: "files:open",
  permissionsGet: "permissions:get",
  permissionsSetLevel: "permissions:set-level",
  permissionsAddGrant: "permissions:add-grant",
  permissionsAlwaysOffered: "permissions:always-offered",
  permissionsAllowAlways: "permissions:allow-always",
  permissionsRevokeGrant: "permissions:revoke-grant",
  permissionsAudit: "permissions:audit",
  permissionsClearAudit: "permissions:clear-audit",
  permissionsSetAutoMode: "permissions:set-auto-mode",
  permissionsSetAskStyle: "permissions:set-ask-style",
  permissionsSetProtection: "permissions:set-protection",
  permissionsSetDesktopEngine: "permissions:set-desktop-engine",
  permissionsHandsOnInstall: "permissions:handson-install",
  permissionsHandsOnRemove: "permissions:handson-remove",
  liveStatus: "live:status",
  liveStart: "live:start",
  liveStop: "live:stop",
  liveAttachScreen: "live:attach-screen",
  liveAuthorize: "live:authorize",
  liveDecideByVoice: "live:decide-by-voice",
  liveHubReport: "live:hub-report",
  liveInstant: "live:instant",
  liveFrontControl: "live:front-control",
  liveTiming: "live:timing",
  liveHubGet: "live:hub-get",
  liveHubCommand: "live:hub-command",
  liveHubState: "live:hub-state",
  liveCommandRun: "live:command-run",
  liveContextSet: "live:context-set",
  liveContextGet: "live:context-get",
  liveContextEvent: "live:context",
  liveAppCall: "live:app-call",
  liveAppCallRun: "live:app-call-run",
  liveAppCallAnswer: "live:app-call-answer",
  liveApprovalShown: "live:approval-shown",
  livePopupFit: "live:popup-fit",
  livePopupClose: "live:popup-close",
  handsOnShortcutGet: "handson:shortcut-get",
  handsOnShortcutSet: "handson:shortcut-set",
  liveRealtimeOptions: "live:realtime-options",
  liveRealtimeStart: "live:realtime-start",
  liveRealtimeAudio: "live:realtime-audio",
  liveRealtimeText: "live:realtime-text",
  liveRealtimeStop: "live:realtime-stop",
  liveRealtimeEvent: "live:realtime-event",
  liveAppReply: "live:app-reply",
  liveAskCommand: "live:ask-command",
  permissionsSetAskLess: "permissions:set-ask-less",

  providerSetupList: "provider-setup:list",
  providerSetupConnect: "provider-setup:connect",
  providerSetupSubmitCode: "provider-setup:submit-code",
  providerSetupCancel: "provider-setup:cancel",
  providerSetupSetApiKey: "provider-setup:set-api-key",
  providerSetupCheck: "provider-setup:check",
  providerSetupDisconnect: "provider-setup:disconnect",
  providerSetupEvent: "provider-setup:event",
  geminiAccountsList: "gemini-accounts:list",
  aiAccountsList: "ai-accounts:list",
  boardGet: "board:get",
  boardSummary: "board:summary",
  boardCreateCard: "board:create-card",
  boardMove: "board:move",
  boardReassign: "board:reassign",
  boardSetCoworkerReview: "board:set-coworker-review",
  pinsList: "pins:list",
  pinsToggle: "pins:toggle",
  aiAccountsAdd: "ai-accounts:add",
  aiAccountsUse: "ai-accounts:use",
  aiAccountsRemove: "ai-accounts:remove",
  geminiAccountsAdd: "gemini-accounts:add",
  geminiAccountsSignIn: "gemini-accounts:sign-in",
  geminiAccountsUse: "gemini-accounts:use",
  geminiAccountsRemove: "gemini-accounts:remove",
  usageOverview: "usage:overview",
  usageRefresh: "usage:refresh",
  usageClear: "usage:clear",
  featuresList: "features:list",
  featuresSetEnabled: "features:set-enabled",
  featuresPreviewManifest: "features:preview-manifest",
  featuresApplyManifest: "features:apply-manifest",
  featuresResetCatalogue: "features:reset-catalogue",
  businessIntegrations: "business:integrations",
  marketplaceInstalledSkills: "marketplace:installed-skills",
  marketplaceInstallSkill: "marketplace:install-skill",
  marketplaceUninstallSkill: "marketplace:uninstall-skill",
  marketplaceLearnedSkills: "marketplace:learned-skills",
  marketplaceRemoveLearnedSkill: "marketplace:remove-learned-skill",
  businessListTargets: "business:list-targets",
  businessSaveTarget: "business:save-target",
  businessDeleteTarget: "business:delete-target",
  /** One channel for the business records: `call` names what is asked. */
  businessRecords: "business:records",
  orchestratorGetRuns: "orchestrator:get-runs",
  orchestratorGetRun: "orchestrator:get-run",
  orchestratorStartRun: "orchestrator:start-run",
  orchestratorPauseRun: "orchestrator:pause-run",
  orchestratorResumeRun: "orchestrator:resume-run",
  orchestratorCancelRun: "orchestrator:cancel-run",
  orchestratorAnswerGoal: "orchestrator:answer-goal",
  orchestratorChangeGoal: "orchestrator:change-goal",
  orchestratorKeepMade: "orchestrator:keep-made",
  orchestratorSetTarget: "orchestrator:set-target",
  orchestratorArchive: "orchestrator:archive",
  orchestratorGetEngineSettings: "orchestrator:get-engine-settings",
  orchestratorSetEngineSettings: "orchestrator:set-engine-settings",
  orchestratorPerformance: "orchestrator:performance",
  orchestratorPerformanceReport: "orchestrator:performance-report",
  orchestratorYourYear: "orchestrator:your-year",
  orchestratorSaveYourYear: "orchestrator:save-your-year",
  orchestratorResourceStatus: "orchestrator:resource-status",
  orchestratorFreeMemory: "orchestrator:free-memory",
  orchestratorComputerStep: "orchestrator:computer-step",
  orchestratorGetBudgets: "orchestrator:get-budgets",
  orchestratorSetBudgets: "orchestrator:set-budgets",
  intelligenceStatus: "intelligence:status",
  intelligencePerformance: "intelligence:performance",
  intelligenceOutcomes: "intelligence:outcomes",
  intelligenceRecommend: "intelligence:recommend",
  homeUnderstand: "home:understand",
  homeSideAnswer: "home:side-answer",
  homeSuggestNext: "home:suggest-next",
  browserTeachStart: "browser:teach-start",
  browserTeachStop: "browser:teach-stop",
  browserTeachCount: "browser:teach-count",
  powerKeepAwake: "power:keep-awake",
  intelligencePredictions: "intelligence:predictions",
  intelligenceAnalyzeRun: "intelligence:analyze-run",
  intelligenceDecisions: "intelligence:decisions",
  intelligenceExperiences: "intelligence:experiences",
  intelligenceAddExperience: "intelligence:add-experience",
  intelligenceCorrectExperience: "intelligence:correct-experience",
  intelligencePlaybooks: "intelligence:playbooks",
  intelligenceCorrectPlaybook: "intelligence:correct-playbook",
  intelligenceLearnedWeek: "intelligence:learned-week",
  intelligenceDeleteExperience: "intelligence:delete-experience",
  intelligenceSetFeedback: "intelligence:set-feedback",
  intelligenceRateTurn: "intelligence:rate-turn",
  intelligenceAfterTask: "intelligence:after-task",
  intelligenceFirstJob: "intelligence:first-job",
  intelligenceKeepSchedule: "intelligence:keep-schedule",
  intelligenceSetExcluded: "intelligence:set-excluded",
  intelligenceResources: "intelligence:resources",
  intelligenceRollbackModel: "intelligence:rollback-model",
  intelligenceResetLearning: "intelligence:reset-learning",
  assignmentsOverview: "assignments:overview",
  assignmentsSet: "assignments:set",
  agentTeamAis: "agent:team-ais",
  agentRerunInterrupted: "agent:rerun-interrupted",
  agentDismissInterrupted: "agent:dismiss-interrupted",
  memoryList: "memory:list",
  memorySave: "memory:save",
  memoryDelete: "memory:delete",
  memoryAct: "memory:act",
  memoryExport: "memory:export",
  composioGetStatus: "composio:get-status",
  composioSetApiKey: "composio:set-api-key",
  composioListApps: "composio:list-apps",
  composioConnectApp: "composio:connect-app",
  composioConnectionStatus: "composio:connection-status",
  composioDisconnectApp: "composio:disconnect-app",
  apisList: "apis:list",
  apisDiscover: "apis:discover",
  apisUpdate: "apis:update",
  apisRunTests: "apis:run-tests",
  apisActivate: "apis:activate",
  apisSetEnabled: "apis:set-enabled",
  apisSetAccess: "apis:set-access",
  apisActivity: "apis:activity",
  apisRevoke: "apis:revoke",
  telegramStatus: "telegram:status",
  emailStatus: "email:status",
  phoneSendBrief: "phone:send-brief",
  systemNoticeShow: "system-notice:show",
  suggestForMessage: "suggest:for-message",
  suggestForSteps: "suggest:for-steps",
  suggestAfterTask: "suggest:after-task",
  undoLastChanges: "undo:last-changes",
  undoFiles: "undo:files",
  undoTurn: "undo:turn",
  proofList: "proof:list",
  proofGet: "proof:get",
  proofOpen: "proof:open",
  proofRecovery: "proof:recovery",
  agentStartAnyway: "agent:start-anyway",
  agentAnswerWith: "agent:answer-with",
  chatCompress: "chat:compress",
  checkinGet: "checkin:get",
  checkinSet: "checkin:set",
  checkinUse: "checkin:use",
  emailSave: "email:save",
  emailSetCoworker: "email:set-coworker",
  emailSetReaders: "email:set-readers",
  emailRemove: "email:remove",
  telegramSetToken: "telegram:set-token",
  telegramSetCoworker: "telegram:set-coworker",
  telegramUnpair: "telegram:unpair",
  telegramSetAllowPasswords: "telegram:set-allow-passwords",
  myChromeStatus: "my-chrome:status",
  myChromeSetEnabled: "my-chrome:set-enabled",
  myChromeNewCode: "my-chrome:new-code",
  myChromeOpenFolder: "my-chrome:open-folder",
  hostStatus: "host:status",
  hostSetEnabled: "host:set-enabled",
  hostSetStartWithWindows: "host:set-start-with-windows",
  hostSetAddress: "host:set-address",
  hostSetupTailscale: "host:setup-tailscale",
  hostStartPairing: "host:start-pairing",
  hostCancelPairing: "host:cancel-pairing",
  hostRemoveDevice: "host:remove-device",
  customSkillsList: "custom-skills:list",
  customSkillsAdd: "custom-skills:add",
  customSkillsAddFromDisk: "custom-skills:add-from-disk",
  customSkillsPreviewGithub: "custom-skills:preview-github",
  customSkillsInstallGithub: "custom-skills:install-github",
  customSkillsRemove: "custom-skills:remove",
  customSkillsMarkReviewed: "custom-skills:mark-reviewed",
  customSkillsInstallPack: "custom-skills:install-pack",
  mcpList: "mcp:list",
  mcpSave: "mcp:save",
  mcpImportJson: "mcp:import-json",
  mcpGithubJson: "mcp:github-json",
  mcpSetEnabled: "mcp:set-enabled",
  mcpRemove: "mcp:remove",
  mcpRecheck: "mcp:recheck",
  mcpTest: "mcp:test",
  mcpSetCoworkers: "mcp:set-coworkers",
  mcpAnalyzeGithub: "mcp:analyze-github",
  mcpAddCandidate: "mcp:add-candidate",
  mcpPlanInstall: "mcp:plan-install",
  mcpPlanSkill: "mcp:plan-skill",
  mcpPlanTool: "mcp:plan-tool",
  mcpRunInstall: "mcp:run-install",
  mcpInstallStatus: "mcp:install-status",
  mcpCancelInstall: "mcp:cancel-install",
  mcpSetShared: "mcp:set-shared",
  mcpAddAdapter: "mcp:add-adapter",
  mcpConnectors: "mcp:connectors",
  mcpAddConnector: "mcp:add-connector",
  workflowExport: "workflow:export",
  workflowReadImport: "workflow:read-import",
  workflowGraphsList: "workflow-graphs:list",
  workflowGraphsSave: "workflow-graphs:save",
  workflowGraphsDelete: "workflow-graphs:delete",
  workflowGraphsRun: "workflow-graphs:run",
  workflowGraphsStop: "workflow-graphs:stop",
  workflowGraphsReply: "workflow-graphs:reply",
  workflowGraphsStepIO: "workflow-graphs:step-io",
  workflowGraphsTest: "workflow-graphs:test",
  workflowGraphsVersions: "workflow-graphs:versions",
  learnWindows: "learn:windows",
  learnFolder: "learn:folder",
  learnFile: "learn:file",
  learnStart: "learn:start",
  learnState: "learn:state",
  learnPause: "learn:pause",
  learnNote: "learn:note",
  learnStop: "learn:stop",
  workflowGraphsWebhook: "workflow-graphs:webhook",
  voiceGetState: "voice:get-state",
  voiceInstall: "voice:install",
  voiceCancel: "voice:cancel",
  voiceRemove: "voice:remove",
  voiceSetSettings: "voice:set-settings",
  voiceTranscribe: "voice:transcribe",
  voiceSpeak: "voice:speak",
  voiceEvent: "voice:event",
} as const;

export type DesktopPlatform = "darwin" | "win32" | "linux";

export interface AppInfo {
  name: string;
  version: string;
  platform: DesktopPlatform;
  /** The processor family ("arm64", "x64"); a Mac with Apple silicon shares memory with graphics. */
  arch?: string;
}

export type UpdatePhase =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "up-to-date"
  | "error"
  | "unsupported";

export interface UpdateStatus {
  phase: UpdatePhase;
  currentVersion: string;
  availableVersion: string | null;
  progress: number | null;
  checkedAt: string | null;
  message: string | null;
  /** Why the last step failed, as a fixed word the window can say in the owner's language. */
  failure?: UpdateFailure | undefined;
  /** The plain line to show instead of `message`, where the window has one. */
  note?: "retrying" | "manual" | "installing" | undefined;
  /** How this copy got here; the Store and Scoop update their own copies (A15 point 5). */
  origin?: "installer" | "store" | "scoop" | "other" | undefined;
  lastTry?: UpdateLastTry | undefined;
}

export type UpdateReason =
  | "no-internet"
  | "timeout"
  | "server-busy"
  | "rate-limit"
  | "not-found"
  | "checksum"
  | "signature"
  | "file-in-use"
  | "disk-full"
  | "install-did-not-start"
  | "installer-code"
  | "other";

export interface UpdateFailure {
  where: "check" | "download" | "install";
  reason: UpdateReason;
  /** The HTTP status or the error's code as one short word; never the error's text. */
  kind?: string;
  /** The installer's exit code. */
  code?: number;
}

export type UpdateWay = "on-quit" | "on-start" | "restart-button";

export interface UpdateLastTry {
  version: string;
  at: string;
  ok: boolean;
  way?: UpdateWay;
  reason?: UpdateReason;
  code?: number;
}

export interface ExportResult {
  saved: boolean;
}

export type AiRuntimePhase =
  | "idle"
  | "checking"
  | "available"
  | "updating"
  | "updated"
  | "up-to-date"
  | "error";

export const AI_TOOL_IDS = ["opencode", "codex", "claude", "antigravity"] as const;
export type AiToolId = (typeof AI_TOOL_IDS)[number];

export function isAiToolId(value: unknown): value is AiToolId {
  return typeof value === "string" && AI_TOOL_IDS.includes(value as AiToolId);
}

export interface AiToolUpdate {
  id: AiToolId;
  label: string;
  installed: string | null;
  latest: string | null;
  /** Sahkarmi can install this update itself. */
  managed: boolean;
  /** The command that updates the tool when Sahkarmi cannot do it. */
  command: string | null;
  /** A short, honest note, such as why upstream code is not merged. */
  note: string | null;
  /** The newer version is already downloaded and is used once coworkers are idle. */
  ready?: boolean;
}

export interface AiRuntimeStatus {
  phase: AiRuntimePhase;
  /** Version of the OpenCode runtime the app is running right now. */
  currentVersion: string | null;
  /** Version available for the bundled OpenCode runtime. */
  availableVersion: string | null;
  progress: number | null;
  checkedAt: string | null;
  message: string | null;
  tools: AiToolUpdate[];
}

export type AgentPhase = "idle" | "starting" | "ready" | "restarting" | "blocked" | "stopped";

export type CapabilityState = "ready" | "setup-required" | "unavailable";

/**
 * Other AI agents Sahkarmi drives over the Agent Client Protocol, the same way as OpenCode and
 * Antigravity: each is the vendor's own command-line tool, signed in with the owner's account.
 */
export const ACP_AGENT_PROVIDERS = [
  "cursor",
  "copilot",
  "kimi",
  "cline",
  "qwen",
  "grok",
  "droid",
  "qoder",
  "goose",
  "vibe",
  "kiro",
  "openmodel",
] as const;
export type AcpAgentProviderId = (typeof ACP_AGENT_PROVIDERS)[number];

export const AGENT_PROVIDERS = [
  "codex",
  "claude",
  "antigravity",
  "opencode",
  // Meta Muse route 2: Meta's own `muse` program over its Muse Session Protocol (muse-client.ts).
  "muse",
  ...ACP_AGENT_PROVIDERS,
] as const;
export type AgentProviderId = (typeof AGENT_PROVIDERS)[number];

/**
 * Engines that ship switched off: each is listed, probed and offered only while its Settings >
 * Features switch is on. Off, Sahkarmi behaves exactly as if the engine did not exist.
 */
export const SWITCHED_PROVIDERS: Partial<Record<AgentProviderId, string>> = {
  openmodel: "engine-open-model",
};

/** The feature switch an engine needs, or null for engines that are always offered. */
export function providerFeatureId(provider: AgentProviderId): string | null {
  return SWITCHED_PROVIDERS[provider] ?? null;
}

export function isAcpAgentProvider(value: unknown): value is AcpAgentProviderId {
  return typeof value === "string" && ACP_AGENT_PROVIDERS.includes(value as AcpAgentProviderId);
}

export function isAgentProvider(value: unknown): value is AgentProviderId {
  return typeof value === "string" && AGENT_PROVIDERS.includes(value as AgentProviderId);
}

/**
 * AIs whose own tool has a documented sign-out command Sahkarmi can run (checked against each
 * vendor's documentation on 18 Nov 2026): `codex logout`, `claude auth logout`, Cursor's
 * `agent logout` and `kiro-cli logout`.
 */
export const DISCONNECTABLE_PROVIDERS: readonly AgentProviderId[] = [
  "codex",
  "claude",
  "cursor",
  "kiro",
  // `muse logout` (dev.meta.ai/docs/muse-code/auth, 19 Dec 2026).
  "muse",
];

/** AIs that can only be signed out inside their own window, by typing /logout there. */
export const SIGN_OUT_IN_OWN_APP: readonly AgentProviderId[] = ["copilot", "kimi", "qoder"];

/** Human-facing provider names. OpenCode is bundled with Sahkarmi and has free models. */
export const PROVIDER_LABELS: Record<AgentProviderId, string> = {
  codex: "ChatGPT (Codex)",
  claude: "Claude",
  opencode: "OpenCode (free)",
  antigravity: "Google Antigravity",
  muse: "Meta Muse",
  cursor: "Cursor",
  copilot: "GitHub Copilot",
  kimi: "Kimi Code",
  cline: "Cline",
  qwen: "Qwen Code",
  grok: "Grok Build",
  droid: "Factory Droid",
  qoder: "Qoder",
  goose: "Goose",
  vibe: "Mistral Vibe",
  kiro: "Kiro",
  openmodel: "Open Interpreter",
};
export type AgentProviderState =
  | "not-started"
  | "checking"
  | "available"
  | "sign-in-required"
  | "not-installed"
  | "outdated"
  | "error";

export interface AgentProviderStatus {
  id: AgentProviderId;
  state: AgentProviderState;
  version: string | null;
  message: string | null;
  email?: string | null;
  /** While it starts: since when (ms), and how long the last start took on this PC. */
  startingSince?: number;
  /** While it starts: its program answers and its sign-in is being checked. */
  startStage?: "sign-in";
  usualStartMs?: number;
  /** When a provider whose limit ran out will be tried again. */
  limitedUntil?: string | null;
  /** False when this AI cannot use Sahkarmi's own tools (browser, team, desktop) (A11 G5.3). */
  sahkarmiTools?: boolean;
  /** Why it needs a sign-in, shown in the person's language: its stored sign-in stopped working. */
  reason?: "sign-in-ended" | null;
}

export interface AppSetupState {
  completed: boolean;
  preferredProvider: AgentProviderId | null;
}

export interface SaveSetupInput {
  preferredProvider: AgentProviderId;
}

export type MacPermissionId = "screen-recording" | "accessibility";
export type MacPermissionState = "not-determined" | "granted" | "denied" | "restricted" | "unknown";

export interface MacPermissionsState {
  screenRecording: MacPermissionState;
  accessibility: MacPermissionState;
}

export type AgentAuthState =
  | { kind: "unknown" }
  | { kind: "signed-out" }
  | { kind: "unsupported"; accountType: string }
  | { kind: "chatgpt"; email: string | null }
  | { kind: "claude"; email: string | null }
  | { kind: "opencode"; email: string | null }
  | { kind: "antigravity"; email: string | null; tier?: string | null }
  | { kind: "muse"; email: string | null }
  | { kind: AcpAgentProviderId; email: string | null };

export interface AccountUsageWindow {
  usedPercent: number;
  windowDurationMins: number | null;
  resetsAt: number | null;
}

export interface AccountUsageLimit {
  id: string;
  primary: AccountUsageWindow | null;
  secondary: AccountUsageWindow | null;
}

export interface AccountUsage {
  limits: AccountUsageLimit[];
}

/**
 * How trustworthy a usage number is. verified: reported by the provider for this account.
 * estimated: computed by the provider or Sahkarmi, not a billing statement. unavailable: the
 * provider does not expose it. stale: last verified value is too old to rely on.
 */
export type UsageDataLabel = "verified" | "estimated" | "unavailable" | "stale";

export interface UsageLimitWindow {
  id: string;
  /** e.g. "5-hour window", "Weekly". */
  label: string;
  usedPercent: number | null;
  resetsAt: string | null;
  status: "ok" | "warning" | "limited" | "unknown";
  source: string;
  observedAt: string;
  dataLabel: UsageDataLabel;
}

export interface ProviderUsageSummary {
  provider: AgentProviderId;
  connection: AgentProviderState | "unknown";
  plan: string | null;
  limits: UsageLimitWindow[];
  limitsLabel: UsageDataLabel;
  limitsNote: string;
  tokensToday: number | null;
  tokens7d: number | null;
  tokens30d: number | null;
  tokensLabel: UsageDataLabel;
  costUsd30d: number | null;
  costLabel: UsageDataLabel;
  context: { used: number; size: number; observedAt: string } | null;
  lastActivityAt: string | null;
}

export interface UsageDay {
  date: string;
  provider: AgentProviderId;
  tokens: number;
  costUsd: number | null;
}

export interface UsageByBot {
  botId: string;
  provider: AgentProviderId;
  tokens30d: number;
  turns30d: number;
  lastAt: string;
}

export interface UsageAlert {
  id: string;
  level: "info" | "warning" | "critical";
  provider: AgentProviderId;
  message: string;
}

export interface UsageOverview {
  generatedAt: string;
  providers: ProviderUsageSummary[];
  days: UsageDay[];
  bots: UsageByBot[];
  alerts: UsageAlert[];
  /** First day Sahkarmi recorded usage on this computer. */
  ledgerSince: string | null;
  /** Each own AI (Settings > Your own AI) on its own row, from the tokens OpenCode reports. */
  ownAi?: OwnAiUsage[];
}

export interface OwnAiUsage {
  /** The connection's OpenCode provider id, as in OwnAiConnection.providerId. */
  providerId: string;
  tokensToday: number;
  tokens7d: number;
  tokens30d: number;
  turns30d: number;
  lastAt: string;
}

export const FEATURE_CATEGORIES = ["core", "providers", "workspace", "business", "labs"] as const;
export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

/** What a feature needs. Data only: a requirement can never carry code or a download. */
export type FeatureRequirement =
  | { type: "provider"; provider: AgentProviderId }
  | { type: "any-provider" }
  | { type: "platform"; platforms: DesktopPlatform[] }
  | { type: "app-version"; minimum: string };

export type FeatureAvailability = "available" | "needs-setup" | "unavailable" | "coming-later";

export interface FeatureState {
  id: string;
  name: string;
  description: string;
  category: FeatureCategory;
  /** built-in: shipped in this app. catalogue: announced in an imported list, not installed. */
  origin: "built-in" | "catalogue";
  availability: FeatureAvailability;
  reason: string | null;
  enabled: boolean;
  /** Owner can switch it off (core safety features cannot be). */
  canDisable: boolean;
}

export interface FeatureManifestPreview {
  ok: boolean;
  errors: string[];
  added: Array<{ id: string; name: string }>;
  changed: Array<{ id: string; name: string; change: string }>;
  ignored: Array<{ id: string; reason: string }>;
  catalogueVersion: string | null;
}

export type IntegrationSupport =
  | "supported"
  | "manual-import"
  | "browser-assisted"
  | "not-supported";

export interface BusinessIntegration {
  id: string;
  name: string;
  support: IntegrationSupport;
  summary: string;
  /** What access an official integration would need. */
  accessNeeded: string;
  /** What works today without breaking the platform's rules. */
  workaround: string;
}

export type TargetPeriod = "weekly" | "monthly" | "quarterly" | "yearly";

/** Owner-defined goal. Never mixed with provider quotas or platform data. */
export interface BusinessTarget {
  id: string;
  title: string;
  metric: string;
  unit: string;
  targetValue: number;
  /** Entered by the owner (or a coworker after approval); null until reported. */
  currentValue: number | null;
  period: TargetPeriod;
  dueDate: string | null;
  botId: string | null;
  notes: string;
  updatedAt: string;
  /** Earlier progress, oldest first. */
  history?: Array<{ at: string; value: number }>;
}

export interface SaveBusinessTargetInput {
  id?: string;
  title: string;
  metric: string;
  unit: string;
  targetValue: number;
  currentValue: number | null;
  period: TargetPeriod;
  dueDate: string | null;
  botId: string | null;
  notes: string;
}

export type ExternalDestination = "agent-setup" | "feedback" | "message" | "tailscale-download";

export interface AgentStatus {
  phase: AgentPhase;
  cliVersion: string | null;
  auth: AgentAuthState;
  providers?: AgentProviderStatus[];
  /** When every AI was looked at last (Settings > AI & models says so). */
  providersCheckedAt?: string;
  capabilities: {
    chat: CapabilityState;
    browser: CapabilityState;
    computerUse: CapabilityState;
  };
  message: string | null;
  fullAccess: true;
}

export interface BotSummary {
  id: string;
  workspaceId: string;
  name: string;
  role: string;
  description: string;
  notifications: boolean;
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
  threadId: string | null;
  workspacePath: string;
  preview: string;
  updatedAt: string | null;
  avatarShape: BotAvatarShape;
  avatarColor: BotAvatarColor;
  avatarModel?: CrewAvatar | null;
  template?: BotTemplateRef;
  /** Came in a file from someone else: the name they typed ("" when they gave none). */
  sharedBy?: string;
  publishingAccounts?: PublishingAccount[];
  pendingRuntime?: PendingBotRuntime | null;
  folderId?: string | null;
  branchedFrom?: BranchOrigin | null;
}

export interface BranchOrigin {
  botId: string;
  name: string;
  messageId: string;
  createdAt: string;
}

export interface BranchConversationInput {
  botId: string;
  messageId: string;
}

/** A coworker's standing rules file, read from its folder. */
export interface CoworkerInstructionsView {
  file: "AGENTS.md" | "CLAUDE.md";
  folder: string;
  text: string;
  hash: string;
  exists: boolean;
}

export interface SaveInstructionsInput {
  botId: string;
  text: string;
  /** The hash the editor loaded; null replaces whatever is there. */
  expectedHash: string | null;
}

/** A folder in the sidebar; folders nest to three levels inside one workspace. */
export interface SidebarFolder {
  id: string;
  workspaceId: string;
  name: string;
  parentId: string | null;
}

export const MAX_FOLDER_DEPTH = 3;

export interface CreateFolderInput {
  workspaceId: string;
  name: string;
  parentId: string | null;
}

export interface PendingBotRuntime {
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
}

export const SOCIAL_PLATFORMS = ["facebook", "instagram", "linkedin"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface PublishingAccount {
  platform: SocialPlatform;
  /** "browser": signed in to this coworker's browser. "composio": a connected app account. */
  source: "browser" | "composio";
  /** The platform's own account id (browser) or the Composio connection id. */
  accountId: string;
  boundAt: string;
}

/**
 * Which Marketplace template and version a coworker came from, and a hash of the brief it was
 * given, so a newer template can update it without overwriting the owner's own edits.
 */
export interface BotTemplateRef {
  id: string;
  version: number;
  briefHash: string;
}

export function isBotTemplateRef(value: unknown): value is BotTemplateRef {
  if (typeof value !== "object" || value === null) return false;
  const ref = value as Record<string, unknown>;
  return (
    typeof ref.id === "string" &&
    /^[a-z0-9][a-z0-9-]{0,79}$/.test(ref.id) &&
    typeof ref.version === "number" &&
    Number.isInteger(ref.version) &&
    ref.version > 0 &&
    typeof ref.briefHash === "string" &&
    /^[0-9a-f]{8}$/.test(ref.briefHash)
  );
}

export const AGENT_MODELS = [
  "gpt-5.6-luna",
  "gpt-5.6-terra",
  "gpt-5.6-sol",
  "claude-fable-5",
  "claude-opus-5",
  "claude-sonnet-5",
  "opencode-free",
  "opencode-default",
  "antigravity-default",
] as const;
export type KnownAgentModelId = (typeof AGENT_MODELS)[number];
export type AgentModelId = KnownAgentModelId | `${AgentProviderId}:${string}`;

export const AGENT_REASONING_EFFORTS = [
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
] as const;
export type AgentReasoningEffort = (typeof AGENT_REASONING_EFFORTS)[number];

export interface AgentModelOption {
  id: AgentModelId;
  name: string;
  description: string;
  defaultReasoningEffort: AgentReasoningEffort;
  supportedReasoningEfforts: AgentReasoningEffort[];
}

export const BOT_AVATAR_SHAPES = [
  "blob",
  "pebble",
  "squircle",
  "tablet",
  "wedge",
  "hex",
  "cloud",
  "teardrop",
] as const;
export type BotAvatarShape = (typeof BOT_AVATAR_SHAPES)[number];

export const BOT_AVATAR_COLORS = [
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "cyan",
  "blue",
  "violet",
  "magenta",
  "gray",
] as const;
export type BotAvatarColor = (typeof BOT_AVATAR_COLORS)[number];

/** The five 3D crew robots a coworker can use as its face instead of a drawn shape. */
export const CREW_AVATARS = ["startup", "publisher", "outreach", "mailer", "whatsapp"] as const;
export type CrewAvatar = (typeof CREW_AVATARS)[number];

export function isCrewAvatar(value: unknown): value is CrewAvatar {
  return typeof value === "string" && CREW_AVATARS.includes(value as CrewAvatar);
}

const PROVIDER_PREFIX_PATTERN = /^[a-z]+$/;
const PROVIDER_MODEL_REST_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,179}$/;

/** A built-in model id, or `<provider>:<model>` for a model a provider reported itself. */
export function isAgentModel(value: unknown): value is AgentModelId {
  if (typeof value !== "string") return false;
  if ((AGENT_MODELS as readonly string[]).includes(value)) return true;
  const colon = value.indexOf(":");
  if (colon <= 0) return false;
  const prefix = value.slice(0, colon);
  if (!PROVIDER_PREFIX_PATTERN.test(prefix)) return false;
  if (!(AGENT_PROVIDERS as readonly string[]).includes(prefix)) return false;
  return PROVIDER_MODEL_REST_PATTERN.test(value.slice(colon + 1));
}

/**
 * Models from providers Sahkarmi no longer ships (Gemini CLI was removed in 0.6.0). A saved coworker on
 * one of these moves to the bundled free model instead of being treated as corrupt.
 */
export function legacyModelReplacement(model: unknown): AgentModelId | null {
  if (typeof model !== "string") return null;
  return model === "gemini-auto" ||
    model === "gemini-pro" ||
    model === "gemini-flash" ||
    model.startsWith("gemini:")
    ? "opencode-free"
    : null;
}

export function isClaudeModel(model: AgentModelId): boolean {
  return providerForModel(model) === "claude";
}

export function modelWireId(model: AgentModelId): string {
  const prefix = model.slice(0, Math.max(model.indexOf(":"), 0));
  return AGENT_PROVIDERS.some((provider) => provider === prefix)
    ? model.slice(model.indexOf(":") + 1)
    : model;
}

export function modelIdForProvider(provider: AgentProviderId, wireId: string): AgentModelId | null {
  const known = AGENT_MODELS.find((model) => model === wireId);
  if (known && providerForModel(known) === provider) return known;
  const id = `${provider}:${wireId}`;
  return isAgentModel(id) ? id : null;
}

export function providerForModel(model: AgentModelId): AgentProviderId {
  const prefix = model.split(":", 1)[0];
  if (AGENT_PROVIDERS.some((provider) => provider === prefix)) return prefix as AgentProviderId;
  if (model.startsWith("claude-")) return "claude";
  if (model.startsWith("opencode-")) return "opencode";
  if (model.startsWith("antigravity-")) return "antigravity";
  return "codex";
}

/** The model a new coworker gets when this provider is the one available. */
export const DEFAULT_MODEL_FOR_PROVIDER: Record<AgentProviderId, AgentModelId> = {
  codex: "gpt-5.6-sol",
  claude: "claude-opus-5",
  opencode: "opencode-free",
  antigravity: "antigravity-default",
  muse: "muse:default",
  ...(Object.fromEntries(
    ACP_AGENT_PROVIDERS.map((provider): [AcpAgentProviderId, AgentModelId] => [
      provider,
      `${provider}:default`,
    ]),
  ) as Record<AcpAgentProviderId, AgentModelId>),
};

/** "<agent>:default" keeps whatever model the agent itself is set to use. */
export const ACP_AGENT_DEFAULT_MODEL = "default";

export function isReasoningEffort(value: unknown): value is AgentReasoningEffort {
  return (
    typeof value === "string" && (AGENT_REASONING_EFFORTS as readonly string[]).includes(value)
  );
}

export function isAvatarShape(value: unknown): value is BotAvatarShape {
  return typeof value === "string" && (BOT_AVATAR_SHAPES as readonly string[]).includes(value);
}

export function isAvatarColor(value: unknown): value is BotAvatarColor {
  return typeof value === "string" && (BOT_AVATAR_COLORS as readonly string[]).includes(value);
}

export interface UpdateBotInput {
  botId: string;
  name?: string;
  role?: string;
  description?: string;
  notifications?: boolean;
  model?: AgentModelId;
  reasoningEffort?: AgentReasoningEffort;
  avatarShape?: BotAvatarShape;
  avatarColor?: BotAvatarColor;
  avatarModel?: CrewAvatar | null;
  template?: BotTemplateRef;
  /** Set by the app when a coworker comes from a file; never read from the window. */
  sharedBy?: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  createdAt: string;
  /** The coworker the owner made CEO: it coordinates every other coworker in this workspace. */
  ceoBotId?: string | null;
}

/** What happens to a workspace's coworkers when it is deleted. */
export interface DeleteWorkspaceInput {
  workspaceId: string;
  /** Move them to this workspace, or null to delete them with it. */
  moveCoworkersTo: string | null;
}

/**
 * Authority to decide coworkers' approvals. It only ever starts with the owner, who grants the
 * CEO named categories for a limited time; the CEO can pass on part of that to an employee.
 */
export interface ApprovalAuthorityGrant {
  id: string;
  workspaceId: string;
  botId: string;
  categories: ApprovalCategory[];
  /** "owner", or the id of the CEO that passed it on. */
  grantedBy: string;
  /** The grant this was passed on from; revoking that one ends this one too. */
  parentGrantId: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface GrantApprovalAuthorityInput {
  workspaceId: string;
  categories: ApprovalCategory[];
  hours: number;
}

export interface WorkspaceState {
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string;
  /** Sidebar folders of every workspace, in display order (always sent by the app). */
  folders?: SidebarFolder[];
}

/** Live status shown as a dot next to each coworker in the team list. */
export type CoworkerStatus = "idle" | "working" | "waiting" | "error";

export const APPROVAL_CATEGORIES = ["payment", "message", "submission", "data", "other"] as const;
export type ApprovalCategory = (typeof APPROVAL_CATEGORIES)[number];
/**
 * "expired" is distinct from "rejected": the owner never answered, so the action did not run.
 * A missing answer must never read as consent, nor as a deliberate refusal.
 */
export type ApprovalStatus = "pending" | "approved" | "rejected" | "expired";

/** Coarse risk band derived from the permission category; shown in Telegram summaries. */
export const APPROVAL_RISK_LEVELS = ["low", "medium", "high"] as const;
export type ApprovalRiskLevel = (typeof APPROVAL_RISK_LEVELS)[number];

/** What a yes covers, taken from the call itself; any difference asks again. */
export interface ApprovalCover {
  account: string | null;
  receivers: string[];
  /** Decimal text. */
  amount: string | null;
  currency: string | null;
  /** The site, app or file. */
  target: string | null;
  /** A short mark of the whole content. */
  fingerprint: string;
}

export interface ApprovalRequest {
  id: string;
  botId: string;
  title: string;
  details: string;
  category: ApprovalCategory;
  amount: string | null;
  status: ApprovalStatus;
  createdAt: string;
  decidedAt: string | null;
  note: string | null;
  /**
   * "action": a coworker asked before doing something (its turn continues later).
   * "permission": the app paused a tool call until the owner decides.
   */
  kind?: "action" | "permission";
  permissionCategory?: PermissionCategory;
  /** The exact command or tool call, shown folded under "Technical details". */
  technical?: string;
  /** Which workspace the asking coworker belongs to, so a remote decision names the right one. */
  workspaceId?: string;
  /** The coworker's turn this request belongs to, when it was raised inside one. */
  taskId?: string | null;
  /** After this moment the request is dead: it can be read, never approved. */
  expiresAt?: string | null;
  /** How risky the action is, derived from permissionCategory. Never widens the policy. */
  riskLevel?: ApprovalRiskLevel;
  /** Who decided: "desktop", "telegram:<numeric user id>" or "coworker:<bot id>". Audit only. */
  decidedBy?: string | null;
  /** The coworker holding authority for this request, told about it. The owner can always decide. */
  routedToBotId?: string | null;
  /** Only the owner can decide this (binding an account, for one). Never routed or delegated. */
  ownerOnly?: boolean;
  /**
   * A spoken yes does not count (critical steps asked from Hands-on): the owner answers on the
   * phone or with the Allow button. A recording or a web page can say "yes, allow".
   */
  noVoice?: boolean;
  covers?: ApprovalCover;
  /** The one call this yes allowed has begun; it never counts a second time, even after a restart. */
  usedAt?: string;
  /** Set on a request to bind this account; approving it binds it. */
  bindsAccount?: PublishingAccount;
  /** When Telegram accepted the notification for this request. */
  notifiedAt?: string | null;
  /** Why the Telegram notification could not be delivered, if it failed. */
  deliveryError?: string | null;
  /** Where the request came from ("approval-provenance"). Absent on older requests. */
  provenance?: ApprovalProvenance;
}

/**
 * "Where this request came from" on an approval card. `label` is data (a coworker's name, a
 * site's domain, an app's name), never instructions; the card words it by `kind`.
 */
export interface ApprovalProvenance {
  kind:
    | "owner"
    | "remote"
    | "routine"
    | "schedule"
    | "team-run"
    | "coworker"
    | "system"
    | "web"
    | "app"
    | "file";
  label?: string;
}

/** Operations the permission engine distinguishes. Order is the Settings display order. */
export const PERMISSION_CATEGORIES = [
  "research",
  "file_read",
  "file_create",
  "file_modify",
  "file_delete",
  "shell",
  "browser_navigation",
  "browser_interaction",
  "desktop_control",
  "downloads",
  "external_messages",
  "publication",
  "business_actions",
  "payments",
  "account_settings",
  "official_forms",
  "app_updates",
] as const;
export type PermissionCategory = (typeof PERMISSION_CATEGORIES)[number];

/**
 * ask: owner approves each action · auto: allowed · workspace: allowed inside the coworker's
 * folder and Shared, asked elsewhere · deny: always blocked.
 */
export const PERMISSION_LEVELS = ["ask", "auto", "workspace", "deny"] as const;
export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

/** High-impact categories: never "auto"; only ask, deny, or a narrow time-limited grant. */
export const SENSITIVE_PERMISSION_CATEGORIES: readonly PermissionCategory[] = [
  "external_messages",
  "publication",
  "business_actions",
  "payments",
  "account_settings",
  "official_forms",
];

export interface PermissionGrant {
  id: string;
  category: PermissionCategory;
  /** null = any coworker. */
  botId: string | null;
  expiresAt: string;
  /** null = unlimited uses until expiry. */
  usesLeft: number | null;
  note: string;
  createdAt: string;
  /** "Always allow" (after three allows): no end; removed only by the owner. */
  always?: boolean;
}

/** Progress of a one-click "Connect" for an AI provider. */
export interface ProviderSetupState {
  provider: AgentProviderId;
  /**
   * installing: downloading the provider's tool. waiting: sign-in page is open in the browser.
   * needs-code: paste the code the sign-in page shows. terminal: finish in the opened window.
   */
  phase:
    | "idle"
    | "installing"
    | "waiting"
    | "needs-code"
    | "needs-api-key"
    | "terminal"
    | "checking"
    | "connected"
    | "failed";
  message: string | null;
  /** The provider's own sign-in link, shown in case the browser did not open. */
  url: string | null;
  /** A device sign-in's code to enter on the provider's page (Muse Code). */
  userCode?: string | null;
  /** Muse Code is missing and Sahkarmi may get it from Meta on the person's click. */
  installable?: boolean;
  progress: number | null;
}

/** One Google account Gemini (Antigravity) can use. */
export interface GeminiAccount {
  id: string;
  email: string | null;
  tier: string | null;
  signedIn: boolean;
  /** The account coworkers on Gemini use now. */
  active: boolean;
}

export interface GeminiAccountsState {
  accounts: GeminiAccount[];
}

/** A message the owner pinned in a chat; keeps its text so the pin bar can show it. */
export interface PinnedMessage {
  botId: string;
  messageId: string;
  text: string;
  pinnedAt: string;
}

export interface PinsDesktopApi {
  list: (botId: string) => Promise<PinnedMessage[]>;
  /** Pins the message, or unpins it when it is pinned. Returns the chat's pins, newest first. */
  toggle: (input: { botId: string; messageId: string; text: string }) => Promise<PinnedMessage[]>;
}

/** AIs that can keep more than one signed-in account in Sahkarmi. */
export type AiAccountProvider = "codex" | "claude" | "muse";

export interface AiAccount {
  id: string;
  email: string | null;
  /** The account coworkers on this AI use now. */
  active: boolean;
  /** Set while this account rests after reaching its usage limit. */
  restingUntil: string | null;
}

export interface AiAccountsState {
  providers: Record<AiAccountProvider, { accounts: AiAccount[]; adding: boolean }>;
}

export interface AiAccountsDesktopApi {
  list: () => Promise<AiAccountsState>;
  /** Keeps the account in use and starts a fresh sign-in for another one. */
  add: (provider: AiAccountProvider) => Promise<AiAccountsState>;
  /** Coworkers on this AI use this account from now on (the AI restarts on it). */
  use: (provider: AiAccountProvider, id: string) => Promise<AiAccountsState>;
  remove: (provider: AiAccountProvider, id: string) => Promise<AiAccountsState>;
}

export interface GeminiAccountsDesktopApi {
  list: () => Promise<GeminiAccountsState>;
  /** Adds a Google account and starts its sign-in; progress arrives as provider-setup events. */
  add: () => Promise<GeminiAccountsState>;
  signIn: (id: string) => Promise<GeminiAccountsState>;
  /** Gemini coworkers use this account from now on (Google's server restarts on it). */
  use: (id: string) => Promise<GeminiAccountsState>;
  remove: (id: string) => Promise<GeminiAccountsState>;
}

export interface ProviderSetupDesktopApi {
  list: () => Promise<ProviderSetupState[]>;
  /** `install`: the person pressed "Install and connect" (Meta Muse only). */
  connect: (
    provider: AgentProviderId,
    request?: { install?: boolean },
  ) => Promise<ProviderSetupState>;
  submitCode: (provider: AgentProviderId, code: string) => Promise<ProviderSetupState>;
  /** Stops a sign-in that is waiting (Meta Muse: its device code is abandoned). */
  cancel?: (provider: AgentProviderId) => Promise<void>;
  setApiKey: (provider: AgentProviderId, apiKey: string) => Promise<ProviderSetupState>;
  check: (provider: AgentProviderId) => Promise<ProviderSetupState>;
  /** Signs Sahkarmi out of the provider; coworkers, chats and files stay as they are. */
  disconnect: (provider: AgentProviderId) => Promise<ProviderSetupState>;
  onEvent: (listener: (state: ProviderSetupState) => void) => () => void;
}

/** Extra questions, each its own switch and all off (A11 G2). "fence" is layer 3, Mac and Linux. */
export const PROTECTIONS = [
  ...(["system", "delete-outside", "install-all", "after-outside", "fence"] as const),
] as const;
export type Protection = (typeof PROTECTIONS)[number];

export interface PermissionPolicyState {
  levels: Record<PermissionCategory, PermissionLevel>;
  grants: PermissionGrant[];
  /**
   * Auto mode: everyday work (files anywhere, commands, browsing, downloads) never asks.
   * Money, messages, publishing, orders, account changes and government forms still ask,
   * and anything set to "Block" stays blocked.
   */
  autoMode: boolean;
  /**
   * "Ask me less": everyday steps on this computer run by themselves (making and changing
   * files, downloads, ordinary commands). Deleting, installing, internet commands, messages,
   * posting, money, account changes and government forms still ask. Narrower than auto mode.
   */
  askLess?: boolean;
  /**
   * A11 G2, "How much should coworkers ask?": "least" asks only for the six business kinds,
   * files of keys or passwords and commands that wipe or format; "balanced" follows the levels
   * (today's rules); "every" asks for everything. Absent: "balanced" (existing settings kept).
   */
  askStyle?: "least" | "balanced" | "every";
  /** "More protection (optional)": only what the owner switched on himself. */
  protections?: Protection[];
  /** Which engine moves the mouse when a coworker controls this PC (Windows). */
  desktopEngine?: DesktopEngine;
  /** True when the Hands-on helper is on this computer, so the choice is offered. */
  handsOnAvailable?: boolean;
  /** The helper's on-demand download for this computer (Windows x64, Mac). */
  handsOnHelper?: HandsOnHelperState;
}

export interface HandsOnHelperState {
  supported: boolean;
  installed: boolean;
  /** Downloaded (Settings may remove it); a bundled or development copy is not. */
  downloaded: boolean;
  /** Size of the download offered for this computer; null when none is offered. */
  sizeBytes: number | null;
  phase: "idle" | "downloading" | "failed";
  receivedBytes: number;
  message: string | null;
}

export type DesktopEngine = "standard" | "handson";

/** Sahkarmi Hands-on Live: the screen watcher and what this computer can run. */
export interface LiveStatus {
  screen: { on: boolean; changedAt: number | null; looks: number };
  /** A provider's realtime session, when one runs: what has been streamed to it. */
  realtime?: { audioChunks: number; audioDropped: number; frames: number };
  hardware: {
    tier: "light" | "standard" | "strong";
    cores: number;
    totalGb: number;
    freeGb: number;
    dedicatedGpu: boolean;
    screenIntervalMs: number;
  };
}

export interface LiveDesktopApi {
  status: () => Promise<LiveStatus>;
  /** Starts watching the screen (Live on). */
  start: () => Promise<LiveStatus>;
  /** Stops watching and lets go of the last frame (Live off); the coworker's Live authority ends. */
  stop: (botId?: string) => Promise<LiveStatus>;
  /**
   * Asks once (card, or a spoken "yes") to use this PC for the whole Live session; routine steps
   * then run without asking. Send, pay, post and delete still ask each time.
   */
  /** `sessionId` names this Live session; spoken answers must carry it (decideByVoice). */
  authorize: (botId: string, sessionId: string) => Promise<{ allowed: boolean; reason: string }>;
  /**
   * A spoken "yes"/"no": answers the one request this Live session's coworker raised during the
   * session and already showed when the owner began speaking; nothing when there are several.
   */
  decideByVoice: (input: { sessionId: string; approve: boolean; heardAt: number }) => Promise<{
    decided: boolean;
    reason?: "no-session" | "none" | "several" | "phone-or-button";
  }>;
  /**
   * The current screen for the next message, as draft attachments: the picture (when it changed
   * since the last one sent, or `force`) and the screen's words read on this computer.
   */
  attachScreen: (force?: boolean) => Promise<DraftAttachment[]>;
  /** Saved "Your own AI" keys that can run Live with the provider's realtime model. */
  realtimeOptions: () => Promise<LiveRealtimeOption[]>;
  /** Starts the realtime session (the key stays in the main process). */
  realtimeStart: (connectionId: string, botName: string) => Promise<{ inputRate: number }>;
  /** One microphone chunk: 16-bit mono PCM, base64, at the session's input rate. */
  realtimeAudio: (pcm16: string) => Promise<void>;
  /** Tells the model something in words (for example the coworker's finished reply). */
  realtimeText: (text: string) => Promise<void>;
  realtimeStop: () => Promise<void>;
  /** The window's answer to an app-command request of the live model. */
  appReply?: (requestId: string, text: string) => Promise<void>;
  /**
   * A spoken app command that needs the owner's OK (Part C, levels 2 and 3): the normal approval
   * card, answered by voice (level 2 only), phone or Allow. Resolves when it is decided.
   */
  askCommand?: (input: {
    sessionId: string;
    title: string;
    details: string;
    critical: boolean;
  }) => Promise<{ approved: boolean; reason?: string }>;
  onRealtimeEvent: (listener: (event: LiveRealtimeEvent) => void) => () => void;
  /** The Live session reports a change to the main process, which owns Live's state. */
  report: (
    sessionId: string,
    change: Partial<Omit<LiveHubState, "seq" | "sessionId">>,
  ) => Promise<boolean>;
  /** The whole state, for a window that opens or reloads. */
  hubState: () => Promise<LiveHubState>;
  onHubState: (listener: (state: LiveHubState) => void) => () => void;
  /** A command from any window (chat, panel, shortcut); one id runs once. */
  command: (command: LiveCommand) => Promise<boolean>;
  /**
   * Commands meant for this window: "start" and "open-chat" go to the main window (it knows the
   * team), the others to the pop-up that runs the session.
   */
  onCommand: (listener: (command: LiveCommand) => void) => () => void;
  /**
   * An instant command (scroll, tab, back, open, show or click by exact name) for this Live
   * session's coworker, run without an AI through the same desktop checks as a coworker step.
   */
  instant: (
    sessionId: string,
    command: LiveInstantCommand,
  ) => Promise<{ done: boolean; reason: string }>;
  /**
   * Read-only: the app in front (never Sahkarmi) and whether it has exactly one control by this
   * name, so a spoken "open Settings" can ask which one is meant. Null when Sahkarmi is in front.
   */
  frontControl?: (
    sessionId: string,
    name: string,
  ) => Promise<{ app: string; found: boolean } | null>;
  /** Main window: what the pop-up needs to know now (B0); null when it is closed. */
  setContext?: (context: LiveContext) => Promise<void>;
  /** Pop-up: the latest of it, then every change. */
  context?: () => Promise<LiveContext | null>;
  onContext?: (listener: (context: LiveContext) => void) => () => void;
  /** Pop-up: asks the main window to find, run, undo or describe one of the app's commands. */
  app?: (call: LiveAppCall) => Promise<unknown>;
  onAppCall?: (listener: (id: string, call: LiveAppCall) => void) => () => void;
  appAnswer?: (id: string, result: unknown, showWindow: boolean) => Promise<void>;
  /** Pop-up: the request it shows now, so a spoken yes can only mean that one. */
  approvalShown?: (approvalId: string | null) => Promise<void>;
  /** Pop-up: the height its content needs; the window grows for it, within its limits. */
  fitPopup?: (height: number) => Promise<void>;
  closePopup?: () => Promise<void>;
  /** Measured latencies, for the log (end of speech to the first action). */
  timing: (kind: string, ms: number) => Promise<void>;
  shortcut: () => Promise<HandsOnShortcutState>;
  setShortcut: (change: {
    accelerator?: string;
    enabled?: boolean;
  }) => Promise<HandsOnShortcutState>;
}

export type LiveHubPhase =
  | "off"
  | "preparing"
  | "authorizing"
  | "listening"
  | "hearing"
  | "thinking"
  | "speaking"
  | "error";

export interface LiveHubState {
  seq: number;
  sessionId: string | null;
  botId: string | null;
  botName: string | null;
  phase: LiveHubPhase;
  heard: string;
  doing: string;
  micPaused: boolean;
  problem: string | null;
}

export interface LiveCommand {
  id: string;
  type: "start" | "stop" | "end" | "mute" | "unmute" | "open-chat" | "learn";
  botId?: string;
}

/** A coworker as the main window has it, with its portrait; the pop-up only shows it. */
export interface LivePerson {
  id: string;
  name: string;
}

/** What the Open Dive pop-up knows of the app: sent by the main window, never changed there. */
export interface LiveContext {
  /** Goes up for each "start": a new number starts listening. */
  nonce: number;
  /** The coworker for work on this PC: the one chosen, else the last one used. */
  bot: LivePerson | null;
  /** Whether the person chose that coworker ("Talk to this coworker"). */
  chosen: boolean;
  team: { id: string; name: string; role?: string }[];
  busy: boolean;
  turnId: string | null;
  /** The running turn's steps, slim: only what the card and its timing need. */
  steps: { turnId?: string; tool?: { name: string }; author?: string; body?: string }[];
  latestReply: { id: string; body: string } | null;
  /**
   * What the coworker said since the person's last words, also while its job goes on. `whole`:
   * it has gone on to something else, so the words will not grow any more.
   */
  answer: { id: string; body: string; whole: boolean } | null;
  /** The request to show (one at a time), how many wait, and who asks. */
  approval: ApprovalRequest | null;
  approvalBot: LivePerson | null;
  waiting: number;
  secureWaiting: boolean;
  /** A command that waited for the owner's OK has an answer now. */
  line: { id: number; text: string; undo: string | null } | null;
}

export type LiveAppCall =
  | { fn: "place"; said: string }
  | { fn: "find"; query: string }
  | { fn: "run"; id: string; args?: Record<string, string>; sessionId?: string }
  | { fn: "undo"; token: string }
  | { fn: "describe" };

export type LiveInstantCommand =
  | { kind: "scroll"; direction: "down" | "up" }
  | { kind: "tab"; direction: "next" | "previous" }
  | { kind: "back" }
  | { kind: "open"; target: string }
  | { kind: "show"; name: string }
  | { kind: "click"; name: string }
  | { kind: "volume"; direction: "up" | "down" | "mute" }
  /** To the window whose app has this name, or (null) to the one used before this. */
  | { kind: "window"; name: string | null };

export interface HandsOnShortcutState {
  accelerator: string;
  enabled: boolean;
  registered: boolean;
  problem: string | null;
  stopAccelerator: string;
}

export interface LiveRealtimeOption {
  connectionId: string;
  provider: "gemini" | "openai";
  /** The connection's own name, for the picker. */
  name: string;
}

export type LiveRealtimeEvent =
  | { type: "state"; state: "connecting" | "live" | "closed" | "error"; detail?: string }
  | { type: "audio"; pcm16: string; rate: number }
  | { type: "interrupted" }
  | { type: "transcript"; role: "owner" | "model"; text: string; final: boolean }
  | { type: "task"; task: string }
  /** The live model asks the window to find, run or describe an app command (Part C). */
  | { type: "app"; requestId: string; tool: RealtimeAppTool; args: Record<string, unknown> };

/** The live model's three app-command tools: commands, not clicks, inside Sahkarmi. */
export type RealtimeAppTool = "find_commands" | "run_command" | "describe_app_state";

export interface PermissionAuditEntry {
  id: string;
  at: string;
  botId: string | null;
  provider: string;
  category: PermissionCategory;
  /** Short, redacted description of the action (no secrets). */
  action: string;
  level: PermissionLevel;
  effective: "allow" | "ask" | "deny";
  decision: "allowed" | "denied" | "approved" | "rejected" | "timed-out";
  reason: string;
}

export interface AddPermissionGrantInput {
  category: PermissionCategory;
  botId: string | null;
  hours: number;
  maxUses: number | null;
  note: string;
}

export interface DecideApprovalInput {
  approvalId: string;
  decision: "approved" | "rejected";
  note?: string | null;
  /**
   * Who authenticated the decision: "desktop" (the trusted renderer) or
   * "telegram:<numeric user id>". Recorded for the audit trail; it never affects the policy.
   */
  decidedBy?: string | null;
}

export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type ScheduleCadence =
  | { kind: "once"; at: string }
  | { kind: "hourly" }
  | { kind: "daily"; time: string }
  | { kind: "weekdays"; time: string }
  | { kind: "weekly"; day: Weekday; time: string };

/**
 * Why a scheduled task or routine did not run on time, kept until its next on-time run:
 * late (Sahkarmi was closed or the computer slept), paused (all coworkers paused), busy (the
 * previous run was still going) or failed (it could not be started).
 */
export interface RunNote {
  kind: "late" | "paused" | "busy" | "failed";
  at: string;
  dueAt?: string;
  detail?: string;
  /** failed: the known cause, so the window can say it in the app's language. */
  reason?: TurnErrorReason;
}

export interface ScheduledTask {
  id: string;
  botId: string;
  text: string;
  cadence: ScheduleCadence;
  enabled: boolean;
  createdAt: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  /** Why the last run was late or waited; null after an on-time run. */
  lastNote?: RunNote | null;
  /** After each run the coworker's reply also goes to the owner's phone (Telegram today). */
  sendResultToPhone?: boolean;
}

/** Routines also accept "every N minutes" (N >= 1; under 5 needs explicit confirmation). */
export type RoutineCadence = ScheduleCadence | { kind: "interval"; minutes: number };

/**
 * What a step does. Missing means "agent" (every routine saved before 0.31.0).
 * - agent:     the coworker does the instruction; its reply feeds the next step.
 * - condition: the coworker answers the instruction (a question) with yes or no; yes goes on,
 *              no does `onNo`. The previous result passes through unchanged.
 * - approval:  the owner gets one card with the instruction as its question; reject stops.
 * - output:    the previous result is saved to a file or sent to Telegram.
 */
export type RoutineStepKind = "agent" | "condition" | "approval" | "output";

/** A condition's "no": stop the run, or jump forward to a later step. */
export type RoutineConditionNo = { action: "stop" } | { action: "jump"; stepId: string };

export type RoutineOutput = { kind: "file"; folder: string } | { kind: "telegram" };

export interface RoutineStep {
  id: string;
  kind?: RoutineStepKind;
  /** The coworker for agent and condition steps; "" for approval and output steps. */
  botId: string;
  instruction: string;
  /** Condition steps only. */
  onNo?: RoutineConditionNo;
  /** Output steps only. */
  output?: RoutineOutput;
}

/** "When a file is added to this folder (or a subfolder)". */
export interface RoutineFolderTrigger {
  kind: "folder";
  /** Absolute path of the watched folder. */
  folder: string;
}

/**
 * "When another app calls it": a local address (127.0.0.1 only) with a secret key starts the
 * routine; what the app sends is the first step's input. The key is kept apart from the routine.
 */
export interface RoutineWebhookTrigger {
  kind: "webhook";
}

export type RoutineTrigger = RoutineFolderTrigger | RoutineWebhookTrigger;

/** A routine as it was before a change was saved, to look back at or restore. */
export interface RoutineVersion {
  id: string;
  routineId: string;
  savedAt: string;
  name: string;
  steps: RoutineStep[];
  cadence: RoutineCadence | null;
  trigger?: RoutineTrigger | null;
}

/** The address another app calls to start a webhook routine. */
export interface RoutineWebhookInfo {
  /** Full address including the key; null while the routine is off or nothing listens. */
  url: string | null;
  listening: boolean;
}

/** A named multi-step automation: each step goes to one coworker, in order. */
export interface Routine {
  id: string;
  name: string;
  steps: RoutineStep[];
  /** null = only runs with Run now. */
  cadence: RoutineCadence | null;
  /** An event that starts the routine instead of a cadence (cadence is then null). */
  trigger?: RoutineTrigger | null;
  enabled: boolean;
  createdAt: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  /** Why the last run was late or waited; null after an on-time run. */
  lastNote?: RunNote | null;
}

export type RoutineStepStatus = "queued" | "running" | "waiting" | "done" | "failed" | "skipped";

export interface RoutineRunStep {
  stepId: string;
  kind?: RoutineStepKind;
  botId: string;
  instruction: string;
  status: RoutineStepStatus;
  deliveryId: string | null;
  /** Short excerpt of the coworker's final reply, or the failure reason. */
  result: string | null;
  /**
   * What the next step received after this one (capped). Kept only on recent runs, so a run
   * can be restarted from a later step without redoing the earlier ones.
   */
  carry?: string | null;
  /** True when this step was not run again but its result was reused from `rerunOf`. */
  reused?: boolean;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface RoutineRun {
  id: string;
  routineId: string;
  routineName: string;
  /** "rerun": started from one step of an earlier run, reusing that run's earlier results. */
  trigger: "schedule" | "manual" | "folder" | "rerun" | "webhook";
  /** For webhook runs: what the calling app sent (capped; dropped from older runs). */
  input?: string;
  /** For reruns: the run whose earlier results were reused. */
  rerunOf?: string;
  /** For folder-triggered runs: the files that were added. */
  files?: string[];
  status: "running" | "done" | "failed";
  startedAt: string;
  finishedAt: string | null;
  steps: RoutineRunStep[];
}

export interface RoutinesState {
  routines: Routine[];
  /** Newest first, capped. */
  runs: RoutineRun[];
}

export interface SaveRoutineInput {
  /** Omit to create a new routine. */
  id?: string;
  name: string;
  steps: Array<{
    id?: string;
    kind?: RoutineStepKind;
    botId: string;
    instruction: string;
    onNo?: RoutineConditionNo;
    output?: RoutineOutput;
  }>;
  cadence: RoutineCadence | null;
  /** Omit or null for no event trigger. */
  trigger?: RoutineTrigger | null;
  enabled: boolean;
  /** Required to save a cadence that repeats more often than every 5 minutes. */
  confirmFrequent?: boolean;
}

/** An unsaved routine drafted from the owner's description, opened in the editor to review. */
export interface RoutineDraft {
  name: string;
  steps: SaveRoutineInput["steps"];
  cadence: RoutineCadence | null;
}

export interface CreateScheduleInput {
  botId: string;
  text: string;
  cadence: ScheduleCadence;
  sendResultToPhone?: boolean;
}

export interface SharedFileEntry {
  name: string;
  /** Path relative to the shared folder, using "/" separators. */
  path: string;
  kind: "file" | "directory";
  size: number;
  modifiedAt: string;
}

export interface SharedFolderListing {
  root: string;
  directory: string;
  entries: SharedFileEntry[];
  /** Files of before each workspace had its own Shared folder are here (in the first one's). */
  older?: string;
}

export interface OpenSharedFileInput {
  path: string;
  /** "older": the folder with files of before each workspace had its own. */
  action: "open" | "reveal" | "older";
}

export type ToolCallKind =
  | "command"
  | "file"
  | "browser"
  | "web"
  | "coworker"
  | "approval"
  | "tool";

export interface ToolCallSummary {
  name: string;
  kind: ToolCallKind;
  status: "running" | "completed" | "failed";
  input: string | null;
  output: string | null;
  /** A tool of a server the owner connected: how long it may take is not known. */
  ownServer?: true;
}

export interface BrowserTakeoverRequest {
  id: string;
  botId: string;
  reason: string;
  createdAt: string;
  /** The page it is about (the built-in browser). */
  tabId?: string;
  /** Why the step is the owner's (see HELP_KINDS). */
  kind?: string;
  /** The app saw that the step is done; the coworker goes on in a moment. */
  seen?: boolean;
  /** The app asked for it: the coworker stopped at a sign-in or a check without asking. */
  byApp?: boolean;
}

export interface BrowserTakeoverState {
  /** True while the human is driving the browser; coworker browser tools are paused. */
  humanInControl: boolean;
  /** The workspace the owner took over in; handing back answers only its coworkers. */
  workspaceId?: string;
  /** Coworkers that asked the human to take over (login, 2FA, CAPTCHA, payment page). */
  requests: BrowserTakeoverRequest[];
}

/** "username": a login ID (user name, email or phone number) the coworker does not know. */
export type SecureInputKind = "password" | "otp" | "pin" | "username" | "other";

/** A coworker asked the owner to type a password or OTP into a page field it cannot fill itself. */
/** What a web page in the built-in browser may ask the owner for. */
export type BrowserPermissionKind = "microphone" | "camera" | "screen" | "notifications";

/** A page waiting for the owner's yes or no (a call that wants the microphone, for example). */
export interface BrowserPermissionAsk {
  id: string;
  /** The site's origin, e.g. https://meet.google.com */
  site: string;
  kinds: BrowserPermissionKind[];
  /** The coworker whose page asked; null on the owner's own page or a pop-up. */
  coworkerName: string | null;
  askedAt: string;
}

export interface SecureInputRequest {
  id: string;
  botId: string;
  kind: SecureInputKind;
  /** Short label shown on the card, e.g. "Rediffmail password". */
  label: string;
  /** Origin the value may be typed into; the card refuses if the page moved elsewhere. */
  origin: string;
  tabId: string;
  createdAt: string;
  /** Saved vault logins for this site (login ID or password requests only). */
  vaultMatches?: VaultMatch[];
}

/** A saved login as the screen sees it: never the login ID in full, never the password. */
export interface VaultLogin {
  id: string;
  origin: string;
  label: string;
  usernameHint: string;
  /** Locked on another PC or Windows user: kept, but it cannot be used here. */
  locked: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface VaultMatch {
  id: string;
  label: string;
  usernameHint: string;
  /** Another coworker this login was already filled in for (the site may keep it signed in). */
  signedInBy?: { botId: string; name: string };
}

export interface SaveVaultLogin {
  /** Set to change a saved login; an empty password then keeps the old one. */
  id?: string;
  address: string;
  label?: string;
  username?: string;
  password?: string;
}

export interface VaultImportResult {
  added: number;
  skipped: number;
  logins: VaultLogin[];
}

export interface VaultState {
  /** False when Windows cannot lock passwords here: nothing can be saved. */
  available: boolean;
  logins: VaultLogin[];
}

export interface VaultDesktopApi {
  list: () => Promise<VaultState>;
  save: (input: SaveVaultLogin) => Promise<VaultState>;
  remove: (id: string) => Promise<VaultState>;
  /** A CSV export of Chrome, Edge, Firefox, Bitwarden or 1Password. */
  importCsv: (text: string) => Promise<VaultImportResult>;
}

/** Your own AI: a model on this PC, or an OpenAI-compatible service with your own key. */
export type OwnAiKind = "ollama" | "lmstudio" | "openai-compatible";

export interface OwnAiConnection {
  id: string;
  name: string;
  kind: OwnAiKind;
  /** OpenAI-style address, for example http://127.0.0.1:11434/v1. */
  baseUrl: string;
  models: string[];
  /** A key is saved (it never comes back to the screen). */
  hasKey: boolean;
  /** How OpenCode names it: its models show as "<providerId>/<model>". */
  providerId: string;
  createdAt: string;
  /** The company picked from the list (see own-ai-presets.ts); absent for a typed address. */
  preset?: string;
}

export interface SaveOwnAiConnection {
  id?: string;
  name?: string;
  kind: OwnAiKind;
  baseUrl: string;
  models?: string[];
  /** Empty while editing keeps the saved key. */
  key?: string;
  clearKey?: boolean;
  preset?: string;
}

/** The kind of API a company speaks: OpenAI-style, Anthropic's own, or Gemini's own. */
export type OwnAiApi = "openai" | "anthropic" | "google";

/** "Test key", in plain words. */
export type OwnAiKeyResult =
  | "works"
  | "small-plan"
  | "key-ok"
  | "pick-model"
  | "wrong-key"
  | "no-credit"
  | "region"
  | "wrong-model"
  | "busy"
  | "network"
  | "other";

/** What the website's notes file says to show now (backend/site-notes.ts). */
export interface SiteNotesView {
  questions: Array<{ id: string; text: string; choices: string[] }>;
  pro: {
    title: string;
    lines: string[];
    features: string[];
    prices: string[];
    buttons: Array<{ id: string; text: string; link: string }>;
    waitlist: boolean;
  } | null;
  notes: Array<{ id: string; text: string; link: string | null }>;
}

export interface OwnAiKeyCheck {
  result: OwnAiKeyResult;
  /** The HTTP status, for "other"; null when nothing answered. */
  status: number | null;
  /** Models the key can use, when the service listed them. */
  models: string[];
  /** The plan's tokens a minute, when the service said so (for "small-plan"). */
  tokensPerMinute?: number;
}

export interface OwnAiKeyCheckInput {
  kind: OwnAiKind;
  baseUrl: string;
  preset?: string;
  key?: string;
  /** A saved connection whose key to use when none is typed. */
  id?: string;
  model?: string;
}

export interface OwnAiFound {
  kind: OwnAiKind;
  baseUrl: string;
  models: string[];
}

/** A named set of website sign-ins shared by the coworkers in it (one per client or business). */
export interface BrowserProfile {
  id: string;
  name: string;
  colour: string;
  createdAt: string;
}

export interface SaveBrowserProfile {
  id?: string;
  name: string;
  colour?: string;
}

export interface BrowserProfileState {
  profiles: BrowserProfile[];
  /** botId → profile id; a coworker missing here uses its own browser. */
  members: Record<string, string>;
}

export interface BrowserProfilesDesktopApi {
  list: () => Promise<BrowserProfileState>;
  save: (input: SaveBrowserProfile) => Promise<BrowserProfileState>;
  remove: (id: string) => Promise<BrowserProfileState>;
  assign: (botId: string, profileId: string | null) => Promise<BrowserProfileState>;
}

/** Plain groups of Windows' device problem codes. */
export type DeviceProblem = "no-driver" | "disabled" | "restart" | "blocked" | "not-working";

export interface DeviceInfo {
  id: string;
  name: string;
  className: string;
  manufacturer: string | null;
  /** A device people think of as one (printer, camera, USB...), not system plumbing. */
  main: boolean;
  problem: DeviceProblem | null;
  problemCode: number;
  driverVersion: string | null;
  driverDate: string | null;
  driverProvider: string | null;
  signed: boolean | null;
  signer: string | null;
}

export interface DeviceEvent {
  at: string;
  kind: "connected" | "removed" | "problem" | "fixed";
  name: string;
  className: string;
  problem: DeviceProblem | null;
}

export interface DevicesState {
  /** False on systems not supported yet (only Windows for now). */
  supported: boolean;
  checkedAt: string | null;
  /** Null until the first reading. */
  devices: DeviceInfo[] | null;
  /** Newest first. */
  history: DeviceEvent[];
}

export interface DevicesDesktopApi {
  state: () => Promise<DevicesState>;
  refresh: () => Promise<DevicesState>;
}

export interface OwnAiDesktopApi {
  list: () => Promise<OwnAiConnection[]>;
  save: (input: SaveOwnAiConnection) => Promise<OwnAiConnection[]>;
  remove: (id: string) => Promise<OwnAiConnection[]>;
  /** Asks the server which models it has; uses the saved key of `id` when no key is given. */
  findModels: (input: {
    kind: OwnAiKind;
    baseUrl: string;
    key?: string;
    id?: string;
    preset?: string;
  }) => Promise<string[]>;
  /** Ollama and LM Studio running on this PC right now, with their models. */
  detect: () => Promise<OwnAiFound[]>;
  /** One small call with the key: does it work, and if not, why (never shows the key). */
  testKey: (input: OwnAiKeyCheckInput) => Promise<OwnAiKeyCheck>;
}

export interface SubmitSecureInput {
  id: string;
  value: string;
}

export type ConversationMessageAuthor = "user" | "assistant" | "agent" | "system";

export type AttachmentKind = "image" | "file";
export type AttachmentPreviewKind = "image" | "pdf" | "text" | "none";

/**
 * Where an attachment came from, set only by the app itself (never from a file name and never
 * by the page): a Hands-on screen capture makes a picture and its words as two files that
 * share one captureId, so the chat can show them as one "Screen snapshot".
 */
export interface AttachmentOrigin {
  kind: "screen-image" | "screen-text";
  captureId: string;
  capturedAt: string;
}

export interface AttachmentSummary {
  id: string;
  name: string;
  size: number;
  kind: AttachmentKind;
  mimeType: string;
  previewKind: AttachmentPreviewKind;
  previewUrl: string | null;
  /** Left out for every file the owner or a coworker chose. */
  origin?: AttachmentOrigin;
}

export type DraftAttachment = AttachmentSummary;

export interface AttachmentDataInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
  /** Main process only (Hands-on screen capture); the renderer's import drops it. */
  origin?: AttachmentOrigin;
}

export interface ImportAttachmentsInput {
  paths: string[];
  data: AttachmentDataInput[];
}

export type AttachmentImportEvent =
  | { type: "started"; requestId: string }
  | { type: "completed"; requestId: string; attachments: DraftAttachment[] }
  | { type: "error"; requestId: string; message: string };

export interface OpenAttachmentInput {
  attachmentId: string;
  action: "open" | "reveal";
}

export type QueueDeliveryStatus =
  | "queued"
  | "starting"
  | "running"
  | "completed"
  | "failed"
  | "interrupted"
  | "cancelled";

export interface QueueDelivery {
  id: string;
  messageId: string;
  recipientBotId: string;
  sender: { kind: "user" } | { kind: "bot"; botId: string };
  origin?: MessageOrigin;
  hops?: number;
  retriedAs?: string;
  offerRerun?: boolean;
  /** Outside actions of an interrupted task that may or may not have happened (F1 point 4). */
  maybeDone?: UnknownAction[];
  text: string;
  attachments: AttachmentSummary[];
  replyToMessageId: string | null;
  status: QueueDeliveryStatus;
  position: number | null;
  turnId: string | null;
  error: string | null;
  createdAt: string;
}

export interface QueueSnapshot {
  botId: string;
  paused: boolean;
  /** Why the next message has not started: every place is taken, or memory is short. */
  /** "ai": its AI is still starting; the message goes the moment it is ready (A17). */
  waitsFor?: "busy" | "memory" | "ai";
  deliveries: QueueDelivery[];
}

export interface ConversationMessage {
  id: string;
  author: ConversationMessageAuthor;
  text: string;
  createdAt: string;
  status: "streaming" | "completed" | "failed" | "interrupted";
  turnId?: string;
  itemType?: string;
  source?: "user" | "assistant" | "agent" | "system";
  senderBotId?: string;
  replyToMessageId?: string | null;
  attachments?: AttachmentSummary[];
  delivery?: Pick<QueueDelivery, "id" | "status" | "position">;
  /** It failed before the app was opened: why, so the chat can still say it. */
  failedFor?: import("./turn-failure").TurnErrorReason;
  exchange?: AgentExchangeSummary;
  reaction?: MessageReaction | null;
  tool?: ToolCallSummary;
  citations?: KnowledgeCitation[];
}

export const MESSAGE_REACTIONS = ["👍", "👎", "❤️", "😂", "🎉", "😮"] as const;
export const MORE_MESSAGE_REACTIONS = ["🔥", "👏", "🙏", "🤔", "👀", "✅", "🚀", "💯"] as const;
export const ALL_MESSAGE_REACTIONS = [...MESSAGE_REACTIONS, ...MORE_MESSAGE_REACTIONS] as const;
export type MessageReaction =
  | (typeof MESSAGE_REACTIONS)[number]
  | (typeof MORE_MESSAGE_REACTIONS)[number];

export function isMessageReaction(value: unknown): value is MessageReaction {
  return typeof value === "string" && (ALL_MESSAGE_REACTIONS as readonly string[]).includes(value);
}

export interface AgentExchangeSummary {
  direction: "incoming" | "outgoing";
  messageId: string;
  senderBotId: string;
  recipientBotIds: string[];
  replyToMessageId: string | null;
  deliveries: Pick<QueueDelivery, "id" | "recipientBotId" | "status" | "position" | "error">[];
}

export type TurnPlanStepStatus = "pending" | "in_progress" | "completed";

export interface TurnPlanStep {
  text: string;
  status: TurnPlanStepStatus;
}

/** The coworker's own task list for a turn (Codex plan, Claude to-dos, ACP plan). */
export interface TurnPlan {
  turnId: string;
  explanation: string | null;
  steps: TurnPlanStep[];
}

export interface ConversationSnapshot {
  botId: string;
  threadId: string | null;
  activeTurnId: string | null;
  revision: number;
  messages: ConversationMessage[];
  plan?: TurnPlan | null;
  earlierCount?: number;
}

export interface ReadConversationOptions {
  /** Newest messages to include; the rest load with "Load earlier". */
  limit?: number;
}

export interface SearchMessagesInput {
  query: string;
  workspaceId?: string;
  limit?: number;
}

export interface MessageSearchHit {
  botId: string;
  botName: string;
  messageId: string;
  author: ConversationMessageAuthor;
  excerpt: string;
  createdAt: string;
}

/**
 * Where a message really came from. The owner's own messages carry "owner" (or nothing, for
 * older data); the team-run engine, routines and schedules send on the owner's behalf.
 */
export type MessageOrigin = "owner" | "team-run" | "routine" | "schedule" | "system";

export interface SendMessageInput {
  botId: string;
  text: string;
  attachmentDraftIds?: string[];
  /** Sent again: the files of this earlier message go with it. */
  filesOf?: string;
  replyToMessageId?: string | null;
  steer?: boolean;
  understandFirst?: boolean;
  /** A ready job on sample data: nothing outside this PC can be reached while it runs. */
  practice?: PracticeJob;
  origin?: MessageOrigin;
  remote?: boolean;
  /** Which remote channel a remote message came through (anonymous usage data only). */
  via?: "phone" | "email";
  /** The Quick / Careful / Free choice behind the message (anonymous usage data only). */
  mode?: "quick" | "careful" | "free";
  /** How the message began: a ready job, typing, the Tab suggestion or the mic (usage data only). */
  start?: "starter" | "typed" | "suggestion" | "voice";
}

export interface SetMessageReactionInput {
  botId: string;
  messageId: string;
  emoji: MessageReaction | null;
}

export interface QueuedMessageReceipt {
  messageId: string;
  deliveries: {
    id: string;
    recipientBotId: string;
    status: QueueDeliveryStatus;
    position: number | null;
  }[];
}

export interface CancelQueuedMessageInput {
  botId: string;
  deliveryId: string;
}

export interface EditQueuedMessageInput extends CancelQueuedMessageInput {
  text: string;
}

export interface MoveQueuedMessageInput extends CancelQueuedMessageInput {
  direction: "up" | "down";
}

export interface SetQueuePausedInput {
  botId: string;
  paused: boolean;
}

export interface InterruptTurnInput {
  botId: string;
  turnId: string;
}

export interface AgentPromptQuestion {
  id: string;
  header: string;
  question: string;
  isSecret: boolean;
  options: { label: string; description: string }[] | null;
}

export type TaskExecutionStrategy = "single-agent" | "multi-agent";

export type OrchestratorTaskStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "blocked"
  | "repairing";

export type OrchestratorSpecialistRole =
  | "orchestrator"
  | "architect"
  | "frontend"
  | "backend"
  | "code"
  | "qa"
  | "security"
  | "research"
  | "finance"
  | "ops";

export interface OrchestratorDeliverable {
  name: string;
  path?: string;
  summary?: string;
  bytes?: number;
}

/** "unverified": nothing outside the coworker's own word could be checked. Never "passed". */
export type OrchestratorVerificationVerdict = "passed" | "failed" | "unverified";

export interface OrchestratorVerificationEvidence {
  type: "lint" | "typecheck" | "test" | "build" | "review" | "files" | "check";
  passed: boolean;
  /** Absent in runs from before 0.24: read `passed`. */
  verdict?: OrchestratorVerificationVerdict;
  summary: string;
  output?: string;
  timestamp: string;
}

export interface OrchestratorTask {
  id: string;
  runId: string;
  title: string;
  description: string;
  role: OrchestratorSpecialistRole;
  assignedBotId: string;
  assignedInstanceId: string | null;
  dependencies: string[];
  inputs: Record<string, unknown>;
  deliverables: OrchestratorDeliverable[];
  acceptanceCriteria: string[];
  status: OrchestratorTaskStatus;
  attemptCount: number;
  maxAttempts: number;
  error: string | null;
  evidence: OrchestratorVerificationEvidence[];
  /** After completion: "verified" by outside evidence, or "unverified" (nothing to check). */
  verification?: "verified" | "unverified" | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentExecutionInstance {
  instanceId: string;
  botId: string;
  botName: string;
  role: OrchestratorSpecialistRole;
  assignedTaskId: string | null;
  status: "idle" | "running" | "waiting" | "completed" | "failed";
  workspacePath: string;
  /** Older runs only; permissions are decided per tool call. */
  toolPermissions?: string[];
  turnCount: number;
  createdAt: string;
  completedAt: string | null;
}

export interface AgentCollaborationMessage {
  id: string;
  runId: string;
  senderInstanceId: string;
  senderBotId: string;
  senderRole: OrchestratorSpecialistRole;
  recipientInstanceId: string | null;
  recipientBotId: string;
  recipientRole: OrchestratorSpecialistRole;
  type:
    | "task_delegation"
    | "task_handoff"
    | "clarification_request"
    | "clarification_reply"
    | "status_update"
    | "review_request"
    | "review_verdict"
    | "escalation";
  summary: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface OrchestratorRun {
  id: string;
  workspaceId: string;
  objective: string;
  strategy: TaskExecutionStrategy;
  status: "planning" | "running" | "paused" | "completed" | "failed";
  tasks: OrchestratorTask[];
  instances: AgentExecutionInstance[];
  messages: AgentCollaborationMessage[];
  deliverables: OrchestratorDeliverable[];
  error: string | null;
  startedAt: string;
  completedAt: string | null;
  /** "graph": the durable team-run engine drives it; absent or "legacy": the older in-memory loop. */
  engine?: "graph" | "legacy";
  /** Set while the run is paused on an approval the owner has not decided yet. */
  waitingOn?: OrchestratorWait | null;
  /** The owner's check command for this run, if any. */
  checkCommand?: string | null;
  /** How the task list was made: the CEO coworker's plan, or the built-in template. */
  plannedBy?: "ceo" | "template";
  /** Revised plans made after a failure (at most 2). */
  replans?: number;
  /** The model and effort the owner chose for the team (new team members and the lead). */
  model?: AgentModelId | null;
  reasoningEffort?: AgentReasoningEffort | null;
  /** The coworker that planned the run: the workspace CEO or the team's own lead. */
  leadBotId?: string | null;
  leadName?: string | null;
  /** Every task's result in order, put together when the run ends. */
  report?: string | null;
  /** The lead's reading of the goal. Absent on runs from the template or from before 0.43. */
  goal?: GoalBrief | null;
  /** The plan is not made yet: Resume makes it. */
  unplanned?: boolean;
  /** The lead's one combined question, before it plans. */
  question?: { text: string; answer: string | null } | null;
  /** Something changed the picture: the lead looks at the tasks that have not started. */
  planChange?: string | null;
  /** The business target this goal works on. */
  targetId?: string | null;
  made?: MadeForGoal[];
  closing?: GoalClosing | null;
}

export interface OrchestratorWait {
  approvalId: string;
  botId: string;
  taskId: string;
  title: string;
}

export interface StartOrchestratorRunInput {
  workspaceId?: string;
  objective: string;
  forcedStrategy?: TaskExecutionStrategy;
  /** The owner's own check (e.g. "npm test"), run after each task through the permission rules. */
  checkCommand?: string | null;
  /** The model and effort for the team's own members and lead; coworkers you have keep theirs. */
  model?: AgentModelId | null;
  reasoningEffort?: AgentReasoningEffort | null;
  /** The business target the goal works on. */
  targetId?: string | null;
}

export interface RespondToPromptInput {
  requestId: string | number;
  answers: Record<string, string[]>;
}

export type AgentEvent =
  | {
      type: "provider-models-refreshed";
      provider: AgentProviderId;
      checkedAt: string;
      addedModels: number;
    }
  | { type: "models-changed"; models: AgentModelOption[] }
  | { type: "status"; status: AgentStatus }
  /** The provider will retry the current request after a transient error (real event). */
  | {
      type: "turn-retrying";
      botId: string;
      attempt: number | null;
      maxRetries: number | null;
      delayMs: number | null;
    }
  | { type: "usage-changed"; usage: AccountUsage }
  | { type: "bots-changed"; bots: BotSummary[] }
  | { type: "conversation"; snapshot: ConversationSnapshot }
  /**
   * One message (or the plan) changed during a turn. Cheaper than a full snapshot on every tool
   * step; the full snapshot still follows at the turn's end. `afterId` is the message just before
   * it in the chat (null: first). A window that missed a change reads the chat again.
   */
  | {
      type: "message-upsert";
      botId: string;
      threadId: string | null;
      activeTurnId: string | null;
      revision: number;
      message?: ConversationMessage;
      afterId?: string | null;
      plan?: TurnPlan | null;
    }
  | {
      type: "conversation-delta";
      botId: string;
      threadId: string;
      turnId: string;
      messageId: string;
      delta: string;
      createdAt: string;
      revision: number;
    }
  | { type: "queue-changed"; snapshot: QueueSnapshot }
  /** Coworkers wait because the PC is full, or (null) no longer do. */
  | { type: "memory-crowded"; crowd: import("./memory-crowd").MemoryCrowd | null }
  | { type: "turn-started"; botId: string; threadId: string; turnId: string }
  | {
      type: "turn-completed";
      botId: string;
      threadId: string;
      turnId: string;
      status: string;
      quiet?: boolean;
    }
  | {
      type: "prompt";
      requestId: string | number;
      botId: string;
      threadId: string;
      turnId: string;
      questions: AgentPromptQuestion[];
    }
  | { type: "browser-changed"; tabs: BrowserTab[]; activeTabId: string | null }
  /** The owner asked a coworker to show them something: bring it to the side pane. */
  | { type: "browser-show"; requestId: string; botId: string; tabId?: string; file?: string }
  | { type: "browser-control-changed"; state: BrowserControlState }
  | { type: "browser-takeover-changed"; state: BrowserTakeoverState }
  | { type: "secure-inputs-changed"; requests: SecureInputRequest[] }
  | { type: "browser-permission-asks"; asks: BrowserPermissionAsk[] }
  | { type: "workspaces-changed"; state: WorkspaceState }
  | { type: "approvals-changed"; approvals: ApprovalRequest[] }
  | { type: "schedules-changed"; schedules: ScheduledTask[] }
  | { type: "routines-changed"; state: RoutinesState }
  /** Visual workflows or their runs changed (a box started, finished, a workflow was saved). */
  | { type: "workflow-graphs-changed"; state: import("./workflow-graph").WorkflowGraphsState }
  /** Main asks the window to open a coworker's chat, e.g. after a notification was clicked. */
  | { type: "open-requested"; botId: string | null; approvalId?: string }
  | { type: "orchestrator-run-updated"; run: OrchestratorRun }
  | { type: "orchestrator-task-updated"; runId: string; task: OrchestratorTask }
  | { type: "orchestrator-handoff"; message: AgentCollaborationMessage }
  | {
      type: "error";
      botId?: string;
      code: string;
      message: string;
      reason?: TurnErrorReason;
      /** The broken turn had used tools: the way on is "Resume", never the same message again. */
      begun?: boolean;
    }
  /** The Board's own notes changed: a card was made, moved, reviewed or given to someone else. */
  | { type: "board-changed"; state: BoardState }
  /** C0b point 11: a coworker asks for an app, an API or a tool in the middle of a task. */
  | { type: "suggestion-asked"; botId: string; found: Suggestion }
  /** A11 G3: a coworker's helpers, one line each in its chat. */
  | { type: "helpers-changed"; botId: string; runId: string; helpers: HelperView[] }
  /** F1: how a finished piece of work ended. */
  | { type: "proof-saved"; proof: ProofSummary }
  /** Something worth a line in the chat that is not a failure. */
  | {
      type: "notice";
      botId: string;
      code: string;
      message: string;
      /** The owner's own limit of AI tokens stopped or holds the work (shown translated). */
      tokenLimit?: { limit: number; stopped: boolean };
      /** A rule of the owner stopped a step; the chat offers "Allow once" and "off" (A19). */
      ruleStop?: { id: string; name: string; action: import("./automatic-rules").RuleAction };
      /** Far past the usual time of work like this; `step` is the plan step it is at (C0c). */
      slow?: { minutes: number; usual: number; step: string | null };
      /** Tools of the owner this chat works without, and the AIs that can use them. */
      toolsLeft?: { why: ToolsLeftWhy; names: string[]; ai: AgentProviderId; can: string[] };
      /** A message waits to start: why, and how many coworkers work now (shown translated). */
      wait?: { reason: "memory" | "memory-limit" | "busy"; working: number };
      /**
       * An AI reached its limit and another took over (C2). `resend`: the owner has to write
       * something: the last message again, or with `goOn` only "go on", as work had begun.
       */
      switched?: { from: AgentProviderId; to: AgentProviderId; resend: boolean; goOn?: boolean };
      /** A scheduled job went to a coworker with a better record (C0c point 4); can be undone. */
      rerouted?: { scheduleId: string; from: string; to: string; times: number };
      /** A step gave no answer and was stopped; `goesOn`: the coworker tries another way once. */
      stepHung?: { step: string; minutes: number; goesOn: boolean };
    }
  /**
   * A coworker really stored something for next time: a new skill or a new team memory. Sent
   * only for a first save (never for an update), so undoing it cannot lose older work.
   */
  | {
      type: "learned";
      botId: string;
      /** "rule": a price, discount or approval rule that waits for the owner's yes (F10). */
      source: "skill" | "memory" | "rule";
      id: string;
      workspaceId: string;
      text: string;
    }
  | { type: "knowledge-changed"; bases: KnowledgeBaseSummary[] }
  | { type: "knowledge-progress"; progress: KnowledgeProgress }
  | { type: "knowledge-semantic"; status: KnowledgeSemanticStatus };

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  loading: boolean;
  ownerThreadId: string | null;
  ownerBotId: string | null;
  canGoBack?: boolean;
  canGoForward?: boolean;
  /** Its page is freed; it loads again when it is opened. */
  asleep?: boolean;
  /** The page did not load (no internet, a wrong address); what is shown is empty. */
  failed?: boolean;
  /** A link on the page asked for another program and was not followed (for some seconds). */
  refused?: boolean;
  /** A sign-in, a take-over or an approval on this page waits for the owner. */
  needsYou?: boolean;
}

/** A tab that closed by itself or was closed: kept 30 days, so nothing is lost. */
export interface ClosedBrowserTab {
  id: string;
  url: string;
  title: string;
  ownerBotId: string | null;
  ownerThreadId: string | null;
  closedAt: number;
}

export interface ClosedBrowserTabs {
  tabs: ClosedBrowserTab[];
  /** Tabs the one clean-up at the first start moved here; 0 once the owner has seen it. */
  tidied: number;
}

export type BrowserNavigation = "back" | "forward" | "reload";

export type BrowserControlPhase = "acting" | "waiting";

export type BrowserControlAction =
  | "open"
  | "list-tabs"
  | "snapshot"
  | "click"
  | "type"
  | "key"
  | "paste"
  | "scroll"
  | "upload"
  | "back"
  | "forward"
  | "reload"
  | "screenshot"
  | "close-tab"
  | "meeting-notes"
  | "wait";

export interface BrowserControlSession {
  id: string;
  threadId: string;
  turnId: string;
  callId: string;
  tabId: string | null;
  action: BrowserControlAction;
  phase: BrowserControlPhase;
  startedAt: string;
}

export interface BrowserControlState {
  sessions: BrowserControlSession[];
}

export interface BrowserBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BrowserOpenInput {
  url: string;
  tabId?: string | null;
  ownerThreadId?: string | null;
  ownerBotId?: string | null;
}

export interface BrowserVisibilityInput {
  visible: boolean;
  bounds?: BrowserBounds;
  botId?: string | null;
  threadId?: string | null;
}

export interface AgentDesktopApi {
  getStatus: () => Promise<AgentStatus>;
  getUsage: () => Promise<AccountUsage>;
  listModels: () => Promise<AgentModelOption[]>;
  refreshModels: () => Promise<AgentModelOption[]>;
  listBots: () => Promise<BotSummary[]>;
  /** `about`: its role, so its AI can fit the work. */
  createBot: (workspaceId?: string, name?: string, about?: string) => Promise<BotSummary>;
  /** For the sheet "AIs for this team": what is ready, what fits in memory, what went well. */
  teamAis?: (
    workspaceId: string,
  ) => Promise<
    import("./team-ai").TeamAiFacts & { records: Record<string, import("./team-ai").AiRecord> }
  >;
  updateBot: (input: UpdateBotInput) => Promise<BotSummary>;
  deleteBot: (botId: string) => Promise<void>;
  readConversation: (
    botId: string,
    options?: ReadConversationOptions,
  ) => Promise<ConversationSnapshot>;
  /** Checks every AI provider not checked yet (Settings > AI and models, setup). */
  probeProviders: () => Promise<void>;
  /**
   * The person put the cursor in a message box or started typing: the free AI starts now (once),
   * so it is warm by the time they send (point 19). Nothing happens when it is running.
   */
  warmFreeAi?: () => Promise<void>;
  /** The coworker whose chat is open while the window is in front, or null. */
  setOnScreen?: (botId: string | null) => Promise<void>;
  searchMessages: (input: SearchMessagesInput) => Promise<MessageSearchHit[]>;
  chooseAttachments: () => Promise<DraftAttachment[]>;
  /** Imports in-memory files (voice notes) as draft attachments. */
  importData: (data: AttachmentDataInput[]) => Promise<DraftAttachment[]>;
  onAttachmentImport: (listener: (event: AttachmentImportEvent) => void) => () => void;
  discardDraftAttachment: (attachmentId: string) => Promise<void>;
  openAttachment: (input: OpenAttachmentInput) => Promise<void>;
  /** The Preview pane: a chat file read into a plain shape (see shared/preview.ts). */
  previewDocument: (attachmentId: string) => Promise<import("./preview").PreviewDocument>;
  /** Prints a dashboard to PDF in Shared/Exports and opens it; gives its path. */
  dashboardPdf?: (attachmentId: string, language: string) => Promise<string>;
  /** A link pressed inside a previewed page: the app never follows it by itself. */
  onPreviewLink?: (listener: (url: string) => void) => () => void;
  readInstructions: (botId: string) => Promise<CoworkerInstructionsView>;
  saveInstructions: (input: SaveInstructionsInput) => Promise<CoworkerInstructionsView>;
  revealInstructions: (botId: string) => Promise<void>;
  /** A new coworker, a copy of this one, that starts from the chat through that message. */
  branchConversation: (input: BranchConversationInput) => Promise<BotSummary>;
  sendMessage: (input: SendMessageInput) => Promise<QueuedMessageReceipt>;
  /** Starts a task that waits for memory although the PC is full (the owner's choice). */
  startAnyway?: (botId: string) => Promise<void>;
  /** Answers the message that waits for a slow AI with another one that is ready, this once. */
  answerWith?: (input: { botId: string; provider: AgentProviderId }) => Promise<void>;
  setMessageReaction: (input: SetMessageReactionInput) => Promise<void>;
  /** Removes one message from what the chat shows. Optional: older preloads do not have it. */
  hideMessage?: (input: { botId: string; messageId: string }) => Promise<void>;
  /** Clears a coworker's whole chat and starts a fresh one. Rejects while it is working. */
  clearConversation?: (botId: string) => Promise<void>;
  listQueue: (botId: string) => Promise<QueueSnapshot>;
  cancelQueuedMessage: (input: CancelQueuedMessageInput) => Promise<void>;
  /** Sends a task that was interrupted when Sahkarmi closed again, as a new message. */
  rerunInterrupted: (input: CancelQueuedMessageInput) => Promise<void>;
  /** Hides the "run again" offer for an interrupted task. */
  dismissInterrupted: (input: CancelQueuedMessageInput) => Promise<void>;
  sendQueuedNow: (input: CancelQueuedMessageInput) => Promise<void>;
  /** Changes the words of a queued message before it starts. */
  editQueuedMessage?: (input: EditQueuedMessageInput) => Promise<void>;
  /** Moves a queued message one place up or down. */
  moveQueuedMessage?: (input: MoveQueuedMessageInput) => Promise<void>;
  setQueuePaused: (input: SetQueuePausedInput) => Promise<void>;
  interrupt: (input: InterruptTurnInput) => Promise<void>;
  respondToPrompt: (input: RespondToPromptInput) => Promise<void>;
  onEvent: (listener: (event: AgentEvent) => void) => () => void;
}

export interface BrowserDesktopApi {
  open: (input: BrowserOpenInput) => Promise<BrowserTab>;
  activate: (tabId: string) => Promise<void>;
  /** The toolbar's Back, Forward and Reload on one tab. */
  navigate: (tabId: string, action: BrowserNavigation) => Promise<void>;
  close: (tabId: string) => Promise<void>;
  listTabs: () => Promise<BrowserTab[]>;
  getControlState: () => Promise<BrowserControlState>;
  setVisible: (input: BrowserVisibilityInput) => Promise<void>;
  getTakeover: () => Promise<BrowserTakeoverState>;
  takeOver: () => Promise<BrowserTakeoverState>;
  /** With `botId` only that coworker's request is answered. */
  handBack: (note?: string | null, botId?: string | null) => Promise<BrowserTakeoverState>;
  /** Teach a task: start noting the owner's steps. False when it cannot (not taken over). */
  teachStart?: () => Promise<boolean>;
  /** Ends the recording and returns the steps in order. */
  teachStop?: () => Promise<TeachStep[]>;
  /** Steps noted so far; null when nothing is being taught. */
  teachCount?: () => Promise<number | null>;
  /** Says no to every pending "please take over" request; coworkers are told not to continue. */
  declineTakeover: (note?: string | null, botId?: string | null) => Promise<BrowserTakeoverState>;
  /**
   * A small picture of a tab for the compact browser card; null when it cannot be captured.
   * `fullSize`: at the page's own size, to stand in for the live page under a dialog.
   */
  preview: (tabId: string, fullSize?: boolean) => Promise<string | null>;
  /** "Recently closed" tabs of a coworker, newest first (built-in browser). */
  recentlyClosed?: (botId: string | null) => Promise<ClosedBrowserTabs>;
  /** The owner saw the line about tidied tabs. */
  tidiedSeen?: () => Promise<void>;
  /** The window's answer to a "browser-show" event: whether it is on screen now. */
  answerShow?: (requestId: string, shown: boolean) => Promise<void>;
  listSecureInputs: () => Promise<SecureInputRequest[]>;
  /** Pages waiting for the owner's yes or no to the microphone, camera, screen or notifications. */
  permissionAsks?: () => Promise<BrowserPermissionAsk[]>;
  answerPermission?: (id: string, decision: "once" | "always" | "block") => Promise<void>;
  /** Types the value straight into the page; it never reaches the coworker or the chat. */
  submitSecureInput: (input: SubmitSecureInput) => Promise<SecureInputRequest[]>;
  dismissSecureInput: (id: string) => Promise<SecureInputRequest[]>;
  /** The owner would rather type it in the browser themselves. */
  takeOverSecureInput: (id: string) => Promise<SecureInputRequest[]>;
  /** Types a saved vault login's ID or password into the page; it never reaches the screen. */
  fillSecureInputFromVault?: (input: {
    id: string;
    loginId: string;
  }) => Promise<SecureInputRequest[]>;
}

export interface TeamDesktopApi {
  listWorkspaces: () => Promise<WorkspaceState>;
  createWorkspace: (name: string) => Promise<WorkspaceState>;
  renameWorkspace: (workspaceId: string, name: string) => Promise<WorkspaceState>;
  setActiveWorkspace: (workspaceId: string) => Promise<WorkspaceState>;
  deleteWorkspace: (input: DeleteWorkspaceInput) => Promise<WorkspaceState>;
  setWorkspaceCeo: (workspaceId: string, botId: string | null) => Promise<WorkspaceState>;
  createFolder: (input: CreateFolderInput) => Promise<WorkspaceState>;
  renameFolder: (folderId: string, name: string) => Promise<WorkspaceState>;
  moveFolder: (folderId: string, parentId: string | null) => Promise<WorkspaceState>;
  reorderFolder: (folderId: string, direction: "up" | "down") => Promise<WorkspaceState>;
  /** Removes the folder; its coworkers and folders move up one level. */
  deleteFolder: (folderId: string) => Promise<WorkspaceState>;
  setBotFolder: (botId: string, folderId: string | null) => Promise<BotSummary>;
  unbindPublishingAccount: (
    botId: string,
    platform: SocialPlatform,
    source: PublishingAccount["source"],
  ) => Promise<void>;
}

export interface PermissionsDesktopApi {
  get: () => Promise<PermissionPolicyState>;
  setLevel: (
    category: PermissionCategory,
    level: PermissionLevel,
  ) => Promise<PermissionPolicyState>;
  addGrant: (input: AddPermissionGrantInput) => Promise<PermissionPolicyState>;
  revokeGrant: (grantId: string) => Promise<PermissionPolicyState>;
  audit: () => Promise<PermissionAuditEntry[]>;
  clearAudit: () => Promise<void>;
  setAutoMode: (enabled: boolean) => Promise<PermissionPolicyState>;
  /** A11 G2: "least", "balanced" or "every". Absent in older builds. */
  setAskStyle?: (style: "least" | "balanced" | "every") => Promise<PermissionPolicyState>;
  setProtection?: (which: Protection, enabled: boolean) => Promise<PermissionPolicyState>;
  setDesktopEngine: (engine: DesktopEngine) => Promise<PermissionPolicyState>;
  /** After three "Allow" answers for this coworker and kind of step (never risky kinds). */
  alwaysOffered: (botId: string, category: PermissionCategory) => Promise<boolean>;
  /** "Always allow": no end, this coworker only; Settings lists it with Remove. */
  allowAlways: (botId: string, category: PermissionCategory) => Promise<PermissionPolicyState>;
  /** Downloads the Hands-on helper for this computer (checked against its pinned build). */
  installHandsOn: () => Promise<PermissionPolicyState>;
  /** Removes the downloaded helper; Standard moves the mouse again. */
  removeHandsOn: () => Promise<PermissionPolicyState>;
  /** Optional: older preloads do not have it. */
  setAskLess?: (enabled: boolean) => Promise<PermissionPolicyState>;
}

export interface UsageDesktopApi {
  overview: () => Promise<UsageOverview>;
  refresh: () => Promise<UsageOverview>;
  clear: () => Promise<UsageOverview>;
}

export interface FeaturesDesktopApi {
  list: () => Promise<FeatureState[]>;
  setEnabled: (featureId: string, enabled: boolean) => Promise<FeatureState[]>;
  previewManifest: (json: string) => Promise<FeatureManifestPreview>;
  applyManifest: (json: string) => Promise<FeatureState[]>;
  resetCatalogue: () => Promise<FeatureState[]>;
}

type InWorkspace<T = unknown> = T & { workspaceId: string };
export interface BusinessRecordsApi {
  /** Lets the owner choose files and says what the app reads in them; nothing is taken yet. */
  pick: (input: InWorkspace) => Promise<FileProposal[]>;
  take: (
    input: InWorkspace<{ file: string; choices: TableChoice[] }>,
  ) => Promise<{ added: number; known: number; skipped: number }>;
  /** Takes made-up tables in, marked as sample; `word` is the word for it in the app's language. */
  sample?: (input: InWorkspace<{ word: string }>) => Promise<{ added: number }>;
  sources: (input: InWorkspace) => Promise<BusinessSource[]>;
  removeSource: (input: InWorkspace<{ sourceId: string }>) => Promise<BusinessSource[]>;
  same: (input: InWorkspace) => Promise<MaybeSame[]>;
  settleSame: (
    input: InWorkspace<{ leftId: string; rightId: string; same: boolean }>,
  ) => Promise<MaybeSame[]>;
  leaks: (input: InWorkspace) => Promise<LeakReport>;
  settleFinding: (
    input: InWorkspace<{ id: string; state: FindingState; recovered?: string }>,
  ) => Promise<LeakReport>;
  leakSettings: (input: InWorkspace<{ change?: LeakSettings }>) => Promise<LeakSettings>;
  /** F4 and F12: chances and warnings; every answer gives the new list back. */
  cards: (input: InWorkspace) => Promise<CardReport>;
  answerCard: (input: InWorkspace<{ id: string; answer: CardAnswer }>) => Promise<CardReport>;
  cardNever: (
    input: InWorkspace<{ bringBack?: string }>,
  ) => Promise<Array<{ id: string; name: string }>>;
  cardSettings: (input: InWorkspace<{ change?: Sensitivity }>) => Promise<Sensitivity>;
  /** F5: the value page of one period; every change gives the new page back. */
  value: (input: InWorkspace<{ ask: ValueAsk }>) => Promise<ValueReport>;
  changeValue: (input: InWorkspace<{ ask: ValueAsk; change: ValueChange }>) => Promise<ValueReport>;
  /** The owner chooses the paper of an entry; null when nothing was chosen. */
  pickPaper: (input: InWorkspace) => Promise<string | null>;
  exportValue: (
    input: InWorkspace<{ kind: "csv" | "pdf"; title: string; rtl: boolean; rows: string[][] }>,
  ) => Promise<string>;
  /** Opens a file that was added. */
  open: (input: InWorkspace<{ file: string }>) => Promise<void>;
  export: (
    input: InWorkspace<{ title: string; headings: string[]; names: Record<string, string> }>,
  ) => Promise<string>;
}

export interface BusinessDesktopApi {
  integrations: () => Promise<BusinessIntegration[]>;
  listTargets: () => Promise<BusinessTarget[]>;
  /** The business records of Part F, for one workspace. */
  records?: BusinessRecordsApi;
  saveTarget: (input: SaveBusinessTargetInput) => Promise<BusinessTarget[]>;
  deleteTarget: (targetId: string) => Promise<BusinessTarget[]>;
}

export interface MarketplaceDesktopApi {
  /** Ids of catalog skills installed in Shared/Skills. */
  installedSkills: () => Promise<string[]>;
  installSkill: (skillId: string) => Promise<string[]>;
  uninstallSkill: (skillId: string) => Promise<string[]>;
  /** Skills coworkers wrote for themselves in Shared/Skills/Learned, newest first. */
  learnedSkills: () => Promise<LearnedSkillSummary[]>;
  removeLearnedSkill: (skillId: string) => Promise<LearnedSkillSummary[]>;
}

export interface LearnedSkillSummary {
  id: string;
  name: string;
  whenToUse: string;
  version: number;
  updatedAt: string;
  author: string;
  /** Path inside the Shared folder, for files.open. */
  sharedPath: string;
}

export interface ApprovalsDesktopApi {
  list: () => Promise<ApprovalRequest[]>;
  decide: (input: DecideApprovalInput) => Promise<ApprovalRequest>;
  listAuthority: () => Promise<ApprovalAuthorityGrant[]>;
  grantAuthority: (input: GrantApprovalAuthorityInput) => Promise<ApprovalAuthorityGrant[]>;
  revokeAuthority: (grantId: string) => Promise<ApprovalAuthorityGrant[]>;
}

/** "When this happens, then do that" (A11 G4). */
export interface AutomaticRulesApi {
  list: (workspaceId?: string) => Promise<AutomaticRule[]>;
  save: (rule: AutomaticRule) => Promise<AutomaticRule[]>;
  delete: (id: string) => Promise<void>;
  /** The owner's click under "Your rule stopped this": one step may pass, or the rule is off. */
  answerStop?: (id: string, botId: string, answer: "once" | "off") => Promise<void>;
}

export interface RoutinesDesktopApi {
  list: () => Promise<RoutinesState>;
  save: (input: SaveRoutineInput) => Promise<RoutinesState>;
  delete: (routineId: string) => Promise<RoutinesState>;
  setEnabled: (routineId: string, enabled: boolean) => Promise<RoutinesState>;
  /** Starts a run in the background and returns at once. */
  runNow: (routineId: string) => Promise<RoutinesState>;
  /** Runs a routine again from one step, reusing the earlier steps' results from that run. */
  rerunFrom: (runId: string, stepId: string) => Promise<RoutinesState>;
  /** One coworker turns the owner's words into a draft routine. Nothing is saved or run. */
  design: (input: { description: string; botId: string }) => Promise<RoutineDraft>;
  /** Asks the owner to choose a folder for a "file added" trigger; null when cancelled. */
  pickFolder: () => Promise<string | null>;
  /** Earlier saved versions of a routine, newest first. */
  versions?: (routineId: string) => Promise<RoutineVersion[]>;
  /** Puts an earlier version back; the current one is kept as a version too. */
  restoreVersion?: (input: { routineId: string; versionId: string }) => Promise<RoutinesState>;
  /** The address another app calls to start this routine. */
  webhook?: (routineId: string) => Promise<RoutineWebhookInfo>;
  /** Makes a new key; the old address stops working. */
  newWebhookKey?: (routineId: string) => Promise<RoutineWebhookInfo>;
}

export interface SchedulesDesktopApi {
  list: () => Promise<ScheduledTask[]>;
  create: (input: CreateScheduleInput) => Promise<ScheduledTask>;
  setEnabled: (scheduleId: string, enabled: boolean) => Promise<ScheduledTask>;
  delete: (scheduleId: string) => Promise<void>;
  runNow: (scheduleId: string) => Promise<void>;
  /** Absent in older builds. */
  setSendToPhone?: (scheduleId: string, on: boolean) => Promise<ScheduledTask>;
}

export interface FilesDesktopApi {
  list: (directory?: string) => Promise<SharedFolderListing>;
  add: (directory?: string) => Promise<SharedFolderListing>;
  open: (input: OpenSharedFileInput) => Promise<void>;
}

export interface UpdateDesktopApi {
  getStatus: () => Promise<UpdateStatus>;
  check: () => Promise<UpdateStatus>;
  download: () => Promise<UpdateStatus>;
  install: () => Promise<void>;
  onEvent: (listener: (status: UpdateStatus) => void) => () => void;
}

export interface AiRuntimeDesktopApi {
  getStatus: () => Promise<AiRuntimeStatus>;
  check: () => Promise<AiRuntimeStatus>;
  update: (toolId: AiToolId) => Promise<AiRuntimeStatus>;
  onEvent: (listener: (status: AiRuntimeStatus) => void) => () => void;
}

export interface MaintenanceDesktopApi {
  exportData: () => Promise<ExportResult>;
  exportDiagnostics: () => Promise<ExportResult>;
  /** Settings > Storage: how much space each kind of data takes. */
  storageUsage: () => Promise<StorageUsage>;
  /** Free and total space of the drive Sahkarmi keeps its data on; null when it cannot be read. */
  diskFree: () => Promise<DiskFree | null>;
  /** Removes only data that is safe to remove for that category (see StorageCleanInput). */
  cleanStorage: (input: StorageCleanInput) => Promise<StorageCleanResult>;
}

export const STORAGE_CATEGORY_IDS = [
  "browser",
  "runtimes",
  "accounts",
  "attachments",
  "knowledge",
  "logs",
  "mailboxArchive",
] as const;
export type StorageCategoryId = (typeof STORAGE_CATEGORY_IDS)[number];

export interface StorageCategory {
  id: StorageCategoryId;
  bytes: number;
  /** Too many files to count them all: the real size is at least `bytes`. */
  partial: boolean;
}

export interface DiskFree {
  freeBytes: number;
  totalBytes: number;
}

export interface StorageUsage {
  categories: StorageCategory[];
  measuredAt: string;
}

/**
 * browser: data of deleted coworkers; runtimes: AI tool versions no longer used; accounts:
 * folders of removed Google accounts; attachments: files sent with messages older than
 * `olderThanDays`; logs: older log files.
 */
export type StorageCleanInput =
  | { category: "browser" | "runtimes" | "accounts" | "logs" }
  | { category: "attachments"; olderThanDays: number };

export interface StorageCleanResult {
  removedItems: number;
  /** Space freed (may be an estimate). */
  bytes: number;
  /** Items still in use; tried again at the next start. */
  skipped: number;
}

export interface OrchestratorDesktopApi {
  getRuns: () => Promise<OrchestratorRun[]>;
  getRun: (runId: string) => Promise<OrchestratorRun | null>;
  startRun: (input: StartOrchestratorRunInput) => Promise<OrchestratorRun>;
  pauseRun: (runId: string) => Promise<OrchestratorRun | null>;
  resumeRun: (runId: string) => Promise<OrchestratorRun | null>;
  /** The answer to the lead's one question; the plan is made from it. */
  answerGoal?: (input: { runId: string; answer: string }) => Promise<OrchestratorRun | null>;
  /** New words for the goal: finished work stays, the lead changes the rest. */
  changeGoal?: (input: { runId: string; objective: string }) => Promise<OrchestratorRun | null>;
  /** Keep or remove a coworker that was made for the goal. */
  keepMade?: (input: {
    runId: string;
    botId: string;
    keep: boolean;
  }) => Promise<OrchestratorRun | null>;
  setGoalTarget?: (input: {
    runId: string;
    targetId: string | null;
  }) => Promise<OrchestratorRun | null>;
  /** Goals older than the newest 50. */
  archivedGoals?: () => Promise<ArchivedGoal[]>;
  cancelRun: (runId: string) => Promise<OrchestratorRun | null>;
  getEngineSettings: () => Promise<EngineSettings>;
  setEngineSettings: (input: Partial<EngineSettings>) => Promise<EngineSettings>;
  /** Work limits (Settings > Features). Optional: older preloads do not have them. */
  getBudgets?: () => Promise<BudgetSettings>;
  setBudgets?: (input: SetBudgetInput) => Promise<BudgetSettings>;
  performance: () => Promise<PerformanceSummary>;
  /** Results of one workspace's coworkers from one day to another, both included. */
  performanceReport: (input: PerformanceAsk) => Promise<PerformanceReport>;
  /** C7: the private card of the year, and its picture where the owner wants it. */
  yourYear?: (input: {
    workspaceId: string;
    year: number;
  }) => Promise<import("./your-year").YourYear>;
  saveYourYear?: (input: { picture: string; name: string }) => Promise<boolean>;
  /** Live memory use, the owner's limit and a recommendation (Settings > Features). */
  resourceStatus: () => Promise<ResourceStatus>;
  /** Idle pages and idle AI programs rest at once; the answer is how many. Stops no task. */
  freeMemory?: () => Promise<number>;
  /** The light way: this computer's step, why it was picked and the owner's choice. */
  computerStep?: () => Promise<import("./computer-step").StepStatus>;
}

/** Work limits ("budget-stop"). A missing entry or null means no limit. */
export interface BudgetSettings {
  /** Coworker id → replies it may start in one day. */
  coworkers: Record<string, number>;
  /** Steps (task messages) one team run may send. */
  teamRunSteps: number | null;
  /** Replies started today by coworkers that have a limit. */
  usedToday: Record<string, number>;
  /** AI tokens at AIs outside this PC, as the AIs report them; null is no limit. */
  tokens: AiTokenLimits;
  tokensUsed: { day: number; month: number };
}

export interface AiTokenLimits {
  task: number | null;
  day: number | null;
  month: number | null;
}

export interface SetBudgetInput {
  /** Coworker id → new limit, or null to remove it. */
  coworkers?: Record<string, number | null>;
  teamRunSteps?: number | null;
  tokens?: Partial<AiTokenLimits>;
}

/** How hard the agent engine may work this PC. Owner-editable in Settings > Features. */
export interface EngineSettings {
  /**
   * The light way: "auto" (default) lets Sahkarmi pick this computer's step at every start;
   * a step chosen in Settings is kept. Present only once the owner has chosen.
   */
  computerStep?: import("./computer-step").ComputerStepChoice;
  /** The most coworkers at the same time (1-64); free memory decides below it (A16). */
  maxConcurrentTurns: number;
  /**
   * Kept so older settings files stay valid; both now mean the same: maxConcurrentTurns is the
   * ceiling and free memory decides below it.
   */
  concurrencyMode?: ConcurrencyMode;
  /** A turn with no sign of life (no text, no tool) this long is stopped (5-240 minutes). */
  watchdogMinutes: number;
  /**
   * The most memory (MB) Sahkarmi and the coworker programs it starts may use together. 0 is
   * Automatic: no app limit, only the PC's own free memory is watched (the old behaviour).
   */
  memoryLimitMb: number;
  /** Warn and start saving memory when use reaches this share of the limit (50-95 %). */
  memoryWarnPercent: number;
  /** The most steps (tool calls) one Claude turn may take before it pauses (50-1000). */
  maxStepsPerTurn: number;
  /**
   * The owner's backup order of AIs. When a coworker's AI runs out of its limit, the same job
   * carries on with the next AI in this list that is ready, with a note of the work so far.
   * Empty (the default): only that one message is answered on the free model.
   */
  backupOrder?: AgentProviderId[];
  /**
   * F1 point 6: a goal's step or a Board task whose result names more money than this gets a
   * second coworker's look, in any currency. Absent or 0: off (the default).
   */
  secondLookAbove?: number;
  /** The AI of coworkers made from now on: "best" (default) fits it to the role. */
  newCoworkerAi?: "best" | AgentModelId;
}

export type ConcurrencyMode = "fixed" | "auto";

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  maxConcurrentTurns: 12,
  concurrencyMode: "fixed",
  watchdogMinutes: 45,
  memoryLimitMb: 0,
  memoryWarnPercent: 80,
  maxStepsPerTurn: 200,
};

export const ENGINE_SETTINGS_LIMITS = {
  // Up to 64: Codex and ACP agents share one process, so many can work at once; a Claude
  // coworker's own process waits for free memory instead of being stopped by this number.
  maxConcurrentTurns: { min: 1, max: 64 },
  watchdogMinutes: { min: 5, max: 240 },
  // 0 (Automatic) or 1 GB up to the PC's RAM; the store also caps it at the installed RAM.
  memoryLimitMb: { min: 0, max: 1_048_576 },
  memoryWarnPercent: { min: 50, max: 95 },
  maxStepsPerTurn: { min: 50, max: 1000 },
} as const;

/** The smallest memory limit the owner can set; below it the app itself does not fit. */
export const MIN_MEMORY_LIMIT_MB = 1024;

/** Where Sahkarmi's memory goes right now, grouped by the program that uses it. */
export interface ResourceUsageGroup {
  kind: "app" | "claude" | "codex" | "antigravity" | "opencode" | "gemini" | "tools";
  label: string;
  mb: number;
  processes: number;
}

export type ResourceLevel = "ok" | "warn" | "over";

export interface ResourceRecommendation {
  /** The limit Sahkarmi suggests for this PC, in MB. */
  limitMb: number;
  /** Claude coworkers that fit side by side under the suggested limit. */
  claudeCoworkers: number;
  reason: string;
}

/** Settings > Features memory view: measured, never estimated, except the forecast. */
export interface ResourceStatus {
  totalMb: number;
  freeMb: number;
  /** The PC as a whole: "ok", "low" or "critical" free memory. */
  systemPressure: "ok" | "low" | "critical";
  /** Sahkarmi plus every program it started; null until the first measurement. */
  appUsedMb: number | null;
  groups: ResourceUsageGroup[];
  limitMb: number;
  warnPercent: number;
  /** "warn" from the warning share of the limit, "over" at or above the limit. */
  level: ResourceLevel;
  /** Growth over the last few minutes (MB per minute); null with too few readings. */
  trendMbPerMin: number | null;
  /** At this growth, minutes until the limit is reached; null when not growing or no limit. */
  minutesToLimit: number | null;
  recommendation: ResourceRecommendation;
  /** Ready-made limits that fit this PC, in MB. */
  presetsMb: number[];
  sampledAt: string | null;
  /** Processor use of Sahkarmi and its programs (% of the whole PC); with the detail meter only. */
  cpuPercent?: number | null;
  /** Browser pages awake right now; with the detail meter only. */
  awakePages?: number | null;
}

/** One finished coworker turn, recorded on this PC only (never sent anywhere). */
export interface RunEvent {
  id: number;
  botId: string;
  botName: string | null;
  provider: string | null;
  model: string | null;
  origin: MessageOrigin;
  outcome: "completed" | "failed" | "interrupted" | "cancelled";
  startedAt: string;
  durationMs: number;
  toolCount: number;
  inputTokens: number | null;
  outputTokens: number | null;
  /** The queued message (one task) this turn answered. */
  taskId?: string | null;
  turnId?: string | null;
  /** The kind of work, from the task's own words (task-classifier.ts). */
  kind?: string | null;
  /** Why it did not finish (failed or stopped). */
  failReason?: TurnFailReason | null;
  /** Extra facts for anonymous usage data; not kept in the Performance record. */
  firstOutputMs?: number | null;
  /** From the moment the message was sent to its first words, with any wait for the AI (A17). */
  sentToFirstWordsMs?: number | null;
  via?: "phone" | "email" | null;
  mode?: "quick" | "careful" | "free" | null;
  /** How often the owner was asked; kept, unlike the other extra facts. */
  approvals?: number;
  /** Another AI took over for this message; otherwise the coworker's own AI did it. */
  covered?: boolean;
  /** Input the AI took from its own memory instead of reading it again. */
  cachedTokens?: number | null;
  filesMade?: number;
}

export interface PerformanceRow {
  key: string;
  turns: number;
  completed: number;
  failed: number;
  medianDurationMs: number;
  averageTools: number;
}

export interface PerformanceAsk {
  workspaceId: string;
  from: string;
  to: string;
}

export interface PerformanceSummary {
  since: string | null;
  totalTurns: number;
  byCoworker: PerformanceRow[];
  byModel: PerformanceRow[];
  recent: RunEvent[];
}

/** A task that was running when Sahkarmi closed, offered to the owner to run again. */
export interface InterruptedTask {
  deliveryId: string;
  botId: string;
  text: string;
  createdAt: string;
}

export interface SahkarmiDesktopApi {
  setTheme?: (theme: "system" | "light" | "dark") => Promise<void>;
  /** The clipboard's text, read by the main process (the window itself may only write it). */
  readClipboardText?: () => Promise<string>;
  /** The owner's UI size, as a real Electron zoom (CSS zoom broke menus and panels). */
  setUiZoom?: (factor: number) => void;
  /** Stops Windows from sleeping while the app is open (the screen may still switch off). */
  setKeepAwake?: (on: boolean) => void;
  /**
   * Resolves once the main process has started every service. The window opens before that, so
   * the first requests wait here instead of finding no handler.
   */
  ready?: () => Promise<void>;
  /** Tells the main process the first screen is on with its data (startup timings). */
  firstScreenShown?: () => void;
  getAppInfo: () => Promise<AppInfo>;
  getSetupState: () => Promise<AppSetupState>;
  saveSetup: (input: SaveSetupInput) => Promise<AppSetupState>;
  getMacPermissions: () => Promise<MacPermissionsState>;
  requestMacPermission: (permission: MacPermissionId) => Promise<MacPermissionsState>;
  openExternal: (destination: ExternalDestination) => Promise<void>;
  openUrl: (url: string) => Promise<void>;
  /**
   * "Send anonymous usage data" (Settings > About): the daily user number, app health and usage
   * events. "on" unless the person said no; null in copies that never count (development and
   * test builds). "ask" is no longer returned.
   */
  usageCount: {
    get: () => Promise<"ask" | "on" | "off" | null>;
    set: (enabled: boolean) => Promise<"ask" | "on" | "off">;
    /** The owner's share link (sahkarmi.site/?ref=<random code>); null in copies that never count. */
    shareLink?: () => Promise<string | null>;
  };
  /**
   * App health and usage events, part of "Send anonymous usage data". Only counts and words from
   * fixed lists are kept; null in copies that never count.
   */
  /** The sponsored places; empty until a signed list is on our own site. */
  sponsor?: {
    show: (
      place: import("./sponsor").SponsorPlace,
    ) => Promise<import("./sponsor").SponsorShown | null>;
    note: (
      what: import("./sponsor").SponsorNote,
      place: import("./sponsor").SponsorPlace,
      id: string,
    ) => Promise<void>;
  };
  usageSignals?: {
    get: () => Promise<"ask" | "on" | "off" | null>;
    set: (enabled: boolean) => Promise<"ask" | "on" | "off">;
    note: (
      kind: "screen" | "language" | "event" | "prefs" | "count",
      value:
        | string
        | { name: string; fields: Record<string, string | number | boolean> }
        | { mode?: string; brief?: boolean },
    ) => Promise<void>;
  };
  /**
   * The website's notes file (questions, the Pro offer, a line for Home), already in the app's
   * language. Answers leave the app as choice numbers only; the waiting-list email goes to its
   * own relay action. Absent in copies that never count.
   */
  siteNotes?: {
    get: (screen?: string | null) => Promise<SiteNotesView>;
    answer: (id: string, choice: number) => Promise<void>;
    skip: (id: string) => Promise<void>;
    note: (id: string, state: "seen" | "clicked" | "hidden") => Promise<void>;
    pro: (kind: "interest" | "vote" | "price" | "button", value: string | number) => Promise<void>;
    waitlist: (email: string) => Promise<{ ok: boolean; error?: string }>;
  };
  /** Saved logins coworkers can use on sign-in pages, one click from the owner each time. */
  vault?: VaultDesktopApi;
  /** Local models and your own API keys, run through the bundled OpenCode. */
  ownAi?: OwnAiDesktopApi;
  /** Sahkarmi Hands-on Live: screen watcher and hardware profile. */
  live?: LiveDesktopApi;
  browserProfiles?: BrowserProfilesDesktopApi;
  devices?: DevicesDesktopApi;
  agent: AgentDesktopApi;
  browser: BrowserDesktopApi;
  team: TeamDesktopApi;
  approvals: ApprovalsDesktopApi;
  permissions: PermissionsDesktopApi;
  providerSetup: ProviderSetupDesktopApi;
  geminiAccounts: GeminiAccountsDesktopApi;
  aiAccounts: AiAccountsDesktopApi;
  pins: PinsDesktopApi;
  usage: UsageDesktopApi;
  features: FeaturesDesktopApi;
  business: BusinessDesktopApi;
  marketplace: MarketplaceDesktopApi;
  schedules: SchedulesDesktopApi;
  packs: PacksApi;
  rules: AutomaticRulesApi;
  routines: RoutinesDesktopApi;
  files: FilesDesktopApi;
  update: UpdateDesktopApi;
  aiRuntime: AiRuntimeDesktopApi;
  maintenance: MaintenanceDesktopApi;
  orchestrator: OrchestratorDesktopApi;
  /** The Board page. Optional: older preloads and some tests do not have it. */
  board?: BoardDesktopApi;
  /** Settings > Intelligence. Optional: older preloads do not have it. */
  intelligence?: IntelligenceDesktopApi;
  /** Home's AI preview before Start. Optional: older preloads do not have it. */
  home?: HomeDesktopApi;
  memory: MemoryDesktopApi;
  knowledge: KnowledgeDesktopApi;
  composio: ComposioDesktopApi;
  apis: ApiIntegrationsDesktopApi;
  assignments: AssignmentsDesktopApi;
  telegram: TelegramDesktopApi;
  /** A short system notice in the owner's words (the renderer holds the languages). */
  systemNotice: { show: (input: { title: string; body: string }) => Promise<void> };
  /** F1: how finished work ended, and what was checked. */
  proof?: {
    list: () => Promise<ProofSummary[]>;
    get: (key: string) => Promise<Proof | null>;
    /** Opens one of the proof's own files. */
    open: (input: { key: string; path: string }) => Promise<void>;
    /** What the last closing of the app left behind (F13 point 2). */
    recovery?: () => Promise<Recovery>;
  };
  /** A11 G2: puts back the files of this coworker's latest turn; how many files, 0 when none. */
  undo?: {
    lastChanges: (botId: string) => Promise<number>;
    /** The files one task changed that can still be put back. */
    files?: (input: { botId: string; turnId: string }) => Promise<string[]>;
    /** Puts them back; `kept` files were changed by somebody since and stay. */
    turn?: (input: {
      botId: string;
      turnId: string;
    }) => Promise<{ restored: number; kept: number }>;
  };
  /** A11 G1: renews the AI's hidden chat with a hand-over note; the window keeps every message. */
  chat?: { compress: (botId: string) => Promise<boolean> };
  /** C0b: the one app, pack, tool, API or coworker that would help with a message, or null. */
  suggest?: {
    forMessage: (input: {
      text: string;
      muted: string[];
      mutedKinds?: string[];
      botId?: string;
      language?: string;
    }) => Promise<import("../backend/suggest/matcher").Suggestion | null>;
    /** After a task: what the coworker lacked, from the sites it opened and what it said. */
    afterTask: (input: {
      sites: string[];
      reply: string;
      muted: string[];
      mutedKinds?: string[];
      botId: string;
      language: string;
    }) => Promise<import("../backend/suggest/matcher").Suggestion | null>;
    /** What each step of a workflow or routine needs and does not have yet. */
    forSteps: (input: {
      steps: WorkStep[];
      language: string;
    }) => Promise<Array<{ id: string; found: import("../backend/suggest/matcher").Suggestion }>>;
  };
  /** C3: a coworker's own check-ins (off, quiet, normal, active). Absent in older builds. */
  checkin?: {
    get: (botId: string) => Promise<import("./checkin").CheckInLevel>;
    set: (
      botId: string,
      level: import("./checkin").CheckInLevel,
    ) => Promise<import("./checkin").CheckInLevel>;
    use?: (botId: string) => Promise<import("./checkin").CheckInUse>;
  };
  email: EmailDesktopApi;
  /** Sahkarmi Host: use this PC from a phone. Absent in older builds and some tests. */
  host?: HostDesktopApi;
  /** My Chrome: coworkers in the owner's own Chrome. Absent in older builds and some tests. */
  myChrome?: MyChromeDesktopApi;
  customSkills: CustomSkillsDesktopApi;
  mcp: McpDesktopApi;
  workflow: WorkflowDesktopApi;
  /** Visual workflows (the Workflows page): boxes and arrows, their runs. */
  workflows: import("./workflow-graph").WorkflowGraphsDesktopApi;
  /** Learn a process by being shown it (F8). */
  learn?: import("./learn").LearnDesktopApi;
  voice: VoiceDesktopApi;
}

export type WorkflowFormat = "md" | "txt" | "json";

/** What to export: one coworker's chat (its last task or all), a team run, or a routine. */
export type WorkflowExportSource =
  | { kind: "chat"; botId: string; scope: "last" | "all" }
  | { kind: "team-run"; runId: string }
  | { kind: "routine"; routineId: string };

export interface WorkflowTimelineEntry {
  at?: string;
  by: string;
  kind: "asked" | "said" | "note" | "step" | "message" | "task";
  text: string;
  detail?: string;
  status?: string;
}

/** An exported workflow ("sahkarmi.workflow/v1"); the .json export is exactly this. */
/**
 * One recipe step. Files from before 0.31.0 only have `by` and `do` (a coworker task).
 * Approval and output steps have no coworker (`by` is "").
 */
export interface WorkflowDocStep {
  by: string;
  do: string;
  kind?: Exclude<RoutineStepKind, "agent">;
  /** Condition steps: the step number (1-based) a "no" jumps to; absent = stop. */
  ifNoSkipTo?: number;
  /** Output steps. A folder is never exported: it belongs to one computer. */
  sendTo?: "file" | "telegram";
}

export interface WorkflowDoc {
  format: "sahkarmi.workflow/v1";
  name: string;
  exportedAt: string;
  source: "chat" | "team-run" | "routine";
  goal?: string;
  coworkers: Array<{ name: string; role?: string; model?: string }>;
  /** The reusable recipe: what each coworker is asked to do, in order. */
  steps: WorkflowDocStep[];
  schedule?: RoutineCadence;
  /** What actually happened, oldest first. */
  timeline: WorkflowTimelineEntry[];
  result?: { status: string; summary?: string; files: string[] };
  run?: {
    startedAt: string | null;
    finishedAt: string | null;
    durationMs: number | null;
    toolCalls: number | null;
  };
}

export interface WorkflowImportPreview {
  doc: WorkflowDoc;
  /** Coworker name in the file → the owner's coworker id that best matches it. */
  suggestions: Record<string, string>;
}

export interface WorkflowDesktopApi {
  /** Asks where to save; null when the owner cancels. */
  export: (
    source: WorkflowExportSource,
    format: WorkflowFormat,
  ) => Promise<{ path: string } | null>;
  /** Asks for a .json workflow and reads it; null when the owner cancels. */
  readImport: () => Promise<WorkflowImportPreview | null>;
}

/** A skill the owner added (pasted or from a GitHub repo), kept in Shared/Skills/Custom/<id>/. */
/** What came of adding a skill from this PC. */
export interface AddedSkills {
  skills: CustomSkill[];
  /** Names of the skills that were added. */
  added: string[];
  problem: "no-skill" | "too-big" | "unreadable" | null;
}

export interface CustomSkill {
  id: string;
  name: string;
  description: string;
  /** "pasted" or "github.com/owner/repo/folder". */
  source: string;
  installedAt: string;
  /** Path inside the Shared folder, e.g. "Skills/Custom/frontend-design/SKILL.md". */
  sharedPath: string;
  /** The import looked risky (pipes a download into a shell, says not to ask): not trusted yet. */
  reviewNeeded?: boolean;
  /** What was flagged, in plain English. */
  risks?: string[];
  /** Installed from a Sahkarmi skill pack: its id (see shared/skill-packs.ts). */
  pack?: string;
  /** Files from the rest of its plugin or repo that were brought along (links rewritten). */
  linkedFiles?: number;
  /** Files it mentions that could not be brought along (binary, too large, a script). */
  unresolvedLinks?: string[];
  /** MCP servers its plugin's .mcp.json suggests. Recommendations only: never connected. */
  mcpRecommendations?: McpRecommendation[];
  /** From the plugin's .claude-plugin/plugin.json, when it has one. */
  plugin?: SkillPluginInfo;
  /** Its folder is there but its text cannot be read: shown with the reason, never dropped. */
  problem?: "no-file";
}

/** An MCP server a skill's plugin suggests. No secrets: only the names of settings it needs. */
export interface McpRecommendation {
  name: string;
  transport: "http" | "stdio";
  url?: string;
  command?: string;
  args?: string[];
  /** Names of environment settings it expects (values are never kept). */
  envKeys: string[];
  /** Names of HTTP headers it expects (values are never kept). */
  headerKeys: string[];
}

export interface SkillPluginInfo {
  name: string;
  displayName?: string;
  version?: string;
  description?: string;
}

/** One skill folder (with a SKILL.md) found in a GitHub repo. */
export interface GithubSkillCandidate {
  /** Folder inside the repo ("" for the repo root). */
  path: string;
  name: string;
  description: string;
  files: number;
  bytes: number;
  tooBig: boolean;
  installed: boolean;
}

export interface GithubSkillPreview {
  repo: string;
  ref: string;
  url: string;
  truncated: boolean;
  skills: GithubSkillCandidate[];
}

export interface CustomSkillsDesktopApi {
  list: () => Promise<CustomSkill[]>;
  add: (text: string) => Promise<CustomSkill[]>;
  /** The owner picks a skill file or folder on this PC; null when they picked nothing. */
  addFromDisk?: (kind: "file" | "folder") => Promise<AddedSkills | null>;
  previewGithub: (url: string) => Promise<GithubSkillPreview>;
  installGithub: (url: string, paths: string[]) => Promise<CustomSkill[]>;
  remove: (id: string) => Promise<CustomSkill[]>;
  /** The owner has read a flagged skill and trusts it. */
  markReviewed: (id: string) => Promise<CustomSkill[]>;
  /** Installs a whole skill pack, or the named skills of it, at the pack's pinned commit. */
  installPack?: (packId: string, skills?: string[]) => Promise<CustomSkill[]>;
}

/** What the owner can press to fix an MCP server problem. */
export type McpFixAction =
  | "edit"
  | "recheck"
  | "install-uv"
  | "install-node"
  | "install-python"
  | "retry-long"
  | "reinstall"
  | "use-skill-route"
  | "shared-mode";

/** A problem Settings can see before any coworker starts the server (MCP-1, -5, -6, -9, -13). */
export interface McpProblem {
  kind:
    | "placeholder"
    | "missing-command"
    | "store-stub"
    | "missing-folder"
    | "missing-file"
    | "missing-env";
  /** The command, folder, file, env name or template text the problem is about. */
  subject: string;
  detail?: string;
  /** Where to download a missing program. */
  link?: string;
  fix?: McpFixAction;
}

/** Plain-English causes of a failed test (audit §11.7); the window words each one. */
export type McpDiagnosisCode =
  | "command-not-found"
  | "store-stub"
  | "module-missing"
  | "not-mcp"
  | "no-reply"
  | "stdout-noise"
  | "auth"
  | "port-in-use"
  | "first-run-timeout"
  | "path-not-found"
  | "long-path"
  | "build-tools"
  | "python-version"
  | "exited"
  | "unknown";

export interface McpDiagnosis {
  code: McpDiagnosisCode;
  fix?: McpFixAction;
}

export interface McpToolInfo {
  name: string;
  description: string;
}

/** The last "Test server" result (MCP-18). */
export interface McpServerStatus {
  lastCheckedAt: string;
  ok: boolean;
  toolCount: number;
  /** Up to 20 names. */
  toolNames: string[];
  tools?: McpToolInfo[];
  error: string | null;
  stderrTail: string;
  diagnosis?: McpDiagnosis | null;
  durationMs?: number;
}

/** An env value (or header) a server says it needs, from its server.json (MCP-13). */
export interface McpEnvRequirement {
  name: string;
  description: string;
  isRequired: boolean;
  isSecret: boolean;
}

/** An MCP server as Settings shows it: secret values (env, headers) are never sent here. */
/** "failed": it did not start; "web": this AI takes none from a web address; "none": takes none. */
export type ToolsLeftWhy = "failed" | "web" | "none";

export interface McpServerSummary {
  id: string;
  name: string;
  enabled: boolean;
  transport: "stdio" | "http";
  command: string;
  args: string[];
  url: string;
  envKeys: string[];
  headerKeys: string[];
  source: string;
  /** A local server whose command is not on this PC (not installed, or a wrong path). */
  missingCommand?: boolean;
  /** Folder the server starts in. */
  cwd?: string;
  /** Everything wrong that can be seen without starting it. */
  problems: McpProblem[];
  status?: McpServerStatus | null;
  /** Added after the "test first" rule: it can be turned on only after a passing test. */
  needsTest?: boolean;
  /** Coworkers that get it; null or missing means every coworker. */
  coworkerIds?: string[] | null;
  /** Started once for all coworkers instead of once per chat (MCP-7). */
  shared?: boolean;
  /** Big install or imports heavy libraries: better shared. */
  heavy?: boolean;
  requiredEnv?: McpEnvRequirement[];
}

export interface McpServerInput {
  /** Set when editing; a blank env or header value then keeps the saved one. */
  id?: string;
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
  enabled?: boolean;
  /** Folder to start in (stdio only). */
  cwd?: string;
  requiredEnv?: McpEnvRequirement[];
  /** Imports heavy libraries (video, speech, ML): Settings suggests shared mode. */
  heavy?: boolean;
}

/** Something a ready-made connector needs that is not on this PC (never installed for you). */
export interface McpConnectorMissing {
  requirement: "node" | "uv" | "git" | "chrome";
  link: string;
  minVersion?: number;
  foundVersion?: number;
}

/** One ready-made connector as this PC sees it (feature "mcp-connector-gallery"). */
export interface McpConnectorCheck {
  id: string;
  /** Everything it needs to start is here (the values the owner types aside). */
  ready: boolean;
  missing: McpConnectorMissing[];
  /** The server name it was already added under, if any. */
  addedAs: string | null;
}

export interface McpImportResult {
  servers: McpServerSummary[];
  added: string[];
  skipped: string[];
  /** Names that already exist; import again with them in `replace` to overwrite (MCP-14). */
  conflicts: string[];
}

/** What "Connect from GitHub" found a repo to be (audit §11.5). */
export type McpRepoKind = "mcp-stdio" | "mcp-http" | "mcp-needs-build" | "not-mcp" | "unknown";
export type McpNotMcpKind = "cli" | "http-api" | "webapp";

/** How a candidate gets onto this PC; every source is pinned to a version or a commit. */
export type McpInstallSource =
  | { type: "npm"; package: string; version: string }
  | { type: "pypi"; package: string; version: string; script: string; requiresPython?: string }
  | { type: "oci"; image: string }
  | {
      type: "clone-node";
      repoUrl: string;
      commit: string;
      subPath: string;
      bin: string;
      build: boolean;
    }
  | {
      type: "clone-python";
      repoUrl: string;
      commit: string;
      subPath: string;
      script: string | null;
      entry: string | null;
      requiresPython?: string;
    };

/** One way to run the server, with where each part came from. */
export interface McpCandidate {
  id: string;
  label: string;
  runtime: "node" | "python" | "docker" | "remote" | "other";
  /** Ready-to-save settings; missing when the server must be installed first. */
  server?: McpServerInput;
  install: McpInstallSource | null;
  evidence: string[];
  requiredEnv: McpEnvRequirement[];
  /** Template values still in the settings (MCP-1). */
  placeholders: string[];
  /** Programs it needs on this PC: node, uv, python, docker, git. */
  needs: string[];
}

export interface McpRepoAnalysis {
  id: string;
  /** owner/repo */
  repo: string;
  url: string;
  commit: string;
  subPath: string;
  kind: McpRepoKind;
  notMcp: McpNotMcpKind[];
  evidence: string[];
  candidates: McpCandidate[];
  /** A command-line program from PyPI it ships, for the "Use as a Skill" route. */
  cli: { package: string; version: string; script: string; requiresPython?: string } | null;
  /** Big libraries (video, speech, ML): better run once, shared, or as a Skill. */
  heavy: boolean;
  warnings: string[];
  truncated: boolean;
  /** Smart import switched off: the repo's .mcp.json files, merged, for the paste box. */
  legacyJson?: string;
}

/** One step of a guided install, as the approval card shows it (audit §11.8). */
export interface McpInstallStepView {
  kind:
    | "download-uv"
    | "download-node"
    | "python-install"
    | "venv"
    | "pip"
    | "npm"
    | "clone"
    | "build"
    | "docker-pull"
    | "verify"
    | "skill"
    | "save"
    | "test";
  /** The exact command (or download address) that will run. */
  command: string;
}

/** What the owner approves before anything is downloaded or run. */
export interface McpInstallPlan {
  id: string;
  kind: "server" | "skill" | "tool";
  name: string;
  /** Repo + pinned commit, or package + version. */
  source: string;
  folder: string;
  /** Rough download size in MB, when known. */
  sizeMb: { min: number; max: number } | null;
  heavy: boolean;
  steps: McpInstallStepView[];
  warnings: string[];
}

export interface McpInstallJob {
  id: string;
  planId: string;
  state: "running" | "done" | "failed" | "cancelled";
  steps: { kind: McpInstallStepView["kind"]; state: "waiting" | "running" | "done" | "failed" }[];
  /** The last lines the programs printed. */
  log: string;
  error: string | null;
  diagnosis: McpDiagnosis | null;
  /** The server list after a server install (with the automatic test result). */
  servers?: McpServerSummary[];
  /** The skill written by the Skill route. */
  skillName?: string;
}

export interface McpDesktopApi {
  list: () => Promise<McpServerSummary[]>;
  save: (input: McpServerInput) => Promise<McpServerSummary[]>;
  importJson: (text: string, replace?: string[]) => Promise<McpImportResult>;
  /** The .mcp.json files of a GitHub repo, merged, for the owner to review before importing. */
  githubJson: (url: string) => Promise<string>;
  setEnabled: (id: string, enabled: boolean) => Promise<McpServerSummary[]>;
  remove: (id: string) => Promise<McpServerSummary[]>;
  /** Re-reads Windows' PATH (after installing something) and checks every server again. */
  recheck: () => Promise<McpServerSummary[]>;
  /** Starts the server once, lists its tools, stops it, and stores the result. */
  test: (id: string) => Promise<McpServerSummary[]>;
  /** null = every coworker. */
  setCoworkers: (id: string, coworkerIds: string[] | null) => Promise<McpServerSummary[]>;
  /** Reads a GitHub repo (and the MCP Registry) and says what it is and how it could run. */
  analyzeGithub: (url: string) => Promise<McpRepoAnalysis>;
  /** Saves one ready-made candidate (switched off until tested), with the env values filled in. */
  addCandidate: (
    analysisId: string,
    candidateId: string,
    name: string,
    env: Record<string, string>,
  ) => Promise<McpServerSummary[]>;
  /** Builds (does not run) the plan to install a candidate into its own folder. */
  planInstall: (
    analysisId: string,
    candidateId: string,
    name: string,
    env: Record<string, string>,
  ) => Promise<McpInstallPlan>;
  /** Builds the "Use as a Skill (CLI)" plan for a repo that is not an MCP server. */
  planSkill: (analysisId: string) => Promise<McpInstallPlan>;
  /** Builds the plan to download a missing tool (uv, Python 3.11 or Node.js). */
  planTool: (tool: "uv" | "python" | "node") => Promise<McpInstallPlan>;
  /** Runs a plan the owner approved. */
  runInstall: (planId: string) => Promise<McpInstallJob>;
  installStatus: (jobId: string) => Promise<McpInstallJob>;
  cancelInstall: (jobId: string) => Promise<McpInstallJob>;
  /** Shared mode (MCP-7): start once for all coworkers instead of once per chat. */
  setShared: (id: string, shared: boolean) => Promise<McpServerSummary[]>;
  /** Writes a small MCP adapter for a repo whose local web API coworkers should call. */
  addAdapter: (analysisId: string, name: string) => Promise<McpServerSummary[]>;
  /** Ready-made connectors and what each still needs on this PC. Starts nothing. */
  connectors: () => Promise<McpConnectorCheck[]>;
  /** Adds one ready-made connector, switched off until its test passes. */
  addConnector: (
    id: string,
    name: string,
    values: Record<string, string>,
  ) => Promise<McpServerSummary[]>;
}

/** One app (a Composio toolkit) as shown on the Marketplace's Apps tab. */
export interface ComposioAppMeta {
  /** The toolkit slug, e.g. "github". */
  id: string;
  name: string;
  description: string;
  logo: string | null;
  categories: string[];
  toolsCount: number | null;
  auth: "oauth" | "api-key" | "none" | "other";
  /** Connect works without the owner's own developer app keys. */
  oneClick: boolean;
  isConnected: boolean;
  connectedAccountId: string | null;
  connectionStatus: string | null;
}

export interface ComposioStatus {
  configured: boolean;
  apiKeyMasked: string | null;
  connectedCount: number;
  freeTierActive: boolean;
  monthlyQuota: number;
  planName: string;
  catalogueSize: number;
  catalogueError: string | null;
  /** The last connection check failed; apps show their last known state meanwhile. */
  connectionsError?: string | null;
}

export interface ComposioConnectionInitiateResult {
  connectionId: string;
  redirectUrl: string;
}

export type ComposioConnectionState = "connecting" | "connected" | "failed" | "unknown";

export interface ComposioConnectionStatus {
  connectionId: string;
  status: string;
  state: ComposioConnectionState;
}

/** Chatting with coworkers from Telegram, as Settings > Telegram shows it (never the token). */
/** Email as the phone channel: the owner's own mailbox (see channels/email-channel.ts). */
/** Who may read, sort and draft in the connected mailbox: "none", "all" or a coworker's id. */
export type MailReaders = string;

export interface EmailStatus {
  configured: boolean;
  connected: boolean;
  address: string | null;
  imapHost: string | null;
  smtpHost: string | null;
  coworkerId: string | null;
  readers?: MailReaders;
  /** When the owner's last reply to Sahkarmi arrived. */
  lastMailAt: string | null;
  error: string | null;
}

export interface SaveEmailSettings {
  address: string;
  /** Sign-in name when it differs from the address (rare). */
  user?: string;
  /** The app password; empty keeps the saved one. Never sent back to the screen. */
  password?: string;
  imapHost: string;
  imapPort?: number;
  smtpHost: string;
  smtpPort?: number;
  coworkerId?: string | null;
}

export interface EmailDesktopApi {
  status: () => Promise<EmailStatus>;
  save: (input: SaveEmailSettings) => Promise<EmailStatus>;
  setCoworker: (botId: string) => Promise<EmailStatus>;
  setReaders?: (readers: MailReaders) => Promise<EmailStatus>;
  remove: () => Promise<EmailStatus>;
  /** The morning brief, sent to every phone channel connected (Telegram, email). */
  sendBrief?: (text: string) => Promise<string[]>;
}

export interface TelegramStatus {
  configured: boolean;
  botUsername: string | null;
  paired: boolean;
  chatName: string | null;
  /** The code to send as "/start <code>" while no chat is paired. */
  pairingCode: string | null;
  coworkerId: string | null;
  running: boolean;
  error: string | null;
  /**
   * True once the paired chat's numeric Telegram user id is known. Approval commands are
   * refused without it, so a chat paired by an older build must pair again before it can decide.
   */
  ownerIdVerified?: boolean;
  /** True when approvals may be decided from Telegram at all. */
  approvalsEnabled?: boolean;
  /** Passwords and PINs a coworker asks for may be answered from Telegram (off by default). */
  allowPasswords?: boolean;
}

export interface TelegramDesktopApi {
  status: () => Promise<TelegramStatus>;
  setToken: (token: string) => Promise<TelegramStatus>;
  setCoworker: (botId: string) => Promise<TelegramStatus>;
  unpair: () => Promise<TelegramStatus>;
  setAllowPasswords: (allow: boolean) => Promise<TelegramStatus>;
}

/** My Chrome, as Settings shows it: coworkers in the owner's own Chrome through the extension. */
export interface MyChromeStatus {
  enabled: boolean;
  /** The extension is connected and gave the right link code. */
  connected: boolean;
  /** The link code the owner types into the extension once. */
  code: string;
  /** The port the app listens on (127.0.0.1 only); null while it is off. */
  port: number | null;
  extensionVersion: string | null;
  /** On/off changed since the app started: the change applies after a restart. */
  restartNeeded: boolean;
  /** The folder with the extension, for Chrome's "Load unpacked". */
  extensionFolder: string;
}

export interface MyChromeDesktopApi {
  status: () => Promise<MyChromeStatus>;
  setEnabled: (enabled: boolean) => Promise<MyChromeStatus>;
  newCode: () => Promise<MyChromeStatus>;
  openFolder: () => Promise<void>;
}

/** A phone paired with Sahkarmi Host. Its key is stored only as a hash. */
export interface HostDevice {
  id: string;
  name: string;
  pairedAt: string;
  lastSeenAt: string | null;
}

/** One thing a paired phone did, for the activity list. Never holds message text or keys. */
export interface HostActivity {
  at: string;
  deviceName: string;
  action: "paired" | "message" | "approved" | "rejected" | "routine" | "unpaired" | "removed";
  detail: string;
}

export interface HostTailscaleStatus {
  /** The Tailscale app is installed on this PC. */
  installed: boolean;
  /** Signed in and connected to the owner's private network. */
  connected: boolean;
  /** This PC's private name, e.g. my-pc.tail1234.ts.net. */
  dnsName: string | null;
  /** The phone link is already shared through Tailscale. */
  serving: boolean;
}

export interface HostStatus {
  enabled: boolean;
  running: boolean;
  port: number | null;
  /** Start hidden with Windows. Not offered in the Store build, where Windows manages startup. */
  startWithWindows: boolean;
  canStartWithWindows: boolean;
  /** The https address the phone opens: from Tailscale, or typed by the owner. */
  address: string | null;
  addressFromTailscale: boolean;
  tailscale: HostTailscaleStatus;
  devices: HostDevice[];
  pairing: { code: string; url: string; qrSvg: string; expiresAt: string } | null;
  /** A QR the phone scans to install Tailscale from its own app store (iPhone or Android). */
  installQrSvg: string;
  activity: HostActivity[];
  error: string | null;
}

export interface HostDesktopApi {
  /** `refresh` asks Tailscale again instead of using the answer from the last few seconds. */
  status: (options?: { refresh?: boolean }) => Promise<HostStatus>;
  setEnabled: (enabled: boolean) => Promise<HostStatus>;
  setStartWithWindows: (enabled: boolean) => Promise<HostStatus>;
  setAddress: (address: string) => Promise<HostStatus>;
  setupTailscale: () => Promise<HostStatus>;
  startPairing: () => Promise<HostStatus>;
  cancelPairing: () => Promise<HostStatus>;
  removeDevice: (deviceId: string) => Promise<HostStatus>;
}

export interface ComposioDesktopApi {
  getStatus: () => Promise<ComposioStatus>;
  setKey: (key: string) => Promise<ComposioStatus>;
  listApps: (refresh?: boolean) => Promise<ComposioAppMeta[]>;
  connect: (appId: string) => Promise<ComposioConnectionInitiateResult>;
  connectionStatus: (connectionId: string) => Promise<ComposioConnectionStatus>;
  disconnect: (connectionId: string) => Promise<boolean>;
}

/** Where an API key goes on every request. */
export type ApiAuthKind = "bearer" | "header" | "query" | "basic" | "none";

export interface ApiAuth {
  kind: ApiAuthKind;
  /** The header or query parameter name (for "header" and "query"). */
  name: string | null;
}

export interface ApiParam {
  name: string;
  in: "path" | "query" | "header" | "body";
  required: boolean;
  type: string;
  description: string;
  /** A value the specification gives (default, example or first allowed value). */
  example?: string;
}

/** One endpoint a coworker may call. */
export interface ApiOperation {
  id: string;
  method: string;
  path: string;
  summary: string;
  params: ApiParam[];
  /** Sends, creates, changes or deletes something: asks the owner first. */
  risky: boolean;
}

/** What discovery could not find on its own; the owner is asked only for these. */
export type ApiMissingField = "provider" | "baseUrl" | "example";

export type ApiIntegrationStatus =
  | "needs-info"
  | "ready-to-test"
  | "tested"
  | "failed"
  | "active"
  | "disabled";

export type ApiTestId =
  | "auth"
  | "connectivity"
  | "endpoint"
  | "request"
  | "parsing"
  | "permissions"
  | "errors";

export interface ApiTestResult {
  id: ApiTestId;
  outcome: "passed" | "failed" | "skipped";
  detail: string;
}

/** Who may use an API. Nobody may until the owner chooses. */
export interface ApiAccess {
  everyone: boolean;
  ceo: boolean;
  botIds: string[];
  workspaceIds: string[];
  /** Engines (e.g. "claude", "antigravity"): every coworker running on one. */
  providers?: string[];
}

export interface ApiActivityEntry {
  at: string;
  botId: string | null;
  operation: string;
  status: number | null;
  ok: boolean;
  ms: number;
  error: string | null;
}

export interface ApiIntegrationSummary {
  id: string;
  name: string;
  provider: string | null;
  baseUrl: string | null;
  docsUrl: string | null;
  specUrl: string | null;
  auth: ApiAuth;
  /** The key with all but its last 4 characters hidden. */
  keyMasked: string;
  operations: ApiOperation[];
  /** How many endpoints the specification had (only the first ones are kept). */
  operationTotal: number;
  /** The request the tests use, for example "GET /data/2.5/weather?q=Kolkata". */
  testRequest: string | null;
  status: ApiIntegrationStatus;
  missing: ApiMissingField[];
  /** What discovery did, in plain words. */
  notes: string[];
  tests: ApiTestResult[];
  testedAt: string | null;
  access: ApiAccess;
  createdAt: string;
  activatedAt: string | null;
  calls: number;
  errors: number;
  lastUsedAt: string | null;
}

export interface ApiDiscoverInput {
  apiKey: string;
  name?: string;
  docsUrl?: string;
  specUrl?: string;
}

/** The owner's answers to what discovery asked for. */
export interface ApiIntegrationPatch {
  name?: string;
  provider?: string;
  baseUrl?: string;
  docsUrl?: string;
  specUrl?: string;
  /** A full example request URL (with real values), or a path on the base address. */
  example?: string;
  auth?: ApiAuth;
}

/**
 * One resource coworkers can use, as Settings > Assignments shows it: is it connected, who did
 * the owner give it to, and can anyone actually use it now (and if not, why).
 */
export interface ResourceOverviewItem {
  kind: ResourceKind;
  /** The id assignments use: API id, app slug, "market:<id>"/"custom:<id>"/"learned:<id>", MCP id. */
  id: string;
  name: string;
  connected: boolean;
  /** Who may use it; "everyone" for anything the owner never limited. */
  access: ResourceAccess;
  available: boolean;
  /** Plain words: why it is not available, or a caveat (e.g. "last known state"). */
  note: string | null;
}

export interface AssignmentsDesktopApi {
  overview: () => Promise<ResourceOverviewItem[]>;
  /** Saves who may use one resource; null gives it back to everyone. */
  set: (kind: ResourceKind, id: string, access: ResourceAccess | null) => Promise<void>;
}

/** One step of a workflow or routine, as the "still missing" line reads it. */
export interface WorkStep {
  id: string;
  text: string;
  botId?: string;
}

export interface ApiIntegrationsDesktopApi {
  list: () => Promise<ApiIntegrationSummary[]>;
  discover: (input: ApiDiscoverInput) => Promise<ApiIntegrationSummary>;
  update: (id: string, patch: ApiIntegrationPatch) => Promise<ApiIntegrationSummary>;
  runTests: (id: string) => Promise<ApiIntegrationSummary>;
  activate: (id: string) => Promise<ApiIntegrationSummary>;
  setEnabled: (id: string, enabled: boolean) => Promise<ApiIntegrationSummary>;
  setAccess: (id: string, access: ApiAccess) => Promise<ApiIntegrationSummary>;
  activity: (id: string) => Promise<ApiActivityEntry[]>;
  revoke: (id: string) => Promise<boolean>;
}

/** One downloadable voice model as Settings → Voice shows it. */
export interface VoiceModelInfo {
  id: string;
  type: "dictation" | "speech";
  group: "indic" | "hinglish" | "world" | "speech";
  name: string;
  summary: string;
  licence: string;
  languages: string[];
  sizeBytes: number;
  punctuates: boolean;
  speakers: { id: number; name: string; languages: string[] }[];
  installed: boolean;
  phase: "idle" | "downloading" | "installing" | "failed";
  receivedBytes: number;
  message: string | null;
}

export interface VoiceSettings {
  /** Dictation model in use, or null for none. */
  dictationModel: string | null;
  /** Language for Whisper turbo; "" lets it detect the language. */
  dictationLanguage: string;
  /** Speaker per spoken-reply language, e.g. { hi: 2, en: 3 }. */
  speakers: Record<string, number>;
  readAloud: boolean;
  speed: number;
}

export interface VoiceState {
  engineInstalled: boolean;
  engineSizeBytes: number;
  settings: VoiceSettings;
  models: VoiceModelInfo[];
  /** Languages the computer's own voices speak (instant, nothing to download). */
  systemVoiceLanguages?: string[];
}

export interface VoiceDesktopApi {
  getState: () => Promise<VoiceState>;
  install: (modelId: string) => Promise<VoiceState>;
  cancel: (modelId: string) => Promise<VoiceState>;
  remove: (modelId: string) => Promise<VoiceState>;
  setSettings: (settings: Partial<VoiceSettings>) => Promise<VoiceState>;
  /** 16 kHz mono float samples in; text out. */
  transcribe: (samples: Float32Array) => Promise<{ text: string; modelId: string }>;
  /** Returns a WAV file, or null when no voice for the text is installed. */
  /** `language` picks the voice for Latin-script text (German, Spanish…); other scripts are detected. */
  /** whole: the person asked for this message (Read aloud), so all of it is read, not the short form. */
  speak: (text: string, language?: string, whole?: boolean) => Promise<Uint8Array | null>;
  onEvent: (listener: (state: VoiceState) => void) => () => void;
}

export interface AgentMemory {
  id: string;
  /** The workspace the memory belongs to (memories never cross workspaces). */
  workspaceId?: string;
  category: (typeof MEMORY_CATEGORIES)[number];
  key: string;
  content: string;
  authorBotId?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** Where it came from, when it is valid, who may use it, what it said before (F10). */
  more?: MemoryMore;
}

export type AgentMemoryCategory = AgentMemory["category"];

// ---------------------------------------------------------------------------------------------
// Knowledge Bases ("Granthagar"): the owner's documents, indexed locally for grounded answers.

export type KnowledgeSourceKind =
  | "pdf"
  | "docx"
  | "pptx"
  | "xlsx"
  | "csv"
  | "markdown"
  | "text"
  | "json"
  | "html";

export type KnowledgeSourceStatus = "pending" | "indexing" | "ready" | "failed" | "missing";

/** "coworkers": coworkers may read excerpts. "owner": only the owner's own searches in the app. */
export type KnowledgePrivacy = "coworkers" | "owner";

export interface KnowledgeSourceSummary {
  id: string;
  path: string;
  name: string;
  kind: KnowledgeSourceKind;
  size: number;
  pages: number | null;
  chunkCount: number;
  status: KnowledgeSourceStatus;
  error: string | null;
  enabled: boolean;
  /** Set when the file came in through a linked folder. */
  folderId: string | null;
  indexedAt: string | null;
}

export interface KnowledgeFolderSummary {
  id: string;
  path: string;
  fileCount: number;
}

export interface KnowledgeBaseSummary {
  id: string;
  name: string;
  workspaceId: string;
  /** Empty means every coworker of the workspace. */
  botIds: string[];
  privacy: KnowledgePrivacy;
  createdAt: string;
  updatedAt: string;
  sources: KnowledgeSourceSummary[];
  folders: KnowledgeFolderSummary[];
  chunkCount: number;
  /** A file of this base is being indexed right now. */
  indexing: boolean;
}

export interface KnowledgeCitation {
  /** Turn-local anchor the coworker cites: "S1", "S2", ... */
  id: string;
  kbId: string;
  kbName: string;
  documentId: string;
  fileName: string;
  path: string;
  page: number | null;
  slide: number | null;
  sheet: string | null;
  heading: string | null;
  chunkIndex: number;
  excerpt: string;
}

export interface KnowledgeHit {
  citation: KnowledgeCitation;
  /** Higher is better; comparable only within one search. */
  score: number;
}

export interface KnowledgeSearchInput {
  query: string;
  kbIds?: string[];
  limit?: number;
}

export interface KnowledgeSearchResult {
  hits: KnowledgeHit[];
  /** The bases that were searched. */
  kbIds: string[];
}

export interface KnowledgeProgress {
  kbId: string;
  documentId: string;
  name: string;
  status: KnowledgeSourceStatus;
  /** Files finished and files queued for this base, for a progress bar. */
  done: number;
  total: number;
}

/** The optional "smarter search" embedding model: downloaded once by the owner, local only. */
export interface KnowledgeSemanticStatus {
  state: "absent" | "downloading" | "ready" | "error";
  modelName: string;
  license: string;
  source: string;
  sizeBytes: number;
  /** Bytes downloaded so far, while downloading. */
  received: number;
  error: string | null;
  /** Passages with a vector, and passages in all, across every base. */
  vectors: number;
  chunks: number;
  /** The model is in memory right now (it is dropped after idle minutes). */
  loaded: boolean;
}

export interface CreateKnowledgeBaseInput {
  name: string;
  workspaceId: string;
}

export interface UpdateKnowledgeBaseInput {
  id: string;
  name?: string;
  botIds?: string[];
  privacy?: KnowledgePrivacy;
}

export interface KnowledgeDesktopApi {
  list: () => Promise<KnowledgeBaseSummary[]>;
  create: (input: CreateKnowledgeBaseInput) => Promise<KnowledgeBaseSummary[]>;
  update: (input: UpdateKnowledgeBaseInput) => Promise<KnowledgeBaseSummary[]>;
  delete: (id: string) => Promise<KnowledgeBaseSummary[]>;
  /** Opens a file picker; the chosen files are added and indexed. */
  /** Without paths, a file picker opens; with paths (dropped files), they are added directly. */
  addFiles(kbId: string, paths?: string[]): Promise<KnowledgeBaseSummary[]>;
  /** Local paths of files dropped on the window (empty for pasted data). */
  pathsForFiles(files: File[]): string[];
  /** Opens a folder picker; the folder is linked and kept in sync. */
  addFolder: (kbId: string) => Promise<KnowledgeBaseSummary[]>;
  removeFolder: (kbId: string, folderId: string) => Promise<KnowledgeBaseSummary[]>;
  removeSource: (kbId: string, sourceId: string) => Promise<KnowledgeBaseSummary[]>;
  setSourceEnabled: (
    kbId: string,
    sourceId: string,
    enabled: boolean,
  ) => Promise<KnowledgeBaseSummary[]>;
  sync: (kbId: string) => Promise<KnowledgeBaseSummary[]>;
  search: (input: KnowledgeSearchInput) => Promise<KnowledgeSearchResult>;
  openSource: (kbId: string, documentId: string) => Promise<void>;
  semanticStatus: () => Promise<KnowledgeSemanticStatus>;
  /** Downloads the embedding model (about 30 MB) and prepares vectors; resolves when installed. */
  installSemantic: () => Promise<KnowledgeSemanticStatus>;
  removeSemantic: () => Promise<KnowledgeSemanticStatus>;
}

export interface MemoryListInput {
  workspaceId: string;
  /** Words to search for; empty lists the newest. */
  query?: string;
  category?: AgentMemoryCategory;
  limit?: number;
  offset?: number;
}

export interface MemoryListResult {
  memories: AgentMemory[];
  /** All memories of the workspace (and category), not only this page. */
  total: number;
  offset: number;
}

export interface MemoryDesktopApi {
  list: (input: MemoryListInput) => Promise<MemoryListResult>;
  save: (
    entry: Omit<AgentMemory, "id" | "createdAt" | "updatedAt" | "workspaceId"> & {
      id?: string;
      workspaceId: string;
    },
  ) => Promise<AgentMemory>;
  delete: (id: string, workspaceId: string) => Promise<boolean>;
  /** Pin, switch off, confirm a rule, go back to earlier words. */
  act?: (input: { id: string; workspaceId: string; act: MemoryAct }) => Promise<boolean>;
  /** Writes all of the workspace's memories to a file the owner picks; null when they cancel. */
  export?: (workspaceId: string) => Promise<{ path: string } | null>;
}

/** One coworker, as Home's AI preview sees them. */
export interface HomeTeamMember {
  id: string;
  name: string;
  role: string;
  busy: boolean;
}

/** What the AI understood from the owner's words on Home, before Start is pressed. */
export interface HomeUnderstanding {
  /** The job in plain words, in the owner's language. */
  understood: string;
  /** Who should do it, best first. Only ids from the team. */
  coworkerIds: string[];
  why: string;
  /** What cannot be guessed (at most 3). */
  questions: string[];
  /** Short steps (at most 4). */
  plan: string[];
}

export interface HomeDesktopApi {
  /** Null when the AI is slow, fails or was overtaken by newer words. Never rejects for those. */
  understand: (input: {
    text: string;
    /** The app language, in English ("Bengali"), so the answer comes in it. */
    language: string;
    team: HomeTeamMember[];
  }) => Promise<HomeUnderstanding | null>;
  /**
   * A quick side question while a coworker is busy, answered by the free AI in a run of its
   * own. Null when the AI is slow, fails or was overtaken by a newer question.
   */
  sideAnswer?: (input: SideQuestionRequest) => Promise<string | null>;
  /** A short message the owner may want to send next (Tab accepts it). Null when unclear. */
  suggestNext?: (input: {
    coworkerName: string;
    coworkerRole: string;
    recent: Array<{ from: "owner" | "coworker"; text: string }>;
    language: string;
  }) => Promise<string | null>;
}

export interface SideQuestionRequest {
  question: string;
  coworkerName: string;
  coworkerRole: string;
  /** The job the coworker is doing now, in the owner's words. */
  job: string;
  recent: Array<{ from: "owner" | "coworker"; text: string }>;
  language: string;
}

export type {
  SaveWorkflowInput,
  WorkflowGraph,
  WorkflowGraphsDesktopApi,
  WorkflowGraphsState,
} from "./workflow-graph";
