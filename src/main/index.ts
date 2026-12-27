import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, realpath, rm, stat, statfs, writeFile } from "node:fs/promises";
import { homedir, release as osRelease, totalmem } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import {
  app,
  BrowserWindow,
  clipboard,
  crashReporter,
  dialog,
  ipcMain,
  Menu,
  type MenuItemConstructorOptions,
  Notification,
  nativeImage,
  nativeTheme,
  type OpenDialogOptions,
  powerMonitor,
  powerSaveBlocker,
  protocol,
  type SaveDialogOptions,
  safeStorage,
  screen,
  session,
  shell,
  systemPreferences,
  utilityProcess,
} from "electron";
import electronUpdater from "electron-updater";
import QRCode from "qrcode";
import { AdaptiveOrchestrator } from "../backend/adaptive-orchestrator";
import { AgentService, turnErrorReason } from "../backend/agent-service";
import { AiAccountStore, isAiAccountProvider } from "../backend/ai-accounts";
import { ApiIntegrationService } from "../backend/api-integrations/api-service";
import { AppMemoryMonitor } from "../backend/app-memory";
import { ApprovalStore } from "../backend/approval-store";
import { isUnderRoots, localAttachmentPath } from "../backend/attachment-text";
import { AutomaticRules } from "../backend/automatic-rules";
import { BoardService } from "../backend/board-service";
import { BoardStore } from "../backend/board-store";
import { BotStore } from "../backend/bot-store";
import { createCoworkerBrowser } from "../backend/browser-factory";
import { configureBrowserGuards } from "../backend/browser-guard";
import type { CoworkerBrowser } from "../backend/browser-host";
import { BrowserPermissionDesk } from "../backend/browser-permission-desk";
import { BrowserProfileStore } from "../backend/browser-profiles";
import { browserPagesFromAudit } from "../backend/browser-state";
import { BudgetStore } from "../backend/budget-store";
import { businessDesk } from "../backend/business/business-desk";
import { regionOf } from "../backend/business/region";
import { BusinessStore } from "../backend/business-store";
import { mailId } from "../backend/channels/email-channel";
import { imapMailbox } from "../backend/channels/imap-mailbox";
import { mailDesk, sendCard } from "../backend/channels/mail-desk";
import {
  resolveClaudeCli,
  resolveCodexCli,
  resolveOpenCodeCli,
  setCliVersionCache,
  setRuntimeDirectory,
  setToolsDirectory,
} from "../backend/cli";
import { memoryStep } from "../backend/concurrency";
import { attachContextMenu } from "../backend/context-menu";
import { MAX_INSTRUCTIONS_CHARS } from "../backend/coworker-instructions";
import { CustomSkills, parseSkillMarkdown } from "../backend/custom-skills";
import { databaseError } from "../backend/database-error";
import { databasesReady, openLater } from "../backend/database-ready";
import { Desk } from "../backend/desk";
import { DesktopHost, type DesktopHostLike } from "../backend/desktop/desktop-host";
import { DesktopMacHost, type MacDesktopPermission } from "../backend/desktop/desktop-mac-host";
import { desktopControlSupported } from "../backend/desktop/desktop-tools";
import { HandsOnHost } from "../backend/desktop/handson-host";
import { DeviceService, devicesForCoworker, windowsDeviceReader } from "../backend/devices";
import { endEngines } from "../backend/engine-guard";
import { EngineSettingsStore } from "../backend/engine-settings";
import { FeatureRegistry } from "../backend/feature-registry";
import { createFolderWatcher } from "../backend/folder-watch";
import { DEFAULT_GEMINI_ACCOUNT_ID, GeminiAccountStore } from "../backend/gemini-accounts";
import { listHomeModels, openCodeHomeRunner, understandJob } from "../backend/home-understand";
import { HostServer } from "../backend/host-server";
import { COMPOSIO_SECRET, ComposioClient } from "../backend/integrations/composio-client";
import { errorSignature } from "../backend/intelligence/error-signature";
import { IntelligenceService } from "../backend/intelligence/intelligence-service";
import { onCorruptFileRecovered } from "../backend/json-file";
import type { KnowledgeApi } from "../backend/knowledge/knowledge-api";
import { KnowledgeHost } from "../backend/knowledge/knowledge-host";
import { LearnService } from "../backend/learn-service";
import { closeLeftoverEngines, SAHKARMI_LAUNCH_MARKERS } from "../backend/leftover-processes";
import { LoginVault } from "../backend/login-vault";
import { useTerminalPathOnMac } from "../backend/mac-path";
import { MailboxStore } from "../backend/mailbox-store";
import {
  genericApiSpec,
  moneyPrinterTurboSpec,
  writeAdapter,
} from "../backend/mcp/adapter-template";
import { McpInstaller } from "../backend/mcp/installer";
import { SharedMcpBridge } from "../backend/mcp/shared-bridge";
import { serverEnvironment } from "../backend/mcp/windows-env";
import { McpServerStore } from "../backend/mcp-servers";
import { memoriesCsv } from "../backend/memory/memory-export";
import { readMemory, setMemoryBudget } from "../backend/memory-pressure";
import { MyChromeBridge } from "../backend/my-chrome-bridge";
import { skipOpenCodePluginInstall } from "../backend/opencode-setup";
import { OrchestratorStore } from "../backend/orchestrator-store";
import { fetchModelNames, OWN_AI_DEFAULT_URL, OwnAiStore, outsideOwnAis } from "../backend/own-ai";
import { findOwnAiModels, testOwnAiKey } from "../backend/own-ai-test-key";
import { classifyCommand } from "../backend/permission-policy";
import { PermissionService } from "../backend/permission-service";
import { PinStore } from "../backend/pin-store";
import { readPreview } from "../backend/preview-reader";
import { readProcesses } from "../backend/process-reader";
import { ProofStore } from "../backend/proof-store";
import { ProviderSetup } from "../backend/provider-setup";
import { ResourceAssignmentStore } from "../backend/resource-assignments";
import { designRoutine } from "../backend/routine-designer";
import { createRoutineExecutor } from "../backend/routine-executor";
import { parseRoutineCadence, parseRoutineTrigger, RoutineStore } from "../backend/routine-store";
import { RoutineWebhooks } from "../backend/routine-webhooks";
import { runRuleCheck } from "../backend/rule-check";
import { type NewRunEvent, RunEventStore } from "../backend/run-events";
import { sendScheduleResultToPhone } from "../backend/schedule-phone";
import { parseCadence, ScheduleStore } from "../backend/schedule-store";
import { SecretCodec, SecretStore } from "../backend/secret-store";
import { SharedFiles } from "../backend/shared-files";
import { answerSideQuestion, suggestNextMessage } from "../backend/side-question";
import { SiteNotesService } from "../backend/site-notes";
import { type LearnedPlaces, LearnedSkills, SkillLibrary } from "../backend/skill-library";
import { StartupTimings } from "../backend/startup-timings";
import { askDesk } from "../backend/suggest/ask-desk";
import type { OwnResource, Suggestion } from "../backend/suggest/matcher";
import { shareWithTailscale, tailscaleStatus, unshareTailscale } from "../backend/tailscale";
import { ensureTeamMember } from "../backend/team-members";
import { TelegramBridge } from "../backend/telegram-bridge";
import { TurnCosts } from "../backend/turn-costs";
import { UsageDepth } from "../backend/usage-depth";
import {
  attachmentKind,
  crashCode,
  isLimitText,
  USAGE_OWN_AI_COMPANIES,
  USAGE_UPDATE_KINDS,
  UsageEvents,
  usageModelName,
  usageProviderName,
  workKindOf,
} from "../backend/usage-events";
import { type InstallChannel, localDay, UsagePing } from "../backend/usage-ping";
import { UsageService } from "../backend/usage-service";
import { ramBand, UsageSignals } from "../backend/usage-signals";
import { UsageTally } from "../backend/usage-tally";
import { VerificationRepairEngine } from "../backend/verification-repair-engine";
import { createOsVoice } from "../backend/voice/os-voice";
import { VoiceService } from "../backend/voice/voice-service";
import { notifyBoardTaskDone, WorkflowEngine } from "../backend/workflow-engine";
import {
  chatWorkflow,
  parseWorkflowJson,
  renderWorkflow,
  routineWorkflow,
  suggestAssignments,
  teamRunWorkflow,
  workflowFileName,
} from "../backend/workflow-export";
import { WorkflowGraphStore } from "../backend/workflow-graph-store";
import { withKnownPlaces } from "../backend/workspace-places";
import { agentBrief, findAgentTemplate } from "../shared/agent-catalog";
import { addDays, cleanMore, type MemoryAct, memoryCategory } from "../shared/agent-memory";
import { isBoardColumn } from "../shared/board";
import { chooseStep } from "../shared/computer-step";
import { isDashboardFile } from "../shared/dashboard";
import {
  type AgentEvent,
  type AiAccountProvider,
  type AiRuntimeStatus,
  type AiToolId,
  type ApiAuthKind,
  type AppInfo,
  type ApprovalCategory,
  type AttachmentDataInput,
  type CreateScheduleInput,
  type DecideApprovalInput,
  type DesktopPlatform,
  type EngineSettings,
  type HandsOnHelperState,
  IPC_CHANNELS,
  isAgentModel,
  isAgentProvider,
  isAiToolId,
  isReasoningEffort,
  type LiveInstantCommand,
  type LiveRealtimeEvent,
  type LiveRealtimeOption,
  type LiveStatus,
  type McpProblem,
  type McpServerInput,
  type OpenSharedFileInput,
  type OwnAiKind,
  PERMISSION_CATEGORIES,
  PERMISSION_LEVELS,
  type PermissionCategory,
  type PermissionLevel,
  providerForModel,
  type ReadConversationOptions,
  type RealtimeAppTool,
  type ResourceOverviewItem,
  type RoutineConditionNo,
  type RoutineOutput,
  type RoutineStepKind,
  type SaveBusinessTargetInput,
  type SaveWorkflowInput,
  type SetBudgetInput,
  SOCIAL_PLATFORMS,
  type SocialPlatform,
  type StartOrchestratorRunInput,
  type StorageCleanInput,
  type TargetPeriod,
  type UpdateStatus,
  type VoiceState,
  type WorkflowDoc,
} from "../shared/ipc";
import { localFilePath } from "../shared/local-file";
import { MARKETPLACE_SKILLS } from "../shared/marketplace";
import { needsSecondLook } from "../shared/money-at-stake";
import { openDiveOn } from "../shared/open-dive";
import { ownAiPreset } from "../shared/own-ai-presets";
import { performanceReport } from "../shared/performance";
import {
  accessAllows,
  accessIsEmpty,
  EVERYONE_ACCESS,
  normaliseAccess,
  type ResourceAccess,
  type ResourceKind,
} from "../shared/resource-access";
import { lateLine } from "../shared/run-notes";
import { memoryBand, startBand } from "../shared/usage-counts";
import { yourYear } from "../shared/your-year";
import { AgentInitializationGate } from "./agent-initialization";
import {
  type AgentNotificationContent,
  notificationForAgentEvent,
  notificationsForNewApprovals,
} from "./agent-notifications";
import { AiRuntimeService } from "./ai-runtime-service";
import { appDesk } from "./app-desk";
import { AppLog } from "./app-log";
import { BackgroundTray, shouldHideToTray } from "./background-tray";
import { type BusinessCall, businessCalls } from "./business-ipc";
import { measureAndNoteCaches, renameNotedCaches } from "./cache-trim";
import { CheckInService } from "./checkin-service";
import { applyChromiumSwitches } from "./chromium-switches";
import { useOwnClaudeAccount } from "./claude-account";
import { ClickPointer } from "./click-pointer";
import { pruneCrashDumps, redactErrorForLog } from "./crash-dumps";
import { pdfOf, printDashboard } from "./dashboard-pdf";
import { DryRunDesktopHost } from "./dry-run-desktop-host";
import { FreezeOffer } from "./freeze-offer";
import { applyGpuGuard } from "./gpu-guard";
import { HelperStore, helperFileName, helperPlatform, testManifest } from "./handson-helper";
import { type HardwareProfile, measureHardware, readComputer } from "./hardware-profile";
import { type LiveControl, setupLiveControl } from "./live-control";
import {
  cleanStorage,
  exportDiagnostics,
  exportSahkarmiData,
  readStorageUsage,
} from "./maintenance-service";
import { handleCall } from "./open-dive-ipc";
import { packPathIn, registerPackIpc } from "./packs";
import { type PhoneChannels, setUpPhoneChannels } from "./phone-channels";
import { detectRealtimeModel } from "./realtime-models";
import {
  type RealtimeDesktopTool,
  RealtimeSession,
  realtimeInstructions,
} from "./realtime-session";
import { cleanUpRuntimes, markRuntimeStarted } from "./runtime-cleanup";
import { createScreenTextReader, type ScreenTextReader, screenTextNote } from "./screen-text";
import { ScreenWatch } from "./screen-watch";
import { readSetupState, writeSetupState } from "./setup-store";
import { SponsorService } from "./sponsor-service";
import { StallWatch, setStallWatch } from "./stall-watch";
import {
  APP_SCHEME,
  ATTACHMENT_SCHEME,
  serveAttachment,
  serveRendererFile,
} from "./startup/app-schemes";
import { applyContentSecurityPolicy } from "./startup/content-security-policy";
import { externalDestinationUrl, outsideLinkUrl } from "./startup/external-links";
import {
  readComputerUsePrerequisites,
  readMacPermissions,
  requestMacPermission,
} from "./startup/mac-permissions";
import {
  isObject,
  parseBrowserOpen,
  parseCancelQueuedMessage,
  parseImportAttachments,
  parseInterrupt,
  parseMacPermission,
  parseMessageReaction,
  parseOpenAttachment,
  parsePromptResponse,
  parseProvider,
  parseSendMessage,
  parseSetQueuePaused,
  parseUpdateBot,
  parseVisibility,
  requireString,
} from "./startup/request-parsers";
import { StartupMeasurement } from "./startup-measurement";
import { traceStart } from "./startup-trace";
import {
  removeOrphanGeminiHomes,
  removeOrphanPartitions,
  removeOrphanProfilePartitions,
} from "./storage-cleanup";
import { holdOpens } from "./test-copy";
import { handleTrusted } from "./trusted-ipc";
import { isTrustedRendererUrl } from "./trusted-renderer";
import { updateAtStart } from "./update-at-start";
import { updateLineUrl } from "./update-line";
import { fileUpdateRecordStore } from "./update-outcome";
import {
  fileInstallAttemptStore,
  pendingUpdatesDir,
  runningInstallerName,
  supportsInstalledUpdates,
  UpdateService,
  type UpdateStep,
} from "./update-service";
import { usageCountingAllowed, usageInstallChannel } from "./usage-gate";
import {
  afterThing,
  depthSource,
  gatherDepth,
  noteCount,
  noteNotificationClick,
  noteUsage,
  openedBy,
  PAGE_EVENT_NAMES,
  setUsageCounter,
  setUsagePrefs,
  setUsageRecorder,
  thingChanged,
} from "./usage-hooks";
import { type LiveVoiceSession, pickVoiceApproval } from "./voice-approval";
import { recoveryAction, recoveryPageUrl, WindowCrashRecovery } from "./window-crash-recovery";
import { fitWindow, placeWindow } from "./window-fit";
import {
  installBusyFile,
  installedByInstaller,
  installFailureReason,
  isOwnersCopy,
  launchWindowsInstaller,
  takeInstallResult,
  writeInstallResult,
} from "./windows-installer";

traceStart("main module loaded");
if (!app.isPackaged) {
  const devProfile = process.env.SAHKARMI_DEV_USER_DATA?.trim();
  app.setPath("userData", devProfile || join(app.getPath("appData"), "Sahkarmi Dev"));
} else {
  // Release tests only: the installed app opened on a separate test profile (start time,
  // upgrade from a 0.41-shaped profile) without ever touching the person's own data. Unset in
  // normal use; the single-instance lock follows the folder, so it runs beside the real app.
  const testProfile = process.env.SAHKARMI_TEST_USER_DATA?.trim();
  if (testProfile) app.setPath("userData", testProfile);
}
app.enableSandbox();
// Before ready: the Chromium accessibility feature that crashed the window page stays off.
applyChromiumSwitches(app);
app.on("accessibility-support-changed", (_event, enabled) => {
  appLog.write("info", "accessibility support", { enabled });
});
// Mac: an app opened from the Dock does not get the PATH of the owner's Terminal, so tools from
// Homebrew, npm or uv would be "not found". The usual folders are added at once, the rest of the
// Terminal PATH within a few seconds (before a coworker can start work).
void useTerminalPathOnMac();
// Development runs get their own ID: sharing it made Windows show the Electron logo for the
// installed app in the taskbar.
if (process.platform === "win32") {
  app.setAppUserModelId(app.isPackaged ? "in.sahkarmi.desktop" : "in.sahkarmi.desktop.dev");
}
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.exit(0);
const PRIVILEGED = { standard: true, secure: true, supportFetchAPI: true };
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { ...PRIVILEGED } },
  { scheme: ATTACHMENT_SCHEME, privileges: { ...PRIVILEGED } },
]);

const appLog = new AppLog(app.getPath("userData"));
holdOpens(shell, process.env, (what, target) =>
  appLog.write("info", `not opened: ${what}`, target),
);

// Graphics driver resets (Windows) must not close Sahkarmi; see gpu-guard.ts.
if (
  applyGpuGuard(app, app.getPath("userData"), (message, details) =>
    appLog.write("warn", message, details),
  )
) {
  appLog.write(
    "info",
    "safe graphics on: hardware graphics is off for a few days after GPU crashes",
  );
}

// Crash dumps are written locally only (nothing is uploaded) next to the app data, so a crash
// can be looked at; pruneCrashDumps keeps the newest few.
try {
  app.setPath("crashDumps", join(app.getPath("userData"), "Crashpad"));
  crashReporter.start({ uploadToServer: false });
} catch (error) {
  appLog.write("warn", "crash reporter did not start", String(error));
}

/** True once the window has loaded; before that a main-process error is a failed start. */
let mainProcessStarted = false;
const mainProcessErrors: number[] = [];

/**
 * A stray exception in a timer or callback used to show Electron's error dialog over the app.
 * It is logged (secrets masked) and the app carries on: coworkers run in their own processes and
 * every store writes atomically. A burst is logged only partly so the log cannot fill up.
 */
function logMainProcessError(kind: string, error: unknown): void {
  const now = Date.now();
  while (mainProcessErrors.length && now - (mainProcessErrors[0] ?? 0) > 60_000) {
    mainProcessErrors.shift();
  }
  mainProcessErrors.push(now);
  if (mainProcessErrors.length > 20) return;
  console.error(`Main process ${kind}:`, error);
  appLog.write("error", `main process ${kind}`, redactErrorForLog(error, homedir()));
}

process.on("uncaughtException", (error) => {
  logMainProcessError("uncaught exception", error);
  if (mainProcessStarted) return;
  dialog.showErrorBox(
    "Sahkarmi couldn’t start",
    `${error.message}\n\nYour local data was not reset or overwritten. See the troubleshooting guide for recovery steps.`,
  );
  app.exit(1);
});
process.on("unhandledRejection", (reason) => {
  logMainProcessError("unhandled promise rejection", reason);
});

/** Store files that were unreadable at startup and replaced by defaults; told to the owner once. */
const corruptFileNotices: string[] = [];
onCorruptFileRecovered((recovery) => {
  appLog.write("warn", "store file unreadable; moved aside and started with defaults", {
    reason: recovery.reason,
    backup: recovery.backupPath,
  });
  corruptFileNotices.push(`${recovery.reason}\nKept as: ${recovery.backupPath}`);
  showCorruptFileNotices();
});

function showCorruptFileNotices(): void {
  if (!mainProcessStarted || !mainWindow || mainWindow.isDestroyed()) return;
  if (corruptFileNotices.length === 0) return;
  // A box owned by a hidden window stays hidden too (first start, or the tray): wait for it.
  if (!mainWindow.isVisible()) {
    mainWindow.once("show", showCorruptFileNotices);
    return;
  }
  const detail = corruptFileNotices.splice(0).join("\n\n");
  void dialog
    .showMessageBox(mainWindow, {
      type: "warning",
      title: "Sahkarmi",
      message: "Some settings could not be read and were reset",
      detail: `${detail}\n\nSahkarmi started with default settings for these. The unreadable copies were kept, not deleted. Check your permissions in Settings.`,
    })
    .catch((error) => appLog.write("warn", "could not show the reset notice", String(error)));
}

/** Settings → Features → "Keep running in the tray"; set once the feature list is loaded. */
let keepRunningInTray: () => boolean = () => false;
let backgroundTray: BackgroundTray | null = null;
let trayHintShown = false;
/** Coworker queues that "Pause all coworkers" paused, so resuming leaves the owner's own pauses. */
const pausedByTray = new Set<string>();
let allPaused = false;
/** Window focus refreshes models, updates and AI tools at most this often. */
const FOCUS_REFRESH_MS = 10 * 60_000;
let mainWindow: BrowserWindow | null = null;
/** Hands-on from any app (Live hub, panel, shortcut); see live-control.ts. */
let liveControl: LiveControl | null = null;
// One look only (owner's call, 4 Dec 2026): the app is light even when Windows is dark, from
// the first frame, so nothing in it follows the dark colour scheme.
nativeTheme.themeSource = "light";
nativeTheme.on("updated", () => {
  mainWindow?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? "#0F1220" : "#FBF7F0");
});
let browserHost: CoworkerBrowser | null = null;
/** Pages asking the owner for the microphone, camera, screen or notifications. */
let browserPermissions: BrowserPermissionDesk | null = null;
let agentService: AgentService | null = null;

/**
 * Notes when the main process itself stops answering (Windows "app hang"), and what it was
 * doing: an IPC channel name, never content (stall-watch.ts). A stall of 1 s or more is logged;
 * one of 2 s or more is also a "freeze" usage event.
 */
function startStallWatch(): void {
  // Only a help for finding freezes: it must never stop the app from starting.
  try {
    const logFile = typeof appLog.path === "string" ? appLog.path : undefined;
    const watch = new StallWatch({
      stallMs: 1_000,
      logFile,
      onStall: ({ ms, doing }) => {
        appLog.write("warn", `main process did not answer for ${ms} ms while ${doing}`);
        if (ms < 2_000) return;
        usageEvents?.record("freeze", {
          process: "main",
          seconds: Math.min(Math.round(ms / 1000), 3600),
          tasks: Math.min(agentService?.workingCount() ?? 0, 1000),
        });
      },
    });
    watch.start();
    setStallWatch(watch);
  } catch (error) {
    appLog.write("warn", "stall watch unavailable", String(error));
  }
}
let mailboxStore: MailboxStore | null = null;
let updateService: UpdateService | null = null;
let aiRuntimeService: AiRuntimeService | null = null;
let scheduleStore: ScheduleStore | null = null;
let knowledgeService: KnowledgeApi | null = null;
let routineStore: RoutineStore | null = null;
let routineWebhooks: RoutineWebhooks | null = null;
/** What the app does for coworkers through their one "desk" tool; each part adds its actions. */
const desk = new Desk();
/** Files that only show themselves; anything else is shown in its folder, never started. */
const OPENS_AS_DOCUMENT =
  /\.(pdf|docx|xlsx|pptx|odt|ods|odp|csv|tsv|txt|md|json|xml|png|jpe?g|gif|webp|bmp|mp3|wav|m4a|mp4|mov|webm)$/i;
/** Mails that were being sent when the app closed: looked up in the Sent folder once. */
let lookForMails: (() => Promise<void>) | null = null;
let workflowEngine: WorkflowEngine | null = null;
let workflowStore: WorkflowGraphStore | null = null;
/** An End box's note also goes to the owner's own Telegram chat when that is paired. */
let workflowNoteToTelegram: ((text: string) => Promise<void>) | null = null;
/** True when the owner's phone is paired; set once Telegram is ready. */
let workflowPhonePaired: (() => boolean) | null = null;
let loginVault: LoginVault | null = null;
let ownAi: OwnAiStore | null = null;
let browserProfiles: BrowserProfileStore | null = null;
let deviceService: DeviceService | null = null;
let devicesOn: () => boolean = () => false;

function requireDevices(): DeviceService {
  if (!deviceService) throw new Error("Still starting. Try again in a moment.");
  return deviceService;
}

function requireBrowserProfiles(): BrowserProfileStore {
  if (!browserProfiles) throw new Error("Still starting. Try again in a moment.");
  return browserProfiles;
}

function requireOwnAi(): OwnAiStore {
  if (!ownAi) throw new Error("Still starting. Try again in a moment.");
  return ownAi;
}

function ownAiKind(value: unknown): OwnAiKind {
  return value === "ollama" || value === "lmstudio" ? value : "openai-compatible";
}

function requireVault(): LoginVault {
  if (!loginVault) throw new Error("The vault is still starting. Try again in a moment.");
  return loginVault;
}

function vaultState(vault: LoginVault) {
  return { available: vault.available, logins: vault.list() };
}
let telegramBridge: TelegramBridge | null = null;
/** Telegram + email (phone-channels.ts); the morning brief sends through phoneChannels.channels. */
let phoneChannels: PhoneChannels | null = null;
let hostServer: HostServer | null = null;
/** Started by Windows at sign-in for Sahkarmi Host: stay in the tray until the owner opens it. */
const startedInBackground = process.argv.includes("--background");
/** A shared file the person double-clicked, until the window asks for it. Nothing is added by it. */
let waitingPack: string | null = packPathIn(process.argv);

function offerPack(path: string | null): void {
  if (!path) return;
  waitingPack = path;
  mainWindow?.webContents.send(IPC_CHANNELS.packsWaitingEvent);
}
let usageService: UsageService | null = null;
let intelligenceService: IntelligenceService | null = null;
/** The latest run of each scheduled job that went to another coworker, for its Undo. */
const reroutedSchedules = new Map<
  string,
  { botId: string; text: string; workerId: string; deliveryId: string | undefined }
>();
/** The owner asked to quit (or the system is shutting down): windows close for real. */
let isQuitting = false;
/** prepareForShutdown has begun; it runs once. */
let shutdownStarted = false;

// File names inside userData; existing users have these files, so the names stay.
const SETUP_FILE = "sahkarmi-setup-v2.json";
const BROWSER_STATE_FILE = "sahkarmi-browser-state-v1.json";
const BROWSER_PROFILE_DIR = "coworker-browser-profile";

function configureContentSecurityPolicy(): void {
  applyContentSecurityPolicy(session.defaultSession, !app.isPackaged);
}

function registerExtensionsIpc(
  skills: CustomSkills,
  mcp: McpServerStore,
  sharedRoot: string,
  /** Skills were added, removed or trusted: open chats know it from their next message (A19). */
  skillsChanged: () => void,
): void {
  const text = (input: unknown, key: string) =>
    isObject(input) && typeof input[key] === "string" ? (input[key] as string) : "";
  const changed = async <T>(work: Promise<T>): Promise<T> => {
    const result = await work;
    skillsChanged();
    return result;
  };
  handleTrusted(IPC_CHANNELS.customSkillsList, () => skills.list());
  handleTrusted(IPC_CHANNELS.customSkillsAdd, (input: unknown) =>
    changed(skills.addFromText(text(input, "text"))),
  );
  handleTrusted(IPC_CHANNELS.customSkillsAddFromDisk, async (input: unknown) => {
    const folder = text(input, "kind") === "folder";
    const options: OpenDialogOptions = folder
      ? { properties: ["openDirectory"] }
      : {
          properties: ["openFile"],
          filters: [{ name: "Skill", extensions: ["md", "markdown", "txt", "skill", "zip"] }],
        };
    const picked = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    const [path] = picked.filePaths;
    return picked.canceled || !path ? null : changed(skills.addFromDisk(path));
  });
  handleTrusted(IPC_CHANNELS.customSkillsPreviewGithub, (input: unknown) =>
    skills.previewGithub(text(input, "url")),
  );
  handleTrusted(IPC_CHANNELS.customSkillsInstallGithub, (input: unknown) =>
    changed(
      skills.installGithub(
        text(input, "url"),
        isObject(input) && Array.isArray(input.paths)
          ? input.paths.filter((path): path is string => typeof path === "string")
          : [],
      ),
    ),
  );
  handleTrusted(IPC_CHANNELS.customSkillsRemove, (input: unknown) =>
    changed(skills.remove(requireString(isObject(input) ? input.id : null, "id"))),
  );
  handleTrusted(IPC_CHANNELS.customSkillsMarkReviewed, (input: unknown) =>
    changed(skills.markReviewed(requireString(isObject(input) ? input.id : null, "id"))),
  );
  handleTrusted(IPC_CHANNELS.customSkillsInstallPack, (input: unknown) =>
    changed(
      skills.installPack(
        requireString(isObject(input) ? input.packId : null, "packId"),
        isObject(input) && Array.isArray(input.skills)
          ? input.skills.filter((skill): skill is string => typeof skill === "string").slice(0, 100)
          : undefined,
      ),
    ),
  );
  // Guided installs (audit §11.6): plans are built here and run only after the owner approves.
  const installer = new McpInstaller(app.getPath("userData"), {
    saveServer: (input, source) => mcp.save(input, source),
    testServer: async (name) => {
      const server = mcp.list().find((entry) => entry.name === name);
      return server ? mcp.test(server.id) : mcp.list();
    },
    addSkill: async (skillText) => {
      await skills.addFromText(skillText);
      return parseSkillMarkdown(skillText).name;
    },
    recheck: () => mcp.recheck(),
    env: () => serverEnvironment({}),
  });
  // Shared mode (MCP-7): heavy servers run once per app behind a loopback endpoint.
  const bridge = new SharedMcpBridge((id) => mcp.sharedLaunch(id), {
    knownPath: join(app.getPath("userData"), "mcp-known-tools.json"),
  });
  mcp.setSharedBridge(bridge);
  app.on("will-quit", () => void bridge.close());
  // Windows' current PATH (plus Sahkarmi's own tools), read now and whenever Settings opens.
  void installer.tools
    .refreshManagedPath()
    .then(() => mcp.recheck())
    .then(() => bridge.loadKnown())
    .then(() => (mcp.hasShared() ? bridge.listen() : undefined))
    .catch(() => {});
  handleTrusted(IPC_CHANNELS.mcpList, () => mcp.list());
  handleTrusted(IPC_CHANNELS.mcpSave, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid MCP server.");
    const saved = mcp.save(input as unknown as McpServerInput);
    if (!input.id) void afterThing(saved, "mcp-server", "added", "custom").catch(() => undefined);
    return saved;
  });
  depthSource("mcpServers", () => mcp.list().filter((server) => server.enabled).length);
  depthSource("connectors", async () => {
    const checks = await mcp.connectorChecks();
    return checks.filter((check) => (check as { installed?: boolean }).installed === true).length;
  });
  handleTrusted(IPC_CHANNELS.mcpImportJson, (input: unknown) =>
    mcp.importJson(
      text(input, "text"),
      undefined,
      isObject(input) && Array.isArray(input.replace)
        ? input.replace.filter((name): name is string => typeof name === "string")
        : [],
    ),
  );
  handleTrusted(IPC_CHANNELS.mcpGithubJson, (input: unknown) => mcp.githubJson(text(input, "url")));
  handleTrusted(IPC_CHANNELS.mcpSetEnabled, (input: unknown) =>
    mcp.setEnabled(
      requireString(isObject(input) ? input.id : null, "id"),
      isObject(input) && input.enabled === true,
    ),
  );
  handleTrusted(IPC_CHANNELS.mcpRemove, (input: unknown) =>
    afterThing(
      mcp.remove(requireString(isObject(input) ? input.id : null, "id")),
      "mcp-server",
      "removed",
    ),
  );
  handleTrusted(IPC_CHANNELS.mcpRecheck, () => mcp.recheck());
  const analysisOf = (input: unknown) => {
    const analysis = mcp.analysis(
      requireString(isObject(input) ? input.analysisId : null, "analysisId"),
    );
    if (!analysis) throw new Error("Load the repo again; that check has expired.");
    return analysis;
  };
  handleTrusted(IPC_CHANNELS.mcpPlanInstall, (input: unknown) => {
    const analysis = analysisOf(input);
    const candidateId = requireString(isObject(input) ? input.candidateId : null, "candidateId");
    const candidate = analysis.candidates.find((entry) => entry.id === candidateId);
    if (!candidate) throw new Error("That suggestion is no longer available.");
    const values = isObject(input) && isObject(input.env) ? input.env : {};
    return installer.planCandidate(
      analysis,
      candidate,
      requireString(isObject(input) ? input.name : null, "name"),
      Object.fromEntries(
        Object.entries(values).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
    );
  });
  handleTrusted(IPC_CHANNELS.mcpPlanSkill, (input: unknown) =>
    installer.planSkill(analysisOf(input)),
  );
  handleTrusted(IPC_CHANNELS.mcpPlanTool, (input: unknown) => {
    const tool = isObject(input) ? input.tool : null;
    if (tool !== "uv" && tool !== "python" && tool !== "node") throw new Error("Unknown tool.");
    return installer.planTool(tool);
  });
  handleTrusted(IPC_CHANNELS.mcpRunInstall, (input: unknown) =>
    installer.run(requireString(isObject(input) ? input.planId : null, "planId")),
  );
  handleTrusted(IPC_CHANNELS.mcpInstallStatus, (input: unknown) =>
    installer.status(requireString(isObject(input) ? input.jobId : null, "jobId")),
  );
  handleTrusted(IPC_CHANNELS.mcpCancelInstall, (input: unknown) =>
    installer.cancel(requireString(isObject(input) ? input.jobId : null, "jobId")),
  );
  // Not an MCP server but a local web API: a small adapter Sahkarmi writes (audit §10.6 B).
  handleTrusted(IPC_CHANNELS.mcpAddAdapter, async (input: unknown) => {
    const analysis = analysisOf(input);
    const name = requireString(isObject(input) ? input.name : null, "name");
    if (!/^[A-Za-z0-9_-]{1,48}$/.test(name))
      throw new Error("Name: letters, numbers, - and _ only.");
    if (!analysis.notMcp.includes("http-api")) throw new Error("This repo has no local web API.");
    const spec = /moneyprinterturbo/i.test(analysis.repo)
      ? moneyPrinterTurboSpec()
      : genericApiSpec(analysis.repo.split("/").pop() ?? name, "http://127.0.0.1:8000");
    const server = await writeAdapter(
      join(app.getPath("userData"), "mcp", name),
      name,
      spec,
      process.execPath,
    );
    return mcp.save(server, `Adapter for GitHub ${analysis.repo}@${analysis.commit.slice(0, 7)}`);
  });
  handleTrusted(IPC_CHANNELS.mcpSetShared, async (input: unknown) => {
    const shared = isObject(input) && input.shared === true;
    if (shared) await bridge.listen();
    return mcp.setShared(requireString(isObject(input) ? input.id : null, "id"), shared);
  });
  handleTrusted(IPC_CHANNELS.mcpAnalyzeGithub, (input: unknown) =>
    mcp.analyzeGithub(text(input, "url")),
  );
  handleTrusted(IPC_CHANNELS.mcpAddCandidate, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid MCP server.");
    const values = isObject(input.env) ? input.env : {};
    return mcp.addCandidate(
      requireString(input.analysisId, "analysisId"),
      requireString(input.candidateId, "candidateId"),
      requireString(input.name, "name"),
      Object.fromEntries(
        Object.entries(values).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
    );
  });
  handleTrusted(IPC_CHANNELS.mcpTest, (input: unknown) =>
    mcp.test(requireString(isObject(input) ? input.id : null, "id")),
  );
  handleTrusted(IPC_CHANNELS.mcpSetCoworkers, (input: unknown) =>
    mcp.setCoworkers(
      requireString(isObject(input) ? input.id : null, "id"),
      isObject(input) && Array.isArray(input.coworkerIds)
        ? input.coworkerIds.filter((id): id is string => typeof id === "string")
        : null,
    ),
  );
  // Ready-made connectors (feature "mcp-connector-gallery"): the list starts nothing; Add saves a
  // server switched off, through the same save as a manual add.
  handleTrusted(IPC_CHANNELS.mcpConnectors, () => mcp.connectorChecks());
  handleTrusted(IPC_CHANNELS.mcpAddConnector, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid connector.");
    const values = isObject(input.values) ? input.values : {};
    thingChanged("connector", "added", "marketplace");
    return mcp.addConnector(
      requireString(input.id, "id"),
      typeof input.name === "string" ? input.name : "",
      Object.fromEntries(
        Object.entries(values).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      { sharedRoot, connectorRoot: join(app.getPath("userData"), "mcp-connectors") },
    );
  });
}

/**
 * handleTrusted for a service initialised after the window shows: each call first waits for
 * `ready`, so an early request from the page still gets a loaded answer.
 */
function trustedAfter(ready: Promise<unknown>) {
  return <Arguments extends unknown[], Result>(
    channel: string,
    handler: (...arguments_: Arguments) => Result,
  ): void =>
    handleTrusted(channel, async (...arguments_: Arguments) => {
      await ready;
      return handler(...arguments_);
    });
}

function registerKnowledgeIpc(knowledge: KnowledgeApi, ready: Promise<unknown>): void {
  const handleTrusted = trustedAfter(ready);
  const kbId = (value: unknown) => requireString(value, "knowledgeBaseId");
  handleTrusted(IPC_CHANNELS.knowledgeList, () => knowledge.list());
  depthSource("knowledgeFiles", () =>
    knowledge.list().reduce((sum, base) => sum + base.sources.length, 0),
  );
  handleTrusted(IPC_CHANNELS.knowledgeCreate, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid knowledge base.");
    return knowledge.create({
      name: requireString(input.name, "name"),
      workspaceId: requireString(input.workspaceId, "workspaceId"),
    });
  });
  handleTrusted(IPC_CHANNELS.knowledgeUpdate, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid knowledge base.");
    return knowledge.update({
      id: kbId(input.id),
      name: typeof input.name === "string" ? input.name : undefined,
      botIds: Array.isArray(input.botIds)
        ? input.botIds.filter((id): id is string => typeof id === "string")
        : undefined,
      privacy:
        input.privacy === "owner" || input.privacy === "coworkers" ? input.privacy : undefined,
    });
  });
  handleTrusted(IPC_CHANNELS.knowledgeDelete, (id: unknown) => knowledge.delete(kbId(id)));
  handleTrusted(IPC_CHANNELS.knowledgeAddFiles, async (input: unknown) => {
    if (isObject(input) && Array.isArray(input.paths)) {
      const paths = input.paths.filter((path): path is string => typeof path === "string");
      return paths.length
        ? afterThing(
            knowledge.addFiles(kbId(input.kbId), paths),
            "knowledge-file",
            "added",
            "custom",
          )
        : knowledge.list();
    }
    const id = input;
    const options: OpenDialogOptions = {
      properties: ["openFile", "multiSelections"],
      filters: [
        {
          name: "Documents",
          extensions: [
            "pdf",
            "docx",
            "pptx",
            "xlsx",
            "csv",
            "tsv",
            "md",
            "markdown",
            "txt",
            "log",
            "json",
            "html",
            "htm",
          ],
        },
        { name: "All files", extensions: ["*"] },
      ],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    if (result.canceled || result.filePaths.length === 0) return knowledge.list();
    return knowledge.addFiles(kbId(id), result.filePaths);
  });
  handleTrusted(IPC_CHANNELS.knowledgeAddFolder, async (id: unknown) => {
    const options: OpenDialogOptions = { properties: ["openDirectory"] };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    const folder = result.filePaths[0];
    if (result.canceled || !folder) return knowledge.list();
    return knowledge.addFolder(kbId(id), folder);
  });
  handleTrusted(IPC_CHANNELS.knowledgeRemoveFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return knowledge.removeFolder(kbId(input.kbId), requireString(input.folderId, "folderId"));
  });
  handleTrusted(IPC_CHANNELS.knowledgeRemoveSource, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return knowledge.removeSource(kbId(input.kbId), requireString(input.sourceId, "sourceId"));
  });
  handleTrusted(IPC_CHANNELS.knowledgeSetSourceEnabled, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return knowledge.setSourceEnabled(
      kbId(input.kbId),
      requireString(input.sourceId, "sourceId"),
      input.enabled === true,
    );
  });
  handleTrusted(IPC_CHANNELS.knowledgeSync, (id: unknown) => knowledge.sync(kbId(id)));
  handleTrusted(IPC_CHANNELS.knowledgeSearch, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid search.");
    return knowledge.search({
      query: requireString(input.query, "query"),
      kbIds: Array.isArray(input.kbIds)
        ? input.kbIds.filter((id): id is string => typeof id === "string")
        : undefined,
      limit: typeof input.limit === "number" ? input.limit : undefined,
    });
  });
  handleTrusted(IPC_CHANNELS.knowledgeOpenSource, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    const path = await knowledge.sourcePath(
      kbId(input.kbId),
      requireString(input.documentId, "documentId"),
    );
    const error = await shell.openPath(path);
    if (error) throw new Error(error);
  });
  handleTrusted(IPC_CHANNELS.knowledgeSemanticStatus, () => knowledge.semanticStatus());
  handleTrusted(IPC_CHANNELS.knowledgeSemanticInstall, () => knowledge.installSemantic());
  handleTrusted(IPC_CHANNELS.knowledgeSemanticRemove, () => knowledge.removeSemantic());
}

function registerTelegramIpc(telegram: TelegramBridge): void {
  handleTrusted(IPC_CHANNELS.telegramStatus, () => telegram.status());
  handleTrusted(IPC_CHANNELS.telegramSetToken, (input: unknown) => {
    const token = isObject(input) && typeof input.token === "string" ? input.token : "";
    return afterThing(
      telegram.setToken(token),
      "phone-link",
      token ? "added" : "removed",
      "custom",
    );
  });
  depthSource("phoneLinked", () => telegram.status().paired);
  handleTrusted(IPC_CHANNELS.telegramSetCoworker, (input: unknown) =>
    telegram.setCoworker(requireString(isObject(input) ? input.botId : null, "botId")),
  );
  handleTrusted(IPC_CHANNELS.telegramUnpair, () =>
    afterThing(telegram.unpair(), "phone-link", "removed"),
  );
  handleTrusted(IPC_CHANNELS.telegramSetAllowPasswords, (input: unknown) =>
    telegram.setAllowPasswords(isObject(input) && input.allow === true),
  );
}

function registerMyChromeIpc(myChrome: MyChromeBridge | null): void {
  const need = (): MyChromeBridge => {
    if (!myChrome) throw new Error("My Chrome is not available in this copy of Sahkarmi.");
    return myChrome;
  };
  handleTrusted(IPC_CHANNELS.myChromeStatus, () => need().status());
  handleTrusted(IPC_CHANNELS.myChromeSetEnabled, (input: unknown) =>
    need().setEnabled(isObject(input) && input.enabled === true),
  );
  handleTrusted(IPC_CHANNELS.myChromeNewCode, () => need().newCode());
  handleTrusted(IPC_CHANNELS.myChromeOpenFolder, async () => {
    const error = await shell.openPath(need().status().extensionFolder);
    if (error) throw new Error(error);
  });
}

function registerHostIpc(host: HostServer): void {
  const refreshTray = <T>(value: T): T => {
    backgroundTray?.refresh();
    return value;
  };
  handleTrusted(IPC_CHANNELS.hostStatus, (input: unknown) =>
    host.status({ refresh: isObject(input) && input.refresh === true }),
  );
  handleTrusted(IPC_CHANNELS.hostSetEnabled, async (input: unknown) => {
    const enabled = isObject(input) && input.enabled === true;
    const status = await host.setEnabled(enabled);
    thingChanged("remote-access", enabled ? "added" : "switched-off", "custom");
    return refreshTray(status);
  });
  depthSource("remoteOn", async () => (await host.status()).enabled);
  handleTrusted(IPC_CHANNELS.hostSetStartWithWindows, (input: unknown) =>
    host.setStartWithWindows(isObject(input) && input.enabled === true),
  );
  handleTrusted(IPC_CHANNELS.hostSetAddress, (input: unknown) =>
    host.setAddress(isObject(input) && typeof input.address === "string" ? input.address : ""),
  );
  handleTrusted(IPC_CHANNELS.hostSetupTailscale, async () => {
    const status = await host.setupTailscale();
    // Tailscale asks the owner to allow Serve once, on its own site.
    if (status.enableUrl) await shell.openExternal(status.enableUrl);
    return status;
  });
  handleTrusted(IPC_CHANNELS.hostStartPairing, () => host.startPairing());
  handleTrusted(IPC_CHANNELS.hostCancelPairing, () => host.cancelPairing());
  handleTrusted(IPC_CHANNELS.hostRemoveDevice, (input: unknown) =>
    host.removeDevice(requireString(isObject(input) ? input.deviceId : null, "deviceId")),
  );
}

function registerIpcHandlers(
  service: AgentService,
  mailbox: MailboxStore,
  browser: CoworkerBrowser,
  updater: UpdateService,
  setupFile: string,
  initializeAgent: () => Promise<void>,
  schedules: ScheduleStore,
  sharedFiles: SharedFiles,
  permissions: PermissionService,
  usage: UsageService,
  features: FeatureRegistry,
  business: BusinessStore,
  routines: RoutineStore,
  aiRuntime: AiRuntimeService,
  orchestrator: AdaptiveOrchestrator,
  store: BotStore,
  composio: ComposioClient,
  apis: ApiIntegrationService,
): void {
  const featureContext = () => ({
    platform: process.platform as DesktopPlatform,
    appVersion: app.getVersion(),
    providers: service.getStatus().providers ?? [],
  });
  handleTrusted(
    IPC_CHANNELS.getAppInfo,
    (): AppInfo => ({
      name: app.getName(),
      version: app.getVersion(),
      platform: desktopPlatform(),
      arch: process.arch,
    }),
  );
  handleTrusted(IPC_CHANNELS.getSetupState, () => readSetupState(setupFile));
  handleTrusted(IPC_CHANNELS.saveSetup, async (input: unknown) => {
    const provider = parseProvider(input);
    const state = await writeSetupState(setupFile, provider);
    service.setPreferredProvider(provider);
    await initializeAgent();
    return state;
  });
  handleTrusted(IPC_CHANNELS.getMacPermissions, () => readMacPermissions());
  handleTrusted(IPC_CHANNELS.requestMacPermission, (permission: unknown) =>
    requestMacPermission(parseMacPermission(permission)),
  );
  handleTrusted(IPC_CHANNELS.openExternal, async (destination: unknown) => {
    await shell.openExternal(externalDestinationUrl(destination));
  });
  handleTrusted(IPC_CHANNELS.openUrl, async (value: unknown) => {
    await shell.openExternal(outsideLinkUrl(requireString(value, "URL")));
  });
  // "Paste a workflow": the owner pressed Paste in the app's own page (handleTrusted checks it).
  handleTrusted(IPC_CHANNELS.readClipboardText, () => clipboard.readText());
  handleTrusted(IPC_CHANNELS.setTheme, (value: unknown) => {
    if (value !== "system" && value !== "light" && value !== "dark")
      throw new Error("Invalid theme.");
    // An older saved choice may still arrive as "dark" or "system": the app stays light.
    nativeTheme.themeSource = "light";
    mainWindow?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? "#0F1220" : "#FBF7F0");
  });
  handleTrusted(IPC_CHANNELS.updateGetStatus, () => updater.getStatus());
  handleTrusted(IPC_CHANNELS.updateCheck, () => updater.checkForUpdates());
  handleTrusted(IPC_CHANNELS.updateDownload, () => updater.downloadUpdate());
  handleTrusted(IPC_CHANNELS.updateInstall, () => updater.installUpdate());
  handleTrusted(IPC_CHANNELS.aiRuntimeGetStatus, () => aiRuntime.getStatus());
  handleTrusted(IPC_CHANNELS.aiRuntimeCheck, () => aiRuntime.check());
  handleTrusted(IPC_CHANNELS.aiRuntimeUpdate, async (toolId: unknown) => {
    const result = await aiRuntime.update(parseAiToolId(toolId));
    void service.refreshModels().catch(() => {});
    return result;
  });
  handleTrusted(IPC_CHANNELS.maintenanceExportData, () =>
    exportSahkarmiData({ service, mailbox, parentWindow: mainWindow }),
  );
  handleTrusted(IPC_CHANNELS.maintenanceExportDiagnostics, () =>
    exportDiagnostics({ service, browser, updater, parentWindow: mainWindow }),
  );
  const storageContext = {
    userData: app.getPath("userData"),
    transfersRoot: join(store.sharedRoot, "Transfers"),
    moreTransfers: () => store.allShared().map((shared) => join(shared, "Transfers")),
    botIds: () => store.list().map((bot) => bot.id),
    mailbox,
  };
  handleTrusted(IPC_CHANNELS.maintenanceStorageUsage, () => readStorageUsage(storageContext));
  handleTrusted(IPC_CHANNELS.maintenanceDiskFree, async () => {
    try {
      const drive = await statfs(app.getPath("userData"));
      return { freeBytes: drive.bavail * drive.bsize, totalBytes: drive.blocks * drive.bsize };
    } catch {
      return null;
    }
  });
  handleTrusted(IPC_CHANNELS.maintenanceStorageClean, (input: unknown) =>
    cleanStorage(storageContext, parseStorageClean(input)),
  );

  handleTrusted(IPC_CHANNELS.agentGetStatus, () => service.getStatus());
  handleTrusted(IPC_CHANNELS.agentGetUsage, () => service.getUsage());
  handleTrusted(IPC_CHANNELS.agentListModels, () => service.listModels());
  handleTrusted(IPC_CHANNELS.agentProbeProviders, () => service.probeProviders());
  handleTrusted(IPC_CHANNELS.agentOnScreen, (botId: unknown) =>
    service.setOnScreen(typeof botId === "string" ? botId : null),
  );
  handleTrusted(IPC_CHANNELS.agentWarmFreeAi, () => service.warmFreeAi());
  handleTrusted(IPC_CHANNELS.agentRefreshModels, async () => {
    await service.refreshModels(true);
    return service.listModels();
  });
  handleTrusted(IPC_CHANNELS.agentTeamAis, (workspaceId: unknown) => {
    const id = requireString(workspaceId, "workspaceId");
    return {
      ...service.teamAiFacts(),
      records: Object.fromEntries(
        service
          .listBots()
          .filter((bot) => bot.workspaceId === id)
          .map((bot) => [
            bot.id,
            intelligenceService?.aiRecord(`${bot.role} ${bot.description}`, id) ?? {},
          ]),
      ),
    };
  });
  handleTrusted(IPC_CHANNELS.agentListBots, () => service.listBots());
  handleTrusted(
    IPC_CHANNELS.agentCreateBot,
    (workspaceId: unknown, name: unknown, about: unknown) =>
      afterThing(
        service.createBot(
          workspaceId === undefined || workspaceId === null
            ? undefined
            : requireString(workspaceId, "workspaceId"),
          name === undefined || name === null ? undefined : requireString(name, "name"),
          typeof about === "string" ? about.slice(0, 2_000) : undefined,
        ),
        "coworker",
        "added",
        "custom",
      ),
  );
  /** A deleted coworker leaves nothing behind that still names it. */
  async function removeBotRecords(id: string): Promise<void> {
    await schedules.deleteBotData(id);
    await routines.deleteBotData(id);
    await business.clearBot(id);
    await permissions.deleteBotData(id);
    await pinStore?.deleteBotData(id);
    await browserProfiles?.forgetBot(id).catch(() => undefined);
  }

  handleTrusted(IPC_CHANNELS.agentUpdateBot, (input: unknown) => {
    const update = parseUpdateBot(input);
    // A coworker that just got a marketplace template was added from the Marketplace.
    const before = service.listBots().find((bot) => bot.id === update.botId);
    if (update.template && !before?.template) thingChanged("coworker", "added", "marketplace");
    return service.updateBot(update);
  });
  handleTrusted(IPC_CHANNELS.agentDeleteBot, async (botId: unknown) => {
    const id = requireString(botId, "botId");
    await service.deleteBot(id);
    thingChanged("coworker", "removed");
    await removeBotRecords(id);
  });
  handleTrusted(IPC_CHANNELS.agentReadConversation, (botId: unknown, options: unknown) =>
    service.readConversation(requireString(botId, "botId"), readConversationOptions(options)),
  );
  handleTrusted(IPC_CHANNELS.agentSearchMessages, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid search request.");
    return service.searchMessages({
      query: requireString(input.query, "query"),
      workspaceId: typeof input.workspaceId === "string" ? input.workspaceId : undefined,
      limit: typeof input.limit === "number" ? input.limit : undefined,
    });
  });
  handleTrusted(IPC_CHANNELS.agentSendMessage, async (input: unknown) => {
    const message = parseSendMessage(input);
    const receipt = await service.sendMessage(message);
    noteOwnerMessage(message.botId, receipt.messageId, message.start);
    return receipt;
  });
  handleTrusted(IPC_CHANNELS.agentSetMessageReaction, async (input: unknown) => {
    const reaction = parseMessageReaction(input);
    const turnId = await service.setMessageReaction(reaction);
    const thumb = reaction.emoji === "👍" || reaction.emoji === "👎";
    if (turnId && (thumb || !reaction.emoji)) {
      // The thumb he already uses in the chat teaches too (C0c point 6).
      intelligenceService?.rateTurn({
        botId: reaction.botId,
        turnId,
        feedback: thumb ? (reaction.emoji === "👍" ? "good" : "bad") : null,
      });
    }
    if (thumb) {
      const bot = service.listBots().find((candidate) => candidate.id === reaction.botId);
      noteUsage("task_rated", { good: reaction.emoji === "👍", kind: workKindOf(bot?.role) });
    }
  });
  handleTrusted(IPC_CHANNELS.agentHideMessage, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid message.");
    return service.hideMessage({
      botId: requireString(input.botId, "botId"),
      messageId: requireString(input.messageId, "messageId"),
    });
  });
  handleTrusted(IPC_CHANNELS.agentClearConversation, async (botId: unknown) => {
    const id = requireString(botId, "botId");
    await service.clearConversation(id);
    // Pins point at messages that are gone now.
    await pinStore?.deleteBotData(id);
  });
  handleTrusted(IPC_CHANNELS.agentChooseAttachments, async () => {
    const options: OpenDialogOptions = { properties: ["openFile", "multiSelections"] };
    const picked = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    return picked.canceled ? [] : service.prepareAttachments(picked.filePaths);
  });
  handleTrusted(IPC_CHANNELS.agentImportAttachments, (input: unknown) => {
    const { paths, data } = parseImportAttachments(input);
    return service.prepareImportedAttachments(paths, data);
  });
  handleTrusted(IPC_CHANNELS.agentDiscardDraftAttachment, (attachmentId: unknown) =>
    service.discardDraftAttachment(requireString(attachmentId, "attachmentId")),
  );
  /**
   * A coworker file (under the coworker and Shared folders, or a result the backend recorded
   * elsewhere) or a stored chat attachment.
   */
  const isResultFile = (path: string) => service.isResultFile(path) === true;
  const attachmentOnDisk = async (attachmentId: string): Promise<string | null> => {
    const local = localAttachmentPath(attachmentId);
    if (local !== null) {
      return isUnderRoots(local, [store.botsRoot, ...store.allShared()]) || isResultFile(local)
        ? local
        : null;
    }
    return (await mailbox.resolveAttachment(attachmentId))?.path ?? null;
  };
  // The Preview pane reads only chat files (by attachment id); no path ever comes from a page.
  handleTrusted(IPC_CHANNELS.agentPreviewDocument, async (attachmentId: unknown) => {
    const id = requireString(attachmentId, "attachmentId");
    const path = await attachmentOnDisk(id);
    if (!path) throw new Error("Attachment was not found.");
    return readPreview(path, {
      name: basename(path),
      url: `sahkarmi-attachment://preview/${encodeURIComponent(id)}/${encodeURIComponent(basename(path))}`,
    });
  });
  handleTrusted(IPC_CHANNELS.agentOpenAttachment, async (input: unknown) => {
    const { attachmentId, action } = parseOpenAttachment(input);
    // Showing a file in its folder runs nothing, so any file on this PC an answer links to may be
    // shown; opening stays limited to known files.
    const linked = action === "reveal" ? localAttachmentPath(attachmentId) : null;
    const path =
      (await attachmentOnDisk(attachmentId)) ??
      (linked && localFilePath(linked) && existsSync(linked) ? linked : null);
    if (!path) throw new Error("Attachment was not found.");
    if (action === "reveal") {
      shell.showItemInFolder(path);
      return;
    }
    const failure = await shell.openPath(path);
    if (failure) throw new Error(failure);
  });
  handleTrusted(IPC_CHANNELS.agentDashboardPdf, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid dashboard request.");
    const path = await attachmentOnDisk(requireString(input.attachmentId, "attachmentId"));
    if (!path || !isDashboardFile(path)) throw new Error("Attachment was not found.");
    const pdf = await printDashboard(path, {
      folder: join(store.placeIn().shared, "Exports"),
      language: typeof input.language === "string" ? input.language : undefined,
    });
    const failure = await shell.openPath(pdf);
    if (failure) shell.showItemInFolder(pdf);
    return pdf;
  });
  handleTrusted(IPC_CHANNELS.agentReadInstructions, (botId: unknown) =>
    service.readInstructions(requireString(botId, "botId")),
  );
  handleTrusted(IPC_CHANNELS.agentSaveInstructions, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid instructions request.");
    const text = typeof input.text === "string" ? input.text : "";
    if (text.length > MAX_INSTRUCTIONS_CHARS) {
      throw new Error(
        `Instructions are limited to ${MAX_INSTRUCTIONS_CHARS.toLocaleString()} characters.`,
      );
    }
    return service.saveInstructions({
      botId: requireString(input.botId, "botId"),
      text,
      expectedHash: typeof input.expectedHash === "string" ? input.expectedHash.slice(0, 64) : null,
    });
  });
  handleTrusted(IPC_CHANNELS.agentRevealInstructions, async (botId: unknown) => {
    shell.showItemInFolder(await service.instructionsFilePath(requireString(botId, "botId")));
  });
  handleTrusted(IPC_CHANNELS.agentBranchConversation, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid branch request.");
    return service.branchConversation({
      botId: requireString(input.botId, "botId"),
      messageId: requireString(input.messageId, "messageId"),
    });
  });
  handleTrusted(IPC_CHANNELS.agentListQueue, (botId: unknown) =>
    service.listQueue(requireString(botId, "botId")),
  );
  handleTrusted(IPC_CHANNELS.agentCancelQueuedMessage, (input: unknown) => {
    const { botId, deliveryId } = parseCancelQueuedMessage(input);
    return service.cancelQueuedMessage(botId, deliveryId);
  });
  handleTrusted(IPC_CHANNELS.agentRerunInterrupted, (input: unknown) => {
    const parsed = parseCancelQueuedMessage(input);
    return service.rerunInterrupted(parsed.botId, parsed.deliveryId);
  });
  handleTrusted(IPC_CHANNELS.agentDismissInterrupted, (input: unknown) => {
    const parsed = parseCancelQueuedMessage(input);
    return service.dismissInterrupted(parsed.botId, parsed.deliveryId);
  });
  handleTrusted(IPC_CHANNELS.agentSendQueuedNow, (input: unknown) => {
    const parsed = parseCancelQueuedMessage(input);
    return service.sendQueuedNow(parsed.botId, parsed.deliveryId);
  });
  handleTrusted(IPC_CHANNELS.agentEditQueuedMessage, (input: unknown) => {
    const parsed = parseCancelQueuedMessage(input);
    const text = isObject(input) && typeof input.text === "string" ? input.text : null;
    if (text === null) throw new Error("Invalid queued message edit.");
    return service.editQueuedMessage(parsed.botId, parsed.deliveryId, text);
  });
  handleTrusted(IPC_CHANNELS.agentMoveQueuedMessage, (input: unknown) => {
    const parsed = parseCancelQueuedMessage(input);
    const direction = isObject(input) ? input.direction : null;
    if (direction !== "up" && direction !== "down") throw new Error("Invalid queued message move.");
    return service.moveQueuedMessage(parsed.botId, parsed.deliveryId, direction);
  });
  handleTrusted(IPC_CHANNELS.agentSetQueuePaused, (input: unknown) => {
    const { botId, paused } = parseSetQueuePaused(input);
    return service.setQueuePaused(botId, paused);
  });
  handleTrusted(IPC_CHANNELS.agentInterrupt, (input: unknown) => {
    const { botId, turnId } = parseInterrupt(input);
    return service.interrupt(botId, turnId);
  });
  handleTrusted(IPC_CHANNELS.agentRespondToPrompt, (input: unknown) =>
    service.respondToPrompt(parsePromptResponse(input)),
  );
  handleTrusted(IPC_CHANNELS.browserOpen, async (input: unknown) => {
    const request = parseBrowserOpen(input);
    if (request.tabId && browser.openInTab) {
      const reused = await browser.openInTab(request.tabId, request.url);
      if (reused) return reused;
    }
    const opened = await browser.open(
      request.url,
      request.ownerThreadId ?? null,
      request.ownerBotId ?? null,
    );
    browser.keepForOwner?.(opened.id);
    return opened;
  });
  handleTrusted(
    IPC_CHANNELS.browserRecentlyClosed,
    async (botId: unknown) =>
      (await browser.recentlyClosed?.(typeof botId === "string" ? botId : null)) ?? {
        tabs: [],
        tidied: 0,
      },
  );
  handleTrusted(IPC_CHANNELS.browserTidiedSeen, async () => {
    await browser.tidiedSeen?.();
  });
  handleTrusted(IPC_CHANNELS.browserAnswerShow, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid answer.");
    service.answerShow(requireString(input.requestId, "requestId"), input.shown === true);
  });
  handleTrusted(IPC_CHANNELS.browserActivate, (tabId: unknown) =>
    browser.activate(requireString(tabId, "tabId")),
  );
  handleTrusted(IPC_CHANNELS.browserNavigate, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid browser navigation.");
    const action = input.action;
    if (action !== "back" && action !== "forward" && action !== "reload") {
      throw new Error("Unknown browser navigation.");
    }
    await browser.navigate?.(requireString(input.tabId, "tabId"), action);
  });
  handleTrusted(IPC_CHANNELS.browserClose, (tabId: unknown) =>
    browser.close(requireString(tabId, "tabId")),
  );
  handleTrusted(IPC_CHANNELS.browserListTabs, () => browser.listTabs());
  handleTrusted(IPC_CHANNELS.browserGetControlState, () => browser.getControlState());
  handleTrusted(IPC_CHANNELS.browserSetVisible, async (input: unknown) => {
    await browser.setVisible(parseVisibility(input));
  });
  handleTrusted(IPC_CHANNELS.browserGetTakeover, () => service.getTakeover());
  handleTrusted(IPC_CHANNELS.browserTakeOver, () => service.takeOverBrowser());
  // Teach a task: the owner's own steps in the browser, noted only while they ask for it.
  handleTrusted(IPC_CHANNELS.browserTeachStart, () => browser.startTeaching?.() ?? false);
  handleTrusted(IPC_CHANNELS.browserTeachStop, () => browser.stopTeaching?.() ?? []);
  handleTrusted(IPC_CHANNELS.browserTeachCount, () => browser.teachingCount?.() ?? null);
  // Learn a process by being shown it (F8): only between Start and Stop, only what was picked.
  const learn = new LearnService({
    browser: (onStep) => browser.watchOwnerSteps?.(onStep) ?? (() => undefined),
    desktop: () => desktopHost,
    watchFolder: createFolderWatcher(),
  });
  const pickOne = async (options: OpenDialogOptions) => {
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? null : (result.filePaths[0] ?? null);
  };
  handleTrusted(IPC_CHANNELS.learnWindows, () => learn.windows());
  handleTrusted(IPC_CHANNELS.learnFolder, () => pickOne({ properties: ["openDirectory"] }));
  handleTrusted(IPC_CHANNELS.learnFile, () => pickOne({ properties: ["openFile"] }));
  handleTrusted(IPC_CHANNELS.learnStart, (input: unknown) => {
    const given = isObject(input) ? input : {};
    return learn.start({
      windows: (Array.isArray(given.windows) ? given.windows : []).flatMap((one: unknown) =>
        isObject(one) && typeof one.pid === "number" && typeof one.app === "string"
          ? [{ pid: one.pid, app: one.app, title: "" }]
          : [],
      ),
      folder: typeof given.folder === "string" ? given.folder : null,
    });
  });
  handleTrusted(IPC_CHANNELS.learnState, () => learn.state());
  handleTrusted(IPC_CHANNELS.learnPause, (paused: unknown) => learn.pause(paused === true));
  handleTrusted(IPC_CHANNELS.learnNote, (text: unknown) => learn.note(requireString(text, "text")));
  handleTrusted(IPC_CHANNELS.learnStop, () => learn.stop());
  handleTrusted(IPC_CHANNELS.browserHandBack, (note: unknown, botId: unknown) =>
    service.handBackBrowser(
      typeof note === "string" && note.trim() ? note : null,
      typeof botId === "string" && botId ? botId : null,
    ),
  );
  handleTrusted(IPC_CHANNELS.browserDeclineTakeover, (note: unknown, botId: unknown) =>
    service.declineBrowserTakeover(
      typeof note === "string" && note.trim() ? note : null,
      typeof botId === "string" && botId ? botId : null,
    ),
  );
  handleTrusted(IPC_CHANNELS.browserPreview, (tabId: unknown, fullSize: unknown) =>
    browser
      .preview(requireString(tabId, "tabId"), fullSize === true)
      .then((image) => (image && fullSize !== true ? previewThumbnail(image) : image))
      .catch(() => null),
  );
  handleTrusted(IPC_CHANNELS.secureInputList, () => service.listSecureInputs());
  handleTrusted(IPC_CHANNELS.browserPermissionList, () => browserPermissions?.list() ?? []);
  handleTrusted(IPC_CHANNELS.browserPermissionAnswer, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid permission answer.");
    const decision = input.decision;
    if (decision !== "once" && decision !== "always" && decision !== "block") {
      throw new Error("Unknown permission answer.");
    }
    browserPermissions?.answer(requireString(input.id, "id"), decision);
  });
  // A system notice whose words the renderer chose in the owner's language (for example a
  // page in a coworker's browser asking for the microphone and camera). Click brings the window back.
  handleTrusted(IPC_CHANNELS.systemNoticeShow, (input: unknown) => {
    if (!isObject(input) || !canNotify()) return;
    const text = (value: unknown, max: number) =>
      typeof value === "string" ? value.trim().slice(0, max) : "";
    const title = text(input.title, 120);
    const body = text(input.body, 300);
    if (!title) return;
    const notice = new Notification({ title, body });
    notice.on("click", () => openMainWindow());
    notice.show();
  });
  handleTrusted(IPC_CHANNELS.secureInputSubmit, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid secure input.");
    return service.submitSecureInput(
      requireString(input.id, "id"),
      typeof input.value === "string" ? input.value : "",
    );
  });
  handleTrusted(IPC_CHANNELS.secureInputDismiss, (id: unknown) =>
    service.dismissSecureInput(requireString(id, "id")),
  );
  handleTrusted(IPC_CHANNELS.secureInputTakeOver, (id: unknown) =>
    service.takeOverSecureInput(requireString(id, "id")),
  );
  handleTrusted(IPC_CHANNELS.secureInputFillFromVault, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid vault fill.");
    return service.fillSecureInputFromVault(
      requireString(input.id, "id"),
      requireString(input.loginId, "loginId"),
    );
  });
  handleTrusted(IPC_CHANNELS.ownAiList, () => requireOwnAi().list());
  handleTrusted(IPC_CHANNELS.ownAiSave, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid connection.");
    const text = (value: unknown) => (typeof value === "string" ? value : undefined);
    const list = await requireOwnAi().save({
      id: text(input.id),
      name: text(input.name),
      kind: ownAiKind(input.kind),
      baseUrl: requireString(input.baseUrl, "baseUrl"),
      models: Array.isArray(input.models)
        ? input.models.filter((model): model is string => typeof model === "string")
        : [],
      key: text(input.key),
      clearKey: input.clearKey === true,
      preset: text(input.preset),
    });
    void service
      .reloadOwnAi()
      .catch((error) => appLog.write("warn", "OpenCode restart for own AI failed", String(error)));
    if (!text(input.id)) {
      noteUsage("provider_connected", {
        provider: "own-ai",
        plan: text(input.key) ? "own-key" : "free",
        place: "settings",
        state: "added",
        company: ownAiCompany(text(input.preset)),
      });
    }
    return list;
  });
  handleTrusted(IPC_CHANNELS.ownAiRemove, async (id: unknown) => {
    const gone = requireOwnAi()
      .list()
      .find((connection) => connection.id === id);
    const list = await requireOwnAi().remove(requireString(id, "id"));
    void service.reloadOwnAi().catch(() => undefined);
    noteUsage("provider_connected", {
      provider: "own-ai",
      plan: gone?.hasKey ? "own-key" : "free",
      place: "settings",
      state: "removed",
      company: ownAiCompany(gone?.preset),
    });
    return list;
  });
  depthSource("coworkers", () => service.listBots().length);
  depthSource(
    "customCoworkers",
    () =>
      service
        .listBots()
        .filter((bot) => !bot.template && !STARTER_ROLES.has(bot.role.trim().toLowerCase())).length,
  );
  depthSource("ownKey", () => (ownAi?.list() ?? []).some((connection) => connection.hasKey));
  depthSource(
    "aisConnected",
    () => connectedProviders(service).length + (ownAi?.list().length ?? 0),
  );
  depthSource("paidAi", () => connectedProviders(service).some((id) => id !== "opencode"));
  depthSource("startsWithPc", () => app.getLoginItemSettings().openAtLogin);
  depthSource("screenWidth", () => screen.getPrimaryDisplay().size.width);
  handleTrusted(IPC_CHANNELS.ownAiFindModels, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid address.");
    return findOwnAiModels(requireOwnAi(), input);
  });
  handleTrusted(IPC_CHANNELS.ownAiTestKey, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid address.");
    return testOwnAiKey(requireOwnAi(), input);
  });
  handleTrusted(IPC_CHANNELS.ownAiDetect, async () => {
    const found: Array<{ kind: OwnAiKind; baseUrl: string; models: string[] }> = [];
    await Promise.all(
      (["ollama", "lmstudio"] as const).map(async (kind) => {
        const baseUrl = OWN_AI_DEFAULT_URL[kind];
        const models = await fetchModelNames(baseUrl, null, fetch, 1_500).catch(() => null);
        if (models?.length) found.push({ kind, baseUrl, models });
      }),
    );
    return found;
  });
  handleTrusted(IPC_CHANNELS.browserProfilesList, () => requireBrowserProfiles().state());
  handleTrusted(IPC_CHANNELS.devicesState, () => requireDevices().state());
  handleTrusted(IPC_CHANNELS.devicesRefresh, () => {
    if (!devicesOn()) throw new Error("Devices is switched off in Settings → Features.");
    return requireDevices().refresh();
  });
  handleTrusted(IPC_CHANNELS.browserProfilesSave, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid profile.");
    return requireBrowserProfiles().save({
      id: typeof input.id === "string" ? input.id : undefined,
      name: requireString(input.name, "name"),
      colour: typeof input.colour === "string" ? input.colour : undefined,
    });
  });
  handleTrusted(IPC_CHANNELS.browserProfilesRemove, async (id: unknown) => {
    const profileId = requireString(id, "id");
    const profiles = requireBrowserProfiles();
    // An id that is not a saved profile must not open (and then clear) a browser session.
    if (!profiles.state().profiles.some((profile) => profile.id === profileId)) {
      return profiles.state();
    }
    const { state, botIds } = await profiles.remove(profileId);
    await browserHost?.releaseProfile?.(profileId, botIds);
    return state;
  });
  handleTrusted(IPC_CHANNELS.browserProfilesAssign, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid profile choice.");
    const botId = requireString(input.botId, "botId");
    const state = await requireBrowserProfiles().assign(
      botId,
      input.profileId === null ? null : requireString(input.profileId, "profileId"),
    );
    browserHost?.browserProfileChanged?.(botId);
    return state;
  });
  handleTrusted(IPC_CHANNELS.vaultList, () => vaultState(requireVault()));
  handleTrusted(IPC_CHANNELS.vaultSave, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid login.");
    const vault = requireVault();
    const text = (value: unknown) => (typeof value === "string" ? value : undefined);
    await vault.save({
      id: text(input.id),
      address: requireString(input.address, "address"),
      label: text(input.label),
      username: text(input.username),
      password: text(input.password),
    });
    service.refreshSecureInputs();
    return vaultState(vault);
  });
  handleTrusted(IPC_CHANNELS.vaultRemove, async (id: unknown) => {
    const vault = requireVault();
    await vault.remove(requireString(id, "id"));
    service.refreshSecureInputs();
    return vaultState(vault);
  });
  handleTrusted(IPC_CHANNELS.vaultImport, async (text: unknown) => {
    if (typeof text !== "string") throw new Error("Invalid file.");
    const result = await requireVault().importCsv(text);
    service.refreshSecureInputs();
    return result;
  });

  handleTrusted(IPC_CHANNELS.teamListWorkspaces, () => service.listWorkspaces());
  handleTrusted(IPC_CHANNELS.teamCreateWorkspace, (name: unknown) =>
    service.createWorkspace(requireString(name, "name")),
  );
  handleTrusted(IPC_CHANNELS.teamRenameWorkspace, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid workspace rename request.");
    return service.renameWorkspace(
      requireString(input.workspaceId, "workspaceId"),
      requireString(input.name, "name"),
    );
  });
  handleTrusted(IPC_CHANNELS.teamSetActiveWorkspace, (workspaceId: unknown) =>
    service.setActiveWorkspace(requireString(workspaceId, "workspaceId")),
  );

  handleTrusted(IPC_CHANNELS.teamDeleteWorkspace, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid workspace delete request.");
    const { state, deletedBotIds } = await service.deleteWorkspace({
      workspaceId: requireString(input.workspaceId, "workspaceId"),
      moveCoworkersTo:
        input.moveCoworkersTo === null
          ? null
          : requireString(input.moveCoworkersTo, "moveCoworkersTo"),
    });
    for (const id of deletedBotIds) await removeBotRecords(id);
    return state;
  });
  handleTrusted(IPC_CHANNELS.teamCreateFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid folder request.");
    return service.createFolder({
      workspaceId: requireString(input.workspaceId, "workspaceId"),
      name: requireString(input.name, "name"),
      parentId:
        input.parentId === null || input.parentId === undefined
          ? null
          : requireString(input.parentId, "parentId"),
    });
  });
  handleTrusted(IPC_CHANNELS.teamRenameFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid folder request.");
    return service.renameFolder(
      requireString(input.folderId, "folderId"),
      requireString(input.name, "name"),
    );
  });
  handleTrusted(IPC_CHANNELS.teamMoveFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid folder request.");
    return service.moveFolder(
      requireString(input.folderId, "folderId"),
      input.parentId === null ? null : requireString(input.parentId, "parentId"),
    );
  });
  handleTrusted(IPC_CHANNELS.teamReorderFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid folder request.");
    if (input.direction !== "up" && input.direction !== "down") throw new Error("Bad direction.");
    return service.reorderFolder(requireString(input.folderId, "folderId"), input.direction);
  });
  handleTrusted(IPC_CHANNELS.teamDeleteFolder, (folderId: unknown) =>
    service.deleteFolder(requireString(folderId, "folderId")),
  );
  handleTrusted(IPC_CHANNELS.teamSetBotFolder, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid folder request.");
    return service.setBotFolder(
      requireString(input.botId, "botId"),
      input.folderId === null ? null : requireString(input.folderId, "folderId"),
    );
  });
  handleTrusted(IPC_CHANNELS.teamSetWorkspaceCeo, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid CEO request.");
    return service.setWorkspaceCeo(
      requireString(input.workspaceId, "workspaceId"),
      input.botId === null ? null : requireString(input.botId, "botId"),
    );
  });
  handleTrusted(IPC_CHANNELS.teamUnbindPublishingAccount, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    const platform = input.platform as SocialPlatform;
    if (!SOCIAL_PLATFORMS.includes(platform)) throw new Error("Unknown platform.");
    if (input.source !== "browser" && input.source !== "composio") {
      throw new Error("Unknown account source.");
    }
    return service.unbindPublishingAccount(
      requireString(input.botId, "botId"),
      platform,
      input.source,
    );
  });

  handleTrusted(IPC_CHANNELS.approvalsListAuthority, () => service.listApprovalAuthority());
  handleTrusted(IPC_CHANNELS.approvalsGrantAuthority, (input: unknown) => {
    if (!isObject(input) || !Array.isArray(input.categories)) {
      throw new Error("Invalid authority request.");
    }
    return service.grantApprovalAuthority({
      workspaceId: requireString(input.workspaceId, "workspaceId"),
      categories: input.categories as ApprovalCategory[],
      hours: Number(input.hours),
    });
  });
  handleTrusted(IPC_CHANNELS.approvalsRevokeAuthority, (grantId: unknown) =>
    service.revokeApprovalAuthority(requireString(grantId, "grantId")),
  );

  handleTrusted(IPC_CHANNELS.approvalsList, () => service.listApprovals());
  handleTrusted(IPC_CHANNELS.approvalsDecide, async (input: unknown) => {
    // Only the trusted renderer reaches this channel, so the decision-maker is the owner at
    // this computer. Telegram supplies its own, verified, decidedBy.
    const decision = parseDecideApproval(input);
    const category = service
      .listApprovals()
      .find((approval) => approval.id === decision.approvalId)?.category;
    // Voice answers go through live:decide-by-voice, bound to the exact request.
    const decided = await service.decideApproval({ ...decision, decidedBy: "desktop" });
    // Counted for "Always allow" (offered after three; never for risky kinds of step).
    if (decision.decision === "approved" && decided.permissionCategory) {
      await permissions.noteAllowed(decided.botId, decided.permissionCategory).catch(() => 0);
    }
    noteUsage("approval_decided", {
      decision: decision.decision === "approved" ? "allow" : "deny",
      tool: category ?? "other",
    });
    noteCount("approval", "button", decision.decision === "approved" ? "allowed" : "denied");
    return decided;
  });

  handleTrusted(IPC_CHANNELS.permissionsGet, () => permissions.get());
  handleTrusted(IPC_CHANNELS.permissionsSetLevel, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid permission update.");
    const category = requireString(input.category, "category") as PermissionCategory;
    const level = requireString(input.level, "level") as PermissionLevel;
    if (!PERMISSION_CATEGORIES.includes(category) || !PERMISSION_LEVELS.includes(level)) {
      throw new Error("Invalid permission update.");
    }
    return permissions.setLevel(category, level);
  });
  handleTrusted(IPC_CHANNELS.permissionsAlwaysOffered, (botId: unknown, category: unknown) =>
    typeof botId === "string" && PERMISSION_CATEGORIES.includes(category as PermissionCategory)
      ? permissions.alwaysOffered(botId, category as PermissionCategory)
      : false,
  );
  handleTrusted(IPC_CHANNELS.permissionsAllowAlways, (botId: unknown, category: unknown) => {
    if (
      typeof botId !== "string" ||
      !PERMISSION_CATEGORIES.includes(category as PermissionCategory)
    ) {
      throw new Error("Invalid request.");
    }
    return permissions.allowAlways(botId, category as PermissionCategory);
  });
  handleTrusted(IPC_CHANNELS.permissionsAddGrant, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid pre-authorisation.");
    const category = requireString(input.category, "category") as PermissionCategory;
    if (!PERMISSION_CATEGORIES.includes(category)) throw new Error("Unknown permission category.");
    const botId = typeof input.botId === "string" && input.botId ? input.botId : null;
    if (botId && !service.listBots().some((bot) => bot.id === botId)) {
      throw new Error("Unknown coworker.");
    }
    return permissions.addGrant({
      category,
      botId,
      hours: Number(input.hours),
      maxUses: input.maxUses === null || input.maxUses === undefined ? null : Number(input.maxUses),
      note: typeof input.note === "string" ? input.note : "",
    });
  });
  handleTrusted(IPC_CHANNELS.permissionsRevokeGrant, (grantId: unknown) =>
    permissions.revokeGrant(requireString(grantId, "grantId")),
  );
  handleTrusted(IPC_CHANNELS.permissionsAudit, () => permissions.audit());
  handleTrusted(IPC_CHANNELS.permissionsClearAudit, () => permissions.clearAudit());
  handleTrusted(IPC_CHANNELS.permissionsSetProtection, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid protection.");
    return permissions.setProtection(input.which, input.enabled === true);
  });
  handleTrusted(IPC_CHANNELS.permissionsSetAskStyle, (style: unknown) =>
    permissions.setAskStyle(style),
  );
  handleTrusted(IPC_CHANNELS.permissionsSetAutoMode, (enabled: unknown) => {
    if (typeof enabled !== "boolean") throw new Error("Invalid auto mode request.");
    return permissions.setAutoMode(enabled);
  });
  // Sahkarmi Hands-on Live: nothing runs until the owner turns Live on, and all of it stops after.
  let hardware: Promise<HardwareProfile> | null = null;
  let screenWatch: ScreenWatch | null = null;
  let screenText: ScreenTextReader | null = null;
  const liveHardware = () => {
    hardware ??= measureHardware(() => app.getGPUInfo("basic"));
    return hardware;
  };
  const liveStatus = async (): Promise<LiveStatus> => {
    const profile = await liveHardware();
    return {
      screen: screenWatch?.status() ?? { on: false, changedAt: null, looks: 0 },
      ...(realtime ? { realtime: realtime.stats() } : {}),
      hardware: {
        tier: profile.tier,
        cores: profile.cores,
        totalGb: profile.totalGb,
        freeGb: profile.freeGb,
        dedicatedGpu: profile.dedicatedGpu,
        screenIntervalMs: profile.screenIntervalMs,
      },
    };
  };
  handleTrusted(IPC_CHANNELS.liveStatus, () => liveStatus());
  handleCall(IPC_CHANNELS.liveStart, async () => {
    // Live keeps listening while the owner works in other apps: a hidden Sahkarmi window is
    // otherwise throttled, and its microphone ran at about two thirds of real time.
    if (mainWindow && !mainWindow.isDestroyed())
      mainWindow.webContents.setBackgroundThrottling(false);
    const profile = await liveHardware();
    screenText ??= createScreenTextReader();
    const reader = screenText;
    const framePath = join(app.getPath("userData"), "live", "frame.jpg");
    // Development tests only: synthetic screens in turn instead of the tester's own screen.
    const fixtures = app.isPackaged
      ? []
      : (process.env.SAHKARMI_LIVE_FIXTURE_FRAMES ?? "")
          .split(";")
          .map((path) => path.trim())
          .filter(Boolean);
    let nextFixture = 0;
    screenWatch ??= new ScreenWatch({
      intervalMs: profile.screenIntervalMs,
      frameWidth: profile.frameWidth,
      ...(fixtures.length > 0
        ? {
            capture: async () =>
              nativeImage.createFromPath(fixtures[nextFixture++ % fixtures.length] ?? ""),
          }
        : {}),
      // The words on screen are read on this computer after each change; the picture used for
      // reading is deleted at once.
      readText: async (jpeg) => {
        await mkdir(dirname(framePath), { recursive: true });
        await writeFile(framePath, jpeg);
        try {
          return await reader.read(framePath);
        } finally {
          await rm(framePath, { force: true }).catch(() => undefined);
        }
      },
    });
    screenWatch.start();
    appLog.write("info", "Call on", { tier: profile.tier });
    return liveStatus();
  });
  // Live with a provider's own realtime model, on the owner's saved key ("Your own AI").
  let realtime: RealtimeSession | null = null;
  let realtimeFrames: NodeJS.Timeout | null = null;
  const sendRealtime = (event: LiveRealtimeEvent) => {
    liveControl?.send(IPC_CHANNELS.liveRealtimeEvent, event);
  };
  const stopRealtime = () => {
    if (realtimeFrames) clearInterval(realtimeFrames);
    realtimeFrames = null;
    realtime?.stop();
    realtime = null;
  };
  /** What the screen reads now: the window in front and its text (read on this computer). */
  const screenNow = async (): Promise<string> => {
    const title = await service.liveFrontTitle();
    await screenWatch?.look();
    const frame = screenWatch?.takeFrame(true);
    let lines: string[] = [];
    if (frame) {
      const path = join(app.getPath("userData"), "live", "look.jpg");
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, frame);
      screenText ??= createScreenTextReader();
      try {
        lines = await screenText.read(path);
      } finally {
        await rm(path, { force: true }).catch(() => undefined);
      }
    }
    const text = lines.join("\n").slice(0, 2_000);
    return `Window in front: ${title ?? "(none)"}.\nScreen text:\n${text || "(none read)"}`;
  };
  // A coworker's desktop step during Live comes back with the screen's words, only when they
  // changed since that coworker was last told (nothing is sent when nothing changed).
  const lastScreenTold = new Map<string, string>();
  service.setLiveScreenReader(async (botId) => {
    if (!liveSession || liveSession.botId !== botId) return null;
    const now = await screenNow();
    // Read, and nothing changed: "" (the coworker stops after three such steps).
    if (lastScreenTold.get(botId) === now) return "";
    lastScreenTold.set(botId, now);
    return `Screen now:\n${now}`;
  });
  const runRealtimeDesktop = async (
    tool: RealtimeDesktopTool,
    args: Record<string, unknown>,
  ): Promise<string> => {
    const session = liveSession;
    if (!session) return "The owner has not approved this call yet.";
    const botId = session.botId;
    const value = (key: string) => (typeof args[key] === "string" ? String(args[key]).trim() : "");
    let outcome: { done: boolean; reason: string };
    switch (tool) {
      case "look":
        return screenNow();
      case "stop":
        return (await service.runLiveStep(botId, { tool: "stop" })).reason;
      case "show":
      case "click": {
        const controlName = value("name");
        if (!controlName) return "Say the control's name.";
        outcome = await service.runLiveInstant(botId, { kind: tool, name: controlName });
        if (!outcome.done && (outcome.reason === "none" || outcome.reason === "several")) {
          return outcome.reason === "none"
            ? `No control named "${controlName}" is in the front window. Look again, or use do_task.`
            : `Several controls are named "${controlName}". Use do_task, or ask the owner which one.`;
        }
        break;
      }
      case "scroll":
        outcome = await service.runLiveInstant(botId, {
          kind: "scroll",
          direction: value("direction") === "up" ? "up" : "down",
        });
        break;
      case "type":
        outcome = await service.runLiveStep(botId, { tool: "type", text: value("text") });
        break;
      case "press_keys":
        outcome = await service.runLiveStep(botId, { tool: "key", keys: value("keys") });
        break;
    }
    // The result carries a fresh look at the screen, not a picture on the video line.
    return `${outcome.done ? "Done" : "Not done"}: ${outcome.reason}\n${await screenNow()}`;
  };
  const realtimeOptions = (): LiveRealtimeOption[] =>
    (ownAi?.list() ?? []).flatMap((connection) =>
      (connection.preset === "gemini" || connection.preset === "openai") && connection.hasKey
        ? [{ connectionId: connection.id, provider: connection.preset, name: connection.name }]
        : [],
    );
  handleCall(IPC_CHANNELS.liveRealtimeOptions, () => realtimeOptions());
  handleCall(IPC_CHANNELS.liveRealtimeStart, async (connectionId: unknown, botName: unknown) => {
    const option = realtimeOptions().find(
      (candidate) => candidate.connectionId === requireString(connectionId, "connectionId"),
    );
    const baseUrl = option ? ownAiPreset(option.provider)?.baseUrl : undefined;
    // Only the provider's own address: a saved key never goes anywhere else.
    const key = option && baseUrl ? requireOwnAi().keyFor(option.connectionId, baseUrl) : null;
    if (!option || !key) throw new Error("That saved key is not available any more.");
    stopRealtime();
    // Development tests only: a local stand-in provider (never in the installed app).
    const testEndpoint = app.isPackaged
      ? ""
      : (process.env.SAHKARMI_REALTIME_TEST_URL ?? "").trim();
    // Ask the provider which live models this key can use today (models retire often).
    const found = testEndpoint
      ? { model: "test-live" }
      : await detectRealtimeModel(option.provider, key);
    const name = typeof botName === "string" && botName.trim() ? botName.trim() : "Coworker";
    const session = new RealtimeSession({
      provider: option.provider,
      apiKey: key,
      ...found,
      ...(testEndpoint ? { endpoint: testEndpoint } : {}),
      instructions: realtimeInstructions(name),
      events: {
        onState: (state, detail) => sendRealtime({ type: "state", state, detail }),
        onAudio: (pcm16, rate) => sendRealtime({ type: "audio", pcm16, rate }),
        onInterrupted: () => sendRealtime({ type: "interrupted" }),
        onTranscript: (role, text, final) =>
          sendRealtime({ type: "transcript", role, text, final }),
        onTask: async (task) => {
          sendRealtime({ type: "task", task });
          return `${name} has started this task with Sahkarmi's tools and will report back. Tell the owner briefly; do not claim it is done until you are told the result.`;
        },
        // Small steps the live model takes itself: bound to the approved Live session's
        // coworker, through the same desktop checks as any coworker step.
        onDesktop: (tool, args) => runRealtimeDesktop(tool, args),
        // Sahkarmi's own commands run in the window, on the buttons' handlers (Part C).
        onApp: (tool, args) => askWindowApp(tool, args),
      },
    });
    realtime = session;
    session.start();
    // The screen as it changes: Gemini takes live video, OpenAI an image at most every 4 s.
    const profile = await liveHardware();
    const every = option.provider === "gemini" ? Math.max(1_000, profile.screenIntervalMs) : 4_000;
    realtimeFrames = setInterval(() => {
      const frame = screenWatch?.takeFrame();
      if (frame) session.sendFrame(frame.toString("base64"));
    }, every);
    appLog.write("info", "Call realtime", {
      provider: option.provider,
      model: found.model,
    });
    return { inputRate: session.inputRate };
  });
  handleCall(IPC_CHANNELS.liveRealtimeAudio, (pcm16: unknown) => {
    if (typeof pcm16 === "string") realtime?.sendAudio(pcm16);
  });
  handleCall(IPC_CHANNELS.liveRealtimeText, (text: unknown) => {
    if (typeof text === "string") realtime?.sendText(text.slice(0, 8_000));
  });
  handleCall(IPC_CHANNELS.liveRealtimeStop, () => stopRealtime());
  // The live model's app commands: asked of the window, answered by requestId, 8 s at most.
  const appReplies = new Map<string, (text: string) => void>();
  const askWindowApp = (tool: RealtimeAppTool, args: Record<string, unknown>) =>
    new Promise<string>((resolve) => {
      if (!liveSession) {
        resolve("The owner has not approved this call yet.");
        return;
      }
      const requestId = randomUUID();
      const timer = setTimeout(() => {
        appReplies.delete(requestId);
        resolve("Sahkarmi's window did not answer. Tell the owner and try again.");
      }, 8_000);
      appReplies.set(requestId, (text) => {
        clearTimeout(timer);
        resolve(text);
      });
      sendRealtime({ type: "app", requestId, tool, args });
    });
  // A spoken command that needs the owner's OK: the normal card for this Live session's
  // coworker; nothing runs until it is allowed (2 minutes at most).
  handleCall(IPC_CHANNELS.liveAskCommand, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid command request.");
    const session = liveSession;
    if (!session || session.id !== requireString(input.sessionId, "sessionId")) {
      return { approved: false, reason: "no-session" };
    }
    const approved = await service.requestCommandApproval({
      botId: requireString(session.botId || liveControl?.currentBotId(), "botId"),
      title: requireString(input.title, "title"),
      details: typeof input.details === "string" ? input.details : "",
      critical: input.critical === true,
      timeoutMs: 120_000,
    });
    return { approved };
  });
  handleCall(IPC_CHANNELS.liveAppReply, (requestId: unknown, text: unknown) => {
    const answer = appReplies.get(requireString(requestId, "requestId"));
    appReplies.delete(String(requestId));
    answer?.(typeof text === "string" ? text.slice(0, 4_000) : "");
  });
  if (openDiveOn()) {
    void setupLiveControl({
      userDataPath: app.getPath("userData"),
      appUrl: process.env.ELECTRON_RENDERER_URL || `${APP_SCHEME}://app/index.html`,
      mainWindow: () => mainWindow,
      onPopupGone: (botId) => stopLive(botId),
      log: (level, message, detail) => appLog.write(level, message, detail),
    })
      .then((control) => {
        liveControl = control;
        app.once("will-quit", () => control.dispose());
      })
      .catch((error) => appLog.write("warn", "Call shortcut and panel unavailable", String(error)));
  }
  const clickPointer = new ClickPointer();
  service.setClickPointer((x, y) => clickPointer.show(x, y));
  const stopLive = (botId: unknown) => {
    clickPointer.close();
    const held = liveSession?.botId;
    if (screenWatch?.status().on) appLog.write("info", "Call off");
    liveSession = null;
    stopWarm?.();
    stopWarm = null;
    lastScreenTold.clear();
    stopRealtime();
    if (mainWindow && !mainWindow.isDestroyed())
      mainWindow.webContents.setBackgroundThrottling(true);
    screenWatch?.stop();
    void screenText?.dispose();
    if (typeof botId === "string" && botId) service.endHandsOnLive(botId);
    // The session may have moved to another coworker since: that authority ends too.
    if (held && held !== botId) service.endHandsOnLive(held);
    return liveStatus();
  };
  handleCall(IPC_CHANNELS.liveStop, (botId: unknown) => stopLive(botId));
  // One approval for the whole Live session (answered by voice or on the card). The session is
  // what voice answers are bound to (voice-approval.ts).
  let liveSession: LiveVoiceSession | null = null;
  let stopWarm: (() => void) | null = null;
  // B0: words that match no command go to the coworker, whose AI may pick one from the app's list.
  desk.add(
    appDesk({
      session: (botId) => (liveSession?.botId === botId ? liveSession.id : null),
      call: (call) => liveControl?.app(call) ?? Promise.resolve(null),
      readOutside: (botId) => service.readOutside(botId),
    }),
  );
  handleCall(IPC_CHANNELS.liveAuthorize, async (botId: unknown, sessionId: unknown) => {
    const id = requireString(sessionId, "sessionId");
    // Open Dive starts with no coworker: the app's own commands need no hold on this PC. The
    // first work on the PC names one, and only then is that asked (B0).
    if (typeof botId !== "string") throw new Error("Invalid botId.");
    const before = liveSession?.id === id ? liveSession : null;
    if (before?.botId && before.botId !== botId) service.endHandsOnLive(before.botId);
    const session = { id, botId, startedAt: before?.startedAt ?? Date.now() };
    liveSession = session;
    // The screen helper and the AI start now, before the first words need them (B1).
    service.warmDesktop();
    if (!botId) {
      stopWarm?.();
      const likely = liveControl?.currentBotId();
      stopWarm = likely ? service.keepWarmForLive(likely) : null;
      noteUsage("handson_opened", {
        via: liveControl?.openedVia() ?? "chat",
        mode: realtime ? "own-key" : "local",
      });
      return { allowed: true, reason: "" };
    }
    const verdict = await service.beginHandsOnLive(session.botId);
    // Stopped (or replaced) while the approval waited: nothing is granted after Stop.
    if (liveSession !== session) {
      if (verdict.allowed) service.endHandsOnLive(session.botId);
      return { ...verdict, allowed: false, reason: "The call was ended." };
    }
    // Refused: the session goes on for the app's own commands, without this PC.
    if (!verdict.allowed) liveSession = before ? { ...session, botId: "" } : null;
    if (verdict.allowed) {
      // The coworker's AI stays warm for the whole Live session (no cold start per phrase).
      stopWarm?.();
      // Development tests only: SAHKARMI_LIVE_NO_WARM=1 measures a cold start for comparison.
      if (app.isPackaged || process.env.SAHKARMI_LIVE_NO_WARM !== "1") {
        stopWarm = service.keepWarmForLive(session.botId);
      }
      if (!before) {
        noteUsage("handson_opened", {
          via: liveControl?.openedVia() ?? "chat",
          mode: realtime ? "own-key" : "local",
        });
      }
    }
    return verdict;
  });
  // Instant commands run only for the approved Live session's own coworker.
  handleCall(IPC_CHANNELS.liveInstant, async (sessionId: unknown, input: unknown) => {
    if (!liveSession?.botId || liveSession.id !== sessionId)
      return { done: false, reason: "no-session" };
    const command = parseInstantCommand(input);
    if (!command) return { done: false, reason: "Unknown command." };
    return service.runLiveInstant(liveSession.botId, command);
  });
  // Ask-when-unsure (read-only), for the approved Live session only.
  handleCall(IPC_CHANNELS.liveFrontControl, async (sessionId: unknown, name: unknown) => {
    if (!liveSession || liveSession.id !== sessionId) return null;
    if (typeof name !== "string" || !name.trim() || name.length > 80) return null;
    return service.liveFrontControl(name);
  });
  let firstActionSession: string | null = null;
  handleCall(IPC_CHANNELS.liveTiming, (kind: unknown, ms: unknown) => {
    if (typeof kind === "string" && typeof ms === "number" && Number.isFinite(ms)) {
      // The first action of each Live session, counted once (anonymous, no content).
      if (liveSession && firstActionSession !== liveSession.id) {
        firstActionSession = liveSession.id;
        noteUsage("handson_first_action", {
          kind: kind.startsWith("coworker") ? "coworker" : "instant",
        });
      }
      appLog.write("info", "Call timing", { kind: kind.slice(0, 40), ms: Math.round(ms) });
    }
  });
  handleCall(IPC_CHANNELS.liveDecideByVoice, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid voice answer.");
    const heardAt = typeof input.heardAt === "number" ? input.heardAt : Date.now();
    const pick = pickVoiceApproval(
      service.listApprovals(),
      liveSession,
      requireString(input.sessionId, "sessionId"),
      // Never later than now: a voice answer cannot reach forward in time.
      Math.min(heardAt, Date.now()),
      input.approve === true,
      liveControl?.shownApproval() ?? null,
    );
    if (!("approval" in pick)) return { decided: false, reason: pick.reason };
    const approve = input.approve === true;
    await service.decideApproval({
      approvalId: pick.approval.id,
      decision: approve ? "approved" : "rejected",
      note: approve ? null : "Declined by voice during a call.",
      decidedBy: "desktop:voice",
    });
    noteUsage("approval_decided", {
      decision: approve ? "allow" : "deny",
      tool: pick.approval.category ?? "other",
    });
    noteCount("approval", "voice", approve ? "allowed" : "denied");
    return { decided: true };
  });
  handleCall(IPC_CHANNELS.liveAttachScreen, async (force: unknown) => {
    // Development tests only: a fixed picture instead of the real screen, so automated Live
    // tests never send the tester's own screen to an AI. Ignored in the installed app.
    const fixture = app.isPackaged ? "" : (process.env.SAHKARMI_LIVE_FIXTURE_FRAME ?? "").trim();
    const jpeg = fixture
      ? await readFile(fixture).catch(() => null)
      : screenWatch?.takeFrame(force === true);
    const text = fixture
      ? { lines: await (screenText ?? createScreenTextReader()).read(fixture), at: Date.now() }
      : screenWatch?.takeText();
    // One capture: the picture and its words share an id, so the chat shows one snapshot.
    const capture = { captureId: randomUUID(), capturedAt: new Date().toISOString() };
    const stamp = Date.now();
    const files: AttachmentDataInput[] = [];
    if (jpeg) {
      files.push({
        name: `screen-${stamp}.jpg`,
        mimeType: "image/jpeg",
        bytes: new Uint8Array(jpeg),
        origin: { kind: "screen-image", ...capture },
      });
    }
    // The screen's words as text too, so models that cannot look at pictures still know them.
    if (text && text.lines.length > 0) {
      files.push({
        name: `screen-text-${stamp}.txt`,
        mimeType: "text/plain",
        bytes: new TextEncoder().encode(screenTextNote(text.lines, new Date(text.at))),
        origin: { kind: "screen-text", ...capture },
      });
    }
    if (files.length === 0) return [];
    return service.prepareImportedAttachments([], files);
  });
  handleTrusted(IPC_CHANNELS.permissionsHandsOnInstall, async () => {
    const helper = await handsOnHelperStore();
    await helper.install();
    return permissions.get();
  });
  handleTrusted(IPC_CHANNELS.permissionsHandsOnRemove, async () => {
    const helper = await handsOnHelperStore();
    await helper.remove();
    if (permissions.get().desktopEngine === "handson")
      await permissions.setDesktopEngine("standard");
    return permissions.get();
  });
  handleTrusted(IPC_CHANNELS.permissionsSetDesktopEngine, (engine: unknown) => {
    if (engine !== "standard" && engine !== "handson") throw new Error("Invalid engine.");
    return permissions.setDesktopEngine(engine);
  });
  handleTrusted(IPC_CHANNELS.permissionsSetAskLess, (enabled: unknown) => {
    if (typeof enabled !== "boolean") throw new Error("Invalid request.");
    return permissions.setAskLess(enabled);
  });

  handleTrusted(IPC_CHANNELS.usageOverview, () => service.usageOverview());
  handleTrusted(IPC_CHANNELS.usageRefresh, () => service.refreshUsage());
  handleTrusted(IPC_CHANNELS.usageClear, async () => {
    await usage.clear();
    return service.usageOverview();
  });

  handleTrusted(IPC_CHANNELS.featuresList, () => features.list(featureContext()));
  handleTrusted(IPC_CHANNELS.featuresSetEnabled, async (input: unknown) => {
    if (!isObject(input) || typeof input.enabled !== "boolean") {
      throw new Error("Invalid feature update.");
    }
    await features.setEnabled(requireString(input.featureId, "featureId"), input.enabled);
    noteCount("switch", String(input.featureId), input.enabled ? "on" : "off");
    return features.list(featureContext());
  });
  handleTrusted(IPC_CHANNELS.featuresPreviewManifest, (json: unknown) =>
    features.preview(requireString(json, "json"), app.getVersion()),
  );
  handleTrusted(IPC_CHANNELS.featuresApplyManifest, async (json: unknown) => {
    await features.apply(requireString(json, "json"), app.getVersion());
    return features.list(featureContext());
  });
  handleTrusted(IPC_CHANNELS.featuresResetCatalogue, async () => {
    await features.resetCatalogue();
    return features.list(featureContext());
  });

  handleTrusted(IPC_CHANNELS.businessIntegrations, () => business.integrations());
  const skills = new SkillLibrary(store.sharedRoot);
  /** Open chats know a skill that was added or removed from their next message (A19). */
  const withSkills = <T>(work: Promise<T>) =>
    work.then((result) => {
      service.refreshCoworkerTools();
      return result;
    });
  handleTrusted(IPC_CHANNELS.marketplaceInstalledSkills, () => skills.installed());
  handleTrusted(IPC_CHANNELS.marketplaceInstallSkill, (skillId: unknown) =>
    afterThing(
      withSkills(skills.install(requireString(skillId, "skillId"))),
      "skill",
      "added",
      "marketplace",
    ),
  );
  handleTrusted(IPC_CHANNELS.marketplaceUninstallSkill, (skillId: unknown) =>
    afterThing(withSkills(skills.uninstall(requireString(skillId, "skillId"))), "skill", "removed"),
  );
  depthSource("customSkills", async () => (await skills.installed()).length);
  const learnedSkills = new LearnedSkills(() => store.learnedPlaces());
  depthSource("learnedSkills", async () => (await learnedSkills.list()).length);
  handleTrusted(IPC_CHANNELS.marketplaceLearnedSkills, () => learnedSkills.list());
  handleTrusted(IPC_CHANNELS.marketplaceRemoveLearnedSkill, (skillId: unknown) =>
    learnedSkills.remove(requireString(skillId, "skillId")),
  );
  handleTrusted(IPC_CHANNELS.businessListTargets, () => business.listTargets());
  handleTrusted(IPC_CHANNELS.businessSaveTarget, (input: unknown) =>
    business.saveTarget(parseSaveTarget(input)),
  );
  handleTrusted(IPC_CHANNELS.businessDeleteTarget, (targetId: unknown) =>
    business.deleteTarget(requireString(targetId, "targetId")),
  );

  handleTrusted(IPC_CHANNELS.apisList, () => apis.list());
  handleTrusted(IPC_CHANNELS.apisDiscover, (input: unknown) => {
    if (!isObject(input) || typeof input.apiKey !== "string") throw new Error("Paste an API key.");
    return apis.discover({
      apiKey: input.apiKey,
      name: optionalText(input.name),
      docsUrl: optionalText(input.docsUrl),
      specUrl: optionalText(input.specUrl),
    });
  });
  handleTrusted(IPC_CHANNELS.apisUpdate, (input: unknown) => {
    if (!isObject(input) || !isObject(input.patch)) throw new Error("Invalid API details.");
    const patch = input.patch;
    const auth =
      isObject(patch.auth) && typeof patch.auth.kind === "string"
        ? { kind: patch.auth.kind as ApiAuthKind, name: optionalText(patch.auth.name) ?? null }
        : undefined;
    return apis.update(requireString(input.id, "id"), {
      name: optionalText(patch.name),
      provider: optionalText(patch.provider),
      baseUrl: optionalText(patch.baseUrl),
      docsUrl: optionalText(patch.docsUrl),
      specUrl: optionalText(patch.specUrl),
      example: optionalText(patch.example),
      auth,
    });
  });
  handleTrusted(IPC_CHANNELS.apisRunTests, (id: unknown) => apis.runTests(requireString(id, "id")));
  handleTrusted(IPC_CHANNELS.apisActivate, (id: unknown) => apis.activate(requireString(id, "id")));
  handleTrusted(IPC_CHANNELS.apisSetEnabled, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return apis.setEnabled(requireString(input.id, "id"), input.enabled === true);
  });
  handleTrusted(IPC_CHANNELS.apisSetAccess, (input: unknown) => {
    if (!isObject(input) || !isObject(input.access)) throw new Error("Invalid access.");
    const access = input.access;
    const strings = (value: unknown) =>
      Array.isArray(value)
        ? value.filter((entry): entry is string => typeof entry === "string")
        : [];
    return apis.setAccess(requireString(input.id, "id"), {
      everyone: access.everyone === true,
      ceo: access.ceo === true,
      botIds: strings(access.botIds),
      workspaceIds: strings(access.workspaceIds),
      providers: strings(access.providers),
    });
  });
  handleTrusted(IPC_CHANNELS.apisActivity, (id: unknown) => apis.activity(requireString(id, "id")));
  handleTrusted(IPC_CHANNELS.apisRevoke, (id: unknown) => apis.revoke(requireString(id, "id")));

  // A11 G2 layer 2: the newest turn of this coworker with kept copies is put back.
  handleTrusted(IPC_CHANNELS.chatCompress, (botId: unknown) =>
    service.compressChat(requireString(botId, "botId")),
  );
  handleTrusted(IPC_CHANNELS.undoLastChanges, (botId: unknown) =>
    service.undoLatestTask(requireString(botId, "botId")),
  );
  const oneTurn = (input: unknown): [string, string] => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return [requireString(input.botId, "botId"), requireString(input.turnId, "turnId")];
  };
  handleTrusted(IPC_CHANNELS.undoFiles, (input: unknown) => service.undoFiles(...oneTurn(input)));
  handleTrusted(IPC_CHANNELS.agentAnswerWith, (input: unknown) => {
    const fields = isObject(input) ? input : {};
    if (!isAgentProvider(fields.provider)) throw new Error("Unknown AI.");
    return service.answerWith(requireString(fields.botId, "botId"), fields.provider);
  });
  handleTrusted(IPC_CHANNELS.agentStartAnyway, (botId: unknown) =>
    service.startAnyway(requireString(botId, "botId")),
  );
  handleTrusted(IPC_CHANNELS.undoTurn, (input: unknown) => service.undoTurn(...oneTurn(input)));
  // C0b: what would help with a message, matched on this PC (no model call, nothing sent).
  /** C0b point 11: what the owner added himself, and whether this coworker may use it. */
  const ownResources = async (bot: { id: string }): Promise<OwnResource[]> => {
    const subject = service.accessSubjectOf(bot.id);
    if (!subject) return [];
    const [items, webApis] = await Promise.all([
      overviewDeps ? resourceOverview(overviewDeps).catch(() => []) : [],
      overviewDeps ? overviewDeps.apis.list().catch(() => []) : [],
    ]);
    return items
      .filter((item) => item.connected && item.kind !== "app")
      .map((item) => {
        const web = item.kind === "api" ? webApis.find((row) => row.id === item.id) : undefined;
        return {
          resource: item.kind,
          id: item.id,
          name: item.name,
          words: web
            ? web.operations.flatMap((operation) => [operation.summary, operation.id])
            : [],
          allowed: accessAllows(item.access, subject),
        };
      });
  };
  const idSet = (value: unknown) =>
    new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []);
  /** One question for the matcher, with everything this PC knows (C0b). */
  const suggestWith = async (
    asks: Array<{ text: string; botId?: unknown; sites?: string[] }>,
    options: {
      language: unknown;
      muted?: ReadonlySet<string>;
      mutedKinds?: ReadonlySet<string>;
      needsOnly?: boolean;
    },
  ): Promise<Array<Suggestion | null>> => {
    const [{ suggestAfter, suggestFor }, { workWords }, status, apps] = await Promise.all([
      import("../backend/suggest/matcher"),
      import("../shared/suggest-words"),
      composio.getStatus().catch(() => null),
      composio.listApps(false).catch(() => []),
    ]);
    const bots = service.listBots();
    const have = new Set<string>([
      ...apps.filter((app) => app.connectedAccountId).map((app) => app.id),
      ...bots.map((bot) => bot.template?.id).filter((id): id is string => Boolean(id)),
    ]);
    const owned = new Map<string, OwnResource[]>();
    const answers: Array<Suggestion | null> = [];
    for (const ask of asks) {
      const text = ask.text.slice(0, 4_000);
      const bot = bots.find((candidate) => candidate.id === ask.botId);
      if (bot && !owned.has(bot.id)) owned.set(bot.id, await ownResources(bot));
      const context = {
        have,
        muted: options.muted,
        mutedKinds: options.mutedKinds,
        needsOnly: options.needsOnly,
        own: bot ? owned.get(bot.id) : undefined,
        about: bot ? `${bot.role} ${bot.description}` : undefined,
        category: bot?.template ? findAgentTemplate(bot.template.id)?.category : undefined,
        words: await workWords(
          typeof options.language === "string" ? options.language : "en",
          text,
        ),
      };
      const found = ask.sites
        ? suggestAfter({ sites: ask.sites, reply: text }, context)
        : suggestFor(text, context);
      // Said before the click: apps need the one free Composio key first.
      answers.push(
        found?.kind === "app" && !status?.configured ? { ...found, needsKey: true } : found,
      );
    }
    return answers;
  };
  desk.add(
    askDesk({
      enabled: () => features.isEnabled("app-suggestions"),
      own: (botId) => ownResources({ id: botId }),
      known: async (botId, text) =>
        (await suggestWith([{ text, botId }], { language: "en", needsOnly: true }))[0] ?? null,
      offer: (botId, found) => forwardAgentEvent({ type: "suggestion-asked", botId, found }),
    }),
  );
  handleTrusted(IPC_CHANNELS.suggestForMessage, async (input: unknown) => {
    if (!isObject(input) || typeof input.text !== "string") return null;
    const [found] = await suggestWith([{ text: input.text, botId: input.botId }], {
      language: input.language,
      muted: idSet(input.muted),
      mutedKinds: idSet(input.mutedKinds),
    });
    return found ?? null;
  });
  handleTrusted(IPC_CHANNELS.suggestAfterTask, async (input: unknown) => {
    if (!isObject(input) || typeof input.reply !== "string") return null;
    const sites = [...idSet(input.sites)].slice(0, 40);
    const [found] = await suggestWith([{ text: input.reply, botId: input.botId, sites }], {
      language: input.language,
      muted: idSet(input.muted),
      mutedKinds: idSet(input.mutedKinds),
    });
    return found ?? null;
  });
  handleTrusted(IPC_CHANNELS.suggestForSteps, async (input: unknown) => {
    if (!isObject(input) || !Array.isArray(input.steps)) return [];
    const steps = input.steps
      .filter(isObject)
      .slice(0, 60)
      .map((step) => ({
        id: String(step.id ?? ""),
        text: String(step.text ?? ""),
        botId: step.botId,
      }));
    const found = await suggestWith(steps, { language: input.language, needsOnly: true });
    return steps.flatMap((step, index) => {
      const need = found[index];
      return need ? [{ id: step.id, found: need }] : [];
    });
  });
  handleTrusted(IPC_CHANNELS.composioGetStatus, () => composio.getStatus());
  handleTrusted(IPC_CHANNELS.composioSetApiKey, (input: unknown) => {
    const key = isObject(input) && typeof input.key === "string" ? input.key : "";
    return composio.setApiKey(key);
  });
  handleTrusted(IPC_CHANNELS.composioListApps, (input: unknown) =>
    composio.listApps(isObject(input) && input.refresh === true),
  );
  handleTrusted(IPC_CHANNELS.composioConnectApp, (input: unknown) => {
    const appId = isObject(input) && typeof input.appId === "string" ? input.appId : "";
    return composio.initiateConnection(appId);
  });
  handleTrusted(IPC_CHANNELS.composioConnectionStatus, (input: unknown) => {
    const connectionId =
      isObject(input) && typeof input.connectionId === "string" ? input.connectionId : "";
    return composio.getConnectionStatus(connectionId).then((status) => {
      // A newly connected app reaches idle coworkers at their next message.
      if (status.state === "connected") service.refreshCoworkerTools();
      return status;
    });
  });
  handleTrusted(IPC_CHANNELS.composioDisconnectApp, (input: unknown) => {
    const connectionId =
      isObject(input) && typeof input.connectionId === "string" ? input.connectionId : "";
    return composio.deleteConnection(connectionId).then((removed) => {
      service.refreshCoworkerTools();
      return removed;
    });
  });

  handleTrusted(IPC_CHANNELS.schedulesList, () => schedules.list());
  handleTrusted(IPC_CHANNELS.schedulesCreate, (input: unknown) => {
    const parsed = parseCreateSchedule(input);
    if (!service.listBots().some((bot) => bot.id === parsed.botId)) {
      throw new Error("Unknown coworker.");
    }
    return afterThing(
      schedules.create(parsed),
      "schedule",
      "added",
      isObject(input) && input.from === "offer" ? "offer" : "custom",
    );
  });
  depthSource("schedulesOn", () => schedules.list().filter((task) => task.enabled).length);
  handleTrusted(IPC_CHANNELS.schedulesSetEnabled, (input: unknown) => {
    if (!isObject(input) || typeof input.enabled !== "boolean") {
      throw new Error("Invalid schedule update.");
    }
    const changed = schedules.setEnabled(
      requireString(input.scheduleId, "scheduleId"),
      input.enabled,
    );
    if (!input.enabled) void afterThing(changed, "schedule", "switched-off").catch(() => undefined);
    return changed;
  });
  handleTrusted(IPC_CHANNELS.schedulesSetSendToPhone, (input: unknown) => {
    if (!isObject(input) || typeof input.on !== "boolean") {
      throw new Error("Invalid schedule update.");
    }
    return schedules.setSendToPhone(requireString(input.scheduleId, "scheduleId"), input.on);
  });
  handleTrusted(IPC_CHANNELS.schedulesDelete, (scheduleId: unknown) =>
    afterThing(schedules.delete(requireString(scheduleId, "scheduleId")), "schedule", "removed"),
  );
  handleTrusted(IPC_CHANNELS.schedulesRunNow, (scheduleId: unknown) =>
    schedules.runNow(requireString(scheduleId, "scheduleId")),
  );

  handleTrusted(IPC_CHANNELS.routinesList, () => routines.state());
  handleTrusted(IPC_CHANNELS.workflowExport, async (input: unknown) => {
    if (!isObject(input) || !isObject(input.source)) throw new Error("Invalid export.");
    const format = input.format === "txt" || input.format === "json" ? input.format : "md";
    const source = input.source;
    const bots = service.listBots();
    let doc: WorkflowDoc;
    if (source.kind === "chat") {
      const botId = requireString(source.botId, "botId");
      const bot = bots.find((candidate) => candidate.id === botId);
      if (!bot) throw new Error("Unknown coworker.");
      const snapshot = await service.readConversation(botId);
      doc = chatWorkflow(bot, snapshot.messages, source.scope === "all" ? "all" : "last", bots);
    } else if (source.kind === "team-run") {
      const run = await orchestrator.getRun(requireString(source.runId, "runId"));
      if (!run) throw new Error("That team run no longer exists.");
      doc = teamRunWorkflow(run, bots);
    } else if (source.kind === "routine") {
      const state = await routines.state();
      const routine = state.routines.find((candidate) => candidate.id === source.routineId);
      if (!routine) throw new Error("That routine no longer exists.");
      doc = routineWorkflow(routine, state, bots);
    } else {
      throw new Error("Invalid export.");
    }
    const folder = join(store.placeIn().shared, "Exports");
    await mkdir(folder, { recursive: true });
    const options: SaveDialogOptions = {
      title: "Export workflow",
      defaultPath: join(folder, workflowFileName(doc, format)),
      filters: [
        format === "md"
          ? { name: "Markdown", extensions: ["md"] }
          : format === "txt"
            ? { name: "Text", extensions: ["txt"] }
            : { name: "Sahkarmi workflow (JSON)", extensions: ["json"] },
      ],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return null;
    await writeFile(result.filePath, renderWorkflow(doc, format), "utf8");
    return { path: result.filePath };
  });
  handleTrusted(IPC_CHANNELS.workflowReadImport, async () => {
    const options: OpenDialogOptions = {
      title: "Import workflow",
      properties: ["openFile"],
      filters: [{ name: "Sahkarmi workflow (JSON)", extensions: ["json"] }],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    const path = result.filePaths[0];
    if (result.canceled || !path) return null;
    if ((await stat(path)).size > 2_000_000)
      throw new Error("That file is too large for a workflow.");
    const doc = parseWorkflowJson(await readFile(path, "utf8"));
    return { doc, suggestions: suggestAssignments(doc, service.listBots()) };
  });
  handleTrusted(IPC_CHANNELS.routinesSave, async (input: unknown) => {
    if (!isObject(input) || !Array.isArray(input.steps)) throw new Error("Invalid routine.");
    const known = new Set(service.listBots().map((bot) => bot.id));
    const steps = input.steps.map((step) => {
      if (!isObject(step)) throw new Error("Invalid routine step.");
      const kind: RoutineStepKind =
        step.kind === "condition" || step.kind === "approval" || step.kind === "output"
          ? step.kind
          : "agent";
      // Approval and output steps are not done by a coworker.
      const botId =
        kind === "agent" || kind === "condition" ? requireString(step.botId, "botId") : "";
      if (botId && !known.has(botId)) throw new Error("Unknown coworker.");
      return {
        id: typeof step.id === "string" ? step.id : undefined,
        ...(kind === "agent" ? {} : { kind }),
        botId,
        instruction: typeof step.instruction === "string" ? step.instruction : "",
        ...(isObject(step.onNo) ? { onNo: step.onNo as RoutineConditionNo } : {}),
        ...(isObject(step.output) ? { output: step.output as RoutineOutput } : {}),
      };
    });
    const trigger = input.trigger ? await parseRoutineTrigger(input.trigger) : null;
    const saved = routines.save({
      id: typeof input.id === "string" && input.id ? input.id : undefined,
      name: typeof input.name === "string" ? input.name : "",
      steps,
      cadence: trigger || input.cadence === null ? null : parseRoutineCadence(input.cadence),
      trigger,
      enabled: input.enabled === true,
      confirmFrequent: input.confirmFrequent === true,
    });
    if (!(typeof input.id === "string" && input.id)) {
      void afterThing(
        saved,
        "routine",
        "added",
        input.from === "template" || input.from === "offer" || input.from === "paste"
          ? input.from
          : "custom",
      ).catch(() => undefined);
    }
    return saved;
  });
  depthSource("routines", () => routines.state().routines.length);
  handleTrusted(IPC_CHANNELS.routinesPickFolder, async () => {
    const options: OpenDialogOptions = { properties: ["openDirectory"] };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    const folder = result.filePaths[0];
    return result.canceled || !folder ? null : folder;
  });
  handleTrusted(IPC_CHANNELS.routinesDelete, (routineId: unknown) =>
    afterThing(routines.delete(requireString(routineId, "routineId")), "routine", "removed"),
  );
  handleTrusted(IPC_CHANNELS.routinesSetEnabled, (input: unknown) => {
    if (!isObject(input) || typeof input.enabled !== "boolean") {
      throw new Error("Invalid routine update.");
    }
    return routines.setEnabled(requireString(input.routineId, "routineId"), input.enabled);
  });
  handleTrusted(IPC_CHANNELS.routinesRunNow, (routineId: unknown) =>
    routines.runNow(requireString(routineId, "routineId")),
  );
  handleTrusted(IPC_CHANNELS.routinesDesign, async (input: unknown) => {
    if (!isObject(input) || typeof input.description !== "string") {
      throw new Error("Describe what the routine should do.");
    }
    const bots = service.listBots();
    const designer = bots.find((bot) => bot.id === requireString(input.botId, "botId"));
    if (!designer) throw new Error("Unknown coworker.");
    const team = bots
      .filter((bot) => bot.workspaceId === designer.workspaceId)
      .map((bot) => ({ id: bot.id, name: bot.name, role: bot.role }));
    const outcome = await designRoutine(service, designer.id, input.description, team);
    if (!outcome.ok) throw new Error(outcome.error);
    return outcome.draft;
  });
  handleTrusted(IPC_CHANNELS.routinesVersions, (routineId: unknown) =>
    routines.versions(requireString(routineId, "routineId")),
  );
  handleTrusted(IPC_CHANNELS.routinesRestoreVersion, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid restore.");
    return routines.restoreVersion(
      requireString(input.routineId, "routineId"),
      requireString(input.versionId, "versionId"),
    );
  });
  handleTrusted(IPC_CHANNELS.routinesWebhook, (routineId: unknown) => {
    const id = requireString(routineId, "routineId");
    return routineWebhooks?.info(id) ?? { url: null, listening: false };
  });
  handleTrusted(IPC_CHANNELS.routinesNewWebhookKey, (routineId: unknown) => {
    if (!routineWebhooks) throw new Error("Webhooks are not ready yet.");
    return routineWebhooks.newKey(requireString(routineId, "routineId"));
  });
  handleTrusted(IPC_CHANNELS.routinesRerunFrom, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid rerun.");
    return routines.rerunFrom(
      requireString(input.runId, "runId"),
      requireString(input.stepId, "stepId"),
    );
  });

  handleTrusted(IPC_CHANNELS.filesList, (directory: unknown) =>
    sharedFiles.list(typeof directory === "string" ? directory : ""),
  );
  handleTrusted(IPC_CHANNELS.filesAdd, async (directory: unknown) => {
    const folder = typeof directory === "string" ? directory : "";
    const options: OpenDialogOptions = { properties: ["openFile", "multiSelections"] };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? sharedFiles.list(folder) : sharedFiles.add(result.filePaths, folder);
  });
  handleTrusted(IPC_CHANNELS.filesOpen, async (input: unknown) => {
    const parsed = parseOpenSharedFile(input);
    if (parsed.action === "older") {
      const older = store.olderShared();
      if (older) await shell.openPath(older);
      return;
    }
    const target = sharedFiles.resolve(parsed.path);
    if (parsed.action === "reveal") {
      shell.showItemInFolder(target);
      return;
    }
    const error = await shell.openPath(target);
    if (error) throw new Error(error);
  });
  handleTrusted(IPC_CHANNELS.orchestratorGetRuns, () => orchestrator.getRuns());
  handleTrusted(IPC_CHANNELS.orchestratorGetRun, (runId: unknown) => {
    if (typeof runId !== "string") throw new Error("Invalid runId");
    return orchestrator.getRun(runId);
  });
  handleTrusted(IPC_CHANNELS.orchestratorStartRun, (input: unknown) => {
    if (!isObject(input) || typeof input.objective !== "string") {
      throw new Error("Invalid StartOrchestratorRunInput");
    }
    const check = input.checkCommand ?? null;
    if (check !== null && (typeof check !== "string" || check.length > 500)) {
      throw new Error("Invalid check command.");
    }
    if (input.model != null && !isAgentModel(input.model)) throw new Error("Invalid team model.");
    if (input.reasoningEffort != null && !isReasoningEffort(input.reasoningEffort)) {
      throw new Error("Invalid team effort.");
    }
    if (input.workspaceId != null && typeof input.workspaceId !== "string") {
      throw new Error("Invalid workspace.");
    }
    const workspacePath = store.placeIn(input.workspaceId ?? undefined).shared;
    const existingBots = store.list();
    return orchestrator.startRun(
      input as unknown as StartOrchestratorRunInput,
      workspacePath,
      existingBots,
    );
  });
  handleTrusted(IPC_CHANNELS.orchestratorPauseRun, (runId: unknown) => {
    if (typeof runId !== "string") throw new Error("Invalid runId");
    return orchestrator.pauseRun(runId);
  });
  /** A team run writes in the Shared folder of its own workspace, whichever is on screen. */
  const runShared = async (runId: string) =>
    store.placeIn((await orchestrator.getRun(runId))?.workspaceId ?? undefined).shared;
  handleTrusted(IPC_CHANNELS.orchestratorResumeRun, async (runId: unknown) => {
    if (typeof runId !== "string") throw new Error("Invalid runId");
    return orchestrator.resumeRun(runId, await runShared(runId));
  });
  const goalInput = (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return { ...input, runId: requireString(input.runId, "runId") } as Record<string, unknown> & {
      runId: string;
    };
  };
  handleTrusted(IPC_CHANNELS.orchestratorAnswerGoal, async (value: unknown) => {
    const input = goalInput(value);
    const answer = typeof input.answer === "string" ? input.answer : "";
    return orchestrator.answerGoal(input.runId, answer, await runShared(input.runId));
  });
  handleTrusted(IPC_CHANNELS.orchestratorChangeGoal, (value: unknown) => {
    const input = goalInput(value);
    return orchestrator.changeGoal(input.runId, requireString(input.objective, "objective"));
  });
  handleTrusted(IPC_CHANNELS.orchestratorKeepMade, (value: unknown) => {
    const input = goalInput(value);
    return orchestrator.keepMade(
      input.runId,
      requireString(input.botId, "botId"),
      input.keep === true,
    );
  });
  handleTrusted(IPC_CHANNELS.orchestratorSetTarget, (value: unknown) => {
    const input = goalInput(value);
    return orchestrator.setTarget(
      input.runId,
      typeof input.targetId === "string" ? input.targetId : null,
    );
  });
  handleTrusted(IPC_CHANNELS.orchestratorArchive, () => orchestrator.archivedGoals());
  handleTrusted(IPC_CHANNELS.orchestratorCancelRun, (runId: unknown) => {
    if (typeof runId !== "string") throw new Error("Invalid runId");
    return orchestrator.cancelRun(runId);
  });
  handleTrusted(IPC_CHANNELS.memoryList, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid memory list request.");
    const workspaceId = requireString(input.workspaceId, "workspaceId");
    const category = typeof input.category === "string" ? input.category : undefined;
    const limit = typeof input.limit === "number" ? input.limit : 200;
    const offset = typeof input.offset === "number" ? input.offset : 0;
    const query = typeof input.query === "string" ? input.query.trim() : "";
    if (query) {
      const memories = await service.memoryStore.search(workspaceId, query, { category, limit });
      return { memories, total: memories.length, offset: 0 };
    }
    return service.memoryStore.list(workspaceId, { category, limit, offset });
  });
  handleTrusted(IPC_CHANNELS.memorySave, (entry: unknown) => {
    if (!isObject(entry) || typeof entry.key !== "string" || typeof entry.content !== "string") {
      throw new Error("Invalid memory entry: key and content required");
    }
    const tags = Array.isArray(entry.tags)
      ? entry.tags.filter((t): t is string => typeof t === "string")
      : [];
    return service.memoryStore.save({
      workspaceId: requireString(entry.workspaceId, "workspaceId"),
      key: entry.key,
      content: entry.content,
      category: memoryCategory(entry.category),
      tags,
      authorBotId: typeof entry.authorBotId === "string" ? entry.authorBotId : undefined,
      id: typeof entry.id === "string" ? entry.id : undefined,
      ...(isObject(entry.more) ? { more: cleanMore(entry.more) } : {}),
      owner: true,
    });
  });
  handleTrusted(IPC_CHANNELS.memoryAct, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid memory action.");
    return service.memoryStore.act(
      requireString(input.id, "id"),
      requireString(input.workspaceId, "workspaceId"),
      memoryAct(input.act),
    );
  });
  handleTrusted(IPC_CHANNELS.memoryExport, async (workspaceId: unknown) => {
    const memories = await service.memoryStore.everything(
      requireString(workspaceId, "workspaceId"),
    );
    const options = {
      defaultPath: "memory.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return null;
    await writeFile(result.filePath, memoriesCsv(memories), "utf8");
    return { path: result.filePath };
  });
  handleTrusted(IPC_CHANNELS.memoryDelete, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid memory id");
    return service.memoryStore.delete(
      requireString(input.id, "id"),
      requireString(input.workspaceId, "workspaceId"),
    );
  });
}

function memoryAct(value: unknown): MemoryAct {
  const act = isObject(value) ? value : {};
  if (act.do === "restore" && Number.isInteger(act.version)) {
    return { do: "restore", version: Number(act.version) };
  }
  for (const one of ["pin", "unpin", "off", "on", "confirm", "reject"] as const) {
    if (act.do === one) return { do: one };
  }
  throw new Error("Invalid memory action.");
}

function parseDecideApproval(value: unknown): DecideApprovalInput {
  if (!isObject(value) || (value.decision !== "approved" && value.decision !== "rejected")) {
    throw new Error("Invalid approval decision.");
  }
  if (value.note !== undefined && value.note !== null && typeof value.note !== "string") {
    throw new Error("Invalid approval note.");
  }
  return {
    approvalId: requireString(value.approvalId, "approvalId"),
    decision: value.decision,
    note: typeof value.note === "string" ? value.note : null,
  };
}

function parseCreateSchedule(value: unknown): CreateScheduleInput {
  if (!isObject(value)) throw new Error("Invalid schedule.");
  return {
    botId: requireString(value.botId, "botId"),
    text: requireString(value.text, "text"),
    cadence: parseCadence(value.cadence),
    ...(value.sendResultToPhone === true ? { sendResultToPhone: true } : {}),
  };
}

function parseOpenSharedFile(value: unknown): OpenSharedFileInput {
  const actions = ["open", "reveal", "older"] as const;
  const action = isObject(value) ? actions.find((one) => one === value.action) : undefined;
  if (!isObject(value) || !action) throw new Error("Invalid file action.");
  return { path: typeof value.path === "string" ? value.path : "", action };
}

interface WindowState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized?: boolean;
}

function windowStatePath(): string {
  return join(app.getPath("userData"), "window-state.json");
}

/** The last window position and size, if it still lands on a connected display. */
function readWindowState(): WindowState | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(windowStatePath(), "utf8"));
    if (!isObject(parsed)) return null;
    const { x, y, width, height, maximized } = parsed;
    if (typeof width !== "number" || typeof height !== "number" || width < 960 || height < 640) {
      return null;
    }
    const state: WindowState = { width, height, maximized: maximized === true };
    if (typeof x === "number" && typeof y === "number") {
      const visible = screen.getAllDisplays().some(({ workArea }) => {
        return (
          x + 80 < workArea.x + workArea.width &&
          x + width - 80 > workArea.x &&
          y + 40 < workArea.y + workArea.height &&
          y >= workArea.y - 8
        );
      });
      if (visible) Object.assign(state, { x, y });
    }
    return state;
  } catch {
    return null;
  }
}

function rememberWindowState(window: BrowserWindow): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    if (window.isDestroyed() || window.isMinimized()) return;
    const bounds = window.isMaximized() ? window.getNormalBounds() : window.getBounds();
    const state: WindowState = { ...bounds, maximized: window.isMaximized() };
    void writeFile(windowStatePath(), JSON.stringify(state)).catch(() => undefined);
  };
  const scheduleSave = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(save, 400);
  };
  window.on("resize", scheduleSave);
  window.on("move", scheduleSave);
  window.on("maximize", scheduleSave);
  window.on("unmaximize", scheduleSave);
  window.on("close", save);
}

/** True while an update is still installing: the main window stays hidden and the app quits. */
let mainWindowHold: Promise<boolean> = Promise.resolve(false);

function createWindow(): BrowserWindow {
  const icon = windowIcon();
  const saved = readWindowState();
  // A small or zoomed screen (150% or 200% scaling) can be smaller than the usual window.
  let workArea: { x: number; y: number; width: number; height: number } | null = null;
  try {
    workArea = (
      saved?.x !== undefined && saved?.y !== undefined
        ? screen.getDisplayNearestPoint({ x: saved.x, y: saved.y })
        : screen.getPrimaryDisplay()
    ).workArea;
  } catch {
    workArea = null;
  }
  const fitted = fitWindow(saved, workArea);
  const place = placeWindow(saved, fitted, workArea);
  const window = new BrowserWindow({
    width: fitted.width,
    height: fitted.height,
    minWidth: fitted.minWidth,
    minHeight: fitted.minHeight,
    ...(place ?? {}),
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0F1220" : "#FBF7F0",
    title: "Sahkarmi",
    ...(icon ? { icon } : {}),
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hidden" as const, trafficLightPosition: { x: 13, y: 14 } }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  // The app's size is the Compact / Normal setting only. The zoom keys and pinch would stack a
  // second zoom on top of it (and stay after a restart), so boxes broke with no way back.
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.alt || !(input.control || input.meta)) return;
    if (["=", "+", "-", "_", "0"].includes(input.key)) event.preventDefault();
  });
  void window.webContents.setVisualZoomLevelLimits(1, 1).catch(() => undefined);

  if (icon && process.platform === "win32") {
    window.setIcon(icon);
  }

  window.once("ready-to-show", () => {
    traceStart("ready-to-show");
    const readyMs = startupMeasurement.readyToShow(performance.now());
    if (readyMs !== null) usageSignals?.note("readyToShowMs", readyMs);
    void mainWindowHold.then((hold) => {
      if (hold || window.isDestroyed()) return;
      if (startedInBackground && window === mainWindow && !backgroundTray?.visible) {
        // maximize() would show the window on Windows: apply it when the owner opens it.
        if (saved?.maximized) window.once("show", () => window.maximize());
        showBackgroundTray();
        return;
      }
      if (saved?.maximized) window.maximize();
      window.show();
    });
  });
  rememberWindowState(window);
  window.on("close", (event) => {
    // macOS keeps the app open with no window until the owner quits it.
    if (process.platform === "darwin" && !isQuitting) {
      event.preventDefault();
      window.hide();
      return;
    }
    if (
      shouldHideToTray({
        platform: process.platform,
        enabled: keepRunningInTray(),
        quitting: isQuitting,
      })
    ) {
      event.preventDefault();
      window.hide();
      showBackgroundTray();
    }
  });
  // Windows is signing out or shutting down: never hold it up by hiding to the tray.
  window.on("session-end", () => {
    isQuitting = true;
    updateService?.leaveForNextStart();
    endEngines();
    // The process may end before any async save; without this the next start counted a crash.
    usageEvents?.closedNowSync();
  });
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
    liveControl?.mainWindowGone();
  });

  // The app window may use the microphone (voice notes, after the owner presses record) and the
  // clipboard (copy buttons), nothing else. Coworker browser tabs use their own session, which
  // denies everything.
  const allowed = (contents: Electron.WebContents | null, permission: string, types?: string[]) =>
    (contents === window.webContents || liveControl?.isPopup(contents) === true) &&
    contents !== null &&
    isTrustedRendererUrl(contents.getURL()) &&
    (permission === "clipboard-sanitized-write" ||
      (permission === "media" && (types ?? ["audio"]).every((type) => type === "audio")));
  window.webContents.session.setPermissionRequestHandler(
    (contents, permission, callback, details) => {
      const types = "mediaTypes" in details ? details.mediaTypes : undefined;
      callback(allowed(contents, permission, types));
    },
  );
  window.webContents.session.setPermissionCheckHandler((contents, permission, _origin, details) =>
    allowed(contents, permission, details.mediaType ? [details.mediaType] : undefined),
  );
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  attachContextMenu(window.webContents, { navigation: false });
  const crashRecovery = new WindowCrashRecovery(
    window,
    process.env.ELECTRON_RENDERER_URL || `${APP_SCHEME}://app/index.html`,
    Date.now,
    () => recoveryPageUrl(usageEvents?.language() ?? "en"),
  );
  window.webContents.on("will-navigate", (event, url) => {
    const action = recoveryAction(
      window.webContents.getURL(),
      url,
      crashRecovery.shownPageUrl ?? "",
    );
    if (action === "restart") {
      event.preventDefault();
      app.relaunch();
      app.quit();
      return;
    }
    if (action === "reload") {
      event.preventDefault();
      crashRecovery.retry();
      return;
    }
    if (!isTrustedRendererUrl(url)) event.preventDefault();
  });
  // Frames inside the main window are only ever the app's own attachment views (the Preview
  // pane, the PDF pop-up). A frame may never navigate or load anything else: no web page, no
  // data: page. A web link pressed in a previewed page is stopped and the owner is asked.
  const frameAllowed = (url: string) => url.startsWith("sahkarmi-attachment:");
  window.webContents.on("will-frame-navigate", (event) => {
    if (event.isMainFrame || frameAllowed(event.url)) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(event.url)) {
      window.webContents.send(IPC_CHANNELS.previewLinkAsked, event.url.slice(0, 2048));
    }
  });
  // A previewed page that moves its own frame to a web address is stopped by this window's
  // page policy (frame-src) before any request is made: the frame shows an empty error page.
  // The owner is still asked whether to open that address in the Browser.
  window.webContents.on("did-fail-provisional-load", (_event, code, _text, url, isMainFrame) => {
    if (isMainFrame || code !== -30 || !/^https?:\/\//i.test(url)) return;
    window.webContents.send(IPC_CHANNELS.previewLinkAsked, url.slice(0, 2048));
  });
  // The same rule at the network: will-frame-navigate is not raised when a sandboxed frame (its
  // own process) moves itself, so a previewed page could load a web page in its frame (found in
  // testing, 18 Dec). Every frame request from this window to a web or file address is cancelled
  // here. Only this window's session; the Browser's own sessions are separate and untouched.
  window.webContents.session.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "file:///*"] },
    (details, answer) => {
      const fromThisWindow = details.webContentsId === window.webContents.id;
      if (details.resourceType !== "subFrame" || !fromThisWindow) {
        answer({});
        return;
      }
      if (/^https?:\/\//i.test(details.url)) {
        window.webContents.send(IPC_CHANNELS.previewLinkAsked, details.url.slice(0, 2048));
      }
      answer({ cancel: true });
    },
  );
  window.webContents.on("did-navigate", () => agentService?.pageStarted());
  // A repeated crash ends at a small recovery page instead of a blank window.
  window.webContents.on("render-process-gone", (_event, details) => {
    appLog.write("error", "window page stopped", details);
    if (details.reason !== "clean-exit" && details.reason !== "killed") {
      usageSignals?.note("crash", "window");
      usageEvents?.record("crash", {
        process: "window",
        reason: exitReason(details.reason),
        ...crashCode(details.exitCode),
      });
    }
    if (details.reason === "clean-exit" || window.isDestroyed()) return;
    if (crashRecovery.stopped()) {
      noteCount(
        "reload",
        details.reason === "crashed" || details.reason === "oom" ? "after-crash" : "other",
      );
    }
  });
  window.webContents.on("did-fail-load", (_event, code, _description, url, isMainFrame) => {
    if (
      isMainFrame &&
      code !== -3 &&
      !window.isDestroyed() &&
      !window.webContents.getURL().startsWith("data:text/html") &&
      (url === (process.env.ELECTRON_RENDERER_URL || `${APP_SCHEME}://app/index.html`) ||
        url.includes("crash-recovery=1"))
    ) {
      void crashRecovery.showRecovery();
    }
  });
  // A hung window: after 10 s the person chooses Wait or Restart window (freeze-offer.ts). A
  // restart ends only the page; the crash recovery above loads it again and tasks keep running.
  const freeze = new FreezeOffer({
    language: () => usageEvents?.language() ?? "en",
    ask: async (words) => {
      const { response } = await dialog.showMessageBox(window, {
        type: "warning",
        title: "Sahkarmi",
        message: words.title,
        detail: words.detail,
        buttons: [words.wait, words.restart],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      return response === 1 ? "restart" : "wait";
    },
    restartWindow: () => {
      if (!window.isDestroyed()) window.webContents.forcefullyCrashRenderer();
    },
    onFreeze: (seconds) => {
      appLog.write("info", `window did not answer for ${seconds} s`);
      usageEvents?.record("freeze", {
        process: "window",
        seconds: Math.min(seconds, 3600),
        tasks: Math.min(agentService?.workingCount() ?? 0, 1000),
      });
    },
  });
  window.on("unresponsive", () => {
    appLog.write("warn", "window not responding");
    freeze.unresponsive();
  });
  window.on("responsive", () => {
    appLog.write("info", "window responding again");
    freeze.responsive();
  });

  return window;
}

/**
 * The Sahkarmi Hands-on helper: SAHKARMI_HANDSON_PATH or build/handson in a development run, else
 * the on-demand download (handson-helper.ts). One store for the whole app; a changed download is
 * dropped at start.
 */
let helperStore: Promise<HelperStore> | null = null;
/** Settings hears about download progress through the permission state. */
let onHelperChange: ((status: HandsOnHelperState) => void) | null = null;
function handsOnHelperStore(): Promise<HelperStore> {
  helperStore ??= (async () => {
    const key = helperPlatform(process.platform, process.arch);
    const development =
      !app.isPackaged && key
        ? join(__dirname, "../../build/handson", key, helperFileName(process.platform))
        : null;
    const override = process.env.SAHKARMI_HANDSON_PATH?.trim();
    const store = new HelperStore({
      userDataPath: app.getPath("userData"),
      bundledPath: override || development,
      // A private build carries the helper in resources/bin; it runs only when it matches its pin.
      packagedPath:
        app.isPackaged && key
          ? join(process.resourcesPath, "bin", helperFileName(process.platform))
          : null,
      // Unpackaged test runs only: a local manifest exercises the download end to end.
      downloads: app.isPackaged
        ? undefined
        : await testManifest(process.env.SAHKARMI_HANDSON_MANIFEST),
      onChange: (status) => onHelperChange?.(status),
    });
    await store.verify();
    return store;
  })();
  return helperStore;
}

/** The Sahkarmi logo for the window and taskbar (.ico on Windows for crisp small sizes). */
function windowIcon(): Electron.NativeImage | undefined {
  if (process.platform === "darwin") return undefined;
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, "icons", process.platform === "win32" ? "icon.ico" : "icon.png")]
    : [
        join(
          __dirname,
          "../../build",
          process.platform === "win32" ? "icon.ico" : "icons/512x512.png",
        ),
      ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) return undefined;
  const img = nativeImage.createFromPath(found);
  return img.isEmpty() ? undefined : img;
}

/** The dev server page in development, else the built page through the app scheme. */
function loadRenderer(window: BrowserWindow): Promise<void> {
  return window.loadURL(process.env.ELECTRON_RENDERER_URL || `${APP_SCHEME}://app/index.html`);
}

function configureApplicationMenu(service: AgentService, updater: UpdateService): void {
  if (process.platform !== "darwin") {
    // No menu bar on Windows and Linux: nothing for the Alt key to pop up over the chat.
    // Copy, paste and the usual editing keys work without one; "Stop all agents" keeps its key.
    Menu.setApplicationMenu(null);
    const stopAllShortcut = (window: BrowserWindow) => {
      window.webContents.on("before-input-event", (event, input) => {
        if (input.type === "keyDown" && input.control && !input.alt && input.key === ".") {
          event.preventDefault();
          void service.interruptAll();
        }
      });
    };
    if (mainWindow && !mainWindow.isDestroyed()) stopAllShortcut(mainWindow);
    app.on("browser-window-created", (_event, window) => stopAllShortcut(window));
    return;
  }
  const template: MenuItemConstructorOptions[] = [
    {
      role: "appMenu",
      submenu: [
        {
          label: "Stop all agents",
          accelerator: "CommandOrControl+.",
          click: () => void service.interruptAll(),
        },
        { type: "separator" },
        { label: "Check for Updates…", click: () => void updater.checkForUpdates() },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** Approval requests that already raised a notification (or appeared while the owner looked). */
const notifiedApprovals = new Set<string>();

/** The owner is looking at Sahkarmi: the window is shown, not minimised, and focused. */
function ownerIsPresent(): boolean {
  return Boolean(
    mainWindow &&
      !mainWindow.isDestroyed() &&
      mainWindow.isVisible() &&
      !mainWindow.isMinimized() &&
      mainWindow.isFocused(),
  );
}

/**
 * Visual workflows (the Workflows page): their own file and their own small engine. A coworker
 * step and an Ask me box go through the routine executor, so the usual queue, permissions and
 * Approvals apply. A problem here never stops the app from starting.
 */
async function setUpWorkflowGraphs(service: AgentService): Promise<void> {
  try {
    const store = new WorkflowGraphStore(app.getPath("userData"));
    await store.initialize();
    const engine = new WorkflowEngine(store, {
      executor: createRoutineExecutor(service),
      onTrialRun: (deliveryId) => intelligenceService?.markTrialRun(deliveryId),
      rowsOfFile: async (path, limit) =>
        (await knowledgeService?.business("fileRows", path, limit)) ?? [],
      bots: () => service.listBots(),
      leadBotId: (workspaceId) => {
        const bots = service.listBots();
        const state = service.listWorkspaces();
        const id = workspaceId ?? state.activeWorkspaceId;
        const ceo = state.workspaces.find((workspace) => workspace.id === id)?.ceoBotId;
        const team = bots.filter((bot) => bot.workspaceId === id);
        return (
          (ceo && bots.some((bot) => bot.id === ceo) ? ceo : null) ??
          team.find((bot) => bot.role.toLowerCase() === "orchestrator")?.id ??
          team[0]?.id ??
          bots[0]?.id ??
          null
        );
      },
      notify: ({ title, body }) => {
        if (canNotify()) {
          const notification = new Notification({ title, body });
          noteUsage("notification", { kind: "task-done", state: "shown" });
          notification.on("click", () => {
            noteNotificationClick();
            noteUsage("notification", { kind: "task-done", state: "clicked" });
            openMainWindow();
          });
          notification.show();
        }
        void workflowNoteToTelegram?.(`${title}

${body}`).catch(() => undefined);
      },
      sendToPhone: () =>
        workflowPhonePaired?.() && workflowNoteToTelegram ? workflowNoteToTelegram : null,
      // A Send email box: the owner's own connected mailbox, only after the owner's yes.
      sendEmail: () => {
        const email = phoneChannels?.email;
        return email?.status().connected ? (mail) => email.sendTo(mail) : null;
      },
      onRunEvent: (action) => usageEvents?.record("feature_used", { feature: "workflows", action }),
    });
    store.on("changed", (state) => forwardAgentEvent({ type: "workflow-graphs-changed", state }));
    workflowEngine = engine;
    workflowStore = store;
    handleTrusted(IPC_CHANNELS.workflowGraphsList, () => store.state());
    handleTrusted(IPC_CHANNELS.workflowGraphsStepIO, (input: unknown) =>
      isObject(input) && typeof input.runId === "string" && typeof input.step === "number"
        ? store.stepIO(input.runId, input.step)
        : { input: null, output: null },
    );
    handleTrusted(IPC_CHANNELS.workflowGraphsTest, (input: unknown) => {
      if (!isObject(input)) throw new Error("Choose a box to test.");
      return engine.test({
        workflowId: requireString(input.workflowId, "workflowId"),
        nodeId: requireString(input.nodeId, "nodeId"),
        mode: input.mode === "until" ? "until" : "box",
      });
    });
    handleTrusted(IPC_CHANNELS.workflowGraphsVersions, (workflowId: unknown) =>
      store.versions(requireString(workflowId, "workflowId")),
    );
    handleTrusted(IPC_CHANNELS.workflowGraphsWebhook, (workflowId: unknown) => {
      const id = requireString(workflowId, "workflowId");
      return routineWebhooks?.workflowInfo(id) ?? { url: null, listening: false };
    });
    handleTrusted(IPC_CHANNELS.workflowGraphsSave, (input: unknown) => {
      const saved = store.save(input as SaveWorkflowInput);
      if (!(input as { id?: unknown } | null)?.id) {
        void afterThing(saved, "workflow", "added", "custom").catch(() => undefined);
      }
      return saved;
    });
    handleTrusted(IPC_CHANNELS.workflowGraphsDelete, (workflowId: unknown) =>
      afterThing(
        engine.deleteWorkflow(requireString(workflowId, "workflowId")),
        "workflow",
        "removed",
      ),
    );
    depthSource(
      "workflows",
      () => (store.state() as unknown as { workflows?: unknown[] }).workflows?.length ?? 0,
    );
    handleTrusted(IPC_CHANNELS.workflowGraphsRun, (workflowId: unknown) =>
      engine.runNow(requireString(workflowId, "workflowId")),
    );
    handleTrusted(IPC_CHANNELS.workflowGraphsStop, (runId: unknown) =>
      engine.stopRun(requireString(runId, "runId")),
    );
    handleTrusted(IPC_CHANNELS.workflowGraphsReply, (input: unknown) =>
      isObject(input) && typeof input.runId === "string" && typeof input.step === "number"
        ? store.reply(input.runId, input.step)
        : null,
    );
  } catch (error) {
    appLog.write("warn", "workflows did not start", String(error));
  }
}

function forwardAgentEvent(event: AgentEvent): void {
  noteUsageFromAgentEvent(event);
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(IPC_CHANNELS.agentEvent, event);
  if (event.type === "approvals-changed") {
    // Tracked even while the owner is looking, so a card they already saw never pops up later.
    const contents = notificationsForNewApprovals(
      event.approvals,
      agentService?.listBots() ?? [],
      notifiedApprovals,
    );
    if (ownerIsPresent() || !canNotify()) return;
    for (const content of contents) showAgentNotification(content);
    return;
  }
  if (mainWindow.isFocused() || !canNotify()) return;
  const content = notificationForAgentEvent(event, agentService?.listBots() ?? []);
  if (!content) return;
  showAgentNotification(content);
}

/** Electron writes the Start-menu shortcut at the first touch of its notifications (fault 48). */
function canNotify(): boolean {
  return isOwnersCopy(process, app.getName()) && Notification.isSupported();
}

function showAgentNotification(content: AgentNotificationContent): void {
  const notification = new Notification({ title: content.title, body: content.body });
  const kind = content.approvalId ? "approval" : "task-done";
  noteUsage("notification", { kind, state: "shown" });
  notification.on("click", () => {
    noteNotificationClick();
    noteUsage("notification", { kind, state: "clicked" });
    openMainWindow(content.botId ?? null, content.approvalId);
  });
  notification.show();
}

/** Brings the window back (from the tray too) and, when given, opens that coworker's chat. */
function openMainWindow(botId: string | null = null, approvalId?: string): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (botId || approvalId) {
    mainWindow.webContents.send(IPC_CHANNELS.agentEvent, {
      type: "open-requested",
      botId,
      ...(approvalId ? { approvalId } : {}),
    } satisfies AgentEvent);
  }
}

function showBackgroundTray(): void {
  if (!backgroundTray) {
    const icon = windowIcon() ?? nativeImage.createEmpty();
    backgroundTray = new BackgroundTray(icon, {
      open: () => openMainWindow(),
      ...(openDiveOn() ? { openDive: () => liveControl?.open() } : {}),
      setPaused: (paused) => void setAllCoworkersPaused(paused),
      isPaused: () => allPaused,
      quit: () => app.quit(),
      // Says "on" only while the phone page is really being served.
      statusLine: () =>
        !hostServer?.enabled
          ? null
          : hostServer.port !== null
            ? "Sahkarmi Host is on for your phone"
            : "Sahkarmi Host could not start: see Settings, Phone & Host",
    });
  }
  backgroundTray.show();
  // Started by Windows at sign-in: the owner chose this, so no "still running" notice each time.
  if (startedInBackground && !mainWindow?.isVisible()) trayHintShown = true;
  if (!trayHintShown && canNotify()) {
    trayHintShown = true;
    const hint = new Notification({
      title: "Sahkarmi is still running",
      body: "Schedules and routines keep working. Right-click the tray icon to pause or quit.",
    });
    hint.on("click", () => openMainWindow());
    hint.show();
  }
}

/**
 * Tray → "Pause all coworkers": stops running turns, pauses every queue and holds schedules and
 * routines until resumed. Not remembered across a restart.
 */
async function setAllCoworkersPaused(paused: boolean): Promise<void> {
  allPaused = paused;
  scheduleStore?.setPaused(paused);
  routineStore?.setPaused(paused);
  workflowEngine?.setPaused(paused);
  const service = agentService;
  if (!service) return;
  try {
    if (paused) {
      await service.interruptAll();
      for (const bot of service.listBots()) {
        if (service.listQueue(bot.id).paused && !pausedByTray.has(bot.id)) continue;
        pausedByTray.add(bot.id);
        await service.setQueuePaused(bot.id, true);
      }
    } else {
      for (const botId of [...pausedByTray]) {
        pausedByTray.delete(botId);
        await service.setQueuePaused(botId, false).catch(() => undefined);
      }
    }
  } catch (error) {
    appLog.write("error", paused ? "pause all failed" : "resume all failed", String(error));
  }
  backgroundTray?.refresh();
}

let selfUpdateCheck: Promise<boolean> | null = null;

/**
 * macOS only replaces an app with a Developer ID signature; ad-hoc signed (unsigned) builds fail
 * at install. Detected once from the running bundle's signature.
 */
function cannotSelfUpdate(): Promise<boolean> {
  if (process.platform !== "darwin") return Promise.resolve(false);
  selfUpdateCheck ??= new Promise((resolve) => {
    const bundle = join(dirname(app.getPath("exe")), "..", "..");
    execFile("codesign", ["-dv", "--verbose=2", bundle], (_error, stdout, stderr) => {
      resolve(!/Authority=Developer ID Application/.test(`${stdout}${stderr}`));
    });
  });
  return selfUpdateCheck;
}

let providerSetup: ProviderSetup | null = null;
let secretStore: SecretStore | null = null;
let secretCodec: SecretCodec | null = null;
/** Saved ChatGPT and Claude accounts (Sahkarmi has no login of its own; these are AI sign-ins). */
let pinStore: PinStore | null = null;
let aiAccounts: AiAccountStore | null = null;
const SECRET_STORE_FILE = "secrets.enc.json";
let voiceService: VoiceService | null = null;
let desktopHost: DesktopHostLike | null = null;

/** Where each macOS permission is switched on (Privacy & Security panes). */
const MAC_PRIVACY_PANES: Record<MacDesktopPermission, string> = {
  accessibility: "Privacy_Accessibility",
  screen: "Privacy_ScreenCapture",
  automation: "Privacy_Automation",
};

/** A desktop step was refused by macOS: show its own prompt once, then the right Settings pane. */
const macPaneOpenedAt = new Map<MacDesktopPermission, number>();
function macDesktopPermissionMissing(permission: MacDesktopPermission): void {
  // Once a minute at most, so a coworker retrying does not keep opening Settings.
  if (Date.now() - (macPaneOpenedAt.get(permission) ?? 0) < 60_000) return;
  macPaneOpenedAt.set(permission, Date.now());
  if (permission === "accessibility") systemPreferences.isTrustedAccessibilityClient(true);
  void shell
    .openExternal(
      `x-apple.systempreferences:com.apple.preference.security?${MAC_PRIVACY_PANES[permission]}`,
    )
    .catch(() => {});
}

/** Two minutes of 16 kHz audio is the longest clip one dictation request may carry. */
const MAX_DICTATION_SAMPLES = 16_000 * 120;

function registerVoiceHandlers(voice: VoiceService, ready: Promise<unknown>): void {
  const handleTrusted = trustedAfter(ready);
  const modelId = (value: unknown) => {
    if (typeof value !== "string" || !/^[a-z0-9-]{2,40}$/.test(value)) {
      throw new Error("Unknown voice model.");
    }
    return value;
  };
  // The service itself offers no models where this computer has no voice engine (Linux).
  handleTrusted(IPC_CHANNELS.voiceGetState, () => voice.getState());
  handleTrusted(IPC_CHANNELS.voiceInstall, (value: unknown) => voice.install(modelId(value)));
  handleTrusted(IPC_CHANNELS.voiceCancel, (value: unknown) => voice.cancel(modelId(value)));
  handleTrusted(IPC_CHANNELS.voiceRemove, (value: unknown) => voice.remove(modelId(value)));
  handleTrusted(IPC_CHANNELS.voiceSetSettings, (value: unknown) => {
    if (!isObject(value)) throw new Error("Invalid voice settings.");
    return voice.setSettings(value);
  });
  handleTrusted(IPC_CHANNELS.voiceTranscribe, (value: unknown) => {
    if (!(value instanceof Float32Array) || value.length > MAX_DICTATION_SAMPLES) {
      throw new Error("That recording is too long. Keep it under two minutes.");
    }
    return voice.transcribe(value);
  });
  handleTrusted(IPC_CHANNELS.voiceSpeak, (value: unknown, language: unknown, whole: unknown) => {
    if (typeof value !== "string") throw new Error("Nothing to read aloud.");
    return voice.speak(
      value,
      typeof language === "string" ? language.slice(0, 12) : "",
      whole === true,
    );
  });
}

function registerBoardHandlers(board: BoardService): void {
  const text = (value: unknown, name: string, max: number) => {
    if (typeof value !== "string" || !value.trim() || value.length > max) {
      throw new Error(`Invalid ${name}.`);
    }
    return value;
  };
  handleTrusted(IPC_CHANNELS.boardGet, () => board.get());
  handleTrusted(IPC_CHANNELS.boardSummary, () => board.summary());
  handleTrusted(IPC_CHANNELS.boardCreateCard, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid card.");
    const criteria = Array.isArray(input.acceptanceCriteria)
      ? input.acceptanceCriteria
          .filter((line): line is string => typeof line === "string")
          .slice(0, 12)
          .map((line) => line.slice(0, 500))
      : [];
    return board.createCard({
      botId: text(input.botId, "coworker", 200),
      text: text(input.text, "task", 20_000),
      title: typeof input.title === "string" ? input.title.slice(0, 200) : undefined,
      acceptanceCriteria: criteria,
    });
  });
  handleTrusted(IPC_CHANNELS.boardMove, (input: unknown) => {
    if (!isObject(input) || !isBoardColumn(input.column) || !isBoardColumn(input.basis)) {
      throw new Error("Invalid move.");
    }
    return board.move({
      key: text(input.key, "card", 400),
      column: input.column,
      basis: input.basis,
    });
  });
  handleTrusted(IPC_CHANNELS.boardReassign, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid card.");
    return board.reassign({
      key: text(input.key, "card", 400),
      botId: text(input.botId, "coworker", 200),
      fromBotId: text(input.fromBotId, "coworker", 200),
    });
  });
  handleTrusted(IPC_CHANNELS.boardSetCoworkerReview, (enabled: unknown) =>
    board.setCoworkerReview(enabled === true),
  );
}

function registerPinHandlers(pins: PinStore): void {
  const text = (value: unknown, name: string, max: number) => {
    if (typeof value !== "string" || !value || value.length > max)
      throw new Error(`Invalid ${name}.`);
    return value;
  };
  handleTrusted(IPC_CHANNELS.pinsList, (botId: unknown) => pins.list(text(botId, "chat", 200)));
  handleTrusted(IPC_CHANNELS.pinsToggle, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid pin.");
    return pins.toggle({
      botId: text(input.botId, "chat", 200),
      messageId: text(input.messageId, "message", 400),
      text: typeof input.text === "string" ? input.text : "",
    });
  });
}

/**
 * Saves the sign-in in place under its account (found by the email inside the sign-in). Muse's
 * sign-in holds no readable name: its label is the one Muse itself reported (account/read).
 */
async function captureAiAccount(provider: AiAccountProvider): Promise<void> {
  const label =
    provider === "muse"
      ? (agentService?.getStatus().providers?.find((entry) => entry.id === "muse")?.email ?? null)
      : null;
  await aiAccounts?.capture(provider, label).catch((error) => {
    appLog.write(
      "warn",
      `could not save the ${provider} sign-in for account switching`,
      String(error),
    );
  });
}

function registerAiAccountHandlers(setup: ProviderSetup, service: AgentService): void {
  const which = (value: unknown) => {
    if (!isAiAccountProvider(value)) throw new Error("This AI cannot keep more than one account.");
    return value;
  };
  const accountId = (value: unknown) => {
    if (typeof value !== "string" || !/^[\w-]{1,64}$/.test(value))
      throw new Error("Unknown account.");
    return value;
  };
  const store = () => {
    if (!aiAccounts) throw new Error("Sahkarmi is still starting. Try again in a moment.");
    return aiAccounts;
  };
  handleTrusted(IPC_CHANNELS.aiAccountsList, async () => {
    for (const provider of ["codex", "claude", "muse"] as const) {
      if (store().list().providers[provider].adding) continue;
      await captureAiAccount(provider);
    }
    return store().list();
  });
  handleTrusted(IPC_CHANNELS.aiAccountsAdd, async (value: unknown) => {
    const provider = which(value);
    await captureAiAccount(provider);
    // The AI stops while its sign-in is taken away, then Connect signs in the new account.
    await service.switchProviderAccount(provider, () => store().beginAdd(provider));
    void setup.connect(provider);
    return store().list();
  });
  handleTrusted(IPC_CHANNELS.aiAccountsUse, async (value: unknown, id: unknown) => {
    const provider = which(value);
    const account = accountId(id);
    setup.cancel(provider);
    await service.switchProviderAccount(provider, () => store().activate(provider, account));
    void setup.check(provider).catch(() => undefined);
    return store().list();
  });
  handleTrusted(IPC_CHANNELS.aiAccountsRemove, async (value: unknown, id: unknown) => {
    await store().remove(which(value), accountId(id));
    return store().list();
  });
}

function registerGeminiAccountHandlers(
  accounts: GeminiAccountStore,
  setup: ProviderSetup,
  service: AgentService,
): void {
  const accountId = (value: unknown) => {
    if (typeof value !== "string" || !value || value.length > 64) {
      throw new Error("Unknown Google account.");
    }
    return value;
  };
  // Sign-ins run in the background; their progress reaches the Gemini row as setup events.
  const signIn = (id: string) => {
    if (id === DEFAULT_GEMINI_ACCOUNT_ID) void setup.connect("antigravity");
    else void setup.signInGeminiAccount(accounts.homeOf(id));
  };
  handleTrusted(IPC_CHANNELS.geminiAccountsList, () => accounts.list());
  handleTrusted(IPC_CHANNELS.geminiAccountsAdd, async () => {
    signIn(await accounts.add());
    return accounts.list();
  });
  handleTrusted(IPC_CHANNELS.geminiAccountsSignIn, async (value: unknown) => {
    const id = accountId(value);
    accounts.homeOf(id);
    signIn(id);
    return accounts.list();
  });
  handleTrusted(IPC_CHANNELS.geminiAccountsUse, async (value: unknown) => {
    const id = accountId(value);
    const changed = accounts.activeId() !== id;
    await accounts.setActive(id);
    if (changed) void service.switchGeminiAccount().catch(() => undefined);
    return accounts.list();
  });
  handleTrusted(IPC_CHANNELS.geminiAccountsRemove, async (value: unknown) => {
    const id = accountId(value);
    const wasActive = accounts.activeId() === id;
    await accounts.remove(id);
    if (wasActive) void service.switchGeminiAccount().catch(() => undefined);
    return accounts.list();
  });
}

function registerProviderSetupHandlers(setup: ProviderSetup): void {
  const provider = (value: unknown) => {
    if (!isAgentProvider(value)) throw new Error("Unknown provider.");
    return value;
  };
  handleTrusted(IPC_CHANNELS.providerSetupList, () => setup.list());
  handleTrusted(IPC_CHANNELS.providerSetupConnect, (value: unknown, request?: unknown) => {
    const id = provider(value);
    // Only Meta Muse takes "install", and only as a plain true from the card's own button.
    const install =
      id === "muse" &&
      typeof request === "object" &&
      request !== null &&
      (request as { install?: unknown }).install === true;
    noteUsage("provider_connected", {
      provider: usageProviderName(id),
      plan: id === "opencode" ? "free" : "plan",
      place: "settings",
      state: "added",
    });
    return setup.connect(id, { install });
  });
  handleTrusted(IPC_CHANNELS.providerSetupCheck, (value: unknown) => setup.check(provider(value)));
  handleTrusted(IPC_CHANNELS.providerSetupDisconnect, async (value: unknown) => {
    const id = provider(value);
    const state = await setup.disconnect(id);
    if (state.phase === "idle" && isAiAccountProvider(id)) {
      await aiAccounts?.forgetActive(id).catch(() => undefined);
    }
    noteUsage("provider_connected", {
      provider: usageProviderName(id),
      plan: id === "opencode" ? "free" : "plan",
      place: "settings",
      state: "removed",
    });
    return state;
  });
  handleTrusted(IPC_CHANNELS.providerSetupCancel, (value: unknown) => {
    setup.cancel(provider(value));
  });
  handleTrusted(IPC_CHANNELS.providerSetupSubmitCode, (input: unknown) => {
    if (!isObject(input) || typeof input.code !== "string") throw new Error("Invalid code.");
    return setup.submitCode(provider(input.provider), input.code);
  });
  handleTrusted(IPC_CHANNELS.providerSetupSetApiKey, (input: unknown) => {
    if (!isObject(input) || typeof input.apiKey !== "string") throw new Error("Invalid API key.");
    noteUsage("provider_connected", {
      provider: usageProviderName(provider(input.provider)),
      plan: "own-key",
      place: "settings",
      state: "added",
    });
    return setup.setApiKey(provider(input.provider), input.apiKey);
  });
}

/**
 * API keys live encrypted in secrets.enc.json (Windows DPAPI through safeStorage). Keys an older
 * Sahkarmi saved as plain .txt files are moved in once, and each file is removed only after its
 * encrypted copy reads back. Without DPAPI the old files stay and are used as before.
 */
async function restoreSavedApiKeys(): Promise<void> {
  const home = homedir();
  secretCodec = new SecretCodec(safeStorage);
  const store = new SecretStore({
    filePath: join(app.getPath("userData"), SECRET_STORE_FILE),
    codec: secretCodec,
    legacyFiles: {
      GEMINI_API_KEY: join(home, ".gemini", "antigravity-acp", "api_key.txt"),
      OPENAI_API_KEY: join(home, ".codex", "openai_api_key.txt"),
      ANTHROPIC_API_KEY: join(home, ".claude", "anthropic_api_key.txt"),
      [COMPOSIO_SECRET]: join(app.getPath("userData"), "composio_api_key.txt"),
    },
  });
  secretStore = store;
  try {
    await store.load();
    const { migrated, kept } = await store.migrate();
    if (migrated.length) appLog.write("info", "API keys moved to encrypted storage", migrated);
    if (kept.length) appLog.write("warn", "API keys left in their old files", kept);
  } catch (error) {
    appLog.write("warn", "encrypted key storage unavailable", String(error));
  }
  // Sahkarmi's own environment; each AI tool is then started with only its own key.
  const entries = await store.entries().catch((): Array<[string, string]> => []);
  for (const [name, value] of entries) {
    // Composio reads its key from the store itself.
    if (name === COMPOSIO_SECRET) continue;
    if (name === "GEMINI_API_KEY") {
      // A Google AI Studio key saved from the Google Antigravity tile.
      if (!process.env.GEMINI_API_KEY && !process.env.ANTIGRAVITY_API_KEY) {
        process.env.ANTIGRAVITY_API_KEY = value;
        process.env.GEMINI_API_KEY = value;
        process.env.GOOGLE_API_KEY = value;
      }
      continue;
    }
    if (!process.env[name]) process.env[name] = value;
  }
}

function forwardUpdateStatus(status: UpdateStatus): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(IPC_CHANNELS.updateEvent, status);
}

/** One usage event per update step, in fixed words (update-outcome.ts); never the text. */
function noteUpdateStep(step: UpdateStep): void {
  const kind = "kind" in step ? step.kind : undefined;
  noteUsage("update_step", {
    ...step,
    ...(kind && !USAGE_UPDATE_KINDS.includes(kind) ? { kind: "other-code" } : {}),
  });
}

function ownAiCompany(preset: string | undefined | null): string {
  return preset && USAGE_OWN_AI_COMPANIES.includes(preset) && preset !== "custom"
    ? preset
    : "custom";
}

/** The AIs that are signed in and usable right now (fixed ids only). */
function connectedProviders(service: AgentService): string[] {
  return (service.getStatus().providers ?? [])
    .filter((provider) => provider.state === "available")
    .map((provider) => provider.id);
}

function forwardAiRuntimeStatus(status: AiRuntimeStatus): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(IPC_CHANNELS.aiRuntimeEvent, status);
}

const AI_RUNTIME_CHECK_INTERVAL_MS = 15 * 60 * 1_000;

function scheduleAiRuntimeChecks(): void {
  const timer = setInterval(() => {
    void aiRuntimeService?.check();
  }, AI_RUNTIME_CHECK_INTERVAL_MS);
  timer.unref?.();
  const firstCheck = setTimeout(() => {
    void aiRuntimeService?.check();
  }, 60_000);
  firstCheck.unref?.();
}

/**
 * Opening Sahkarmi while its update installer runs blocks the installer and starts the update
 * again. Instead, say so, close, and open again by itself once the installer has finished.
 */
/** Passed when the app is opened again after waiting for an installer, so it never waits twice. */
const AFTER_INSTALL_WAIT = "--after-install-wait";

/** The update installer still running, if any (tasklist runs alongside the rest of start-up). */
async function findRunningInstaller(): Promise<string | null> {
  if (process.platform !== "win32" || !app.isPackaged) return null;
  if (process.argv.includes(AFTER_INSTALL_WAIT)) return null;
  const tasks = await new Promise<string>((resolve) => {
    execFile(
      "tasklist",
      ["/FO", "CSV", "/NH"],
      { windowsHide: true, timeout: 5_000 },
      (error, stdout) => resolve(error ? "" : stdout),
    );
  });
  return runningInstallerName(tasks, app.getVersion());
}

/**
 * An update that was downloaded but never went in (the PC was shut down with Sahkarmi open)
 * installs now, before the window and the AI programs. Nothing is asked.
 */
async function installWaitingUpdate(): Promise<boolean> {
  if (
    process.platform !== "win32" ||
    !app.isPackaged ||
    process.windowsStore ||
    // A test copy must never use the owner's own update folder.
    process.env.SAHKARMI_TEST_USER_DATA ||
    process.argv.includes(AFTER_INSTALL_WAIT) ||
    // Opened with a file or a link: do that now, the update waits for the next start.
    process.argv.slice(1).some((part) => !part.startsWith("-")) ||
    !installedByInstaller(process.execPath, app.getName())
  )
    return false;
  const data = app.getPath("userData");
  let line: BrowserWindow | null = null;
  const started = await updateAtStart({
    dir: pendingUpdatesDir(),
    currentVersion: app.getVersion(),
    attempts: fileInstallAttemptStore(data),
    result: () => takeInstallResult(data),
    keepResult: (result) => writeInstallResult(data, { attempts: 1, ...result }),
    installing: async () =>
      installBusyFile(data, app.getVersion()) !== null || (await findRunningInstaller()) !== null,
    launch: (installer, version) =>
      launchWindowsInstaller({
        installer,
        version,
        mode: "restart",
        appExe: process.execPath,
        pid: process.pid,
        resultDir: data,
        scriptDir: dirname(installer),
      }),
    showLine: () => {
      line = new BrowserWindow({
        width: 380,
        height: 84,
        frame: false,
        resizable: false,
        focusable: false,
        skipTaskbar: true,
        show: false,
        backgroundColor: "#fbf7f0",
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
      });
      line.once("ready-to-show", () => line?.showInactive());
      const language = fileUpdateRecordStore(data).read().downloaded?.language ?? app.getLocale();
      void line.loadURL(updateLineUrl(language)).catch(() => undefined);
    },
  }).catch((error) => {
    appLog.write("warn", "updater", `update at start: ${String(error)}`);
    return false;
  });
  if (!started) {
    // Closing the only window would quit the app: it goes once the main one is there.
    const shown = line as BrowserWindow | null;
    shown?.hide();
    if (shown) setTimeout(() => shown.destroy(), 30_000).unref?.();
    return false;
  }
  appLog.write("info", "updater", "a waiting update installs at this start");
  await appLog.flush();
  // Long enough to read the line; the helper waits for this process to end.
  await new Promise((resolve) => setTimeout(resolve, 2_500));
  app.exit(0);
  return true;
}

let leftoversClosed: Promise<unknown> | null = null;

/** Ends AI programs an earlier run left behind; once per start. */
function closeLeftovers(): Promise<unknown> {
  leftoversClosed ??= closeLeftoverEngines({
    selfPid: process.pid,
    startedAt: Date.now() - Math.round(process.uptime() * 1000),
    ownFolders: [
      process.resourcesPath,
      join(app.getPath("userData"), "tools"),
      join(app.getPath("userData"), "runtime"),
    ].filter((folder): folder is string => typeof folder === "string" && folder.length > 0),
    markers: SAHKARMI_LAUNCH_MARKERS,
    log: (message) => appLog.write("info", "leftover cleanup", message),
  });
  return leftoversClosed;
}

interface InstallBlocker {
  installer: string | null;
  busyFile: string | null;
}

/** What says "do not open yet": a running installer or the update helper's busy marker. */
function installBlocker(installer: string | null): InstallBlocker | null {
  // The update helper may still be waiting for the closed Sahkarmi to end (Windows can take a
  // minute on a busy PC): no installer runs yet, but opening now would show the old version.
  const busyFile =
    !installer &&
    process.platform === "win32" &&
    app.isPackaged &&
    !process.argv.includes(AFTER_INSTALL_WAIT)
      ? installBusyFile(app.getPath("userData"), app.getVersion())
      : null;
  if (!installer && !busyFile) return null;
  return { installer, busyFile };
}

/** Lets the installer finish, relaunches Sahkarmi afterwards and quits this copy. */
async function waitForRunningInstaller(
  { installer, busyFile }: InstallBlocker,
  cleaned: Promise<unknown> | null,
): Promise<void> {
  const quote = (text: string) => `'${text.replace(/'/g, "''")}'`;
  const script = [
    installer
      ? `Wait-Process -Name ${quote(installer.replace(/\.exe$/i, ""))} -Timeout 300 -ErrorAction SilentlyContinue`
      : `$end = (Get-Date).AddSeconds(300); while ((Test-Path -LiteralPath ${quote(busyFile ?? "")}) -and ((Get-Date) -lt $end)) { Start-Sleep -Seconds 1 }`,
    "Start-Sleep -Seconds 2",
    `Start-Process -FilePath ${quote(process.execPath)} -ArgumentList ${quote(AFTER_INSTALL_WAIT)}`,
  ].join("; ");
  spawn(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script],
    {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    },
  ).unref();
  console.info(
    `[update] ${installer ?? "the update helper"} is still installing; Sahkarmi will open after it finishes`,
  );
  await dialog
    .showMessageBox({
      type: "info",
      title: "Sahkarmi",
      message: "Sahkarmi is finishing an update.",
      detail: "It will open by itself in a minute. You don't need to do anything.",
      buttons: ["OK"],
      signal: AbortSignal.timeout(10_000),
    })
    .catch(() => undefined);
  // This copy closes without ever showing a window: the leftovers go now, not at the next start.
  await Promise.race([cleaned, new Promise((done) => setTimeout(done, 10_000))]);
  app.quit();
}

function parseAiToolId(value: unknown): AiToolId {
  if (typeof value !== "string" || !isAiToolId(value)) throw new Error("Unknown AI tool.");
  return value;
}

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  // Starting Sahkarmi again brings this copy's window forward instead.
  app.on("second-instance", (_event, argv) => {
    // The website's "Open Sahkarmi" link: only its short tags are read (usage-depth.ts).
    offerPack(packPathIn(Array.isArray(argv) ? argv : []));
    for (const arg of Array.isArray(argv) ? argv : []) {
      if (typeof arg !== "string" || !arg.startsWith("sahkarmi://")) continue;
      const link = usageDepth?.installLink(arg);
      appLog.write("info", "app link opened", { known: Boolean(link), ready: Boolean(usageDepth) });
    }
    openMainWindow();
  });
  // Mac: a double-clicked Sahkarmi file.
  app.on("open-file", (event, path) => {
    event.preventDefault();
    offerPack(packPathIn([path]));
    openMainWindow();
  });
  app.on("open-url", (event, url) => {
    event.preventDefault();
    usageDepth?.installLink(url);
    openMainWindow();
  });
  // The sahkarmi:// link: the Store package declares it in its manifest; the installer build
  // registers it here, once, for the installed copy only, so an unpacked test copy never takes
  // the link over.
  if (
    app.isPackaged &&
    !process.windowsStore &&
    installedByInstaller(process.execPath, app.getName())
  ) {
    app.setAsDefaultProtocolClient("sahkarmi");
  }

  void app
    .whenReady()
    .then(async () => {
      traceStart("app ready");
      startStallWatch();
      if (await installWaitingUpdate()) return;
      const timings = new StartupTimings();
      // tasklist takes a few hundred ms: it runs while everything else starts. An update still
      // installing keeps the window hidden (mainWindowHold) and the app quits further down.
      const runningInstaller = findRunningInstaller().catch(() => null);
      const installBlock = runningInstaller.then((installer) => installBlocker(installer));
      mainWindowHold = installBlock.then((blocker) => blocker !== null);
      configureContentSecurityPolicy();
      // The page is served over the app scheme, so its handler must exist before the page loads.
      configureApplicationProtocol();
      // Before the window: a page whose loader starts before a scheme is registered cannot use
      // it until a reload (chat pictures stayed blank). Early requests wait for the stores.
      configureAttachmentProtocol();
      traceStart("before window");
      mainWindow = createWindow();
      traceStart("window created");
      timings.mark("window");
      // The page loads and paints now, while the stores below initialise. Its first requests
      // wait for app:ready (preload ready()), so nothing is asked before the services exist.
      let servicesReady = false;
      handleTrusted(IPC_CHANNELS.appIsReady, () => servicesReady);
      ipcMain.on(IPC_CHANNELS.appFirstScreen, (event) => {
        if (
          event.sender === mainWindow?.webContents &&
          isTrustedRendererUrl(event.senderFrame?.url ?? undefined)
        ) {
          traceStart("first screen");
          timings.moment("first screen");
          const firstScreenMs = startupMeasurement.firstScreen(performance.now());
          if (firstScreenMs !== null) {
            usageSignals?.note("startMs", firstScreenMs);
            noteCount("start", startBand(firstScreenMs));
          }
        }
      });
      traceStart("before page load");
      const pageLoaded = loadRenderer(mainWindow).catch((error: unknown) =>
        appLog.write("error", "window page did not load", String(error)),
      );
      void pageLoaded.then(() => traceStart("page load settled"));
      let timingsLogged = false;
      // Work that the first screen does not need starts once the window is on screen.
      const shownWindow = mainWindow;
      const windowShown = new Promise<void>((resolve) => {
        shownWindow.once("ready-to-show", () => {
          timings.moment("first paint");
          resolve();
        });
        setTimeout(resolve, 15_000).unref?.();
      });
      traceStart("before services");
      await restoreSavedApiKeys();
      // Never blocks startup: only copies nobody uses are removed, so it can run alongside.
      void cleanUpRuntimes(app.getPath("userData"))
        .then(({ removed, saves }) => {
          if (removed.length) appLog.write("info", "removed unused AI tool copies", removed);
          if (saves.length) appLog.write("info", "removed half-written save files", saves);
        })
        .catch(() => undefined);
      await useOwnClaudeAccount(app.getPath("userData")).catch((error) =>
        appLog.write("warn", "claude account folder", String(error)),
      );
      // Cache trim, step 2: before any coworker browser opens, caches noted last time are moved
      // out of the way (a rename, a few milliseconds). Never blocks or stops startup.
      await renameNotedCaches(app.getPath("userData"))
        .then(({ renamed }) => {
          if (renamed.length)
            appLog.write("info", "browser caches set aside to free space", renamed);
        })
        .catch(() => undefined);
      await databasesReady(app.getPath("userData"), (message) =>
        appLog.write("warn", "databases", message),
      );
      const store = new BotStore(app.getPath("userData"), homedir());
      await store.initialize();
      // Cache trim, step 1: a minute after the window shows, in the background, delete what was
      // set aside and note browsers whose cache grew too big for the next start.
      void windowShown
        .then(() => new Promise((resolve) => setTimeout(resolve, 60_000).unref?.()))
        .then(() => measureAndNoteCaches(app.getPath("userData")))
        .then(({ freedBytes, noted }) => {
          if (freedBytes || noted.length)
            appLog.write("info", "browser cache trim", { freedBytes, noted: noted.length });
        })
        .catch(() => undefined);
      // Browser data of deleted coworkers (their sessions are never opened again).
      void windowShown
        .then(() =>
          removeOrphanPartitions(
            app.getPath("userData"),
            store.list().map((bot) => bot.id),
          ),
        )
        .then(({ removed }) => {
          if (removed.length)
            appLog.write("info", "removed deleted coworkers' browser data", removed);
        })
        .then(() => removeOrphanProfilePartitions(app.getPath("userData")))
        .then(({ removed }) => {
          if (removed.length)
            appLog.write("info", "removed deleted browser profiles' data", removed);
        })
        .catch(() => undefined);
      const places = store;
      mailboxStore = new MailboxStore(app.getPath("userData"), store.sharedRoot, {
        sharedFor: (botIds) => places.placeOf(botIds[0]).shared,
        allShared: () => places.allShared(),
      });
      await mailboxStore.initialize();
      await skipOpenCodePluginInstall();
      timings.mark("keys, coworkers, chats");
      traceStart("keys coworkers chats ready");
      attachmentSources.resolve({ mailbox: mailboxStore, store });
      // My Chrome (off by default): a failure here must never stop the app from starting.
      let myChrome: MyChromeBridge | null = null;
      try {
        myChrome = new MyChromeBridge(app.getPath("userData"), {
          extensionFolder: app.isPackaged
            ? join(process.resourcesPath, "chrome-extension")
            : join(app.getAppPath(), "resources", "chrome-extension"),
        });
        await myChrome.initialize();
        await myChrome.start();
      } catch (error) {
        appLog.write("warn", "My Chrome is unavailable", String(error));
        myChrome = null;
      }
      registerMyChromeIpc(myChrome);
      browserHost = createCoworkerBrowser(
        mainWindow,
        store.downloadsRoot,
        join(app.getPath("userData"), BROWSER_STATE_FILE),
        join(app.getPath("userData"), BROWSER_PROFILE_DIR),
        myChrome,
      );
      browserHost.setDownloadsFor?.((botId) => places.placeOf(botId).downloads);
      browserPermissions = new BrowserPermissionDesk(
        join(app.getPath("userData"), "browser-permissions.json"),
        (asks) => forwardAgentEvent({ type: "browser-permission-asks", asks }),
      );
      await browserPermissions.load();
      const permissionDesk = browserPermissions;
      browserHost.setPermissionAsker?.({
        ask: ({ site, kinds, botId }) =>
          permissionDesk.ask({
            site,
            kinds,
            coworkerName: botId
              ? (agentService?.listBots().find((bot) => bot.id === botId)?.name ?? null)
              : null,
          }),
        allowedAlways: (site, kinds) => permissionDesk.allowedAlways(site, kinds),
      });
      // Browser profiles: an unreadable list must never stop the browser, so it starts empty.
      const profiles = new BrowserProfileStore(app.getPath("userData"));
      await profiles.initialize().catch((error) => {
        appLog.write(
          "warn",
          "browser profiles unreadable; every coworker uses its own",
          String(error),
        );
      });
      browserProfiles = profiles;
      browserHost.setBrowserProfiles?.((botId) => profiles.profileOf(botId));
      await browserHost.restore({
        botOfThread: (threadId) =>
          store.list().find((bot) => bot.threadId === threadId)?.id ?? null,
        botIds: store.list().map((bot) => bot.id),
        loadUsedPages: () =>
          browserPagesFromAudit(join(app.getPath("userData"), "permission-audit.json")),
      });
      timings.mark("browser");
      traceStart("browser ready");
      const setupFile = join(app.getPath("userData"), SETUP_FILE);
      const setupState = await readSetupState(setupFile);
      const permissions = new PermissionService(app.getPath("userData"));
      const approvals = new ApprovalStore(app.getPath("userData"));
      agentService = new AgentService(
        store,
        mailboxStore,
        browserHost,
        readComputerUsePrerequisites,
        30_000,
        setupState.preferredProvider ?? "opencode",
        approvals,
        permissions,
      );
      const service = agentService;
      const geminiAccounts = new GeminiAccountStore(app.getPath("userData"));
      await geminiAccounts.initialize().catch((error) => {
        appLog.write(
          "error",
          "Google account list unreadable; using the first account",
          String(error),
        );
      });
      service.setGeminiAccounts(geminiAccounts);
      const codec = secretCodec;
      aiAccounts = new AiAccountStore(app.getPath("userData"), {
        seal: codec
          ? { seal: (value) => codec.seal(value), open: (value) => codec.open(value) }
          : undefined,
      });
      await aiAccounts.initialize().catch((error) => {
        appLog.write("error", "AI account list unreadable; starting with none", String(error));
      });
      service.setAiAccounts(aiAccounts);
      // Sign-in folders of Google accounts removed while Google's server still held them.
      void windowShown
        .then(() => removeOrphanGeminiHomes(app.getPath("userData")))
        .then(({ removed }) => {
          if (removed.length)
            appLog.write("info", "removed unused Google account folders", removed);
        })
        .catch(() => undefined);
      service.on("log", (message) => appLog.write("info", message));
      // A newly downloaded AI tool worked once: the copy it replaced can go now.
      service.on("runtime-started", (_provider, executable) => {
        const userData = app.getPath("userData");
        void markRuntimeStarted(userData, executable)
          .then((marked) => (marked ? cleanUpRuntimes(userData) : null))
          .then((result) => {
            if (result?.removed.length)
              appLog.write("info", "removed replaced AI tool copies", result.removed);
          })
          .catch(() => undefined);
      });
      const usage = new UsageService(app.getPath("userData"));
      await usage.initialize().catch((error) => {
        appLog.write("error", "usage ledger unreadable; starting a new one", String(error));
      });
      const composioClient = new ComposioClient({
        userDataPath: app.getPath("userData"),
        secrets: secretStore ?? undefined,
      });
      service.setUsageService(usage);
      service.setComposioClient(composioClient);
      // Web APIs the owner connects in Marketplace → APIs: nothing runs until a coworker calls one.
      const apis = new ApiIntegrationService({
        autoConnect: true,
        filePath: join(app.getPath("userData"), "api-integrations.json"),
        secrets: {
          get: (name) => secretStore?.get(name) ?? Promise.resolve(null),
          set: async (name, value) => {
            if (!secretStore) throw new Error("Encrypted key storage is not ready yet.");
            await secretStore.set(name, value);
          },
        },
        coworkers: () =>
          service.listBots().map((bot) => ({
            id: bot.id,
            workspaceId: bot.workspaceId ?? null,
            provider: providerForModel(bot.model),
          })),
        ceoOf: (workspaceId) =>
          service.listWorkspaces().workspaces.find((workspace) => workspace.id === workspaceId)
            ?.ceoBotId ?? null,
        approvals,
        nameFor: (botId) => service.listBots().find((bot) => bot.id === botId)?.name,
        onApprovalCreated: (approval) => service.apiApprovalCreated(approval),
        around: (botId, tool, args, run) => service.aroundOutside(botId, tool, args, run),
      });
      service.setApiIntegrations(apis);
      if (desktopControlSupported()) {
        // Started on a coworker's first desktop step; Sahkarmi's own windows stay off limits.
        desktopHost =
          process.platform === "darwin"
            ? new DesktopMacHost({
                scriptDir: join(app.getPath("userData"), "desktop"),
                protectedPids: [process.pid],
                onPermissionMissing: macDesktopPermissionMissing,
              })
            : new DesktopHost({
                scriptDir: join(app.getPath("userData"), "desktop"),
                protectedPids: [process.pid],
              });
        // Development tests only: a desktop that moves nothing, to time Live on a real computer.
        if (!app.isPackaged && process.env.SAHKARMI_DESKTOP_DRYRUN === "1") {
          desktopHost = new DryRunDesktopHost();
          appLog.write("warn", "desktop host: dry run (development test, nothing moves)");
        }
        // Sahkarmi Hands-on (beta): its helper comes with a development build or is downloaded on
        // demand (Settings › Permissions); the engine is picked there per step
        // (SAHKARMI_DESKTOP_ENGINE=handson forces it on). Without the helper Standard does it all.
        onHelperChange = (status) => permissions.setHandsOnHelper(status);
        const helper = await handsOnHelperStore();
        permissions.setHandsOnHelper(helper.status());
        if (helper.status().supported) {
          const forced = process.env.SAHKARMI_DESKTOP_ENGINE?.trim().toLowerCase() === "handson";
          appLog.write("info", "desktop engine: Advanced control", {
            installed: helper.status().installed,
            forced,
          });
          desktopHost = new HandsOnHost({
            binaryPath: () => helper.path(),
            enabled: () => forced || permissions.get().desktopEngine === "handson",
            standard: desktopHost,
            log: (level, message, detail) => appLog.write(level, message, detail),
          });
        }
        service.setDesktopHost(desktopHost);
      }
      const mcpServers = new McpServerStore(app.getPath("userData"), undefined, secretCodec);
      await mcpServers.load().catch((error) => {
        appLog.write("error", "MCP server list unreadable; starting with none", String(error));
      });
      service.setMcpServers(mcpServers);
      mcpServers.onChanged(() => service.refreshCoworkerTools());
      if (secretCodec) {
        const vault = new LoginVault(app.getPath("userData"), secretCodec);
        await vault.initialize().catch((error) => {
          appLog.write("error", "saved logins unreadable; starting with none", String(error));
        });
        loginVault = vault;
        service.setLoginVault(vault);
        const own = new OwnAiStore(app.getPath("userData"), secretCodec);
        await own.initialize().catch((error) => {
          appLog.write("error", "own AI list unreadable; starting with none", String(error));
        });
        ownAi = own;
        service.setOwnAiEnvironment(() => own.openCodeEnvironment());
        service.setOutsideOwnAis(() => outsideOwnAis(own.list()));
        // OpenCode may already be up without them: start it again once, only when there are any.
        if (own.list().length > 0) void service.reloadOwnAi().catch(() => undefined);
      }
      registerExtensionsIpc(
        new CustomSkills(store.sharedRoot, undefined, (id) => {
          // The feature registry is created a few lines below; until then, the switches are off.
          try {
            return features.isEnabled(id);
          } catch {
            return false;
          }
        }),
        mcpServers,
        store.sharedRoot,
        () => service.refreshCoworkerTools(),
      );
      // Who may use each app, skill and MCP server (web APIs keep their own access list).
      const assignments = new ResourceAssignmentStore(app.getPath("userData"));
      await assignments.initialize().catch((error) => {
        appLog.write(
          "error",
          "Assignments unreadable; everything stays for everyone",
          String(error),
        );
      });
      service.configureAssignments(assignments);
      registerAssignmentsIpc({
        assignments,
        apis,
        composio: composioClient,
        mcp: mcpServers,
        sharedRoot: store.sharedRoot,
        learned: () => ({ shared: store.allShared() }),
        onApiAccessChanged: () => service.refreshCoworkerTools(),
      });
      usageService = usage;
      const features = new FeatureRegistry(app.getPath("userData"));
      mcpServers.setFeatureCheck((id) => features.isEnabled(id));
      service.configureContinuation(() => features.isEnabled("auto-continue"));
      // A13 point 7: work cut off by a restart or by the PC carries on by itself, once.
      service.configureAutoResume(() => features.isEnabled("auto-continue"));
      service.configureLeanRepeats(() => features.isEnabled("lean-repeat-runs"));
      const budgets = new BudgetStore(app.getPath("userData"));
      await budgets.initialize().catch((error) => {
        appLog.write("error", "work limits unreadable; no limits", String(error));
      });
      service.configureSafety({
        taintGuard: () => features.isEnabled("taint-guard"),
        provenance: () => features.isEnabled("approval-provenance"),
        budget: () => (features.isEnabled("budget-stop") ? budgets : null),
      });
      registerBudgetIpc(service, budgets);
      const engineSettings = new EngineSettingsStore(app.getPath("userData"));
      await engineSettings.initialize();
      service.configureEngineSettings(() => engineSettings.get());
      // The owner's memory limit (Settings > Features): measured, never guessed, and only
      // sampled while a limit is set or the Settings view is open.
      const appMemory = new AppMemoryMonitor({ rootPid: process.pid });
      appMemory.configure(() => memoryLimitOf(engineSettings.get()));
      setMemoryBudget(() => {
        const current = engineSettings.get();
        return current.memoryLimitMb > 0
          ? {
              limitMb: current.memoryLimitMb,
              warnPercent: current.memoryWarnPercent,
              usedMb: appMemory.usedMb,
            }
          : null;
      });
      service.configureMemoryMonitor(appMemory);
      // Phase 2 resource guards, each behind its own switch in Settings > Features.
      appMemory.configureDetail(
        () => features.isEnabled("live-meter-detail"),
        () => browserHost?.awakePageCount?.() ?? null,
      );
      service.configureFairTurns(() => features.isEnabled("fair-turns"));
      const turnCosts = new TurnCosts(join(app.getPath("userData"), "turn-costs.json"));
      await turnCosts.initialize();
      service.configureTurnCosts(turnCosts, readProcesses);
      browserHost?.configureGuards?.({
        pageBudget: () => features.isEnabled("page-budget"),
        crashGuard: () => features.isEnabled("page-crash-guard"),
      });
      let runEvents: RunEventStore | null = null;
      try {
        runEvents = new RunEventStore(join(app.getPath("userData"), "run-events.sqlite"));
        const record = runEvents;
        usageRunEvents = record;
        depthSource("tasksByDay", () => record.dailyCounts(8));
        const recorder = runEvents;
        service.configureRunEvents((event) => {
          recorder.record(event);
          noteTurnUsage(event);
        });
      } catch (error) {
        appLog.write("error", "Performance record unavailable", databaseError(error));
      }
      registerEngineIpc(service, engineSettings, runEvents, appMemory);
      startDailyUsageCount();
      keepRunningInTray = () =>
        features.isEnabled("background-tray") || hostServer?.enabled === true;
      // Approvals raised while the owner is away wait longer before they expire.
      service.setOwnerPresence(ownerIsPresent);
      service.configureLazyProviderStart(() => features.isEnabled("lean-runtime"));
      service.configureProviderSwitches((id) => features.isEnabled(id));
      configureBrowserGuards({
        hideSecrets: () => features.isEnabled("browser-hide-secrets"),
        actionMemory: () => features.isEnabled("browser-action-memory"),
      });
      service.configureClaudeIdleClose(() => features.isEnabled("lean-runtime"));
      service.configureDeltaUpdates(() => features.isEnabled("chat-delta-updates"));
      // Knowledge Bases run in a utility process (indexing never blocks the window); the host
      // falls back to this process if it cannot start. It starts after the window shows.
      const knowledge = new KnowledgeHost(app.getPath("userData"), {
        fork: () =>
          utilityProcess.fork(join(__dirname, "knowledge-worker.js"), [], {
            serviceName: "Sahkarmi Knowledge",
          }),
      });
      knowledgeService = knowledge;
      knowledge.on("event", forwardAgentEvent);
      knowledge.on("log", (line: string) => appLog.write("warn", "knowledge", line));
      const knowledgeReady = windowShown.then(() =>
        knowledge.initialize().catch((error) => {
          appLog.write("error", "knowledge bases unreadable; starting empty", String(error));
        }),
      );
      service.configureMemory(() => features.isEnabled("memory-auto-context"));
      service.attachKnowledge(
        knowledge,
        () => features.isEnabled("knowledge-base") && features.isEnabled("knowledge-auto-context"),
        () => features.isEnabled("knowledge-base"),
      );
      registerKnowledgeIpc(knowledge, knowledgeReady);
      await features.initialize().catch((error) => {
        appLog.write("error", "feature settings unreadable; using defaults", String(error));
      });
      // Coworker programs a crashed or force-closed run left behind. After the window, so the start
      // stays quick; also when no window comes (an update still installing closes this copy again).
      if (process.platform === "win32" && features.isEnabled("leftover-cleanup")) {
        void Promise.race([windowShown, new Promise((done) => setTimeout(done, 15_000))]).then(
          closeLeftovers,
        );
      }
      const business = new BusinessStore(app.getPath("userData"));
      await business.initialize();
      const pins = new PinStore(app.getPath("userData"));
      await pins.initialize().catch((error) => {
        appLog.write("error", "pinned messages unreadable; starting with none", String(error));
      });
      registerPinHandlers(pins);
      pinStore = pins;
      const schedules = new ScheduleStore(app.getPath("userData"));
      await schedules.initialize();
      scheduleStore = schedules;
      schedules.on("changed", (list) =>
        forwardAgentEvent({ type: "schedules-changed", schedules: list }),
      );
      const routines = new RoutineStore(app.getPath("userData"));
      await routines.initialize();
      timings.mark("settings and stores");
      traceStart("settings and stores ready");
      routineStore = routines;
      service.setRoutineHost(routines);
      routines.on("changed", (state) => forwardAgentEvent({ type: "routines-changed", state }));
      await setUpWorkflowGraphs(service);
      // "When a routine finishes" workflows: each routine run that ends well, once.
      {
        const seen = new Set(
          routines
            .state()
            .runs.filter((run) => run.status !== "running")
            .map((run) => run.id),
        );
        routines.on("changed", (state) => {
          for (const run of state.runs) {
            if (run.status === "running" || seen.has(run.id)) continue;
            seen.add(run.id);
            if (run.status !== "done") continue;
            const last = [...run.steps].reverse().find((step) => step.result);
            workflowEngine?.routineFinished(run.routineId, last?.result ?? null);
          }
        });
      }
      // Webhook routines: a local address another app calls. Never stops the app from starting.
      try {
        const webhooks = new RoutineWebhooks(app.getPath("userData"), {
          run: (routineId, input) => routines.runFromWebhook(routineId, input),
          runWorkflow: async (workflowId, input) => {
            if (!workflowEngine) throw new Error("Workflows are not ready yet.");
            await workflowEngine.startFromWebhook(workflowId, input);
          },
        });
        await webhooks.initialize();
        routineWebhooks = webhooks;
        const syncWebhooks = () =>
          void webhooks
            .sync(routines.state().routines)
            .catch((error) => appLog.write("warn", "routine webhooks", String(error)));
        routines.on("changed", syncWebhooks);
        syncWebhooks();
        // Webhook workflows share the same local server and key file.
        const syncWorkflowHooks = () => {
          const all = (workflowStore?.workflows() ?? []).filter(
            (workflow) => workflow.start.mode === "webhook",
          );
          void webhooks
            .syncWorkflows(
              all.map((workflow) => workflow.id),
              all.filter((workflow) => workflow.enabled).map((workflow) => workflow.id),
            )
            .catch((error) => appLog.write("warn", "workflow webhooks", String(error)));
        };
        workflowStore?.on("changed", syncWorkflowHooks);
        syncWorkflowHooks();
      } catch (error) {
        appLog.write("warn", "routine webhooks did not start", String(error));
      }
      const sharedFiles = new SharedFiles(
        () => store.placeIn().shared,
        () => store.olderShared(),
      );
      const { autoUpdater } = electronUpdater;
      autoUpdater.logger = {
        info: (message) => appLog.write("info", "updater", message),
        warn: (message) => appLog.write("warn", "updater", message),
        error: (message) => appLog.write("error", "updater", message),
      };
      // A copy Scoop (or the owner) unpacked has no uninstaller: the installer would put a
      // second copy elsewhere, and this one would offer the same update at every start.
      const unpackedCopy =
        process.platform === "win32" &&
        app.isPackaged &&
        !process.windowsStore &&
        !installedByInstaller(process.execPath, app.getName());
      const ownInstaller = process.platform === "win32" && app.isPackaged && !unpackedCopy;
      updateService = new UpdateService(autoUpdater, {
        currentVersion: app.getVersion(),
        enabled:
          app.isPackaged &&
          !unpackedCopy &&
          supportsInstalledUpdates(process.platform) &&
          existsSync(join(process.resourcesPath, "app-update.yml")),
        beforeInstall: prepareForShutdown,
        installAttempts: fileInstallAttemptStore(app.getPath("userData")),
        record: fileUpdateRecordStore(app.getPath("userData")),
        language: () => usageEvents?.language() ?? "en",
        origin: !app.isPackaged
          ? "other"
          : process.windowsStore
            ? "store"
            : unpackedCopy
              ? "scoop"
              : "installer",
        afterFailedInstall: () => {
          // beforeInstall already stopped the coworkers: start fresh so the owner can keep working.
          if (!shutdownStarted) return;
          appLog.write("warn", "updater", "Installer did not start; relaunching Sahkarmi");
          app.relaunch();
          app.exit(0);
        },
        unsupportedMessage: process.windowsStore
          ? "This copy of Sahkarmi is updated by the Microsoft Store."
          : unpackedCopy
            ? "This copy of Sahkarmi was unpacked by Scoop or by hand, so it is updated the same way (for Scoop: scoop update sahkarmi). Or install it with the installer from https://sahkarmi.site to get updates inside the app."
            : undefined,
        ...(ownInstaller
          ? {
              launchInstaller: async (
                installer: string,
                version: string,
                mode: "restart" | "quit",
              ) => {
                await launchWindowsInstaller({
                  installer,
                  version,
                  mode,
                  appExe: process.execPath,
                  pid: process.pid,
                  resultDir: app.getPath("userData"),
                  scriptDir: dirname(installer),
                });
                appLog.write("info", "updater", `install helper started (${mode}) for ${version}`);
                await appLog.flush();
                if (mode === "restart") {
                  // The helper waits for this process to end before it installs.
                  const backstop = setTimeout(() => app.exit(0), QUIT_BACKSTOP_MS);
                  backstop.unref?.();
                  app.quit();
                }
              },
              installResult: () => {
                const result = takeInstallResult(app.getPath("userData"));
                if (result)
                  appLog.write("info", "updater", `last install result ${JSON.stringify(result)}`);
                return result;
              },
              describeInstallFailure: installFailureReason,
            }
          : {}),
        autoDownload: () => permissions.get().levels.app_updates === "auto",
        manualInstall: () => cannotSelfUpdate(),
        openDownload: (version) =>
          shell.openExternal(
            process.platform === "win32"
              ? `https://github.com/ganguydhrubo/Sahkarmi/releases/download/v${version}/Sahkarmi-${version}-x64.exe`
              : // Apple Silicon and Intel Macs each have their own DMG.
                `https://github.com/ganguydhrubo/Sahkarmi/releases/download/v${version}/Sahkarmi-${version}-${process.arch === "x64" ? "x64" : "arm64"}.dmg`,
          ),
      });
      service.on("event", forwardAgentEvent);
      let lastWakeWork = Date.now();
      const refreshOnWake = () => {
        lastWakeWork = Date.now();
        service.wakeIdleProviders();
        void service.refreshModels();
        void updateService?.checkOnWake();
        void aiRuntimeService?.check();
      };
      // Every click back into the window used to start a model refresh (one CLI per provider),
      // an update check and an AI-tool version check: a burst of processes and network calls
      // that made the window stutter. Focus now does it at most every few minutes; waking the
      // PC from sleep still does it at once, and the 15-minute timers keep running.
      const refreshOnFocus = () => {
        service.wakeIdleProviders();
        if (Date.now() - lastWakeWork >= FOCUS_REFRESH_MS) refreshOnWake();
      };
      mainWindow.on("focus", refreshOnFocus);
      // Minimised or hidden: coworker pages nobody is using slow down and go quiet.
      const browserForWindow = browserHost;
      const quietPages = (hidden: boolean) => () => {
        if (features.isEnabled("lean-runtime")) browserForWindow.setWindowHidden?.(hidden);
        else if (!hidden) browserForWindow.setWindowHidden?.(false);
      };
      mainWindow.on("minimize", quietPages(true));
      mainWindow.on("hide", quietPages(true));
      mainWindow.on("restore", quietPages(false));
      mainWindow.on("show", quietPages(false));
      powerMonitor.on("resume", refreshOnWake);
      mainWindow.once("closed", () => powerMonitor.removeListener("resume", refreshOnWake));
      service.on("event", (event) => {
        if (event.type === "error")
          appLog.write(
            "error",
            `${event.code}${event.botId ? ` (${event.botId})` : ""}: ${event.message}`,
          );
        else if (event.type === "models-changed") {
          appLog.write("info", "model catalog refreshed", { count: event.models.length });
        } else if (event.type === "status") {
          appLog.write("info", `agent status: ${event.status.phase}`, event.status.providers);
        }
      });
      updateService.on("status", forwardUpdateStatus);
      updateService.on("step", noteUpdateStep);
      updateService.start();
      const sponsors = new SponsorService(app.getPath("userData"), {
        enabled: app.isPackaged,
        country: () => app.getLocaleCountryCode(),
        language: () => usageEvents?.language() ?? "en",
        note: (what, fields) => noteUsage(`sponsor_${what}`, fields),
        open: (url) => shell.openExternal(url),
      });
      handleTrusted(IPC_CHANNELS.sponsorShow, (place: unknown) => sponsors.show(place));
      handleTrusted(IPC_CHANNELS.sponsorNote, (what: unknown, place: unknown, id: unknown) =>
        sponsors.note(what, place, id),
      );
      // Beside the update check, after the start; the service itself asks at most once a day.
      setTimeout(() => void sponsors.refresh(), 60_000).unref?.();
      setInterval(() => void sponsors.refresh(), 60 * 60_000).unref?.();
      const toolsDirectory = join(app.getPath("userData"), "tools");
      setToolsDirectory(toolsDirectory);
      setCliVersionCache(join(app.getPath("userData"), "cli-versions.json"));
      const runtimeDirectory = join(app.getPath("userData"), "runtime");
      setRuntimeDirectory(runtimeDirectory);
      aiRuntimeService = new AiRuntimeService({
        runtimeDirectory,
        currentOpenCodeVersion: async () => {
          try {
            const resolved = await resolveOpenCodeCli();
            return resolved.version;
          } catch {
            return null;
          }
        },
        installedToolVersions: async () => {
          const versions: Record<string, string | null> = {};
          for (const provider of service.getStatus().providers ?? []) {
            versions[provider.id] = provider.version ?? null;
          }
          if (!versions.codex) {
            versions.codex = await resolveCodexCli()
              .then((c) => c.version)
              .catch(() => null);
          }
          if (!versions.claude) {
            versions.claude = await resolveClaudeCli()
              .then((c) => c.version)
              .catch(() => null);
          }
          return versions;
        },
        autoDownload: () => permissions.get().levels.app_updates === "auto",
        busy: () => service.workingCount() > 0,
        log: (level, message) => appLog.write(level, "ai-runtime", message),
        // Restarts that provider on the new copy now if it is idle, otherwise on a later refresh.
        onToolDownloaded: () => void service.refreshModels(true).catch(() => {}),
      });
      aiRuntimeService.onStatus(forwardAiRuntimeStatus);
      scheduleAiRuntimeChecks();
      providerSetup = new ProviderSetup({
        toolsDirectory,
        runtimeDirectory,
        recheck: (provider) => service.recheckProvider(provider),
        openUrl: (url) => void shell.openExternal(url),
        secrets: secretStore ?? undefined,
        log: (line) => appLog.write("info", line),
        // A Store package never fetches and runs Meta's installer; the card shows the steps.
        museInstall: { allowed: !process.windowsStore },
        claudeDownload: !process.windowsStore,
      });
      providerSetup.on("state", (state) => {
        if (state.phase === "connected" && isAiAccountProvider(state.provider)) {
          void captureAiAccount(state.provider);
        }
        if (state.phase === "failed") {
          appLog.write("warn", `provider connect failed: ${state.provider}`, state.message);
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send(IPC_CHANNELS.providerSetupEvent, state);
        }
      });
      registerProviderSetupHandlers(providerSetup);
      registerGeminiAccountHandlers(geminiAccounts, providerSetup, service);
      registerAiAccountHandlers(providerSetup, service);
      voiceService = new VoiceService({
        userDataPath: app.getPath("userData"),
        osVoice: createOsVoice(),
      });
      const voice = voiceService;
      const voiceReady = windowShown.then(() =>
        voice.initialize().catch((error) => {
          appLog.write("error", "voice settings unreadable; using defaults", String(error));
        }),
      );
      // The computer's own voices are listed a little later, off the start-up path.
      void voiceReady.then(() => setTimeout(() => void voice.loadSystemVoices(), 8_000));
      voiceService.on("state", (state: VoiceState) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send(IPC_CHANNELS.voiceEvent, state);
        }
        liveControl?.send(IPC_CHANNELS.voiceEvent, state);
      });
      registerVoiceHandlers(voiceService, voiceReady);
      // C3: coworkers that check in on their own (off unless the owner switches one on).
      const checkins = new CheckInService({
        userDataPath: app.getPath("userData"),
        send: (botId, text) => service.sendMessage({ botId, text, origin: "system" }),
        mayRun: () => memoryStep(readMemory()) === "free",
        tokensOf: (botId) => usageService?.tokensOf(botId) ?? null,
      });
      service.on("event", (event) => checkins.handleEvent(event));
      checkins.start();
      handleTrusted(IPC_CHANNELS.checkinUse, (botId: unknown) =>
        checkins.use(requireString(botId, "botId")),
      );
      handleTrusted(IPC_CHANNELS.checkinGet, (botId: unknown) =>
        checkins.level(requireString(botId, "botId")),
      );
      handleTrusted(IPC_CHANNELS.checkinSet, (input: unknown) => {
        if (!isObject(input)) throw new Error("Invalid check-in setting.");
        return checkins.setLevel(requireString(input.botId, "botId"), input.level);
      });
      const orchestratorStore = new OrchestratorStore(app.getPath("userData"));
      await orchestratorStore.initialize();
      // The Intelligence Core watches finished work (Settings > Features > Intelligence). It opens
      // its own SQLite file on first use and never runs anything in the background.
      const intelligence = new IntelligenceService({
        directory: join(app.getPath("userData"), "intelligence"),
        enabled: () => features.isEnabled("intelligence-core"),
        adaptive: () =>
          features.isEnabled("intelligence-core") && features.isEnabled("intelligence-adaptive"),
        log: (level, line) => appLog.write(level, line),
        ports: {
          listBots: () => service.listBots(),
          activeWorkspaceId: () => service.listWorkspaces().activeWorkspaceId ?? null,
          deliveryForTurn: (turnId) => mailboxStore?.findDeliveryByTurn(turnId)?.delivery ?? null,
          queue: (botId) => service.listQueue(botId),
          readConversation: (botId) => service.readConversation(botId),
          sharedRoot: (botId) => store.placeOf(botId).shared,
          spentBy: (botId) => usageService?.spentBy(botId) ?? null,
          outsideOwnAis: () => outsideOwnAis(ownAi?.list() ?? []),
          aiBlocked: (model) => service.aiBlocked(model),
          memory: () => readMemory(),
          getRun: (runId) => orchestratorStore.getRun(runId),
          runtimes: async () => (await appMemory.status()).groups,
          pastUsual: (slow) => service.notePastUsual(slow),
        },
      });
      intelligenceService = intelligence;
      service.on("event", (event) => intelligence.handleEvent(event));
      const rules = new AutomaticRules(app.getPath("userData"), {
        workspaceOf: (botId) =>
          service.listBots().find((bot) => bot.id === botId)?.workspaceId ?? null,
        workFolderOf: (botId) =>
          service.listBots().find((bot) => bot.id === botId)?.workspacePath ?? null,
        leadOf: (workspaceId) => {
          const team = service.listBots().filter((bot) => bot.workspaceId === workspaceId);
          const ceo = service
            .listWorkspaces()
            .workspaces.find((workspace) => workspace.id === workspaceId)?.ceoBotId;
          return (team.find((bot) => bot.id === ceo) ?? team[0])?.id ?? null;
        },
        tell: async (botId, text) => {
          await service.sendMessage({ botId, text, origin: "system" });
        },
        runRoutine: async (id) => {
          await routines.runNow(id);
        },
        runWorkflow: async (id) => {
          if (!workflowEngine) throw new Error("Workflows are not ready yet.");
          await workflowEngine.runNow(id);
        },
        notify: (rule, detail) => {
          if (!canNotify()) return;
          const notice = new Notification({ title: rule.name, body: detail ?? "Sahkarmi" });
          notice.on("click", () => openMainWindow());
          notice.show();
        },
        check: runRuleCheck,
        watch: createFolderWatcher(),
        stopped: ({ id, name, when }, botId) => {
          if (when.kind === "before")
            service.noteRuleStop(botId, { id, name, action: when.action });
        },
        log: (message) => appLog.write("warn", message),
      });
      service.on("event", (event) => rules.handleEvent(event));
      service.attachRules((input) => rules.before(input));
      service.attachDesk(desk);
      let checkedTurns: (since: string) => Set<string> = () => new Set();
      const businessOn = () => features.isEnabled("money-leaks");
      const records = businessCalls({
        knowledge,
        enabled: businessOn,
        workspaceIds: () => service.listWorkspaces().workspaces.map((item) => item.id),
        locale: () => Intl.DateTimeFormat().resolvedOptions().locale,
        country: () => app.getLocaleCountryCode(),
        pickFiles: async () => {
          const options: OpenDialogOptions = {
            properties: ["openFile", "multiSelections"],
            filters: [
              { name: "XLSX, CSV, PDF", extensions: ["xlsx", "xlsm", "csv", "tsv", "txt", "pdf"] },
            ],
          };
          const result = mainWindow
            ? await dialog.showOpenDialog(mainWindow, options)
            : await dialog.showOpenDialog(options);
          return result.canceled ? [] : result.filePaths;
        },
        openFile: async (path) => {
          if (!OPENS_AS_DOCUMENT.test(path)) return shell.showItemInFolder(path);
          const error = await shell.openPath(path);
          if (error) throw new Error(error);
        },
        sharedRoot: (workspaceId) => store.placeIn(workspaceId).shared,
        runs: (workspaceId, since) => {
          const bots = service.listBots().filter((bot) => bot.workspaceId === workspaceId);
          const checked = checkedTurns(since);
          return {
            runs: intelligence.valueRuns(workspaceId, Date.parse(since), (id) => checked.has(id)),
            bots: bots.map(({ id, name }) => ({ id, name })),
          };
        },
        pickPaper: async () => {
          const options: OpenDialogOptions = { properties: ["openFile"] };
          const result = mainWindow
            ? await dialog.showOpenDialog(mainWindow, options)
            : await dialog.showOpenDialog(options);
          return result.canceled ? null : (result.filePaths[0] ?? null);
        },
        pdf: pdfOf,
        cards: async (workspaceId) => {
          const bots = store.list();
          return {
            chances: features.isEnabled("sales-chances"),
            warnings: features.isEnabled("business-warnings"),
            // A target of a coworker in another workspace stays there.
            targets: (await business.listTargets()).filter(
              (target) =>
                !target.botId ||
                bots.find((bot) => bot.id === target.botId)?.workspaceId === workspaceId,
            ),
          };
        },
      });
      handleTrusted(IPC_CHANNELS.businessRecords, (input: unknown) => {
        if (!isObject(input) || !Object.hasOwn(records, String(input.call))) {
          throw new Error("Invalid request.");
        }
        return records[input.call as BusinessCall](input);
      });
      const region = () =>
        regionOf(Intl.DateTimeFormat().resolvedOptions().locale, app.getLocaleCountryCode());
      desk.add(
        businessDesk({
          enabled: businessOn,
          known: (workspaceId) =>
            existsSync(join(app.getPath("userData"), "business", `${workspaceId}.sqlite`)),
          leaks: (workspaceId) => knowledge.business("leaks", workspaceId, localDay(new Date())),
          look: (workspaceId, file) => knowledge.business("look", workspaceId, file, region()),
          take: (workspaceId, file, choices) =>
            knowledge.business("take", workspaceId, file, choices, region()),
          folder: (botId) =>
            service.listBots().find((bot) => bot.id === botId)?.workspacePath ??
            store.placeIn().shared,
          mayRead: async (botId, path) => {
            const own = service.listBots().find((bot) => bot.id === botId)?.workspacePath;
            try {
              // A slow or missing drive must not hold the window (R7).
              const real = await realpath(path);
              const seen = await withKnownPlaces(
                () => store.crossing(botId, [real]) !== null,
                store.sharedRoot,
              );
              if (!seen || seen.value) return false;
              const roots = [own, ...store.sharedRootsOf(botId), store.sharedRoot];
              const found = roots.map((root) => (root ? realpath(root).catch(() => null) : null));
              return (await Promise.all(found)).some((root) => {
                if (!root) return false;
                const inside = relative(root, real);
                return inside !== "" && !inside.startsWith("..") && !isAbsolute(inside);
              });
            } catch {
              return false;
            }
          },
        }),
      );
      const startProofs = (proofs: ProofStore) => {
        checkedTurns = (since) => proofs.checkedSince(since);
        const leftOpen = proofs.closeLeftOpen();
        service.attachProofs(proofs, () => features.isEnabled("proof-of-work"));
        app.on("will-quit", () => proofs.close());
        handleTrusted(IPC_CHANNELS.proofList, () => proofs.summaries());
        handleTrusted(IPC_CHANNELS.orchestratorYourYear, (input: unknown) => {
          if (!isObject(input) || !Number.isInteger(input.year)) throw new Error("Invalid year.");
          const own = service.listBots().filter((bot) => bot.workspaceId === input.workspaceId);
          return yourYear(
            runEvents?.of(new Set(own.map((bot) => bot.id))) ?? [],
            Number(input.year),
            (at) => localDay(new Date(at)),
          );
        });
        handleTrusted(IPC_CHANNELS.orchestratorSaveYourYear, async (input: unknown) => {
          if (!isObject(input)) throw new Error("Invalid picture.");
          const data = /^data:image\/png;base64,([\w+/=]+)$/.exec(String(input.picture))?.[1];
          if (!data || data.length > 8_000_000) throw new Error("Invalid picture.");
          const name = requireString(input.name, "name").replace(/[\\/:*?"<>|]+/g, " ");
          const options: SaveDialogOptions = {
            defaultPath: `${name.slice(0, 80)}.png`,
            filters: [{ name: "PNG", extensions: ["png"] }],
          };
          const result = mainWindow
            ? await dialog.showSaveDialog(mainWindow, options)
            : await dialog.showSaveDialog(options);
          if (result.canceled || !result.filePath) return false;
          await writeFile(result.filePath, Buffer.from(data, "base64"));
          return true;
        });
        handleTrusted(IPC_CHANNELS.orchestratorPerformanceReport, (input: unknown) => {
          if (!isObject(input)) throw new Error("Invalid request.");
          const [from, to] = [requireString(input.from, "from"), requireString(input.to, "to")];
          const day = /^\d{4}-\d{2}-\d{2}$/;
          if (!day.test(from) || !day.test(to) || from > to) throw new Error("Invalid period.");
          const long = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
          const own = service.listBots().filter((bot) => bot.workspaceId === input.workspaceId);
          const thumbs = Object.entries(intelligenceService?.ratings() ?? {}).map(
            ([key, thumb]) => [key.slice(key.indexOf(":") + 1), thumb] as const,
          );
          return performanceReport(
            runEvents?.of(new Set(own.map((bot) => bot.id))) ?? [],
            {
              endings: new Map(proofs.summaries(5_000).map((one) => [one.key, one.ending])),
              ratings: new Map(thumbs),
            },
            { from, to, beforeFrom: addDays(from, -long) },
            (at) => localDay(new Date(at)),
          );
        });
        handleTrusted(IPC_CHANNELS.proofRecovery, () => service.recovery());
        handleTrusted(IPC_CHANNELS.proofGet, (key: unknown) =>
          proofs.get(requireString(key, "key")),
        );
        handleTrusted(IPC_CHANNELS.proofOpen, async (input: unknown) => {
          if (!isObject(input)) throw new Error("Invalid request.");
          const path = requireString(input.path, "path");
          // Only a file this proof names, and nothing that would run when opened.
          if (!proofs.get(requireString(input.key, "key"))?.files.includes(path)) {
            throw new Error("Not a file of this proof.");
          }
          if (!OPENS_AS_DOCUMENT.test(path)) {
            shell.showItemInFolder(path);
            return;
          }
          const error = await shell.openPath(path);
          if (error) throw new Error(error);
        });
        lookForMails = async () => {
          for (const action of leftOpen.splice(0)) {
            const settings =
              action.name === "mail_send" ? phoneChannels?.email?.settingsFor(action.botId) : null;
            if (!settings) continue;
            const went = await imapMailbox(settings)
              .wasSent(mailId(action.id, settings.address))
              .catch(() => false);
            if (went) proofs.end(action.id, "done");
          }
        };
      };
      void openLater(
        () => new ProofStore(join(app.getPath("userData"), "proofs.sqlite")),
        startProofs,
        (error, again) => {
          const what = `Proofs of finished work unavailable${again ? ", trying again" : ""}`;
          appLog.write("error", what, databaseError(error));
        },
      )
        .then((late) => {
          if (late) void lookForMails?.();
        })
        .catch((error) => appLog.write("error", "Proofs of finished work", String(error)));
      const rulesReady = rules
        .initialize()
        .catch((error) => appLog.write("error", "automatic rules unreadable", String(error)));
      app.on("will-quit", () => rules.dispose());
      handleTrusted(IPC_CHANNELS.rulesList, async (workspaceId: unknown) => {
        await rulesReady;
        return rules.list(typeof workspaceId === "string" ? workspaceId : undefined);
      });
      handleTrusted(IPC_CHANNELS.rulesSave, async (rule: unknown) => {
        await rulesReady;
        return rules.save(rule);
      });
      handleTrusted(IPC_CHANNELS.rulesAnswerStop, async (input: unknown) => {
        if (!isObject(input) || (input.answer !== "once" && input.answer !== "off")) {
          throw new Error("Invalid request.");
        }
        await rulesReady;
        await rules.answerStop(
          requireString(input.id, "id"),
          requireString(input.botId, "botId"),
          input.answer,
        );
      });
      handleTrusted(IPC_CHANNELS.rulesDelete, (id: unknown) =>
        rules.remove(requireString(id, "id")),
      );
      const ownSkills = new CustomSkills(store.sharedRoot);
      registerPackIpc(
        {
          sharedRoot: (workspaceId) => store.placeIn(workspaceId).shared,
          listBots: () => service.listBots(),
          createBot: (workspaceId, about) => service.createBot(workspaceId, undefined, about),
          updateBot: (input) => service.updateBot(input),
          deleteBot: (botId) => service.deleteBot(botId),
          routines: () => routines.state().routines,
          saveRoutine: (input) => routines.save(input),
          rules: (workspaceId) => rules.list(workspaceId),
          saveRule: (rule) => rules.save(rule),
          ownSkills: async () => {
            const pasted = (await ownSkills.list()).filter((skill) =>
              /^(pasted$|file: )/.test(skill.source),
            );
            return Promise.all(
              pasted.map(async (skill) => ({
                name: skill.name,
                text: await readFile(join(store.sharedRoot, skill.sharedPath), "utf8"),
              })),
            );
          },
          addSkill: (text) => ownSkills.addFromText(text),
          ways: (workspaceId) => intelligence.playbooks(workspaceId),
          addWays: (workspaceId, ways) => intelligence.addPlaybooks(workspaceId, ways),
          appsOf: async (bot) => {
            const items = overviewDeps ? await resourceOverview(overviewDeps) : [];
            return items
              .filter(
                (item) =>
                  item.available &&
                  item.kind !== "skill" &&
                  accessAllows(item.access, {
                    botId: bot.id,
                    workspaceId: bot.workspaceId,
                    provider: providerForModel(bot.model),
                    isCeo: false,
                  }),
              )
              .map((item) => item.name);
          },
        },
        () => mainWindow,
        () => {
          const path = waitingPack;
          waitingPack = null;
          return path;
        },
      );
      service.attachLessons(
        (input) => intelligence.lessonsFor(input),
        (botId) => intelligence.trackRecord(botId),
        (input) => intelligence.playbookFor(input),
        (about) => intelligence.aiRecord(about),
      );
      registerIntelligenceIpc(intelligence);
      handleTrusted(IPC_CHANNELS.intelligenceKeepSchedule, async (scheduleId: unknown) => {
        const run = reroutedSchedules.get(requireString(scheduleId, "scheduleId"));
        if (!run) return;
        reroutedSchedules.delete(String(scheduleId));
        intelligence.keepScheduled(run);
        // Not started yet: its own coworker does this run too. Already running: from next time.
        const waiting = service
          .listQueue(run.workerId)
          .deliveries.some((item) => item.id === run.deliveryId && item.status === "queued");
        if (!waiting || !run.deliveryId) return;
        await service.withdrawDelivery(run.workerId, run.deliveryId);
        await service.sendMessage({ botId: run.botId, text: run.text, origin: "schedule" });
      });
      const orchestrator = new AdaptiveOrchestrator(
        orchestratorStore,
        {
          port: {
            sendMessage: (input) => service.sendMessage(input),
            listQueue: (botId) => service.listQueue(botId),
            readConversation: (botId) => service.readConversation(botId),
            on: (event, listener) => service.on(event, listener),
            off: (event, listener) => service.off(event, listener),
            listBots: () => service.listBots(),
            listApprovals: () => service.listApprovals(),
            withdrawDelivery: (botId, deliveryId) => service.withdrawDelivery(botId, deliveryId),
          },
          checkpoints: () =>
            features.isEnabled("team-run-sqlite-checkpoints") ? "sqlite" : "json",
          review: (result) =>
            features.isEnabled("cross-model-review") ||
            (needsSecondLook(result, engineSettings.get().secondLookAbove) && "any-coworker"),
          stepBudget: () => (features.isEnabled("budget-stop") ? budgets.teamRunSteps() : null),
          route: (input) => intelligence.routeTeamTask(input),
          intelligence: {
            active: () => intelligence.mode() === "adaptive",
            reassign: (input) => intelligence.reassign(input),
            noteStoppedRetry: (input) => intelligence.noteStoppedRetry(input),
            signature: (text) => errorSignature(text),
          },
          aiPlanning: () => features.isEnabled("team-run-ai-planning"),
          teamMember: (request) =>
            ensureTeamMember(
              {
                listBots: () => service.listBots(),
                createBot: (workspaceId) => service.createBot(workspaceId),
                updateBot: (input) => service.updateBot(input),
              },
              request,
            ),
          makeCoworker: async ({ name, role, about, workspaceId, model, reasoningEffort }) => {
            const { suggestFor } = await import("../backend/suggest/matcher");
            const ready = suggestFor(`${role}. ${name}`, { mutedKinds: new Set(["app"]) });
            const template = ready?.kind === "coworker" ? findAgentTemplate(ready.id) : undefined;
            const bot = await service.createBot(workspaceId ?? undefined, name, `${role} ${about}`);
            return service.updateBot({
              botId: bot.id,
              name,
              role,
              // A ready coworker's way of working, with what this goal needs of it.
              description: template ? `${agentBrief(template)}\n\n${about}` : about,
              ...(model ? { model } : {}),
              ...(reasoningEffort ? { reasoningEffort } : {}),
            });
          },
          removeCoworker: async (botId) => {
            if (service.listBots().some((bot) => bot.id === botId)) await service.deleteBot(botId);
          },
          usedByOwner: (botId) =>
            service
              .listQueue(botId)
              .deliveries.some(
                (item) => item.sender.kind === "user" && (item.origin ?? "owner") === "owner",
              ),
          planner: (workspaceId) => {
            const workspaces = service.listWorkspaces().workspaces;
            const workspace =
              workspaces.find((candidate) => candidate.id === workspaceId) ?? workspaces[0];
            return workspace?.ceoBotId ?? null;
          },
        },
        {
          // The owner's check command runs only where the permission rules allow it.
          verifier: new VerificationRepairEngine(({ botId, command, cwd }) =>
            permissions.authorize(
              {
                botId,
                provider: "sahkarmi",
                category: classifyCommand(command),
                action: `Run the team run's check command: ${command}`,
                paths: [cwd],
                reason: "The owner set this check for the team run.",
              },
              [cwd],
            ),
          ),
        },
      );
      orchestrator.onEvent((event) => forwardAgentEvent(event));
      orchestrator.onEvent((event) => intelligence.handleEvent(event));
      // The Board: a view over the queues, team runs and approvals, plus its own small notes.
      const boardStore = new BoardStore(app.getPath("userData"));
      await boardStore.initialize().catch((error) => {
        appLog.write("error", "board notes unreadable; starting with none", String(error));
      });
      const board = new BoardService(boardStore, service, {
        runs: () => orchestrator.getRuns(),
        onChanged: (state) => forwardAgentEvent({ type: "board-changed", state }),
        onReviewed: () =>
          usageEvents?.record("feature_used", { feature: "board", action: "reviewed" }),
        log: (message, detail) => appLog.write("warn", message, detail),
        onCardDone: (task) => notifyBoardTaskDone(task),
        secondLookAbove: () => engineSettings.get().secondLookAbove,
      });
      registerBoardHandlers(board);
      const agentInitialization = new AgentInitializationGate(async () => {
        await service.initialize();
        // A new install starts on Least asking (A11 G2, A14); existing setups keep theirs.
        if (permissions.isFresh) {
          await engineSettings.fitNewInstall().catch(() => undefined);
          await permissions.setAskStyle("least").catch(() => undefined);
        }
        // Old undo copies go (7 days, 1 GB), off the start path.
        void service.pruneUndo().catch(() => undefined);
      });
      registerIpcHandlers(
        service,
        mailboxStore,
        browserHost,
        updateService,
        setupFile,
        () => agentInitialization.start(),
        schedules,
        sharedFiles,
        permissions,
        usage,
        features,
        business,
        routines,
        aiRuntimeService,
        orchestrator,
        store,
        composioClient,
        apis,
      );
      const telegram = new TelegramBridge({
        userDataPath: app.getPath("userData"),
        codec: secretCodec ?? undefined,
        // Photos, files and voice notes from Telegram, saved where coworkers' downloads go.
        inboxFolder: (botId) => join(store.placeOf(botId).downloads, "Telegram"),
        agent: {
          listBots: () => service.listBots(),
          sendMessage: async (input) => {
            const receipt = await service.sendMessage({ ...input, via: "phone" });
            noteUsage("message_sent", {
              count: 1,
              image: 0,
              document: 0,
              spreadsheet: 0,
              other: 0,
              start: "phone",
            });
            return receipt;
          },
          readConversation: (botId) => service.readConversation(botId),
          // /routines and /run from the phone: the same list and the same "Run now" as the app.
          listRoutines: () =>
            routines.state().routines.map((routine) => ({
              id: routine.id,
              name: routine.name,
              enabled: routine.enabled,
            })),
          runRoutine: (id) => routines.runNow(id),
          // /flow from the phone: a workflow whose start is "From my phone".
          runWorkflow: (name, input) => {
            if (!workflowEngine) return Promise.reject(new Error("Workflows are not ready yet."));
            return workflowEngine.startFromPhone(name, input);
          },
          // /stop from the phone: the same as the Stop button in the app.
          stopCoworker: async (botId) => {
            const turnId = (await service.readConversation(botId)).activeTurnId;
            if (!turnId) return false;
            await service.interrupt(botId, turnId);
            return true;
          },
          subscribe: (listener) => {
            service.on("event", listener);
            return () => service.off("event", listener);
          },
          // Remote approvals reuse the desktop path exactly: same store, same policy, same
          // audit trail. Telegram only ever decides requests the policy already raised.
          listApprovals: () => service.listApprovals(),
          decideApproval: (input) => countPhoneApproval(service.decideApproval(input), input),
          permissionPolicy: () => service.permissionPolicy(),
          sweepExpiredApprovals: () => service.sweepExpiredApprovals(),
          recordApprovalDelivery: (approvalId, error) =>
            service.recordApprovalDelivery(approvalId, error),
          ceos: () => {
            const bots = service.listBots();
            return store
              .workspaces()
              .workspaces.flatMap((space) => bots.filter((bot) => bot.id === space.ceoBotId));
          },
          workspaceName: (workspaceId) =>
            store.workspaces().workspaces.find((space) => space.id === workspaceId)?.name ?? null,
          // The same calls as the secure card in the app: the value goes into the page only.
          listSecureInputs: () => service.listSecureInputs(),
          submitSecureInput: (id, value) => service.submitSecureInput(id, value),
          dismissSecureInput: (id) => service.dismissSecureInput(id),
          takeOverSecureInput: (id) => service.takeOverSecureInput(id),
        },
        log: (level, message, detail) => appLog.write(level, message, detail),
        // Secure configuration. Nothing is written to source control and the token is never
        // logged; it goes only to api.telegram.org.
        envToken: process.env.TELEGRAM_BOT_TOKEN ?? null,
        envOwnerUserId: Number.parseInt(process.env.OWNER_TELEGRAM_ID ?? "", 10) || null,
        approvalsEnabled: process.env.SAHKARMI_TELEGRAM_APPROVALS !== "off",
      });
      telegramBridge = telegram;
      registerTelegramIpc(telegram);
      phoneChannels = setUpPhoneChannels({
        userDataPath: app.getPath("userData"),
        telegram,
        service,
        codec: secretCodec,
        ceos: () => {
          const bots = service.listBots();
          return store
            .workspaces()
            .workspaces.flatMap((space) => bots.filter((bot) => bot.id === space.ceoBotId));
        },
        log: (level, message, detail) => appLog.write(level, message, detail),
      });
      powerMonitor.on("resume", () => phoneChannels?.email?.wake());
      // "When an email arrives" workflows hear about each new mail (never the owner's commands).
      phoneChannels.email?.setMailListener(
        (mail) =>
          workflowEngine?.mailArrived({
            from: mail.from ?? "",
            subject: mail.subject,
            text: mail.text,
            messageId: mail.messageId,
            references: mail.references,
          }),
        (mail) => workflowEngine?.waitsForMail(mail) ?? false,
      );
      void lookForMails?.();
      // C5: coworkers the owner let in may read, sort and draft in that mailbox.
      desk.add(
        mailDesk({
          mailbox: (botId) => {
            const settings = phoneChannels?.email?.settingsFor(botId);
            return settings ? imapMailbox(settings) : null;
          },
          send: async (mail, botId) => {
            const email = phoneChannels?.email;
            if (!email) throw new Error("Email is not connected.");
            await service.sendNoted(botId, mail, async (id) => {
              try {
                await email.sendTo({ ...mail, id });
              } catch (error) {
                // The line broke after the server took it, perhaps: the Sent folder knows.
                const settings = email.settingsFor(botId);
                const went = settings
                  ? await imapMailbox(settings)
                      .wasSent(mailId(id, settings.address))
                      .catch(() => false)
                  : false;
                if (!went) throw error;
              }
            });
          },
          sender: (botId) => phoneChannels?.email?.settingsFor(botId)?.address ?? null,
          askToSend: ({ botId }, mails) => service.askToSend({ botId, ...sendCard(mails) }),
          tell: (botId, text) => service.sendMessage({ botId, text, origin: "system" }),
          log: (message) => appLog.write("warn", message),
        }),
      );
      // Devices (Windows): read-only list, a quick check now and then, and a notice on a new problem.
      const devices = new DeviceService(
        app.getPath("userData"),
        process.platform === "win32" ? windowsDeviceReader() : null,
      );
      await devices.initialize().catch((error) => {
        appLog.write("warn", "device history unreadable; starting empty", String(error));
      });
      deviceService = devices;
      devicesOn = () => features.isEnabled("devices");
      devices.onProblem((events) => {
        if (!devicesOn()) return;
        const names = events.map((event) => event.name).join(", ");
        const body = `Not working now: ${names}. Open Settings → Devices to see what to do.`;
        if (canNotify()) {
          const notice = new Notification({ title: "Sahkarmi: device problem", body });
          notice.on("click", () => openMainWindow());
          notice.show();
        }
        void phoneChannels?.channels.sendToOwner(`⚠️ ${body}`).catch(() => undefined);
      });
      service.setDeviceReader(() =>
        devicesOn() && devices.supported
          ? async (includeAll) => devicesForCoworker(await devices.refresh(), includeAll)
          : null,
      );
      devices.startWatching(3 * 60_000, 20 * 60_000, devicesOn);
      const host = new HostServer({
        userDataPath: app.getPath("userData"),
        agent: {
          listBots: () => service.listBots(),
          readConversation: (botId) => service.readConversation(botId),
          sendMessage: (input) => service.sendMessage({ ...input, via: "phone" }),
          // The same store, policy and audit trail as the desktop card and Telegram.
          listApprovals: () => service.listApprovals(),
          decideApproval: (input) => countPhoneApproval(service.decideApproval(input), input),
          routines: async () => routines.state(),
          runRoutine: (routineId) => routines.runNow(routineId),
          waitingOnPc: () =>
            service
              .listSecureInputs()
              .map((request) => ({ botId: request.botId, title: request.label })),
        },
        makeQr: (text) =>
          QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
        tailscale: {
          status: (port) => tailscaleStatus(port),
          share: (port) => shareWithTailscale(port),
          unshare: (port) => unshareTailscale(port),
        },
        // The Store copy is started by Windows' own startup list, which the owner manages there.
        // The switch means "start hidden in the tray", and only Windows has that tray; on a Mac
        // the owner uses System Settings > General > Login Items.
        setStartWithWindows:
          process.windowsStore ||
          process.platform !== "win32" ||
          !isOwnersCopy(process, app.getName())
            ? null
            : (enabled) =>
                app.setLoginItemSettings({
                  openAtLogin: enabled,
                  path: process.execPath,
                  args: enabled ? ["--background"] : [],
                }),
        log: (level, message, detail) => appLog.write(level, message, detail),
      });
      hostServer = host;
      registerHostIpc(host);
      void host
        .load()
        .then(() => backgroundTray?.refresh())
        .catch((error) => appLog.write("error", "Sahkarmi Host did not start", error));
      configureApplicationMenu(service, updateService);
      const blocker = await installBlock;
      if (blocker) {
        const cleaned = features.isEnabled("leftover-cleanup") ? closeLeftovers() : null;
        await waitForRunningInstaller(blocker, cleaned);
        return;
      }
      timings.mark("services");
      traceStart("services ready");
      servicesReady = true;
      await pageLoaded;
      if (!mainWindow.isDestroyed()) mainWindow.webContents.send(IPC_CHANNELS.appReady);
      timings.mark("page loaded");
      traceStart("app ready to use");
      mainProcessStarted = true;
      showCorruptFileNotices();
      void pruneCrashDumps(app.getPath("crashDumps"))
        .then((deleted) => {
          if (deleted) appLog.write("info", "removed old crash dumps", { deleted });
        })
        .catch(() => undefined);
      // Runs after the first successful start, including a retry from the window after a failed
      // first try; before, a failed first try left these off until the app restarted.
      agentInitialization.onReady(() => {
        if (!timingsLogged) {
          timingsLogged = true;
          timings.mark("AI engines ready");
          const summary = timings.summary();
          appLog.write(summary.slow ? "warn" : "info", "startup timings", summary);
        }
        schedules.start(async (task) => {
          const text = `[Scheduled task] ${task.text}${lateLine(task.lastNote, new Date())}`;
          // Failed again and again, and someone else is clearly better at it (C0c point 4).
          const other = intelligence.rerouteScheduled({ botId: task.botId, text });
          const workerId = other?.toBotId ?? task.botId;
          const receipt = await service.sendMessage({ botId: workerId, text, origin: "schedule" });
          // "Send the result to my phone": wait for the reply without holding up other tasks.
          const delivery = receipt.deliveries.find((entry) => entry.recipientBotId === workerId);
          if (other) {
            reroutedSchedules.set(task.id, {
              botId: task.botId,
              text,
              workerId,
              deliveryId: delivery?.id,
            });
            service.noteReroute(task.botId, {
              scheduleId: task.id,
              from: other.fromName,
              to: other.toName,
              times: other.times,
            });
          }
          if (task.sendResultToPhone && delivery) {
            const name = service.listBots().find((bot) => bot.id === workerId)?.name ?? "";
            const sent = { ...task, botId: workerId, botName: name };
            void sendScheduleResultToPhone(service, sent, delivery.id, {
              phoneReady: () => telegram.status().paired,
              send: (text) => telegram.sendToOwner(text),
            }).catch((error) => appLog.write("warn", "schedule result to phone", String(error)));
          }
        }, turnErrorReason);
        routines.start(
          createRoutineExecutor(service, undefined, {
            // Routine results reach every phone channel the owner connected (Telegram, email).
            sendTelegram: async (text) => {
              const delivered = (await phoneChannels?.channels.sendToOwner(text)) ?? [];
              // Nothing connected: Telegram's own reason reaches the routine, as before.
              if (delivered.length === 0) await telegram.sendToOwner(text);
            },
          }),
        );
        // Board cards follow their coworker's queue from here on (events only, no timer loop).
        board.start();
        workflowNoteToTelegram = (text) => telegram.sendToOwner(text);
        workflowPhonePaired = () => telegram.status().paired;
        workflowEngine?.start();
        // Coworkers made for a goal that ended days ago and that nobody asked to keep.
        void orchestrator
          .tidyMade()
          .catch((error) => appLog.write("warn", "Made coworkers were not tidied", String(error)));
        // A team run paused on an approval before the restart listens for the decision again.
        void orchestrator
          .restoreWaitingRuns()
          .catch((error) => appLog.write("error", "Team runs did not resume", error));
        void telegram
          .initialize()
          .catch((error) => appLog.write("error", "Telegram bridge did not start", error));
        void phoneChannels?.email
          ?.initialize()
          .catch((error) => appLog.write("error", "Email channel did not start", error));
      });
      // The AI engines start in the background; the window is already usable.
      void agentInitialization.start().catch((error: unknown) => {
        console.error("Unable to initialize the local agent backend:", error);
        appLog.write("error", "Unable to initialize the local agent backend", error);
      });
      app.on("activate", () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          return;
        }
        mainWindow = createWindow();
        void loadRenderer(mainWindow);
      });
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Sahkarmi failed to start:", error);
      appLog.write("error", "Sahkarmi failed to start", error);
      dialog.showErrorBox(
        "Sahkarmi couldn’t start",
        `${message}\n\nYour local data was not reset or overwritten. See the troubleshooting guide for recovery steps.`,
      );
      app.quit();
    });
}

function desktopPlatform(): DesktopPlatform {
  const platform = process.platform;
  if (platform === "darwin" || platform === "win32" || platform === "linux") return platform;
  throw new Error(`Unsupported desktop platform: ${platform}`);
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", (event) => {
  isQuitting = true;
  backgroundTray?.destroy();
  backgroundTray = null;
  if (shutdownStarted) return;
  // Hold the quit until coworkers and services have stopped; the backstop never lets it hang.
  event.preventDefault();
  const backstop = setTimeout(() => app.exit(0), QUIT_BACKSTOP_MS);
  backstop.unref?.();
  const quitAgain = () => app.quit();
  void prepareForShutdown().then(quitAgain, quitAgain);
});

const QUIT_BACKSTOP_MS = 8_000;

/** Runs `work`, turning a thrown error or a rejection into a settled promise. */
function settleQuietly(work: () => unknown): Promise<unknown> {
  try {
    return Promise.resolve(work()).catch(() => undefined);
  } catch {
    return Promise.resolve(undefined);
  }
}

/** Stops everything before quitting or installing an update. Only the first call does work. */
async function prepareForShutdown(): Promise<void> {
  if (shutdownStarted) return;
  shutdownStarted = true;
  isQuitting = true;
  await settleQuietly(() => updateService?.installOnQuit());
  updateService?.stop();
  providerSetup?.stop();
  scheduleStore?.stop();
  routineStore?.stop();
  workflowEngine?.stop();
  void settleQuietly(() => routineWebhooks?.stop());
  knowledgeService?.close();
  deviceService?.stopWatching();
  const closing = [
    () => browserHost?.destroy(),
    () => telegramBridge?.stop(),
    () => phoneChannels?.email?.stop(),
    () => hostServer?.close(),
    () => agentService?.stop(),
    () => usageService?.flush(),
    () => intelligenceService?.dispose(),
    () => voiceService?.dispose(),
    () => desktopHost?.dispose(),
  ].map(settleQuietly);
  await Promise.race([
    Promise.all(closing),
    new Promise<void>((done) => setTimeout(done, 2_500).unref?.()),
  ]);
  // Whatever did not stop in time, or was still starting, ends here: nothing stays behind.
  endEngines();
}

function parseSaveTarget(value: unknown): SaveBusinessTargetInput {
  if (!isObject(value)) throw new Error("Invalid target.");
  const number = (field: unknown) =>
    field === null || field === undefined || field === "" ? null : Number(field);
  const targetValue = number(value.targetValue);
  if (targetValue === null) throw new Error("The target value is required.");
  const text = (field: unknown) => (typeof field === "string" ? field : "");
  return {
    id: typeof value.id === "string" && value.id ? value.id : undefined,
    title: requireString(value.title, "title"),
    metric: text(value.metric),
    unit: text(value.unit),
    targetValue,
    currentValue: number(value.currentValue),
    period: text(value.period) as TargetPeriod,
    dueDate: typeof value.dueDate === "string" && value.dueDate ? value.dueDate : null,
    botId: typeof value.botId === "string" && value.botId ? value.botId : null,
    notes: text(value.notes),
  };
}

function parseStorageClean(value: unknown): StorageCleanInput {
  if (!isObject(value) || typeof value.category !== "string") {
    throw new Error("Invalid storage clean request.");
  }
  if (value.category === "attachments") {
    const days = typeof value.olderThanDays === "number" ? value.olderThanDays : Number.NaN;
    if (!Number.isFinite(days) || days < 1) throw new Error("Choose at least 1 day.");
    return { category: "attachments", olderThanDays: Math.floor(days) };
  }
  if (["browser", "runtimes", "accounts", "logs"].includes(value.category)) {
    return { category: value.category as "browser" | "runtimes" | "accounts" | "logs" };
  }
  throw new Error("This kind of data cannot be cleaned here.");
}

function readConversationOptions(value: unknown): ReadConversationOptions | undefined {
  if (!isObject(value) || typeof value.limit !== "number" || !Number.isFinite(value.limit)) {
    return undefined;
  }
  return { limit: Math.max(1, Math.min(100_000, Math.floor(value.limit))) };
}

const MCP_PROBLEM_WORDS: Record<McpProblem["kind"], string> = {
  placeholder: "Needs a value filled in ({subject}) in Settings > MCP Servers.",
  "missing-command": "The program {subject} is not installed on this PC.",
  "store-stub": "{subject} is only a Microsoft Store shortcut; install the real program.",
  "missing-folder": "The folder {subject} does not exist.",
  "missing-file": "The file {subject} does not exist.",
  "missing-env": "Needs the setting {subject} in Settings > MCP Servers.",
};

/** Set once the stores behind Settings > Assignments are open. */
let overviewDeps: Parameters<typeof resourceOverview>[0] | null = null;

/** Settings > Assignments: one list of every resource, and who may use it. */
function registerAssignmentsIpc(deps: {
  assignments: ResourceAssignmentStore;
  apis: ApiIntegrationService;
  composio: ComposioClient;
  mcp: McpServerStore;
  sharedRoot: string;
  learned: () => LearnedPlaces;
  onApiAccessChanged: () => void;
}): void {
  overviewDeps = deps;
  handleTrusted(IPC_CHANNELS.assignmentsOverview, () => resourceOverview(deps));
  handleTrusted(IPC_CHANNELS.assignmentsSet, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid assignment.");
    const kind = input.kind;
    if (kind !== "api" && kind !== "app" && kind !== "skill" && kind !== "mcp") {
      throw new Error("Unknown resource kind.");
    }
    const id = requireString(input.id, "id");
    const access = input.access === null ? null : normaliseAccess(input.access);
    if (kind === "api") {
      // Web APIs keep their access in their own store (default: nobody until the owner picks).
      await deps.apis.setAccess(
        id,
        access ?? { everyone: true, ceo: false, botIds: [], workspaceIds: [], providers: [] },
      );
      deps.onApiAccessChanged();
      return;
    }
    if (kind === "mcp") {
      // The older per-server coworker list is folded into the new assignment.
      await deps.mcp.setCoworkers(id, null);
    }
    await deps.assignments.set(kind, id, access);
  });
}

async function resourceOverview(deps: {
  assignments: ResourceAssignmentStore;
  apis: ApiIntegrationService;
  composio: ComposioClient;
  mcp: McpServerStore;
  sharedRoot: string;
  learned: () => LearnedPlaces;
}): Promise<ResourceOverviewItem[]> {
  const items: ResourceOverviewItem[] = [];
  const unusable = (access: ResourceAccess) =>
    accessIsEmpty(access) ? "Connected, but given to nobody yet." : null;
  const assigned = (kind: ResourceKind, id: string) =>
    deps.assignments.get(kind, id) ?? { ...EVERYONE_ACCESS };

  for (const api of await deps.apis.list().catch(() => [])) {
    const access = normaliseAccess(api.access);
    const active = api.status === "active";
    items.push({
      kind: "api",
      id: api.id,
      name: api.name,
      connected: active,
      access,
      available: active && !accessIsEmpty(access),
      note: active
        ? unusable(access)
        : api.status === "disabled"
          ? "Turned off."
          : "Not active yet: test it and turn it on in Marketplace > APIs.",
    });
  }

  const status = await deps.composio.getStatus().catch(() => null);
  if (status?.configured) {
    const apps = await deps.composio.listApps(false).catch(() => []);
    for (const app of apps.filter((candidate) => candidate.isConnected)) {
      const access = assigned("app", app.id.toLowerCase());
      items.push({
        kind: "app",
        id: app.id.toLowerCase(),
        name: app.name,
        connected: true,
        access,
        available: !accessIsEmpty(access),
        note:
          unusable(access) ??
          (status.connectionsError
            ? "Composio could not be reached just now; this is the last known state."
            : null),
      });
    }
  }

  const library = new SkillLibrary(deps.sharedRoot);
  const installed = new Set(await library.installed().catch(() => [] as string[]));
  for (const skill of MARKETPLACE_SKILLS.filter((candidate) => installed.has(candidate.id))) {
    const access = assigned("skill", `market:${skill.id}`);
    items.push({
      kind: "skill",
      id: `market:${skill.id}`,
      name: skill.name,
      connected: true,
      access,
      available: !accessIsEmpty(access),
      note: unusable(access),
    });
  }
  for (const skill of await new CustomSkills(deps.sharedRoot).list().catch(() => [])) {
    const access = assigned("skill", `custom:${skill.id}`);
    items.push({
      kind: "skill",
      id: `custom:${skill.id}`,
      name: skill.name,
      connected: true,
      access,
      available: !accessIsEmpty(access),
      note:
        unusable(access) ?? (skill.reviewNeeded ? "Not reviewed yet: shown as untrusted." : null),
    });
  }
  for (const skill of await new LearnedSkills(deps.learned).list().catch(() => [])) {
    const access = assigned("skill", `learned:${skill.id}`);
    items.push({
      kind: "skill",
      id: `learned:${skill.id}`,
      name: skill.name,
      connected: true,
      access,
      available: !accessIsEmpty(access),
      note: unusable(access),
    });
  }

  for (const server of deps.mcp.list()) {
    const legacy = Array.isArray(server.coworkerIds)
      ? { ...EVERYONE_ACCESS, everyone: false, botIds: server.coworkerIds }
      : null;
    const access = deps.assignments.get("mcp", server.id) ?? legacy ?? { ...EVERYONE_ACCESS };
    const blocking = server.problems[0];
    const available = server.enabled && !blocking && !accessIsEmpty(access);
    items.push({
      kind: "mcp",
      id: server.id,
      name: server.name,
      connected: server.enabled,
      access,
      available,
      note: !server.enabled
        ? "Turned off."
        : blocking
          ? MCP_PROBLEM_WORDS[blocking.kind].replace("{subject}", blocking.subject)
          : unusable(access),
    });
  }
  return items;
}

/** The owner's memory limit and warning share, as the memory monitor reads them. */
/**
 * The anonymous daily user number (backend/usage-ping.ts): one note a day, a minute after start
 * and then checked every hour for copies left open past midnight. Only the real packaged app
 * counts; development runs and test builds under another name never send anything.
 */
/** App health counts (backend/usage-signals.ts); null until ready and in copies that never count. */
let usageSignals: UsageSignals | null = null;
/** Two process-time marks kept until app health sharing is ready. */
const startupMeasurement = new StartupMeasurement();

/** Anonymous usage events (backend/usage-events.ts); null until ready and in copies that never count. */
let usageEvents: UsageEvents | null = null;
let usageDepth: UsageDepth | null = null;
/** Usage counts added up on this computer (backend/usage-tally.ts); null until ready. */
let usageTally: UsageTally | null = null;
let siteNotes: SiteNotesService | null = null;
/** The Performance record, for counts the usage picture and the website's questions need. */
let usageRunEvents: RunEventStore | null = null;
/** How the owner's message began, by message id, until the chat shows it. */
const usageMessageStarts = new Map<string, string>();
/** Bot messages whose handed-over files were already counted. */
const usageSeenFiles = new Set<string>();
/** The roles of the starter team: a coworker with one of them came from a template. */
const STARTER_ROLES = new Set([
  "orchestrator",
  "accounts",
  "sales",
  "support",
  "research",
  "content",
  "code",
  "ops",
  "security",
]);
/** Owner messages waiting for their attachments' kinds (message id). */
const usageSentMessages = new Set<string>();
const usageSeenItems = new Set<string>();
/** A usage or credit limit was hit; what the owner does next with that coworker is noted once. */
let usageLimitWatch: { botId: string; model: string | null; limit: "usage" | "credits" } | null =
  null;
let usageLimitTimer: ReturnType<typeof setTimeout> | null = null;

const EXIT_REASONS = [
  "abnormal-exit",
  "crashed",
  "oom",
  "launch-failed",
  "integrity-failure",
  "memory-eviction",
];
const exitReason = (reason: string) => (EXIT_REASONS.includes(reason) ? reason : "other");

function noteMessageSent(names: string[], start?: string): void {
  const kinds = { image: 0, document: 0, spreadsheet: 0, other: 0 };
  for (const name of names) kinds[attachmentKind(name)] += 1;
  usageEvents?.record("message_sent", { count: 1, ...kinds, ...(start ? { start } : {}) });
}

/** An approval answered from the phone (Telegram or the Same Wi-Fi page), counted once it is done. */
async function countPhoneApproval<T>(
  work: Promise<T>,
  input: { decision: "approved" | "rejected" },
): Promise<T> {
  const result = await work;
  noteCount("approval", "phone", input.decision === "approved" ? "allowed" : "denied");
  return result;
}

function settleLimitWatch(next: "retried" | "switched-ai" | "none"): void {
  const watch = usageLimitWatch;
  if (!watch) return;
  usageLimitWatch = null;
  if (usageLimitTimer) clearTimeout(usageLimitTimer);
  usageLimitTimer = null;
  usageEvents?.record("limit_reached", { limit: watch.limit, next });
}

/** The owner sent a message from the app window. Only the count and attachment kinds are kept. */
function noteOwnerMessage(botId: string, messageId: string, start?: string): void {
  if (!usageEvents) return;
  try {
    if (usageLimitWatch?.botId === botId) {
      const model = agentService?.listBots().find((bot) => bot.id === botId)?.model ?? null;
      settleLimitWatch(model === usageLimitWatch.model ? "retried" : "switched-ai");
    }
    usageSentMessages.add(messageId);
    if (start) usageMessageStarts.set(messageId, start);
    // The chat usually shows the message at once; without it the message counts with no kinds.
    setTimeout(() => {
      const begun = usageMessageStarts.get(messageId);
      usageMessageStarts.delete(messageId);
      if (usageSentMessages.delete(messageId)) noteMessageSent([], begun);
    }, 20_000).unref();
  } catch {
    // Usage data never gets in the way of sending.
  }
}

/** Model ids from the app's own list of built-in models; refreshed after every turn. */
let usageKnownModels = new Set<string>();
const isKnownUsageModel = (model: string) => usageKnownModels.has(model.toLowerCase());

function refreshUsageModels(): void {
  void Promise.resolve(agentService?.listModels())
    .then((models) => {
      // A model a person added to the free engine themselves is not on this list.
      usageKnownModels = new Set(
        (models ?? [])
          .map((model) => model.id.toLowerCase())
          .filter((id) => !id.startsWith("opencode:") || id.startsWith("opencode:opencode/")),
      );
    })
    .catch(() => undefined);
}

/** The first answer after opening is counted once per run (A17 point 1). */
let firstAnswerCounted = false;

function noteTurnUsage(event: NewRunEvent): void {
  const provider = usageProviderName(event.provider);
  const model = usageModelName(event.provider, event.model, isKnownUsageModel);
  refreshUsageModels();
  const bot = agentService?.listBots().find((candidate) => candidate.id === event.botId);
  const template = bot?.template ? findAgentTemplate(bot.template.id) : undefined;
  const isCeo = Boolean(
    agentService?.listWorkspaces().workspaces.some((space) => space.ceoBotId === event.botId),
  );
  const source =
    event.via ??
    (
      {
        owner: "user",
        schedule: "schedule",
        routine: "routine",
        "team-run": "team",
        system: null,
      } as Record<string, string | null>
    )[event.origin] ??
    null;
  if (!firstAnswerCounted && source === "user" && typeof event.sentToFirstWordsMs === "number") {
    firstAnswerCounted = true;
    const seconds = Math.round(event.sentToFirstWordsMs / 1000);
    usageEvents?.record("first_answer", { seconds, provider });
    appLog?.write("info", "first answer after opening", { seconds, provider });
  }
  usageEvents?.record("turn_completed", {
    outcome: event.outcome === "completed" ? "success" : "failed",
    failureCode: event.outcome === "completed" ? null : event.outcome,
    reason: event.outcome === "completed" ? null : (event.failReason ?? null),
    totalMs: event.durationMs,
    firstOutputMs: event.firstOutputMs ?? null,
    tools: event.toolCount,
    provider,
    model,
    kind: workKindOf(bot?.role, template?.category),
    source,
    coworker: isCeo
      ? "ceo"
      : bot?.template || STARTER_ROLES.has((bot?.role ?? "").trim().toLowerCase())
        ? "template"
        : "custom",
    mode: event.mode ?? null,
    files_made: event.filesMade ?? 0,
    approvals: event.approvals ?? 0,
  });
  if (source === "schedule" || source === "routine" || source === "phone" || source === "email") {
    usageEvents?.record("auto_run", {
      what: source === "phone" ? "phone-message" : source === "email" ? "email-in" : source,
      ok: event.outcome === "completed",
    });
  }
  if (event.inputTokens !== null || event.outputTokens !== null) {
    usageEvents?.record("token_usage", {
      provider,
      model,
      input: event.inputTokens ?? 0,
      // Not measured yet: cached tokens are not split out.
      cached: null,
      output: event.outputTokens ?? 0,
    });
  }
}

/** Tool kinds, sent attachments' kinds and limits, read from what the chat is told anyway. */
function noteUsageFromAgentEvent(event: AgentEvent): void {
  if (event.type === "turn-started") noteCount("job", "started");
  const events = usageEvents;
  if (!events || event.type !== "message-upsert" || !event.message) return;
  try {
    const message = event.message;
    if (usageSentMessages.delete(message.id)) {
      const begun = usageMessageStarts.get(message.id);
      usageMessageStarts.delete(message.id);
      noteMessageSent(
        (message.attachments ?? []).map((attachment) => attachment.name),
        begun,
      );
    }
    // Files the coworker handed over, by kind only (never the name).
    if (
      message.author !== "user" &&
      message.status === "completed" &&
      message.attachments?.length &&
      !usageSeenFiles.has(message.id)
    ) {
      usageSeenFiles.add(message.id);
      if (usageSeenFiles.size > 2000) usageSeenFiles.clear();
      for (const attachment of message.attachments) {
        const ending = /\.([a-z0-9]{1,6})$/i.exec(attachment.name)?.[1]?.toLowerCase() ?? "";
        const action =
          ending === "pdf"
            ? "pdf"
            : ["xlsx", "xls", "csv", "xlsm"].includes(ending)
              ? "excel"
              : ["docx", "doc"].includes(ending)
                ? "word"
                : ["pptx", "ppt"].includes(ending)
                  ? "pptx"
                  : "finished";
        events.record("feature_used", { feature: "file-making", action });
      }
    }
    const done = Boolean(message.tool && message.tool.status !== "running");
    const failed = message.status === "failed" && message.author !== "user";
    if ((!done && !failed) || usageSeenItems.has(message.id)) return;
    usageSeenItems.add(message.id);
    if (usageSeenItems.size > 5000) usageSeenItems.clear();
    if (message.tool && done) {
      events.record("tool_used", {
        tool: message.tool.kind,
        ok: message.tool.status === "completed",
      });
    }
    // The error text is only matched against fixed words here; it is never kept or sent.
    if (failed && isLimitText(message.text)) {
      settleLimitWatch("none");
      usageLimitWatch = {
        botId: event.botId,
        model: agentService?.listBots().find((bot) => bot.id === event.botId)?.model ?? null,
        limit: /credit/i.test(message.text) ? "credits" : "usage",
      };
      usageLimitTimer = setTimeout(() => settleLimitWatch("none"), 10 * 60_000);
      usageLimitTimer.unref();
    }
  } catch {
    // Usage data never gets in the way of the chat.
  }
}

function startDailyUsageCount(): void {
  let usage: UsagePing | null = null;
  handleTrusted(IPC_CHANNELS.usageSignalsGet, () => usageSignals?.choice() ?? null);
  handleTrusted(IPC_CHANNELS.usageSignalsSet, (value: unknown) => {
    if (typeof value !== "boolean") throw new Error("Choose on or off.");
    if (!usageSignals) throw new Error("App health sharing is not ready yet. Try again soon.");
    if (!value) usageEvents?.clear();
    return usageSignals.setEnabled(value);
  });
  handleTrusted(IPC_CHANNELS.usageSignalsNote, (kind: unknown, value: unknown) => {
    // The page may only name a screen, the app language, or one of three events; every value is
    // checked against fixed lists (usage-signals.ts, usage-events.ts).
    if (kind === "screen" || kind === "language") usageSignals?.note(kind, value);
    if (kind === "language") usageEvents?.setLanguage(value);
    if (kind === "screen")
      usageEvents?.record("feature_used", { feature: value, action: "opened" });
    if (kind === "prefs") setUsagePrefs(value);
    // A usage count from the window: the whole name must be on the list (shared/usage-counts.ts).
    if (kind === "count" && typeof value === "string") usageTally?.add(value);
    if (kind === "event" && isObject(value) && typeof value.name === "string") {
      if (PAGE_EVENT_NAMES.has(value.name)) usageEvents?.record(value.name, value.fields);
    }
  });
  handleTrusted(IPC_CHANNELS.usageCountGet, () => usage?.choice() ?? null);
  handleTrusted(IPC_CHANNELS.usageShareLink, () => usageDepth?.shareLink() ?? null);
  const EMPTY_NOTES = { questions: [], pro: null, notes: [] };
  handleTrusted(
    IPC_CHANNELS.siteNotesGet,
    (screen: unknown) => siteNotes?.view(typeof screen === "string" ? screen : null) ?? EMPTY_NOTES,
  );
  handleTrusted(IPC_CHANNELS.siteNotesAnswer, (input: unknown) => {
    if (!isObject(input) || typeof input.choice !== "number") throw new Error("Invalid answer.");
    return siteNotes?.answer(requireString(input.id, "id"), input.choice);
  });
  handleTrusted(IPC_CHANNELS.siteNotesSkip, (input: unknown) =>
    siteNotes?.skip(requireString(isObject(input) ? input.id : null, "id")),
  );
  handleTrusted(IPC_CHANNELS.siteNotesNote, (input: unknown) => {
    if (!isObject(input) || !["seen", "clicked", "hidden"].includes(String(input.state))) {
      throw new Error("Invalid note state.");
    }
    return siteNotes?.note(
      requireString(input.id, "id"),
      input.state as "seen" | "clicked" | "hidden",
    );
  });
  handleTrusted(IPC_CHANNELS.siteNotesPro, (input: unknown) => {
    if (!isObject(input) || !["interest", "vote", "price", "button"].includes(String(input.kind))) {
      throw new Error("Invalid Pro event.");
    }
    const value = input.value;
    if (typeof value !== "string" && typeof value !== "number") throw new Error("Invalid value.");
    siteNotes?.pro(input.kind as "interest" | "vote" | "price" | "button", value);
  });
  handleTrusted(
    IPC_CHANNELS.siteNotesWaitlist,
    (input: unknown) =>
      siteNotes?.waitlist(isObject(input) ? input.email : null) ?? { ok: false, error: "off" },
  );
  handleTrusted(IPC_CHANNELS.usageCountSet, async (value: unknown) => {
    if (typeof value !== "boolean") throw new Error("Choose on or off.");
    if (!usage) throw new Error("Usage data is not ready yet. Try again in a moment.");
    // One switch: off stops the daily count, app health and usage events at once, and throws
    // away what was waiting to be sent.
    const choice = await usage.setEnabled(value);
    await usageSignals?.setEnabled(value);
    if (!value) usageEvents?.clear();
    return choice;
  });
  // A test copy can name its own address to send to; nothing else switches counting on there.
  const testRelay = process.env.SAHKARMI_USAGE_RELAY_URL?.trim() || undefined;
  // Windows and Mac alike (until 0.41 a Windows-only condition here kept every Mac copy silent).
  if (
    !usageCountingAllowed({
      testRelay,
      strict: process.env.SAHKARMI_USAGE_RELAY_STRICT === "1",
      noCount: process.env.SAHKARMI_NO_USAGE_COUNT === "1",
      isPackaged: app.isPackaged,
      name: app.getName(),
      platform: process.platform,
    })
  )
    return;
  const channel: InstallChannel = usageInstallChannel({
    isPackaged: app.isPackaged,
    windowsStore: Boolean(process.windowsStore),
    platform: process.platform,
    installedByInstaller: () => installedByInstaller(process.execPath, app.getName()),
  });
  const signals = new UsageSignals(app.getPath("userData"), {
    platform: process.platform,
    osVersion: osRelease(),
    ramBand: ramBand(totalmem()),
  });
  const ping = new UsagePing(app.getPath("userData"), {
    version: app.getVersion(),
    channel,
    url: testRelay,
    signals: () => signals.summary(),
    onSent: () => signals.sent(),
  });
  // An earlier no to the daily count or to app health keeps usage events and counts off.
  const usageOn = () => ping.choice() === "on" && signals.choice() === "on";
  const tally = new UsageTally(app.getPath("userData"), { enabled: usageOn });
  const events = new UsageEvents(app.getPath("userData"), {
    installId: () => ping.installId(),
    enabled: usageOn,
    counts: tally,
    knownModel: isKnownUsageModel,
    common: {
      version: app.getVersion(),
      os: process.platform,
      osBuild: osRelease(),
      ramBand: ramBand(totalmem()),
      channel,
    },
    url: testRelay,
    // Once an hour (and once more on a normal close): about 10-15 relay calls a day per copy, so
    // the relay's daily limits last for thousands of copies. A test copy that names its own relay
    // may also name a shorter wait.
    flushEveryMs: (testRelay && Number(process.env.SAHKARMI_USAGE_FLUSH_MS)) || 60 * 60_000,
  });
  const signalsReady = signals
    .initialize(app.getVersion())
    .then(() => {
      usageSignals = signals;
      if (startupMeasurement.firstScreenMs !== null)
        signals.note("startMs", startupMeasurement.firstScreenMs);
      if (startupMeasurement.readyToShowMs !== null)
        signals.note("readyToShowMs", startupMeasurement.readyToShowMs);
      app.on("child-process-gone", (_event, details) => {
        if (details.reason === "clean-exit" || details.reason === "killed") return;
        signals.note("crash", details.type === "GPU" ? "gpu" : "helper");
        usageEvents?.record("crash", {
          process: details.type === "GPU" ? "gpu" : "helper",
          reason: exitReason(details.reason),
          ...crashCode(details.exitCode),
        });
      });
      app.on("before-quit", () => void signals.flush());
    })
    .catch((error) => appLog.write("warn", "App health sharing unavailable", String(error)));
  const pingReady = ping
    .initialize()
    .then(() => {
      usage = ping;
      const tick = () => {
        void ping.sendIfDue().then((result) => {
          if (result === "failed") appLog.write("info", "Daily count not sent; will try later");
        });
      };
      setTimeout(tick, 60_000).unref();
      setInterval(tick, 60 * 60_000).unref();
    })
    .catch((error) => appLog.write("warn", "Daily count unavailable", String(error)));
  void Promise.all([signalsReady, pingReady])
    .then(() => tally.initialize(ping.firstDay() === localDay(new Date())))
    .then(() => events.initialize())
    .then(() => {
      usageEvents = events;
      usageTally = tally;
      setUsageCounter((key) => tally.add(key));
      tally.noteDayOpen(ping.firstDay());
      if (startupMeasurement.firstScreenMs !== null)
        tally.count("start", startBand(startupMeasurement.firstScreenMs));
      // Once a day even when idle (a copy left open past midnight), and memory after 5 minutes.
      setInterval(() => tally.noteDayOpen(ping.firstDay()), 60 * 60_000).unref();
      setTimeout(() => {
        const kb = app
          .getAppMetrics()
          .reduce((sum, metric) => sum + metric.memory.workingSetSize, 0);
        tally.count("memory", memoryBand(kb / 1024));
      }, 5 * 60_000).unref();
      app.on("before-quit", () => void tally.save());
      refreshUsageModels();
      setUsageRecorder((name, fields) => events.record(name, fields));
      const depth = new UsageDepth(app.getPath("userData"), {
        record: (name, fields) => events.record(name, fields),
        channel,
      });
      void depth
        .initialize(ping.firstDay())
        .then(() => {
          usageDepth = depth;
          for (const arg of process.argv) {
            if (arg.startsWith("sahkarmi://")) depth.installLink(arg);
          }
          if (mainWindow?.isFocused()) {
            depth.noteOpened(openedBy());
            depth.noteFocus(true);
          }
          app.on("browser-window-focus", (_event, window) => {
            if (window !== mainWindow) return;
            depth.noteOpened(openedBy());
            depth.noteFocus(true);
          });
          app.on("browser-window-blur", (_event, window) => {
            if (window === mainWindow) depth.noteFocus(false);
          });
          const picture = async () => {
            if (!depth.pictureDue()) return;
            depth.picture(await gatherDepth());
          };
          // The website's notes file: read soon after start and once a day after that.
          const notes = new SiteNotesService(app.getPath("userData"), {
            url: process.env.SAHKARMI_SITE_NOTES_URL?.trim() || undefined,
            relayUrl: testRelay,
            version: app.getVersion(),
            language: () => events.language(),
            finishedTasks: () => usageRunEvents?.finishedCount() ?? 0,
            installDay: () => ping.firstDay(),
            record: (name, fields) => events.record(name, fields),
          });
          void notes
            .initialize()
            .then(() => {
              siteNotes = notes;
              const read = () => {
                if (notes.refreshDue()) void notes.refresh();
              };
              setTimeout(read, 20_000).unref();
              setInterval(read, 60 * 60_000).unref();
            })
            .catch((error) => appLog.write("warn", "Website notes unavailable", String(error)));
          setTimeout(() => void picture(), 2 * 60_000).unref();
          setInterval(() => void picture(), 60 * 60_000).unref();
          app.on("before-quit", () => void depth.close());
        })
        .catch((error) => appLog.write("warn", "Usage picture unavailable", String(error)));
      // The app's own processor and memory use, read every five minutes, sent once a day.
      setInterval(() => {
        try {
          const metrics = app.getAppMetrics();
          const cpu = metrics.reduce((sum, metric) => sum + metric.cpu.percentCPUUsage, 0);
          const ram = metrics.reduce((sum, metric) => sum + metric.memory.workingSetSize, 0);
          events.sample(
            cpu,
            ram / 1024,
            startupMeasurement.firstScreenMs,
            startupMeasurement.readyToShowMs,
          );
        } catch {
          // A missed reading does not matter.
        }
      }, 5 * 60_000).unref();
      app.on("before-quit", () => void events.close());
    })
    .catch((error) => appLog.write("warn", "Usage events unavailable", String(error)));
}

function memoryLimitOf(settings: EngineSettings): { limitMb: number; warnPercent: number } {
  return { limitMb: settings.memoryLimitMb, warnPercent: settings.memoryWarnPercent };
}

/** Settings > Features engine limits and the local Performance view. */
function registerEngineIpc(
  service: AgentService,
  engineSettings: EngineSettingsStore,
  runEvents: RunEventStore | null,
  appMemory: AppMemoryMonitor,
): void {
  // The light way: a step for this computer at every start, or the one the owner chose.
  const pick = () => chooseStep(readComputer(), engineSettings.get().computerStep ?? "auto");
  let step = pick();
  service.setComputerStep(step);
  appLog.write("info", "Computer step", {
    step: step.step,
    reason: step.reason,
    totalGb: step.reading.totalGb,
    cores: step.reading.cores,
  });
  handleTrusted(IPC_CHANNELS.orchestratorComputerStep, () => ({
    ...step,
    now: service.workNow(),
  }));
  handleTrusted(IPC_CHANNELS.orchestratorGetEngineSettings, () => engineSettings.get());
  handleTrusted(IPC_CHANNELS.orchestratorSetEngineSettings, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid engine settings.");
    const before = engineSettings.get().computerStep ?? "auto";
    const saved = await engineSettings.update(input);
    if ((saved.computerStep ?? "auto") !== before) {
      step = pick();
      service.setComputerStep(step);
    }
    service.configureEngineSettings(() => engineSettings.get());
    appMemory.configure(() => memoryLimitOf(engineSettings.get()));
    return saved;
  });
  handleTrusted(IPC_CHANNELS.orchestratorResourceStatus, () => appMemory.status());
  handleTrusted(IPC_CHANNELS.orchestratorFreeMemory, () => service.freeMemoryNow());
  handleTrusted(
    IPC_CHANNELS.orchestratorPerformance,
    () =>
      runEvents?.summary() ?? {
        since: null,
        totalTurns: 0,
        byCoworker: [],
        byModel: [],
        recent: [],
      },
  );
}

/** Settings > Intelligence: read-only questions plus the owner's own corrections. */
function registerIntelligenceIpc(intelligence: IntelligenceService): void {
  const workspace = (value: unknown) => (typeof value === "string" && value ? value : null);
  const text = (value: unknown, field: string, max = 4_000) => {
    if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required.`);
    return value.slice(0, max);
  };
  handleTrusted(IPC_CHANNELS.intelligenceStatus, async (workspaceId: unknown) => {
    await intelligence.settle();
    return intelligence.status(workspace(workspaceId));
  });
  handleTrusted(IPC_CHANNELS.intelligencePerformance, (workspaceId: unknown) =>
    intelligence.performance(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceOutcomes, (input: unknown) => {
    const value = isObject(input) ? input : {};
    return intelligence.outcomes({
      workspaceId: workspace(value.workspaceId),
      limit: typeof value.limit === "number" ? value.limit : undefined,
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceRecommend, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return intelligence.recommend({
      workspaceId: workspace(input.workspaceId),
      text: text(input.text, "Task text"),
      role: typeof input.role === "string" ? input.role : null,
      defaultBotId: typeof input.defaultBotId === "string" ? input.defaultBotId : null,
    });
  });
  // Keep awake: the owner asked that the PC does not sleep while Sahkarmi is open, so
  // scheduled jobs run. Only sleep is held off; the screen may still switch off.
  let keepAwakeId: number | null = null;
  handleTrusted(IPC_CHANNELS.powerKeepAwake, (on: unknown) => {
    if (on === true && keepAwakeId === null) {
      keepAwakeId = powerSaveBlocker.start("prevent-app-suspension");
    } else if (on !== true && keepAwakeId !== null) {
      if (powerSaveBlocker.isStarted(keepAwakeId)) powerSaveBlocker.stop(keepAwakeId);
      keepAwakeId = null;
    }
    return keepAwakeId !== null;
  });
  // Home's AI preview. One read at a time: newer words stop the older read.
  let homeRead: AbortController | null = null;
  let homeModels: Promise<string[]> | null = null;
  handleTrusted(IPC_CHANNELS.homeUnderstand, async (input: unknown) => {
    homeRead?.abort();
    homeRead = null;
    if (!isObject(input) || typeof input.text !== "string" || !Array.isArray(input.team)) {
      return null;
    }
    const team = input.team
      .filter(isObject)
      .map((member) => ({
        id: typeof member.id === "string" ? member.id : "",
        name: typeof member.name === "string" ? member.name.slice(0, 80) : "",
        role: typeof member.role === "string" ? member.role.slice(0, 120) : "",
        busy: member.busy === true,
      }))
      .filter((member) => member.id);
    const stop = new AbortController();
    homeRead = stop;
    try {
      const cli = await resolveOpenCodeCli();
      homeModels ??= listHomeModels(cli.executable);
      const models = await homeModels;
      if (models.length === 0) homeModels = null;
      return await understandJob(input.text, team, openCodeHomeRunner(cli.executable), {
        models,
        language: typeof input.language === "string" ? input.language.slice(0, 40) : "",
        signal: stop.signal,
      });
    } catch {
      return null;
    } finally {
      if (homeRead === stop) homeRead = null;
    }
  });
  // A side question while a coworker is busy. One at a time: a newer question stops the older.
  let sideRead: AbortController | null = null;
  handleTrusted(IPC_CHANNELS.homeSideAnswer, async (input: unknown) => {
    sideRead?.abort();
    sideRead = null;
    if (!isObject(input) || typeof input.question !== "string") return null;
    const words = (value: unknown, max: number) =>
      typeof value === "string" ? value.slice(0, max) : "";
    const recent = (Array.isArray(input.recent) ? input.recent : [])
      .filter(isObject)
      .slice(-8)
      .map((message) => ({
        from: message.from === "owner" ? ("owner" as const) : ("coworker" as const),
        text: words(message.text, 700),
      }))
      .filter((message) => message.text);
    const stop = new AbortController();
    sideRead = stop;
    try {
      const cli = await resolveOpenCodeCli();
      homeModels ??= listHomeModels(cli.executable);
      const models = await homeModels;
      if (models.length === 0) homeModels = null;
      return await answerSideQuestion(
        {
          question: words(input.question, 1_000),
          coworkerName: words(input.coworkerName, 80) || "the coworker",
          coworkerRole: words(input.coworkerRole, 120),
          job: words(input.job, 1_200),
          recent,
          language: words(input.language, 40),
        },
        openCodeHomeRunner(cli.executable),
        { models, signal: stop.signal },
      );
    } catch {
      return null;
    } finally {
      if (sideRead === stop) sideRead = null;
    }
  });
  // The suggested next message. One at a time: a newer chat state stops the older ask.
  let suggestRead: AbortController | null = null;
  handleTrusted(IPC_CHANNELS.homeSuggestNext, async (input: unknown) => {
    suggestRead?.abort();
    suggestRead = null;
    if (!isObject(input) || !Array.isArray(input.recent)) return null;
    const words = (value: unknown, max: number) =>
      typeof value === "string" ? value.slice(0, max) : "";
    const recent = input.recent
      .filter(isObject)
      .slice(-8)
      .map((message) => ({
        from: message.from === "owner" ? ("owner" as const) : ("coworker" as const),
        text: words(message.text, 700),
      }))
      .filter((message) => message.text);
    const stop = new AbortController();
    suggestRead = stop;
    try {
      const cli = await resolveOpenCodeCli();
      homeModels ??= listHomeModels(cli.executable);
      const models = await homeModels;
      if (models.length === 0) homeModels = null;
      return await suggestNextMessage(
        {
          coworkerName: words(input.coworkerName, 80) || "the coworker",
          coworkerRole: words(input.coworkerRole, 120),
          recent,
          language: words(input.language, 40),
        },
        openCodeHomeRunner(cli.executable),
        { models, signal: stop.signal },
      );
    } catch {
      return null;
    } finally {
      if (suggestRead === stop) suggestRead = null;
    }
  });
  handleTrusted(IPC_CHANNELS.intelligencePredictions, (workspaceId: unknown) =>
    intelligence.predictions(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceAnalyzeRun, (runId: unknown) =>
    intelligence.analyzeRun(requireString(runId, "runId")),
  );
  handleTrusted(IPC_CHANNELS.intelligenceDecisions, (workspaceId: unknown) =>
    intelligence.decisions(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceExperiences, (workspaceId: unknown) =>
    intelligence.experiences(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceAddExperience, (input: unknown) => {
    if (!isObject(input) || (input.kind !== "fact" && input.kind !== "preference")) {
      throw new Error("Invalid note.");
    }
    return intelligence.addExperience({
      workspaceId: workspace(input.workspaceId),
      kind: input.kind,
      text: text(input.text, "Note", 400),
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceCorrectExperience, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid correction.");
    return intelligence.correctExperience({
      workspaceId: workspace(input.workspaceId),
      id: requireString(input.id, "id"),
      text: text(input.text, "Note", 400),
    });
  });
  handleTrusted(IPC_CHANNELS.intelligencePlaybooks, (workspaceId: unknown) =>
    intelligence.playbooks(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceLearnedWeek, (workspaceId: unknown) =>
    intelligence.learnedWeek(workspace(workspaceId)),
  );
  handleTrusted(IPC_CHANNELS.intelligenceCorrectPlaybook, (input: unknown) => {
    if (!isObject(input) || !Array.isArray(input.steps)) throw new Error("Invalid request.");
    return intelligence.correctPlaybook({
      workspaceId: workspace(input.workspaceId),
      id: requireString(input.id, "id"),
      steps: input.steps.filter((step): step is string => typeof step === "string"),
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceDeleteExperience, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return intelligence.deleteExperience({
      workspaceId: workspace(input.workspaceId),
      id: requireString(input.id, "id"),
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceSetFeedback, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid feedback.");
    const feedback = input.feedback === "good" || input.feedback === "bad" ? input.feedback : null;
    return intelligence.setFeedback({
      outcomeId: requireString(input.outcomeId, "outcomeId"),
      feedback,
      note: typeof input.note === "string" ? input.note : null,
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceFirstJob, (workspaceId: unknown) =>
    intelligence.firstJob(requireString(workspaceId, "workspaceId")),
  );
  handleTrusted(IPC_CHANNELS.intelligenceAfterTask, (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid request.");
    return intelligence.afterTask({
      botId: requireString(input.botId, "botId"),
      turnId: requireString(input.turnId, "turnId"),
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceRateTurn, (input: unknown) => {
    if (isObject(input)) {
      intelligence.rateTurn({
        botId: requireString(input.botId, "botId"),
        turnId: requireString(input.turnId, "turnId"),
        feedback: input.feedback === "good" || input.feedback === "bad" ? input.feedback : null,
      });
    }
    return intelligence.ratings();
  });
  handleTrusted(IPC_CHANNELS.intelligenceSetExcluded, (input: unknown) => {
    if (!isObject(input) || typeof input.excluded !== "boolean") {
      throw new Error("Invalid request.");
    }
    return intelligence.setExcluded({
      outcomeId: requireString(input.outcomeId, "outcomeId"),
      excluded: input.excluded,
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceResources, () => intelligence.resources());
  handleTrusted(IPC_CHANNELS.intelligenceRollbackModel, (input: unknown) => {
    if (!isObject(input) || typeof input.snapshotId !== "number") {
      throw new Error("Invalid request.");
    }
    return intelligence.rollbackModel({
      workspaceId: workspace(input.workspaceId),
      snapshotId: input.snapshotId,
    });
  });
  handleTrusted(IPC_CHANNELS.intelligenceResetLearning, (workspaceId: unknown) =>
    intelligence.resetLearning(workspace(workspaceId)),
  );
}

/** Settings > Features > Work limits. */
function registerBudgetIpc(service: AgentService, budgets: BudgetStore): void {
  handleTrusted(IPC_CHANNELS.orchestratorGetBudgets, () => budgets.get());
  handleTrusted(IPC_CHANNELS.orchestratorSetBudgets, async (input: unknown) => {
    if (!isObject(input)) throw new Error("Invalid work limits.");
    const patch: SetBudgetInput = {};
    if (input.coworkers !== undefined) {
      if (!isObject(input.coworkers)) throw new Error("Invalid work limits.");
      patch.coworkers = {};
      for (const [botId, limit] of Object.entries(input.coworkers)) {
        if (limit !== null && typeof limit !== "number") throw new Error("Invalid work limits.");
        patch.coworkers[botId] = limit;
      }
    }
    if (input.teamRunSteps !== undefined) {
      if (input.teamRunSteps !== null && typeof input.teamRunSteps !== "number") {
        throw new Error("Invalid work limits.");
      }
      patch.teamRunSteps = input.teamRunSteps;
    }
    if (input.tokens !== undefined) {
      if (!isObject(input.tokens)) throw new Error("Invalid work limits.");
      patch.tokens = {};
      for (const span of ["task", "day", "month"] as const) {
        const limit = input.tokens[span];
        if (limit === undefined) continue;
        if (limit !== null && typeof limit !== "number") throw new Error("Invalid work limits.");
        patch.tokens[span] = limit;
      }
    }
    const saved = await budgets.set(patch);
    service.budgetsChanged();
    return saved;
  });
}

function configureApplicationProtocol(): void {
  const rendererRoot = resolve(__dirname, "../renderer");
  session.defaultSession.protocol.handle(APP_SCHEME, (request) =>
    serveRendererFile(request, rendererRoot),
  );
}

/** The chat store and coworker folders, once they are open (see configureAttachmentProtocol). */
const attachmentSources = (() => {
  let resolve: (value: { mailbox: MailboxStore; store: BotStore }) => void = () => undefined;
  const ready = new Promise<{ mailbox: MailboxStore; store: BotStore }>((done) => {
    resolve = done;
  });
  return { ready, resolve: (value: { mailbox: MailboxStore; store: BotStore }) => resolve(value) };
})();

function configureAttachmentProtocol(): void {
  session.defaultSession.protocol.handle(ATTACHMENT_SCHEME, async (request) => {
    const { mailbox, store } = await attachmentSources.ready;
    return serveAttachment(request, mailbox, {
      botsRoot: store.botsRoot,
      sharedRoots: () => store.allShared(),
      isResultFile: (path) => agentService?.isResultFile(path) === true,
    });
  });
}

/** Page pictures for the browser page cards: small JPEGs, so several pages stay cheap to show. */
function previewThumbnail(dataUrl: string): string | null {
  const image = nativeImage.createFromDataURL(dataUrl);
  if (image.isEmpty()) return null;
  const { width } = image.getSize();
  const small = width > 640 ? image.resize({ width: 640, quality: "good" }) : image;
  return `data:image/jpeg;base64,${small.toJPEG(72).toString("base64")}`;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 2_000) : undefined;
}

/** A Live instant command from the page, checked field by field. */
function parseInstantCommand(input: unknown): LiveInstantCommand | null {
  if (!isObject(input)) return null;
  const text = (value: unknown) =>
    typeof value === "string" && value.trim() && value.length <= 200 ? value.trim() : null;
  switch (input.kind) {
    case "scroll":
      return input.direction === "down" || input.direction === "up"
        ? { kind: "scroll", direction: input.direction }
        : null;
    case "tab":
      return input.direction === "next" || input.direction === "previous"
        ? { kind: "tab", direction: input.direction }
        : null;
    case "back":
      return { kind: "back" };
    case "volume":
      return input.direction === "up" || input.direction === "down" || input.direction === "mute"
        ? { kind: "volume", direction: input.direction }
        : null;
    case "window":
      return input.name === null || text(input.name)
        ? { kind: "window", name: text(input.name) }
        : null;
    case "open": {
      const target = text(input.target);
      return target ? { kind: "open", target } : null;
    }
    case "show":
    case "click": {
      const name = text(input.name);
      return name ? { kind: input.kind, name } : null;
    }
    default:
      return null;
  }
}
