import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  lazy,
  Match,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
  Switch,
  untrack,
} from "solid-js";
import { createMutable } from "solid-js/store";
import { localDay } from "../../shared/agent-memory";
import { isOwnAiModel } from "../../shared/ai-fit";
import type { AfterTask } from "../../shared/intelligence";
import type {
  AccountUsage,
  AgentEvent,
  AgentModelId,
  AgentModelOption,
  AgentProviderId,
  AgentReasoningEffort,
  AgentStatus,
  AiRuntimeStatus,
  AiToolId,
  AppInfo,
  ApprovalRequest,
  AppSetupState,
  BotSummary,
  BrowserControlState,
  BrowserPermissionAsk,
  BrowserTab,
  BrowserTakeoverState,
  ConversationMessage,
  ConversationSnapshot,
  CoworkerStatus,
  CreateFolderInput,
  DeleteWorkspaceInput,
  QueueSnapshot,
  RoutinesState,
  ScheduleCadence,
  ScheduledTask,
  SecureInputRequest,
  TurnPlan,
  UpdateBotInput,
  UpdateStatus,
  WorkspaceState,
} from "../../shared/ipc";
import { DEFAULT_MODEL_FOR_PROVIDER, PROVIDER_LABELS, providerForModel } from "../../shared/ipc";
import type { MarketplaceAgent } from "../../shared/marketplace";
import type { MemoryCrowd } from "../../shared/memory-crowd";
import { openDiveOn } from "../../shared/open-dive";
import type { Pack, PackSource } from "../../shared/pack";
import type { PracticeJob, ReadyJob } from "../../shared/ready-jobs";
import { aiNews, type ProviderRefresh } from "./ai-news";
import { aiWord } from "./ai-words";
import { formatTime, retainThinkingMessages, toBotMessages, withoutBot } from "./app/chat-lines";
import { registerAppCommands } from "./app-commands";
import { stableApprovals } from "./approval-list";
import { looksBig, wantsOneCoworker } from "./big-job";
import { createBotView } from "./bot-view";
import { type ChatChange, chatChangesFor } from "./chat-changes";
import { chatsToShorten, noteOpened, TAIL_LINES } from "./chat-keep";
import { allCommands, paletteRequest } from "./commands";
import { AiStartLine } from "./components/AiStartLine";
import { BrowserPermissionCards, KIND_TEXT, plainSite } from "./components/BrowserPermissionCard";
import type { ComposerDrafts } from "./components/conversation/model";
import { HubTabs } from "./components/HubTabs";
import { MemoryLine } from "./components/MemoryLine";
import type { MoneyTab } from "./components/MoneyView";
import { PanelResizer, readPanelWidth, savePanelWidth } from "./components/PanelResizer";
import { RailStatusPill } from "./components/RailStatusPill";
import { AppNavigation, type CenterView, RailFaces, Sidebar } from "./components/Sidebar";
import { SupportTicker } from "./components/SupportTicker";
import { Toast } from "./components/Toast";
import { accentForAvatarColor, accentForBot, type BotMessage, type BotProfile } from "./data";
import { errorText, failureNote } from "./failure-note";
import { applyFeatures, featureOn, features, loadFeatures, simpleHomeAtStart } from "./features";
import { playFinishSound } from "./finish-sound";
import { markFirstJobDone } from "./first-job";
import { frameWord } from "./frame-words";
import { hubEntry, hubOf, hubTabs, isHub, rememberHubTab } from "./hubs";
import { t } from "./i18n";
import { announceJobDone } from "./job-done";
import {
  inTrouble,
  lastWorkStopped,
  newestDelivery,
  PROBLEM_NOTE_PREFIX,
  readSeenTrouble,
  type SeenTrouble,
  writeSeenTrouble,
} from "./last-work";
import { askToLearn } from "./learn-ask";
import { loadComputerStep } from "./light-way";
import { createLoad, Loaded } from "./load";
import { memoryWord } from "./memory-words";
import { noteRoutineBySelf, watchMilestones } from "./milestones";
import {
  afterFix,
  stoppedAt,
  taskFailed,
  triedFix,
  usuallyStopsAt,
  wentThrough,
  whatFixedIt,
} from "./moment-memory";
import {
  buildMorningBrief,
  dismissMorningBrief,
  readBriefPhone,
  showMorningBrief,
  type WorkBrief,
} from "./morning-brief";
import { morningWord } from "./morning-words";
import type { OfferId } from "./next-steps";
import { noteWord } from "./note-words";
import {
  dismissWelcome,
  setTourResult,
  settleWelcomeForExistingUser,
  welcomeEligible,
} from "./onboarding";
import { openDiveHost } from "./open-dive-host";
import { listOwnerAsks, needsYouTotal } from "./owner-asks";
import { placeOf, recordPlaceUse } from "./place-order";
import { planStatusLine } from "./plan-status";
import { finishSound, language, nextStepsOn, showOffice } from "./preferences";
import { onPressFailed, pressFailed } from "./press-failed";
import { receiptText, STOPS_MIDWAY, withNotes } from "./receipt";
import { REVEAL_MESSAGE_EVENT } from "./reveal-message";
import {
  noteRoutineOfferShown,
  type RoutineOfferState,
  shouldOfferRoutine,
  turnRoutineOfferOff,
} from "./routine-offer";
import { ruleStopWord } from "./rule-stop-words";
import { readOpenScreen, saveOpenScreen } from "./screen-restore";
import { serviceSentence } from "./service-sentences";
import { rememberSettingsSection, SETTINGS_SECTION_KEY } from "./settings-section";
import { setSuggestionPlaces } from "./suggestion-actions";
import { teamWork } from "./team-work";
import { optimistic, showToast } from "./toast";
import { toolWord } from "./tool-words";
import type { Stop, StopAction } from "./tour/stops";
import {
  modeOfModel,
  noteLink,
  noteSignal,
  noteUsageEvent,
  noteUsagePrefs,
  usageSignalsChoice,
} from "./usage-count";

/** For anonymous usage data only: how a message began and the Quick/Careful/Free choice. */
type SendExtra = {
  start?: "starter" | "typed" | "suggestion" | "voice";
  mode?: "quick" | "careful" | "free";
  practice?: PracticeJob;
  filesOf?: string;
};

import { TopBar } from "./components/TopBar";
import { assignTeamLooks } from "./crew-looks";
import { displayName } from "./display-name";
import { NO_MESSAGES_PREVIEW, TEAM_PLAN_PREVIEW } from "./empty-coworkers";
import { withTransition } from "./view-transition";
import { loadVoiceState, speakText, voiceState } from "./voice-store";

// Views opened from the rail load on demand, keeping start-up lean. Home is the first screen
// and ships in the first script; the chat (the largest view) loads once Home is on screen.
// Not on the first screen: approvals, schedules, shared files, and the first-run set-up (shown
// once), so the first script keeps room under its budget.
const ProviderUpdates = lazy(() =>
  import("./components/ProviderUpdates").then((module) => ({ default: module.ProviderUpdates })),
);
const FeaturesView = lazy(() => import("./components/FeaturesView"));
const CoworkersView = lazy(() => import("./components/CoworkersView"));
const FirstResultCard = lazy(() => import("./components/FirstResultCard"));

import { HomeView } from "./components/HomeView";

const ApprovalsView = lazy(() =>
  import("./components/ApprovalsView").then((module) => ({ default: module.ApprovalsView })),
);
const InitialSetup = lazy(() =>
  import("./components/InitialSetup").then((module) => ({ default: module.InitialSetup })),
);
const SchedulesView = lazy(() =>
  import("./components/SchedulesView").then((module) => ({ default: module.SchedulesView })),
);
const SharedFilesView = lazy(() =>
  import("./components/SharedFilesView").then((module) => ({ default: module.SharedFilesView })),
);
const GlobalSearch = lazy(() =>
  import("./components/GlobalSearch").then((module) => ({ default: module.GlobalSearch })),
);
const Conversation = lazy(() =>
  import("./components/Conversation").then((module) => ({ default: module.Conversation })),
);
const RoutinesView = lazy(() =>
  import("./components/RoutinesView").then((module) => ({ default: module.RoutinesView })),
);
/** Settings › Intelligence, also shown as Insights › Intelligence (the same component). */
const IntelligenceSettings = lazy(() =>
  import("./components/IntelligenceSettings").then((module) => ({
    default: module.IntelligenceSettings,
  })),
);
/** Insights › Activity shows the same recent work as Home, loaded only with that page. */
const ActivityRecentWork = lazy(() => import("./components/HomeRecentWork"));
/** The top of Insights › Intelligence (design intelligence.png), loaded with that page only. */
const IntelligenceTop = lazy(() =>
  import("./components/IntelligenceOverview").then((module) => ({
    default: module.IntelligenceOverview,
  })),
);
const ActivityView = lazy(() =>
  import("./components/ActivityView").then((module) => ({ default: module.ActivityView })),
);
const MoneyView = lazy(() => import("./components/MoneyView"));
const BusinessView = lazy(() =>
  import("./components/BusinessView").then((module) => ({ default: module.BusinessView })),
);
const MarketplaceView = lazy(() =>
  import("./components/MarketplaceView").then((module) => ({ default: module.MarketplaceView })),
);
const ModelUsageView = lazy(() =>
  import("./components/ModelUsageView").then((module) => ({ default: module.ModelUsageView })),
);
const SettingsView = lazy(() =>
  import("./components/SettingsView").then((module) => ({ default: module.SettingsView })),
);
const TasksView = lazy(() =>
  import("./components/TasksView").then((module) => ({ default: module.TasksView })),
);
const WorkflowsView = lazy(() =>
  import("./components/WorkflowsView").then((module) => ({ default: module.WorkflowsView })),
);
const BoardView = lazy(() =>
  import("./components/BoardView").then((module) => ({ default: module.BoardView })),
);
const OrchestratorView = lazy(() =>
  import("./components/OrchestratorView").then((module) => ({ default: module.OrchestratorView })),
);
const MemoryView = lazy(() =>
  import("./components/MemoryView").then((module) => ({ default: module.MemoryView })),
);
// The pixel Office: its code and all its art stay out of the first bundle.
const OfficeView = lazy(() => import("./office/OfficeView"));
const TryThisCard = lazy(() => import("./components/TryThisCard"));
const OfficeStrip = lazy(() =>
  import("./office/OfficeView").then((module) => ({ default: module.OfficeStrip })),
);
const KnowledgeView = lazy(() =>
  import("./components/KnowledgeView").then((module) => ({ default: module.KnowledgeView })),
);
// The tour is mounted only while open.
/** The release notes are only needed when a version has news: kept out of the first script. */
const WhatsNewDialog = lazy(() =>
  import("./components/WhatsNewDialog").then((module) => ({ default: module.WhatsNewDialog })),
);

/** Starts loading a screen's code (P1-10): rail, hub tabs and More call it on hover or focus. */
const VIEW_PRELOAD: Partial<Record<CenterView, () => unknown>> = {
  coworker: () => Conversation.preload(),
  routines: () => RoutinesView.preload(),
  intelligence: () => IntelligenceSettings.preload(),
  activity: () => ActivityView.preload(),
  business: () => BusinessView.preload(),
  money: () => MoneyView.preload(),
  marketplace: () => MarketplaceView.preload(),
  usage: () => ModelUsageView.preload(),
  settings: () => SettingsView.preload(),
  tasks: () => TasksView.preload(),
  workflows: () => WorkflowsView.preload(),
  board: () => BoardView.preload(),
  orchestrator: () => OrchestratorView.preload(),
  memory: () => MemoryView.preload(),
  office: () => OfficeView.preload(),
  knowledge: () => KnowledgeView.preload(),
};

function prefetchView(view: CenterView): void {
  VIEW_PRELOAD[isHub(view) ? hubEntry(view) : view]?.();
}

const GuidedTour = lazy(() =>
  import("./tour/GuidedTour").then((module) => ({ default: module.GuidedTour })),
);
// The habit cards (morning brief, "do this every day") show at a few moments only.
const MorningBriefCard = lazy(() =>
  import("./components/HabitCards").then((module) => ({ default: module.MorningBriefCard })),
);
const RoutineOfferCard = lazy(() =>
  import("./components/HabitCards").then((module) => ({ default: module.RoutineOfferCard })),
);
// Shown only while an update is on its way, so it loads only then.
const UpdateControl = lazy(() =>
  import("./components/UpdateControl").then((module) => ({ default: module.UpdateControl })),
);
// Part F1: one next-step offer after a finished task; the rules load only then.
const PerformanceView = lazy(() =>
  import("./components/PerformanceView").then((module) => ({ default: module.PerformanceView })),
);
const PackSheet = lazy(() => import("./components/PackSheet"));
const TeamAiSheet = lazy(() => import("./components/TeamAiSheet"));
const NewCoworkerDialog = lazy(() => import("./components/NewCoworkerDialog"));
const NOTHING_LEARNED: AfterTask = { next: null, days: 0 };

const NextStepOffer = lazy(() =>
  import("./components/NextStepOffer").then((module) => ({ default: module.NextStepOffer })),
);
// Shown only while a team works together, so it loads only then.
const TeamRunStrip = lazy(() =>
  import("./components/TeamRunStrip").then((module) => ({ default: module.TeamRunStrip })),
);
// The first-visit card: shown once, so it loads only when it shows.
const WelcomeCard = lazy(() =>
  import("./components/WelcomeCard").then((module) => ({ default: module.WelcomeCard })),
);

/** What the app shows about the AI tools before the main process has answered. */
const FALLBACK_STATUS: AgentStatus = {
  phase: "starting",
  cliVersion: null,
  auth: { kind: "unknown" },
  providers: (["codex", "claude", "opencode"] as const).map((id) => ({
    id,
    state: "not-started" as const,
    version: null,
    message: null,
  })),
  capabilities: { chat: "unavailable", browser: "unavailable", computerUse: "unavailable" },
  message: "The AI tools are starting…",
  fullAccess: true,
};

const FALLBACK_UPDATE_STATUS: UpdateStatus = {
  phase: "unsupported",
  currentVersion: "",
  availableVersion: null,
  progress: null,
  checkedAt: null,
  message: null,
};

type PromptEvent = Extract<AgentEvent, { type: "prompt" }>;
type BrowserShowEvent = Extract<AgentEvent, { type: "browser-show" }>;

const LEFT_PANEL_WIDTH_KEY = "sahkarmi:coworker-panel-width";
const LEFT_PANEL_COLLAPSED_KEY = "sahkarmi:left-panel-collapsed";
const LEFT_PANEL_DEFAULT = 256;
const LEFT_PANEL_MIN = 208;
const LEFT_PANEL_MAX = 480;

/** Ready-made answers to "what should this coworker focus on?". */
const ONBOARDING_PROFILES: Record<
  string,
  { role: string; description: string; firstMessage: string }
> = {
  Accounts: {
    role: "Accounts",
    description:
      "Handles invoices, bookkeeping, taxes, payment follow-ups and reconciliations. Never makes a payment without approval.",
    firstMessage:
      "You're my accounts coworker. Start by asking what books, invoices and payment follow-ups I need help with.",
  },
  Sales: {
    role: "Sales",
    description:
      "Researches leads, drafts outreach and follow-ups, and keeps the pipeline current. Asks for approval before contacting customers.",
    firstMessage:
      "You're my sales coworker. Ask me about my products, ideal customers and current pipeline.",
  },
  Support: {
    role: "Support",
    description:
      "Triages customer queries and drafts polite replies in the customer's language. Asks for approval before replying to customers.",
    firstMessage:
      "You're my customer support coworker. Ask how customers reach us and what questions come up most.",
  },
};

function readCollapsedPanel(): boolean {
  try {
    return window.localStorage.getItem(LEFT_PANEL_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

const EMPTY_TAKEOVER: BrowserTakeoverState = { humanInControl: false, requests: [] };

/** Chat notes that say a message waits for a turn slot; removed when the turn starts. */
const WAIT_NOTE_PREFIX = "wait-";
/** "This takes longer than usual": true only while the turn runs, so it goes when it ends. */
const SLOW_NOTE_PREFIX = "slow-";
/** An AI's everyday name in a sentence ("ChatGPT reached its limit"). */
const aiName = (provider: AgentProviderId) =>
  provider === "codex"
    ? "ChatGPT"
    : provider === "opencode" && language() !== "en"
      ? noteWord("freeAi")
      : provider === "antigravity"
        ? "Gemini"
        : PROVIDER_LABELS[provider];
const WAIT_KEYS = {
  memory: "waitMemory",
  "memory-limit": "waitMemoryLimit",
  busy: "waitTurn",
} as const;
/** A note that only tells (the team took the job): never a red "Couldn't finish". */
const INFO_NOTE_PREFIX = "info-";
/** The same work is under way again: the fault before it is not shown any more. */
const GOES_ON = new Set([
  "transient_retry",
  "fallback_model",
  "task_continues",
  "chat_renewed",
  "step_hung_goes_on",
]);
/** Sahkarmi goes on by itself after these: a note, not "Something went wrong" (A20). */
const CALM_NOTES = new Set([
  "transient_retry",
  "mcp_safety_handoff",
  "delivery_start_unconfirmed",
  "delivery_waits_for_sign_in",
  "context_compaction_timeout",
  "context_compaction_failed",
]);

/** Asks already announced with a system notice; ids that left the list are forgotten. */
const announcedPermissionAsks = new Set<string>();

/**
 * A page in a coworker's browser asked for the microphone, camera or screen. The card sits at the
 * bottom left; an owner watching the meeting itself, or another app, missed it and the page then
 * treated the device as blocked. A system notice in the owner's language says what is asked.
 */
function announcePermissionAsks(asks: BrowserPermissionAsk[]): void {
  const live = new Set(asks.map((ask) => ask.id));
  for (const id of announcedPermissionAsks) if (!live.has(id)) announcedPermissionAsks.delete(id);
  for (const ask of asks) {
    if (announcedPermissionAsks.has(ask.id)) continue;
    announcedPermissionAsks.add(ask.id);
    const kinds = ask.kinds.map((kind) => t(KIND_TEXT[kind]).toLowerCase()).join(", ");
    void window.sahkarmi?.systemNotice
      ?.show({
        title: t("bpNoticeTitle", { site: plainSite(ask.site), kinds }),
        body: t("bpNoticeBody"),
      })
      .catch(() => undefined);
  }
}

export function App() {
  const [botList, setBotList] = createSignal<BotProfile[]>([]);
  const [knownModels, setModelOptions] = createSignal<AgentModelOption[]>([]);
  // The service names the free model in English; here it reads in the owner's language.
  const modelOptions = createMemo(() =>
    language() === "en"
      ? knownModels()
      : knownModels().map((option) =>
          option.id === "opencode-free" ? { ...option, name: noteWord("freeModel") } : option,
        ),
  );
  // The daily usage picture asks the window two things: the usual Quick/Careful/Free, the brief.
  createEffect(() => {
    const bot = activeBot();
    noteUsagePrefs({
      mode: modeOfModel(bot?.model, agentStatus(), modelOptions()),
      brief: readBriefPhone().on,
    });
  });
  // The light way: this computer's step decides the window's light look (data-light).
  onMount(() => void loadComputerStep());
  // A failure note's "Sahkarmi Pro" link (ProOffer): open Settings on the Pro offer.
  onMount(() => {
    const openPro = () => {
      rememberSettingsSection("pro");
      setView("settings");
    };
    window.addEventListener("sahkarmi:open-pro", openPro);
    onCleanup(() => window.removeEventListener("sahkarmi:open-pro", openPro));
  });
  const openScreenAtStart = readOpenScreen();
  const [activeBotId, setActiveBotId] = createSignal(openScreenAtStart?.botId ?? "");
  createEffect(() => saveOpenScreen({ botId: activeBotId() }));
  /** Chat lines from the backend, per coworker. */
  const [memoryCrowd, setMemoryCrowd] = createSignal<MemoryCrowd | null>(null);
  const [liveMessages, setLiveMessages] = createSignal<Record<string, BotMessage[]>>({});
  /** When each running task began, for the receipt line. */
  const turnStarts = new Map<string, number>();
  /** Notes the app adds itself (errors, notices, learned items), per coworker. */
  const [uiErrors, setUiErrors] = createSignal<Record<string, BotMessage[]>>({});
  /** Messages on screen from the moment you press Send until the coworker's queue has them. */
  const [pendingSends, setPendingSends] = createSignal<Record<string, BotMessage[]>>({});
  const [plans, setPlans] = createSignal<Record<string, TurnPlan | null>>({});
  // One plain line per working coworker: "Step 2 of 4: Checking the GST numbers".
  const planLines = createMemo(() => {
    const lines: Record<string, string | null> = {};
    for (const [botId, plan] of Object.entries(plans())) {
      lines[botId] = planStatusLine(
        plan,
        t("planStepLine", { step: "{step}", total: "{total}", text: "{text}" }),
      );
    }
    return lines;
  });
  let sendSequence = 0;
  const [conversationLoaded, setConversationLoaded] = createSignal<Record<string, boolean>>({});
  const [conversationRevisions, setConversationRevisions] = createSignal<Record<string, number>>(
    {},
  );
  const [activeTurns, setActiveTurns] = createSignal<Record<string, string | null>>({});
  /** Problems the owner has looked at: that coworker is not red for them any more. */
  const [seenTrouble, setSeenTrouble] = createSignal<Record<string, SeenTrouble>>(
    readSeenTrouble(),
  );
  const [succeeded, setSucceeded] = createSignal<Record<string, number>>({});
  const [unreadReplies, setUnreadReplies] = createSignal<Record<string, number>>({});
  const [recentReplies, setRecentReplies] = createSignal<Record<string, boolean>>({});
  const [queues, setQueues] = createSignal<Record<string, QueueSnapshot>>({});
  const [browserTabs, setBrowserTabs] = createSignal<BrowserTab[]>([]);
  const [showRequest, setShowRequest] = createSignal<BrowserShowEvent | null>(null);
  const [activeBrowserTabId, setActiveBrowserTabId] = createSignal<string | null>(null);
  const [browserControlState, setBrowserControlState] = createSignal<BrowserControlState>({
    sessions: [],
  });
  const [creatingAgent, setCreatingAgent] = createSignal(false);
  const [settingsRequest, setSettingsRequest] = createSignal<{
    botId: string;
    nonce: number;
  } | null>(null);
  const [onboardingRequest, setOnboardingRequest] = createSignal<{
    botId: string;
    nonce: number;
  } | null>(null);
  const [prompts, setPrompts] = createSignal<Record<string, PromptEvent | undefined>>({});
  const [appInfo, setAppInfo] = createSignal<AppInfo | null>(null);
  const [agentStatus, setAgentStatus] = createSignal<AgentStatus>(FALLBACK_STATUS);
  const [, setAccountUsage] = createSignal<AccountUsage | null>(null);
  const [updateStatus, setUpdateStatus] = createSignal<UpdateStatus>(FALLBACK_UPDATE_STATUS);
  const [providerRefreshes, setProviderRefreshes] = createSignal<
    Partial<Record<AgentProviderId, ProviderRefresh>>
  >({});
  const [runtimeStatus, setRuntimeStatus] = createSignal<AiRuntimeStatus | null>(null);
  const [leftPanelWidth, setLeftPanelWidth] = createSignal(
    readPanelWidth(LEFT_PANEL_WIDTH_KEY, LEFT_PANEL_DEFAULT, LEFT_PANEL_MIN, LEFT_PANEL_MAX),
  );
  const [leftPanelCollapsed, setLeftPanelCollapsed] = createSignal(readCollapsedPanel());
  const [setupState, setSetupState] = createSignal<AppSetupState | null>(null);
  const [setupRead, setSetupRead] = createSignal(false);
  /** The provider review (InitialSetup opened again from Settings). */
  const [permissionsOpen, setPermissionsOpen] = createSignal(false);
  // Home right away when the simple home was on last time (or on a first run), so no other
  // screen is drawn first; the feature list corrects a wrong guess below.
  const startedOnHome = simpleHomeAtStart();
  // After a crash the window page loads again: it stays on the screen the owner had open.
  const reopened = openScreenAtStart?.view as CenterView | undefined;
  const [view, setViewSignal] = createSignal<CenterView>(
    reopened ?? (startedOnHome ? "home" : "coworker"),
  );
  createEffect(() => saveOpenScreen({ view: view() }));
  /** Opens a screen. A hub id (Simple rail) opens that hub on its last tab; tabs are remembered. */
  function setView(next: CenterView): void {
    const screen = isHub(next) ? hubEntry(next) : next;
    rememberHubTab(screen);
    // P2-6: counts which rail place was opened, for the menu order by use.
    const place = placeOf(screen);
    if (place) recordPlaceUse(place);
    if (screen === view()) return;
    withTransition("screen", () => setViewSignal(screen));
  }
  /** The hub whose tab bar shows above the screen (Simple mode, a hub with two or more tabs). */
  const currentHub = () => {
    if (!featureOn("simple-home")) return null;
    const hub = hubOf(view());
    return hub && hubTabs(hub).length > 1 ? hub : null;
  };
  // Anonymous usage data (unless switched off): which screen was opened, as a count.
  createEffect(() => {
    const opened = view();
    if (untrack(tourOpen)) return;
    if (usageSignalsChoice() === "on") noteSignal("screen", opened);
  });
  createEffect(() => {
    const opened = view();
    if (untrack(tourOpen)) return;
    void import("./usage-counts").then((counts) => counts.countViewChange(opened));
  });
  createEffect(() => {
    if (usageSignalsChoice() === "on") noteSignal("language", language());
  });
  // The feature list decides the landing screen; an owner who has already opened another
  // screen by then stays where they are.
  let landed = reopened !== undefined;
  createEffect(() => {
    if (landed || features().length === 0) return;
    landed = true;
    const guessed: CenterView = startedOnHome ? "home" : "coworker";
    const wanted: CenterView = featureOn("simple-home") ? "home" : "coworker";
    if (wanted !== guessed && untrack(view) === guessed) setView(wanted);
  });
  /** The Coworkers place shows the card page; opening a coworker shows its chat. */
  const [coworkerCards, setCoworkerCards] = createSignal(false);
  const [draftRequest, setDraftRequest] = createSignal<{
    botId: string;
    text: string;
    nonce: number;
  } | null>(null);
  // Coworkers without their own character show a different one of the five each.
  createEffect(() => assignTeamLooks(botList()));
  /** Every path into a chat (new coworker, tour, Help's "start a task"...) leaves the cards. */
  function showChat() {
    setCoworkerCards(false);
    setView("coworker");
  }
  // "Show office" switched off while the Office is open: back to the coworker's chat.
  createEffect(() => {
    if (!showOffice() && view() === "office") showChat();
  });
  /** A goal typed on Home and handed to Team projects. */
  const [teamGoal, setTeamGoal] = createSignal("");
  const [openGoalId, setOpenGoalId] = createSignal<string | null>(null);
  const openGoal = (runId: string) => {
    setOpenGoalId(runId);
    setView("orchestrator");
  };
  const [searchOpen, setSearchOpen] = createSignal(false);
  /** The palette shows only the chat commands when "/" in the message box opened it. */
  const [paletteChatOnly, setPaletteChatOnly] = createSignal(false);
  const [paletteQuery, setPaletteQuery] = createSignal("");
  createEffect(
    on(
      paletteRequest,
      (request) => {
        if (!request) return;
        setPaletteChatOnly(request.chatOnly);
        setPaletteQuery(request.query);
        withTransition("palette", () => setSearchOpen(true));
      },
      { defer: true },
    ),
  );
  const [botsLoaded, setBotsLoaded] = createSignal(false);
  const [tourOpen, setTourOpen] = createSignal(false);
  const composerDrafts = createSignal<ComposerDrafts>({});
  /** A coworker hidden from the list while its 8-second Undo window runs. */
  const [pendingDelete, setPendingDelete] = createSignal<{
    bot: BotProfile;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  /** A backup AI answered for a coworker whose chat is not open: why, in a small pop-up. */
  const [backupNote, setBackupNote] = createSignal<{ botId: string; text: string } | null>(null);
  let backupNoteTimer: ReturnType<typeof setTimeout> | undefined;
  function showBackupNote(botId: string, message: string) {
    if (botId === activeBotId() && view() === "coworker") return;
    clearTimeout(backupNoteTimer);
    setBackupNote({ botId, text: message });
    backupNoteTimer = setTimeout(() => setBackupNote(null), 12_000);
  }
  onCleanup(() => clearTimeout(backupNoteTimer));
  onCleanup(watchMilestones());
  // C6: the report also names the person's own tasks: what is done, what is stuck.
  const [workBrief, setWorkBrief] = createSignal<WorkBrief | null>(null);
  const [moneyTab, setMoneyTab] = createSignal<MoneyTab>("leaks");
  const loadWorkBrief = () =>
    import("./work-brief")
      .then((module) =>
        module.readWorkBrief({
          botIds: workspaceBots().map((bot) => bot.id),
          queues: queues(),
          approvals: approvals(),
        }),
      )
      .catch(() => null);
  createEffect(() => {
    if (view() !== "home" || briefHidden() || Object.keys(queues()).length === 0) return;
    void untrack(loadWorkBrief).then(setWorkBrief);
  });
  // The morning brief to the phone: checked each minute, sent once a day at the owner's time.
  const briefTimer = window.setInterval(() => {
    const send = window.sahkarmi.email?.sendBrief;
    if (!send || !readBriefPhone().on) return;
    const build = (work: WorkBrief | null) =>
      buildMorningBrief({
        schedules: schedules(),
        runs: routines().runs,
        waiting: needsYou(),
        work,
      });
    const time = (iso: string) =>
      new Intl.DateTimeFormat(language(), {
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(iso));
    // The phone gets today's warnings and chances in one line; Home has them as lines of its own.
    const businessLines = async () =>
      featureOn("money-leaks")
        ? (await import("./components/MoneyOnHome")).readLines(workspaces().activeWorkspaceId)
        : [];
    void import("./brief-to-phone").then((phone) =>
      phone.sendBriefWhenDue(() =>
        Promise.all([loadWorkBrief(), businessLines().catch(() => [])])
          .then(([work, business]) => ({ done: [], stuck: [], ...work, business }))
          .then((work) => send(phone.morningBriefText(build(work), time))),
      ),
    );
  }, 60_000);
  onCleanup(() => window.clearInterval(briefTimer));
  const [workspaces, setWorkspaces] = createSignal<WorkspaceState>({
    workspaces: [],
    activeWorkspaceId: "",
  });
  const [approvals, setApprovals] = createSignal<ApprovalRequest[]>([]);
  const [schedules, setSchedules] = createSignal<ScheduledTask[]>([]);
  const [routines, setRoutines] = createSignal<RoutinesState>({ routines: [], runs: [] });
  /** The job the owner last asked each coworker for, until that turn ends. */
  const ownerAsks = new Map<string, string>();
  /** The owner's last finished request per coworker, for "Do this every day?". */
  const lastOwnerAsk = new Map<string, string>();
  /** A Call (Live) is on: offers stay quiet. */
  const [liveOn, setLiveOn] = createSignal(false);
  onMount(() => {
    const stop = window.sahkarmi.live?.onHubState?.((state) => {
      setLiveOn(state.phase !== "off");
      if (state.phase !== "off")
        void import("./next-steps").then((steps) => steps.noteOpened("live"));
    });
    if (stop) onCleanup(stop);
  });
  /** "Do this every day?" waiting under a coworker's finished task. */
  const [routineOffers, setRoutineOffers] = createSignal<Record<string, RoutineOfferState>>({});
  const [phoneReady, setPhoneReady] = createSignal(false);
  const [briefHidden, setBriefHidden] = createSignal(false);
  const closeRoutineOffer = (botId: string) =>
    setRoutineOffers((current) => {
      const next = { ...current };
      delete next[botId];
      return next;
    });
  const [retries, setRetries] = createSignal<
    Record<string, { attempt: number | null; maxRetries: number | null } | null>
  >({});
  const [turnOutcomes, setTurnOutcomes] = createSignal<
    Record<string, { status: "completed" | "interrupted" | "failed"; at: number }>
  >({});
  const [takeover, setTakeover] = createSignal<BrowserTakeoverState>(EMPTY_TAKEOVER);
  const [secureInputs, setSecureInputs] = createSignal<SecureInputRequest[]>([]);
  const [permissionAsks, setPermissionAsks] = createSignal<BrowserPermissionAsk[]>([]);
  let pendingConversationChanges: ChatChange[] = [];
  /**
   * The last chat snapshot per coworker, kept up to date by per-message updates, so a tool step
   * changes one message instead of the main process sending the whole chat again.
   */
  const chatSnapshots = new Map<string, ConversationSnapshot>();
  /** How many of the newest messages each open chat shows; "Load earlier" adds more. */
  const [chatWindows, setChatWindows] = createSignal<Record<string, number>>({});
  const [earlierCounts, setEarlierCounts] = createSignal<Record<string, number>>({});
  const replyTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let conversationFrame: number | undefined;
  /** Set once a live browser event lands, so a slower start-up read cannot overwrite it. */
  let browserTabsFromEvent = false;
  let browserControlFromEvent = false;

  const workspaceBots = createMemo(() => {
    const workspaceId = workspaces().activeWorkspaceId;
    return workspaceId ? botList().filter((bot) => bot.workspaceId === workspaceId) : botList();
  });
  const activeBot = createMemo(() => {
    const team = workspaceBots();
    const id = activeBotId();
    return team.find((bot) => bot.id === id) ?? team[0];
  });
  const activeMessages = createMemo<BotMessage[]>(() => {
    const bot = activeBot();
    if (!bot) return [];
    return withNotes(
      [...(liveMessages()[bot.id] ?? []), ...(pendingSends()[bot.id] ?? [])],
      uiErrors()[bot.id] ?? [],
    );
  });

  onMount(() => {
    const bridge = window.sahkarmi;
    const stopAgentEvents = bridge.agent.onEvent(handleAgentEvent);
    const stopUpdateEvents = bridge.update.onEvent(setUpdateStatus);
    const stopRuntimeEvents = bridge.aiRuntime.onEvent(setRuntimeStatus);

    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        if (event.key === "Escape" && searchOpen()) setSearchOpen(false);
        return;
      }
      if (event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        setPaletteChatOnly(false);
        if (searchOpen()) setSearchOpen(false);
        else withTransition("palette", () => setSearchOpen(true));
        return;
      }
      if (key === "n" && !event.shiftKey) {
        event.preventDefault();
        setNamingCoworker(true);
        return;
      }
      if (event.key === ",") {
        event.preventDefault();
        setView("settings");
        return;
      }
      if (!event.shiftKey && /^[1-9]$/.test(event.key)) {
        const bot = workspaceBots()[Number(event.key) - 1];
        if (!bot) return;
        event.preventDefault();
        selectBot(bot.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    onCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      const pending = pendingDelete();
      if (pending) clearTimeout(pending.timer);
      stopAgentEvents();
      stopUpdateEvents();
      stopRuntimeEvents();
      if (conversationFrame !== undefined) cancelAnimationFrame(conversationFrame);
      conversationFrame = undefined;
      for (const timer of replyTimers.values()) clearTimeout(timer);
      replyTimers.clear();
    });

    // The window opens while the main process still starts its services: the first requests
    // wait for it to say it is ready (an older preload answers at once).
    void (window.sahkarmi.ready?.() ?? Promise.resolve()).then(() => {
      loadVoiceState();
      void loadFeatures();
      void loadEverything().finally(() => window.sahkarmi.firstScreenShown?.());
    });
    // The chat is the next screen after Home: fetch its code while the owner reads Home.
    if (untrack(view) === "home") {
      const warm = () => void import("./components/Conversation").catch(() => undefined);
      if ("requestIdleCallback" in window) window.requestIdleCallback(warm, { timeout: 2_000 });
      else setTimeout(warm, 400);
    }
  });

  /** The lists some screens show whole: a screen never says "nothing here" of an unread one (A20). */
  const reading = {
    approvals: createLoad(async () => setApprovals(await window.sahkarmi.approvals.list())),
    schedules: createLoad(async () => setSchedules(await window.sahkarmi.schedules.list())),
    routines: createLoad(async () => {
      if (window.sahkarmi.routines) setRoutines(await window.sahkarmi.routines.list());
    }),
  };

  /** Everything the window needs from the main process at start; each piece may fail alone. */
  async function loadEverything(): Promise<void> {
    const bridge = window.sahkarmi;
    const quietly = <T,>(request: () => Promise<T>, use: (value: T) => void) => {
      try {
        void request()
          .then(use)
          .catch(() => undefined);
      } catch {
        // A missing bridge method counts as a failed request.
      }
    };
    quietly(() => bridge.team.listWorkspaces(), setWorkspaces);
    for (const list of Object.values(reading)) void list.run();
    quietly(() => bridge.browser.getTakeover(), setTakeover);
    quietly(() => bridge.browser.listSecureInputs(), setSecureInputs);
    if (bridge.browser.permissionAsks)
      quietly(() => bridge.browser.permissionAsks?.() ?? Promise.resolve([]), setPermissionAsks);
    quietly(() => bridge.update.getStatus(), setUpdateStatus);
    quietly(() => bridge.aiRuntime.getStatus(), setRuntimeStatus);

    void bridge
      .getSetupState()
      .then(setSetupState)
      .catch(() => undefined)
      .finally(() => setSetupRead(true));

    await Promise.all([
      bridge
        .getAppInfo()
        .then((info) => {
          document.documentElement.dataset.platform = info.platform;
          setAppInfo(info);
        })
        .catch(() => setAppInfo({ name: "Sahkarmi", version: "unavailable", platform: "darwin" })),
      bridge.agent
        .getStatus()
        .then(setAgentStatus)
        .catch(() => undefined),
      bridge.agent
        .listModels()
        .then(setModelOptions)
        .catch(() => undefined),
      bridge.agent
        .listBots()
        .then((bots) => {
          applyStoredBots(bots);
          setBotsLoaded(true);
        })
        .catch((error: unknown) =>
          setAgentStatus((current) => ({
            ...current,
            message: errorText(error),
          })),
        ),
    ]);

    await Promise.all([
      bridge.browser
        .listTabs()
        .then((tabs) => {
          // A browser-changed event that arrived first is newer than this answer.
          if (browserTabsFromEvent) return;
          setBrowserTabs(tabs);
          if (activeBrowserTabId() === null) setActiveBrowserTabId(tabs[0]?.id ?? null);
        })
        .catch(() => undefined),
      bridge.browser
        .getControlState()
        .then((state) => {
          if (!browserControlFromEvent) setBrowserControlState(state);
        })
        .catch(() => undefined),
    ]);
  }

  const isAgentReady = createMemo(() => agentStatus().phase === "ready");
  // AIs connect one by one after start-up; a chat opened before its AI was up is read again.
  const connectedProviders = createMemo(() =>
    (agentStatus().providers ?? [])
      .filter((provider) => provider.state === "available")
      .map((provider) => provider.id)
      .join(","),
  );

  // Only this coworker's own AI coming up is a reason to read its chat again, not any provider.
  const activeProviderConnected = createMemo(() => {
    const model = botList().find((bot) => bot.id === activeBotId())?.model;
    if (!model) return false;
    return connectedProviders().split(",").includes(providerForModel(model));
  });

  // Opening a coworker, the agent becoming ready, or its own AI connecting: read the chat.
  createEffect(() => {
    const botId = activeBotId();
    isAgentReady();
    activeProviderConnected();
    if (botId) untrack(() => void readChat(botId));
  });

  // The open chat, while the window is in front: its AI stays up and its message goes first.
  const [windowInFront, setWindowInFront] = createSignal(document.hasFocus());
  const inFront = () => setWindowInFront(true);
  const behind = () => setWindowInFront(false);
  window.addEventListener("focus", inFront);
  window.addEventListener("blur", behind);
  onCleanup(() => {
    window.removeEventListener("focus", inFront);
    window.removeEventListener("blur", behind);
  });
  createEffect(() => {
    const botId = windowInFront() && view() === "coworker" ? activeBotId() || null : null;
    void window.sahkarmi.agent.setOnScreen?.(botId)?.catch(() => undefined);
  });

  /** Chats left some time ago keep only their last lines; opening one reads it in full again. */
  let recentChats: string[] = [];
  createEffect(() => {
    const botId = activeBotId();
    if (!botId) return;
    recentChats = noteOpened(recentChats, botId);
    untrack(() => {
      const chats = liveMessages();
      const lengths = Object.fromEntries(
        Object.entries(chats).map(([id, lines]) => [id, lines.length]),
      );
      const shorten = chatsToShorten(lengths, recentChats, (id) => Boolean(activeTurns()[id]));
      if (shorten.length === 0) return;
      const next = { ...chats };
      const earlier = { ...earlierCounts() };
      for (const id of shorten) {
        next[id] = (chats[id] ?? []).slice(-TAIL_LINES);
        const stored = chatSnapshots.get(id);
        if (!stored) continue;
        const cut = Math.max(0, stored.messages.length - TAIL_LINES);
        stored.messages = stored.messages.slice(cut);
        earlier[id] = (earlier[id] ?? 0) + cut;
      }
      batch(() => {
        setLiveMessages(next);
        setEarlierCounts(earlier);
        setChatWindows((current) =>
          Object.fromEntries(Object.entries(current).filter(([id]) => !shorten.includes(id))),
        );
      });
    });
  });

  /** Chats read ahead on hover (P1-10), used once by readChat if still fresh. */
  const warmedChats = new Map<
    string,
    {
      at: number;
      limit: number;
      data: Promise<
        [
          Awaited<ReturnType<typeof window.sahkarmi.agent.readConversation>>,
          Awaited<ReturnType<typeof window.sahkarmi.agent.listQueue>>,
        ]
      >;
    }
  >();
  const WARM_CHAT_MS = 5_000;

  function warmChat(botId: string): void {
    if (botId === untrack(activeBotId)) return;
    const earlier = warmedChats.get(botId);
    if (earlier && Date.now() - earlier.at < WARM_CHAT_MS) return;
    void Conversation.preload();
    const limit = untrack(chatWindows)[botId] ?? CHAT_WINDOW;
    const data = Promise.all([
      window.sahkarmi.agent.readConversation(botId, { limit }),
      window.sahkarmi.agent.listQueue(botId),
    ]);
    // A failed read ahead is simply forgotten; opening the chat reads it again.
    data.catch(() => warmedChats.delete(botId));
    warmedChats.set(botId, { at: Date.now(), limit, data });
  }

  async function readChat(botId: string): Promise<void> {
    const limit = untrack(chatWindows)[botId] ?? CHAT_WINDOW;
    const warmed = warmedChats.get(botId);
    warmedChats.delete(botId);
    const fresh = warmed && warmed.limit === limit && Date.now() - warmed.at < WARM_CHAT_MS;
    try {
      const [snapshot, queue] = await (fresh
        ? warmed.data
        : Promise.all([
            window.sahkarmi.agent.readConversation(botId, { limit }),
            window.sahkarmi.agent.listQueue(botId),
          ]));
      setQueues((current) => ({ ...current, [botId]: queue }));
      scheduleConversation(snapshot);
    } catch (error) {
      appendUiError(botId, error, noteWord("load"));
    }
  }

  /** "Load earlier": show the next older messages of this chat. */
  function loadEarlier(botId: string): Promise<void> {
    setChatWindows((current) => ({
      ...current,
      [botId]: (current[botId] ?? CHAT_WINDOW) + CHAT_WINDOW,
    }));
    return readChat(botId);
  }

  function providerKey(status: AgentStatus): string {
    return (status.providers ?? []).map((provider) => `${provider.id}:${provider.state}`).join(",");
  }

  function noteTitle(): string {
    return noteWord("notice");
  }

  function handleAgentEvent(event: AgentEvent) {
    switch (event.type) {
      case "provider-models-refreshed":
        setProviderRefreshes((current) => ({
          ...current,
          [event.provider]: {
            checkedAt: event.checkedAt,
            addedModels: (current[event.provider]?.addedModels ?? 0) + event.addedModels,
          },
        }));
        return;
      case "models-changed":
        setModelOptions(event.models);
        return;
      case "status": {
        const before = agentStatus();
        setAgentStatus(event.status);
        const providersChanged = providerKey(before) !== providerKey(event.status);
        if (providersChanged) void loadFeatures();
        if (event.status.phase === "ready" && (before.phase !== "ready" || providersChanged)) {
          void window.sahkarmi.agent
            .listModels()
            .then(setModelOptions)
            .catch(() => undefined);
        }
        return;
      }
      case "usage-changed":
        setAccountUsage(event.usage);
        return;
      case "bots-changed":
        applyStoredBots(event.bots);
        return;
      case "conversation":
        clearRetry(event.snapshot.botId);
        scheduleConversation(event.snapshot);
        return;
      case "conversation-delta":
        clearRetry(event.botId);
        applyConversationDelta(event);
        return;
      case "message-upsert":
        clearRetry(event.botId);
        scheduleConversationChange(event.botId, event.revision, () => applyMessageUpsert(event));
        return;
      case "turn-retrying":
        setRetries((current) => ({
          ...current,
          [event.botId]: { attempt: event.attempt, maxRetries: event.maxRetries },
        }));
        return;
      case "memory-crowded":
        setMemoryCrowd(event.crowd);
        return;
      case "queue-changed":
        setQueues((current) => ({ ...current, [event.snapshot.botId]: event.snapshot }));
        return;
      case "browser-changed":
        browserTabsFromEvent = true;
        setBrowserTabs(event.tabs);
        setActiveBrowserTabId(event.activeTabId);
        return;
      case "browser-show":
        // Only in the chat the owner has open: another coworker never takes the screen.
        if (view() === "coworker" && activeBotId() === event.botId) setShowRequest(event);
        else void window.sahkarmi.browser.answerShow?.(event.requestId, false);
        return;
      case "browser-control-changed":
        browserControlFromEvent = true;
        setBrowserControlState(event.state);
        return;
      case "browser-takeover-changed":
        for (const ask of event.state.requests) {
          const request = lastRequests.get(ask.botId);
          const page = browserTabs().find((tab) => tab.id === ask.tabId)?.url;
          if (request && page) stoppedAt(ask.botId, request, page, localDay(new Date()));
        }
        setTakeover(event.state);
        return;
      case "secure-inputs-changed":
        setSecureInputs(event.requests);
        return;
      case "browser-permission-asks":
        announcePermissionAsks(event.asks);
        setPermissionAsks(event.asks);
        return;
      case "workspaces-changed":
        setWorkspaces(event.state);
        return;
      case "schedules-changed":
        setSchedules(event.schedules);
        reading.schedules.arrived();
        return;
      case "routines-changed": {
        const before = new Set(
          routines()
            .runs.filter((run) => run.status !== "running")
            .map((run) => run.id),
        );
        setRoutines(event.state);
        reading.routines.arrived();
        if (
          event.state.runs.some(
            (run) =>
              run.status === "done" &&
              !before.has(run.id) &&
              run.trigger !== "manual" &&
              run.trigger !== "rerun",
          )
        )
          noteRoutineBySelf();
        return;
      }
      case "approvals-changed":
        setApprovals((current) => stableApprovals(current, event.approvals));
        reading.approvals.arrived();
        return;
      case "open-requested": {
        const botId = event.botId;
        if (botId && botList().some((bot) => bot.id === botId)) {
          selectBot(botId);
        } else if (event.approvalId) {
          setView("approvals");
        }
        return;
      }
      case "turn-started":
        turnStarts.set(event.turnId, Date.now());
        if (firstSample?.botId === event.botId && firstSample.turnId === null) {
          firstSample.turnId = event.turnId;
        }
        clearRetry(event.botId);
        clearWaitNotes(event.botId);
        clearRecentReply(event.botId);
        setActiveTurns((current) => ({ ...current, [event.botId]: event.turnId }));
        return;
      case "turn-completed": {
        const botId = event.botId;
        clearRetry(botId);
        clearWaitNotes(botId, SLOW_NOTE_PREFIX);
        setTurnOutcomes((current) => ({
          ...current,
          [botId]: { status: outcomeStatus(event.status), at: Date.now() },
        }));
        setActiveTurns((current) => ({ ...current, [botId]: null }));
        const startedAt = turnStarts.get(event.turnId);
        turnStarts.delete(event.turnId);
        if (event.status !== "interrupted") afterFix(botId, event.status === "completed");
        const request = lastRequests.get(botId);
        if (event.status === "completed" && request) {
          wentThrough(botId, request, localDay(new Date()));
        }
        if (event.status !== "completed") {
          if (firstSample?.botId === botId && firstSample.turnId === event.turnId)
            firstSample = null;
          return;
        }
        setSucceeded((current) => ({ ...current, [botId]: Date.now() }));
        if (!event.quiet && startedAt) addReceipt(botId, event.turnId, startedAt);
        if (!event.quiet) announceJobDone();
        // What the person's own history says: the usual next job, and is this a daily one by now?
        const learned: Promise<AfterTask> = event.quiet
          ? Promise.resolve(NOTHING_LEARNED)
          : (window.sahkarmi.intelligence
              ?.afterTask?.({ botId, turnId: event.turnId })
              ?.catch(() => NOTHING_LEARNED) ?? Promise.resolve(NOTHING_LEARNED));
        if (!event.quiet && nextStepsOn()) {
          const away = Boolean(
            startedAt && Date.now() - startedAt > 120_000 && !document.hasFocus(),
          );
          void import("./next-steps").then((steps) => steps.noteFinished());
          void learned.then(({ next }) =>
            setOfferFor({ botId, taskId: event.turnId, away, usual: next }),
          );
        }
        const bot = botList().find((candidate) => candidate.id === botId);
        const watching = activeBot()?.id === botId && document.hasFocus();
        if (finishSound() && bot?.notifications !== false && !watching) playFinishSound();
        markReplyCompleted(botId);
        readReplyAloud(botId);
        const ask = ownerAsks.get(botId);
        ownerAsks.delete(botId);
        if (ask) lastOwnerAsk.set(botId, ask);
        // The sample job finished: its one next step is the owner's own file (no routine offer).
        if (firstSample?.botId === botId && firstSample.turnId === event.turnId) {
          setOwnDataLine(firstSample.own ?? null);
          firstSample = null;
          noteUsageEvent({
            name: "feature_used",
            fields: { feature: "first-result", action: "finished" },
          });
          setFirstNext(botId);
          return;
        }
        if (!ask || !featureOn("schedules")) return;
        void learned.then(({ days }) => {
          if (!shouldOfferRoutine({ botId, text: ask, schedules: schedules(), days })) return;
          noteRoutineOfferShown(botId);
          void window.sahkarmi.telegram
            ?.status()
            .then((status) => setPhoneReady(status.paired))
            .catch(() => setPhoneReady(false));
          setRoutineOffers((current) => ({ ...current, [botId]: { botId, text: ask } }));
        });
        return;
      }
      case "prompt":
        setPrompts((current) => ({ ...current, [event.botId]: event }));
        return;
      case "learned": {
        const time = Date.now();
        addChatNote(event.botId, {
          id: `learned-${event.source}-${event.id}-${time}`,
          author: "bot",
          body:
            event.source === "skill"
              ? t("learnedSkill", { text: event.text })
              : event.source === "rule"
                ? memoryWord("asks", { text: event.text })
                : t("learnedMemory", { text: event.text }),
          time: formatTime(new Date(time).toISOString()),
          ...(event.source === "rule" ? {} : { status: t("learnedStatus") }),
          learned: { source: event.source, id: event.id, workspaceId: event.workspaceId },
        });
        return;
      }
      case "notice": {
        if (event.code === "work_stopped") {
          addChatNote(event.botId, {
            id: `${INFO_NOTE_PREFIX}${Date.now()}-${Math.random()}`,
            author: "bot",
            body: t("workStopped"),
            time: formatTime(new Date().toISOString()),
            status: noteTitle(),
            fix: "ai-error",
            resume: true,
          });
          return;
        }
        const waiting = event.code === "waiting_for_turn_slot";
        if (event.ruleStop) {
          const { id, name, action } = event.ruleStop;
          addChatNote(event.botId, {
            id: `rule-stop-${id}-${Date.now()}`,
            author: "bot",
            body: ruleStopWord("stopped", { rule: name, what: ruleStopWord(action) }),
            time: formatTime(new Date().toISOString()),
            ruleStop: { id },
          });
          return;
        }
        // Why it waits, or which AI took over, in the person's language (A9 point 1, C2).
        const text = event.tokenLimit
          ? aiWord(event.tokenLimit.stopped ? "task-limit" : "period-limit", {
              n: event.tokenLimit.limit.toLocaleString(language()),
            })
          : event.slow
            ? [
                morningWord("slow", {
                  minutes: event.slow.minutes.toLocaleString(language()),
                  usual: event.slow.usual.toLocaleString(language()),
                }),
                event.slow.step ? morningWord("slow-step", { step: event.slow.step }) : "",
              ]
                .join(" ")
                .trim()
            : event.toolsLeft
              ? toolWord(event.toolsLeft.why, {
                  ai: aiName(event.toolsLeft.ai),
                  names: event.toolsLeft.names,
                  can: event.toolsLeft.can,
                })
              : event.code === "ai_kept_here"
                ? aiWord("kept-here")
                : event.wait
                  ? t(WAIT_KEYS[event.wait.reason], { working: String(event.wait.working) })
                  : event.switched
                    ? t(
                        event.switched.goOn
                          ? "aiSwitchedGoOn"
                          : event.switched.resend
                            ? "aiSwitchedResend"
                            : "aiSwitchedOn",
                        { from: aiName(event.switched.from), to: aiName(event.switched.to) },
                      )
                    : event.code === "chat_compressed"
                      ? t("chatCompressed")
                      : event.stepHung
                        ? t(event.stepHung.goesOn ? "stepHungOn" : "stepHungEnd", {
                            step: event.stepHung.step,
                            count: String(event.stepHung.minutes),
                          })
                        : event.code === "task_continues"
                          ? t("taskContinues")
                          : event.rerouted
                            ? t("scheduleRerouted", {
                                from: event.rerouted.from,
                                to: event.rerouted.to,
                                times: String(event.rerouted.times),
                              })
                            : event.message;
        const rerouted = event.rerouted;
        if (rerouted) {
          const undo = () =>
            void window.sahkarmi.intelligence
              ?.keepSchedule(rerouted.scheduleId)
              .catch(() => showToast({ text: t("toastSaveFailed"), tone: "error" }));
          showToast({ text, undo }, 15_000);
        }
        appendUiError(
          event.botId,
          text,
          noteTitle(),
          waiting ? WAIT_NOTE_PREFIX : event.slow ? SLOW_NOTE_PREFIX : INFO_NOTE_PREFIX,
          undefined,
          GOES_ON.has(event.code) || Boolean(event.switched?.resend),
        );
        if (event.code === "ai_switched") {
          showBackupNote(event.botId, text);
          void import("./next-steps").then((steps) => steps.noteTimes("switched"));
        }
        return;
      }
      case "error": {
        if (!event.botId) return;
        if (event.code === "fallback_model") {
          appendUiError(
            event.botId,
            event.message,
            noteTitle(),
            INFO_NOTE_PREFIX,
            undefined,
            GOES_ON.has(event.code),
          );
          showBackupNote(event.botId, event.message);
        } else if (CALM_NOTES.has(event.code)) {
          appendUiError(
            event.botId,
            event.message,
            noteTitle(),
            INFO_NOTE_PREFIX,
            undefined,
            GOES_ON.has(event.code),
          );
        } else {
          // A plain line with one next step goes above the AI's own words.
          appendUiError(
            event.botId,
            event.message,
            noteWord("error"),
            undefined,
            event.reason,
            false,
            event.begun,
          );
        }
        return;
      }
      default:
        return;
    }
  }

  function clearRetry(botId: string) {
    if (!retries()[botId]) return;
    setRetries((current) => ({ ...current, [botId]: null }));
  }

  function applyStoredBots(stored: BotSummary[]) {
    const known = new Map(botList().map((bot) => [bot.id, bot]));
    const next = batch(() =>
      stored.map((summary) => {
        const profile = toBotProfile(summary);
        const existing = known.get(summary.id);
        if (!existing) return createMutable(profile);
        copyChangedFields(existing, profile);
        return existing;
      }),
    );
    batch(() => {
      setBotList(next);
      setActiveBotId((current) =>
        next.some((bot) => bot.id === current) ? current : (next[0]?.id ?? ""),
      );
    });

    const withoutQueue = next.filter((bot) => !queues()[bot.id]);
    if (withoutQueue.length === 0) return;
    void Promise.all(
      withoutQueue.map((bot) =>
        window.sahkarmi.agent
          .listQueue(bot.id)
          .then((queue) => [bot.id, queue] as const)
          .catch(() => null),
      ),
    ).then((answers) => {
      const found: Record<string, QueueSnapshot> = {};
      for (const answer of answers) if (answer) found[answer[0]] = answer[1];
      if (Object.keys(found).length > 0) setQueues((current) => ({ ...current, ...found }));
    });
  }

  /** Queues a chat change; the small ones run together on the next frame (chat-changes.ts). */
  function scheduleConversationChange(
    botId: string,
    revision: number,
    apply: () => void,
    whole = false,
  ) {
    pendingConversationChanges.push({ botId, revision, apply, whole });
    nextConversationFrame();
  }
  function nextConversationFrame() {
    if (conversationFrame !== undefined || pendingConversationChanges.length === 0) return;
    conversationFrame = requestAnimationFrame(() => {
      conversationFrame = undefined;
      const { now, later } = chatChangesFor(pendingConversationChanges, activeBotId());
      pendingConversationChanges = later;
      batch(() => {
        for (const change of now) change.apply();
      });
      nextConversationFrame();
    });
  }

  /** A full snapshot makes older queued changes of the same chat pointless. */
  function scheduleConversation(snapshot: ConversationSnapshot) {
    for (let index = pendingConversationChanges.length - 1; index >= 0; index -= 1) {
      const change = pendingConversationChanges[index];
      if (change && change.botId === snapshot.botId && change.revision <= snapshot.revision) {
        pendingConversationChanges.splice(index, 1);
      }
    }
    const apply = () => applyConversation(snapshot);
    scheduleConversationChange(snapshot.botId, snapshot.revision, apply, true);
  }

  function applyConversationDelta(event: Extract<AgentEvent, { type: "conversation-delta" }>) {
    scheduleConversationChange(event.botId, event.revision, () => {
      const botId = event.botId;
      const applied = conversationRevisions()[botId];
      if (applied !== undefined && event.revision <= applied) return;
      setConversationRevisions((current) => ({ ...current, [botId]: event.revision }));

      const stored = chatSnapshots.get(botId);
      if (stored) {
        stored.revision = event.revision;
        const message = stored.messages.find((candidate) => candidate.id === event.messageId);
        if (message) {
          message.text += event.delta;
          message.status = "streaming";
        } else {
          stored.messages.push({
            id: event.messageId,
            author: "assistant",
            text: event.delta,
            createdAt: event.createdAt,
            status: "streaming",
            itemType: "agentMessage",
            turnId: event.turnId,
          });
        }
      }

      const loaded = conversationLoaded()[botId] === true;
      const line = (liveMessages()[botId] ?? []).find(
        (candidate) => candidate.id === event.messageId,
      );
      if (line) {
        line.body += event.delta;
        line.streaming = true;
      } else {
        const added = createMutable<BotMessage>({
          id: event.messageId,
          author: "bot",
          body: event.delta,
          time: formatTime(event.createdAt),
          streaming: true,
          kind: "text",
          turnId: event.turnId,
          animate: loaded,
        });
        setLiveMessages((current) => ({ ...current, [botId]: [...(current[botId] ?? []), added] }));
      }
      if (!loaded) setConversationLoaded((current) => ({ ...current, [botId]: true }));
    });
  }

  /**
   * One message (or the plan) changed mid-turn. Applied to the stored chat, which is then shown
   * as usual. A chat this window never loaded is skipped: it is read in full when opened.
   */
  function applyMessageUpsert(event: Extract<AgentEvent, { type: "message-upsert" }>) {
    const botId = event.botId;
    const stored = chatSnapshots.get(botId);
    if (!stored || event.revision <= (conversationRevisions()[botId] ?? -1)) return;
    stored.revision = event.revision;
    stored.activeTurnId = event.activeTurnId;
    stored.threadId = event.threadId;
    if (event.message) {
      const message = event.message;
      const before = stored.messages.findIndex((candidate) => candidate.id === message.id);
      upsertMessage(stored.messages, message, event.afterId ?? null);
      const after = stored.messages.findIndex((candidate) => candidate.id === message.id);
      // A message already on screen, still in its place (a tool step finishing, a reply
      // settling): change that one line instead of rebuilding the whole chat.
      if (before >= 0 && before === after && updateOneLine(botId, message)) {
        setConversationRevisions((current) => ({ ...current, [botId]: event.revision }));
        if (activeTurns()[botId] !== event.activeTurnId) {
          setActiveTurns((current) => ({ ...current, [botId]: event.activeTurnId }));
        }
        return;
      }
    } else if (event.plan !== undefined) {
      stored.plan = event.plan;
    }
    applyConversation(stored);
  }

  /** Updates the one chat line that shows this message; false when the chat must be rebuilt. */
  function updateOneLine(botId: string, message: ConversationMessage): boolean {
    const lines = toBotMessages([message]);
    const line = lines[0];
    // Commentary folds into a per-turn thinking line with other messages: rebuild for those.
    if (lines.length !== 1 || !line || line.kind === "thinking") return false;
    const existing = (liveMessages()[botId] ?? []).find((candidate) => candidate.id === line.id);
    if (!existing || existing.kind === "thinking") return false;
    // Citations come from the owner's message above it, which this single conversion lacks.
    if (!line.citations?.length && existing.citations?.length) line.citations = existing.citations;
    if (!botMessagesEqual(existing, line)) copyChangedFields(existing, line);
    return true;
  }

  function applyConversation(snapshot: ConversationSnapshot) {
    const botId = snapshot.botId;
    const applied = conversationRevisions()[botId];
    if (applied !== undefined && snapshot.revision < applied) return;

    chatSnapshots.set(botId, snapshot);
    const earlier = snapshot.earlierCount ?? 0;
    if (earlierCounts()[botId] !== earlier) {
      setEarlierCounts((current) => ({ ...current, [botId]: earlier }));
    }
    const firstLoad = conversationLoaded()[botId] !== true;
    setConversationRevisions((current) => ({ ...current, [botId]: snapshot.revision }));
    const plan = snapshot.plan ?? null;
    if (JSON.stringify(plans()[botId] ?? null) !== JSON.stringify(plan)) {
      setPlans((current) => ({ ...current, [botId]: plan }));
    }

    const onScreen = liveMessages()[botId] ?? [];
    const byId = new Map(onScreen.map((line) => [line.id, line]));
    const lines = retainThinkingMessages(onScreen, toBotMessages(snapshot.messages)).map((line) => {
      const existing = byId.get(line.id);
      if (existing) {
        if (!botMessagesEqual(existing, line)) copyChangedFields(existing, line);
        return existing;
      }
      return createMutable<BotMessage>({ ...line, animate: !firstLoad });
    });
    const unchanged =
      lines.length === onScreen.length && lines.every((line, index) => line === onScreen[index]);
    if (!unchanged) setLiveMessages((current) => ({ ...current, [botId]: lines }));

    if (firstLoad) setConversationLoaded((current) => ({ ...current, [botId]: true }));
    if (activeTurns()[botId] !== snapshot.activeTurnId) {
      setActiveTurns((current) => ({ ...current, [botId]: snapshot.activeTurnId }));
    }
  }

  /** "+" asks for the name first, so no empty coworker is ever added (A14 row 17). */
  const [namingCoworker, setNamingCoworker] = createSignal(false);

  async function createAgent(name: string): Promise<void> {
    if (creatingAgent()) return;
    setCreatingAgent(true);
    try {
      const summary = await window.sahkarmi.agent.createBot(
        workspaces().activeWorkspaceId || undefined,
        name,
      );
      const profile = createMutable(toBotProfile(summary));
      setBotList((current) => [profile, ...current.filter((bot) => bot.id !== profile.id)]);
      // The first coworker of a workspace becomes its CEO, so the workspace list changed too.
      try {
        void window.sahkarmi.team
          ?.listWorkspaces?.()
          .then(setWorkspaces)
          .catch(() => undefined);
      } catch {
        // Older bridges cannot list workspaces.
      }
      batch(() => {
        setLiveMessages((current) => ({ ...current, [profile.id]: [] }));
        setConversationLoaded((current) => ({ ...current, [profile.id]: true }));
        showChat();
        setActiveBotId(profile.id);
        setOnboardingRequest({ botId: profile.id, nonce: Date.now() });
      });
    } finally {
      setCreatingAgent(false);
    }
  }

  /** Creates a real coworker from a Marketplace entry, with its remit already set. */
  async function addMarketplaceAgent(agent: MarketplaceAgent): Promise<string> {
    const stored = await window.sahkarmi.agent.createBot(
      workspaces().activeWorkspaceId || undefined,
      undefined,
      `${agent.name}. ${agent.role ?? ""}`,
    );
    // The catalog loads with the Marketplace, not with the first screen.
    const { coworkerFromTemplate } = await import("../../shared/agent-catalog");
    const updated = await window.sahkarmi.agent.updateBot({
      botId: stored.id,
      ...coworkerFromTemplate(agent),
    });
    const profile = createMutable(toBotProfile(updated));
    setBotList((current) => [profile, ...current.filter((item) => item.id !== profile.id)]);
    setLiveMessages((current) => ({ ...current, [profile.id]: [] }));
    setConversationLoaded((current) => ({ ...current, [profile.id]: true }));
    return profile.id;
  }

  setSuggestionPlaces({
    addCoworker: addMarketplaceAgent,
    openSettings: (section) => {
      rememberSettingsSection(section);
      setView("settings");
    },
    openConnections: () => setView("connections"),
  });

  /**
   * C1: the three suggested coworkers are made, and the first starts a small real job at once
   * with the person's own line, so a result shows within the first minute.
   */
  async function createTeamFromLine(team: MarketplaceAgent[], line: string): Promise<void> {
    const ids: string[] = [];
    for (const agent of team) ids.push(await addMarketplaceAgent(agent));
    const first = ids[0];
    if (!first) return;
    const { firstJobText } = await import("./components/TeamFromLine");
    await sendMessageToBot(first, firstJobText(line), [], null, false, false, { start: "typed" });
    selectBot(first);
    setTeamAis({ fresh: ids });
  }

  /** The sheet that shares a coworker as a file, or shows a file before it is added (C8). */
  const [packSheet, setPackSheet] = createSignal<{ source?: PackSource; pack?: Pack } | null>(null);
  const showPack = (read: Promise<Pack | null> | undefined) =>
    void read
      ?.then((pack) => pack && setPackSheet({ pack }))
      .catch(async (error) => {
        const { errorText } = await import("./failure-note");
        showToast({ text: errorText(error), tone: "error" });
      });
  const openPackFile = () => showPack(window.sahkarmi.packs?.open());
  onMount(() => {
    const read = () => showPack(window.sahkarmi.packs?.waiting());
    read();
    const stop = window.sahkarmi.packs?.onWaiting(read);
    onCleanup(() => stop?.());
  });

  /** The sheet "AIs for this team"; `fresh` are coworkers just made together (A12 point 3). */
  const [teamAis, setTeamAis] = createSignal<{ fresh?: string[] } | null>(null);
  const activeWorkspace = () =>
    workspaces().workspaces.find((item) => item.id === workspaces().activeWorkspaceId);

  /** The Tasks view lists recent work across the whole team, so it loads every queue. */
  createEffect(() => {
    if (view() !== "tasks" && view() !== "board") return;
    // Kept for a moment and put in together: one change of the window, not one per coworker.
    const read: Record<string, QueueSnapshot> = {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      timer = undefined;
      const ready = { ...read };
      for (const id of Object.keys(ready)) delete read[id];
      setQueues((current) => ({ ...current, ...ready }));
    };
    for (const bot of untrack(workspaceBots)) {
      void window.sahkarmi.agent
        .listQueue(bot.id)
        .then((queue) => {
          read[bot.id] = queue;
          timer ??= setTimeout(show, 16);
        })
        .catch(() => undefined);
    }
  });

  function openAiSettings() {
    rememberSettingsSection("ai");
    setView("settings");
  }

  // Open Dive runs in its own pop-up window; this window tells it what it must know (B0).
  const openDive = openDiveHost({
    bots: botList,
    activeBotId,
    messages: (botId) => liveMessages()[botId] ?? [],
    activeTurn: (botId) => activeTurns()[botId],
    approvals: () => pendingApprovals(),
    waiting: () => needsYou(),
    secureWaiting: () => secureInputs().length > 0,
    openChat: selectBot,
    learn: () => {
      askToLearn();
      setView("workflows");
    },
  });

  function selectBot(botId: string) {
    setCoworkerCards(false);
    const bot = botList().find((candidate) => candidate.id === botId);
    if (bot && bot.workspaceId !== workspaces().activeWorkspaceId) {
      void selectWorkspace(bot.workspaceId).catch(() => undefined);
    }
    batch(() => {
      setView("coworker");
      clearReplyIndicators(botId);
      // Seen: the chat that opens now, and the one the owner looked at until now.
      const before = activeBotId();
      if (before && before !== botId) sawTrouble(before);
      sawTrouble(botId);
      setActiveBotId(botId);
    });
  }

  /** Settings → Voice → Read replies aloud: only for the chat that is open. */
  function readReplyAloud(botId: string) {
    if (!voiceState()?.settings.readAloud || activeBotId() !== botId) return;
    // The final text can arrive just after the turn ends.
    setTimeout(() => {
      const newestFirst = [...(liveMessages()[botId] ?? [])].reverse();
      const sinceUser = newestFirst.slice(
        0,
        Math.max(
          0,
          newestFirst.findIndex((message) => message.author === "you"),
        ),
      );
      const reply = sinceUser.find(
        (message) =>
          message.author === "bot" && (message.kind ?? "text") === "text" && message.body.trim(),
      );
      if (reply) void speakText(reply.id, reply.body).catch(() => undefined);
    }, 600);
  }

  function markReplyCompleted(botId: string) {
    if (activeBot()?.id !== botId) {
      setUnreadReplies((current) => ({
        ...current,
        [botId]: Math.min(99, (current[botId] ?? 0) + 1),
      }));
      return;
    }
    setRecentReplies((current) => ({ ...current, [botId]: true }));
    clearTimeout(replyTimers.get(botId));
    replyTimers.set(
      botId,
      setTimeout(() => clearRecentReply(botId), 4000),
    );
  }

  function clearRecentReply(botId: string) {
    const timer = replyTimers.get(botId);
    if (timer !== undefined) {
      clearTimeout(timer);
      replyTimers.delete(botId);
    }
    if (recentReplies()[botId]) setRecentReplies((current) => ({ ...current, [botId]: false }));
  }

  /** The owner wants to come back to this chat: it counts as unread until it is opened again. */
  function markUnread(botId: string) {
    setUnreadReplies((current) => ({ ...current, [botId]: Math.max(1, current[botId] ?? 0) }));
  }

  function sawTrouble(botId: string) {
    const newest = newestDelivery(queues()[botId]);
    const failed = newest?.status === "failed" ? newest.id : seenTrouble()[botId]?.delivery;
    setSeenTrouble((current) => ({
      ...current,
      [botId]: { at: Date.now(), ...(failed ? { delivery: failed } : {}) },
    }));
    writeSeenTrouble(seenTrouble());
  }

  function clearReplyIndicators(botId: string) {
    clearRecentReply(botId);
    if ((unreadReplies()[botId] ?? 0) !== 0) {
      setUnreadReplies((current) => ({ ...current, [botId]: 0 }));
    }
  }

  function activateBrowserTab(tabId: string) {
    void window.sahkarmi.browser.activate(tabId);
  }

  function closeBrowserTab(tabId: string) {
    void window.sahkarmi.browser.close(tabId);
  }

  async function updateBot(botId: string, changes: Omit<UpdateBotInput, "botId">): Promise<void> {
    // The list shows the change at once (P1-9); a failed save puts the old values back.
    const shown = botList().find((bot) => bot.id === botId) as Record<string, unknown> | undefined;
    const before: Record<string, unknown> = {};
    if (shown) {
      batch(() => {
        for (const [key, value] of Object.entries(changes)) {
          if (!(key in shown) || key === "template") continue;
          before[key] = shown[key];
          shown[key] = value;
        }
      });
    }
    try {
      const summary = await window.sahkarmi.agent.updateBot({ botId, ...changes });
      const profile = toBotProfile(summary);
      const existing = botList().find((bot) => bot.id === summary.id);
      if (existing) {
        batch(() => copyChangedFields(existing, profile));
      } else {
        setBotList((current) => [...current, createMutable(profile)]);
      }
    } catch (error) {
      if (shown) batch(() => Object.assign(shown, before));
      showToast({ text: t("toastSaveFailed"), tone: "error" });
      appendUiError(botId, error, noteWord("settings"));
      throw error;
    }
  }

  function editBot(botId: string) {
    selectBot(botId);
    setSettingsRequest({ botId, nonce: Date.now() });
  }

  /** Opens a coworker and, after its conversation renders, scrolls to one message. */
  function openSearchResult(botId: string, messageId?: string) {
    selectBot(botId);
    if (!messageId) return;
    let attempts = 0;
    const find = () => {
      const element = document.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
      if (element) {
        element.scrollIntoView({ block: "center" });
        element.classList.add("message-entry-highlight");
        setTimeout(() => element.classList.remove("message-entry-highlight"), 2400);
        return;
      }
      // A long chat renders only its latest messages: ask it to show this one too.
      window.dispatchEvent(new CustomEvent(REVEAL_MESSAGE_EVENT, { detail: messageId }));
      if (attempts++ < 20) setTimeout(find, 120);
    };
    setTimeout(find, 60);
  }

  /** Hides the coworker at once and really deletes it after 8 seconds unless undone. */
  function deleteBot(botId: string): Promise<void> {
    const bot = botList().find((candidate) => candidate.id === botId);
    if (!bot) return Promise.resolve();
    const earlier = pendingDelete();
    if (earlier) {
      clearTimeout(earlier.timer);
      void commitDeleteBot(earlier.bot);
    }
    const remaining = botList().filter((candidate) => candidate.id !== botId);
    setBotList(remaining);
    setActiveBotId((current) => (current === botId ? (remaining[0]?.id ?? "") : current));
    setSettingsRequest((current) => (current?.botId === botId ? null : current));
    const timer = setTimeout(() => {
      setPendingDelete(null);
      void commitDeleteBot(bot);
    }, 8000);
    setPendingDelete({ bot, timer });
    showToast({ text: t("deletedCoworker", { name: bot.name }), undo: undoDeleteBot }, 8000);
    return Promise.resolve();
  }

  function undoDeleteBot() {
    const pending = pendingDelete();
    if (!pending) return;
    clearTimeout(pending.timer);
    setPendingDelete(null);
    setBotList((current) =>
      current.some((candidate) => candidate.id === pending.bot.id)
        ? current
        : [pending.bot, ...current],
    );
    selectBot(pending.bot.id);
  }

  /**
   * The real delete, after the Undo window. The backend refuses while the coworker works: then
   * the coworker comes back to the list and the owner is told why.
   */
  async function commitDeleteBot(bot: BotProfile): Promise<void> {
    const botId = bot.id;
    try {
      await window.sahkarmi.agent.deleteBot(botId);
    } catch (error) {
      setBotList((current) =>
        current.some((candidate) => candidate.id === botId) ? current : [bot, ...current],
      );
      appendUiError(botId, error, noteWord("delete"));
      showToast({ text: errorText(error), tone: "error" });
      return;
    }
    batch(() => {
      const remaining = botList().filter((bot) => bot.id !== botId);
      setBotList(remaining);
      setActiveBotId((current) => (current === botId ? (remaining[0]?.id ?? "") : current));
      setSettingsRequest((current) => (current?.botId === botId ? null : current));
      setLiveMessages((current) => withoutBot(current, botId));
      setUiErrors((current) => withoutBot(current, botId));
      setConversationLoaded((current) => withoutBot(current, botId));
      setConversationRevisions((current) => withoutBot(current, botId));
      setActiveTurns((current) => withoutBot(current, botId));
      setUnreadReplies((current) => withoutBot(current, botId));
      setRecentReplies((current) => withoutBot(current, botId));
      setQueues((current) => withoutBot(current, botId));
      setPendingDelete((current) => (current?.bot.id === botId ? null : current));
      setPrompts((current) => withoutBot(current, botId));
    });
    const timer = replyTimers.get(botId);
    if (timer !== undefined) clearTimeout(timer);
    replyTimers.delete(botId);
  }

  /** Starts a team project with this goal and shows it (Home and the CEO's chat use this). */
  async function startTeamRun(goal: string, show = true): Promise<void> {
    const stored = (key: string) => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    };
    const model = stored("sahkarmi.team.model") as AgentModelId | null;
    const reasoningEffort = stored("sahkarmi.team.effort") as AgentReasoningEffort | null;
    await window.sahkarmi.orchestrator.startRun({
      objective: goal,
      workspaceId: workspaces().activeWorkspaceId || undefined,
      ...(model && modelOptions().some((option) => option.id === model) ? { model } : {}),
      ...(reasoningEffort ? { reasoningEffort } : {}),
    });
    if (!show) return;
    setView("orchestrator");
  }

  /** What the composer calls. A big job typed to the CEO may go to the whole team instead. */
  async function sendMessage(
    body: string,
    attachmentDraftIds: string[],
    replyToMessageId: string | null,
    extra?: SendExtra,
  ): Promise<boolean> {
    const bot = activeBot();
    if (!bot || (!body.trim() && attachmentDraftIds.length === 0)) return false;
    const ceoBotId = workspaces().workspaces.find(
      (workspace) => workspace.id === workspaces().activeWorkspaceId,
    )?.ceoBotId;
    const handToTeam =
      featureOn("auto-team") &&
      !!ceoBotId &&
      bot.id === ceoBotId &&
      attachmentDraftIds.length === 0 &&
      !replyToMessageId &&
      (coworkerStatuses()[bot.id] ?? "idle") === "idle" &&
      looksBig(body) &&
      !wantsOneCoworker(body);
    if (handToTeam) {
      try {
        await startTeamRun(body.trim());
        // A note, not a failure: the lead's row must not turn red while its team works.
        appendUiError(bot.id, t("teamAutoNote", { name: bot.name }), noteTitle(), INFO_NOTE_PREFIX);
        return true;
      } catch {
        // The team could not start: the CEO gets the message as usual.
      }
    }
    if (body.trim()) ownerAsks.set(bot.id, body.trim());
    closeRoutineOffer(bot.id);
    return sendMessageToBot(bot.id, body, attachmentDraftIds, replyToMessageId, true, false, extra);
  }

  /** What each coworker was asked last, to know which job stopped or failed. */
  const lastRequests = new Map<string, string>();
  async function sendMessageToBot(
    botId: string,
    body: string,
    attachmentDraftIds: string[],
    replyToMessageId: string | null = null,
    steer = false,
    understandFirst = false,
    extra?: SendExtra,
  ): Promise<boolean> {
    const text = body.trim();
    if (text) void import("./next-steps").then((steps) => steps.noteRequest(text));
    if (text) {
      triedFix(botId, "again");
      lastRequests.set(botId, text);
    }
    let pendingId: string | null = null;
    if (text) {
      sendSequence += 1;
      const id = `sending:${sendSequence}`;
      pendingId = id;
      const line: BotMessage = {
        id,
        author: "you",
        body: text,
        time: formatTime(new Date().toISOString()),
        kind: "text",
        status: t("sending"),
        animate: true,
      };
      setPendingSends((current) => ({ ...current, [botId]: [...(current[botId] ?? []), line] }));
    }
    const dropPending = () => {
      if (!pendingId) return;
      setPendingSends((current) => ({
        ...current,
        [botId]: (current[botId] ?? []).filter((line) => line.id !== pendingId),
      }));
    };
    try {
      await window.sahkarmi.agent.sendMessage({
        botId,
        text,
        attachmentDraftIds,
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(steer ? { steer: true } : {}),
        ...(understandFirst ? { understandFirst: true } : {}),
        ...(extra?.start ? { start: extra.start } : {}),
        ...(extra?.mode ? { mode: extra.mode } : {}),
        ...(extra?.practice ? { practice: extra.practice } : {}),
        ...(extra?.filesOf ? { filesOf: extra.filesOf } : {}),
      });
      if (uiErrors()[botId]?.length) setUiErrors((current) => withoutBot(current, botId));
      // Goes in the same frame as the snapshot that brings the real message.
      scheduleConversationChange(botId, Number.POSITIVE_INFINITY, dropPending);
      const stop = text ? usuallyStopsAt(botId, text, localDay(new Date())) : null;
      if (stop) {
        addChatNote(botId, {
          id: `stops-${sendSequence}`,
          author: "bot",
          body: morningWord("stops", { site: stop.site }),
          time: formatTime(new Date().toISOString()),
          status: noteTitle(),
          openFirst: stop,
        });
      }
      return true;
    } catch (error) {
      dropPending();
      appendUiError(botId, error, noteWord("send"));
      return false;
    }
  }

  async function completeOnboarding(
    answer: string,
    model: AgentModelId,
    reasoningEffort: AgentReasoningEffort,
  ): Promise<boolean> {
    const bot = activeBot();
    const focus = answer.trim();
    if (!bot || !focus) return false;
    const preset = Object.hasOwn(ONBOARDING_PROFILES, focus) ? ONBOARDING_PROFILES[focus] : null;
    const profile = preset ?? {
      role: focus.length <= 60 ? focus : "Custom focus",
      description: `Primary focus: ${focus.slice(0, 1900)}.`,
      firstMessage: `My main focus for you is: ${focus}. Treat this as your ongoing specialty.`,
    };
    try {
      await updateBot(bot.id, {
        role: profile.role,
        description: profile.description,
        model,
        reasoningEffort,
      });
    } catch {
      return false;
    }
    return sendMessageToBot(bot.id, profile.firstMessage, []);
  }

  async function answerPrompt(answers: Record<string, string[]>): Promise<boolean> {
    const bot = activeBot();
    const prompt = bot ? prompts()[bot.id] : undefined;
    if (!bot || !prompt) return false;
    try {
      await window.sahkarmi.agent.respondToPrompt({ requestId: prompt.requestId, answers });
      setPrompts((current) => withoutBot(current, bot.id));
      return true;
    } catch (error) {
      appendUiError(bot.id, error, noteWord("answer"));
      return false;
    }
  }

  function cancelQueuedMessage(deliveryId: string) {
    const bot = activeBot();
    if (!bot) return;
    void window.sahkarmi.agent
      .cancelQueuedMessage({ botId: bot.id, deliveryId })
      .catch((error) => appendUiError(bot.id, error, noteWord("cancel")));
  }

  function sendQueuedNow(deliveryId: string) {
    const bot = activeBot();
    if (!bot) return;
    void window.sahkarmi.agent
      .sendQueuedNow({ botId: bot.id, deliveryId })
      .catch((error) => appendUiError(bot.id, error, noteWord("send")));
  }

  async function editQueuedMessage(deliveryId: string, text: string): Promise<boolean> {
    const bot = activeBot();
    const edit = window.sahkarmi.agent.editQueuedMessage;
    if (!bot || !edit) return false;
    try {
      await edit({ botId: bot.id, deliveryId, text });
      return true;
    } catch (error) {
      appendUiError(bot.id, error, noteWord("send"));
      return false;
    }
  }

  function moveQueuedMessage(deliveryId: string, direction: "up" | "down") {
    const bot = activeBot();
    const move = window.sahkarmi.agent.moveQueuedMessage;
    if (!bot || !move) return;
    void move({ botId: bot.id, deliveryId, direction }).catch((error) =>
      appendUiError(bot.id, error, noteWord("send")),
    );
  }

  function setQueuePaused(paused: boolean) {
    const bot = activeBot();
    if (!bot) return;
    void window.sahkarmi.agent
      .setQueuePaused({ botId: bot.id, paused })
      .catch((error) =>
        appendUiError(bot.id, error, paused ? noteWord("pause") : noteWord("resume")),
      );
  }

  async function selectWorkspace(workspaceId: string) {
    const state = await window.sahkarmi.team.setActiveWorkspace(workspaceId);
    setWorkspaces(state);
    const first = botList().find((bot) => bot.workspaceId === state.activeWorkspaceId);
    if (first && activeBot()?.workspaceId !== state.activeWorkspaceId) setActiveBotId(first.id);
  }

  async function createWorkspace(name: string) {
    setWorkspaces(await window.sahkarmi.team.createWorkspace(name));
    showChat();
  }

  async function deleteWorkspace(input: DeleteWorkspaceInput) {
    const state = await window.sahkarmi.team.deleteWorkspace(input);
    setWorkspaces(state);
    const first = botList().find((bot) => bot.workspaceId === state.activeWorkspaceId);
    if (activeBot()?.workspaceId !== state.activeWorkspaceId) setActiveBotId(first?.id ?? "");
  }

  async function setWorkspaceCeo(workspaceId: string, botId: string | null) {
    setWorkspaces(await window.sahkarmi.team.setWorkspaceCeo(workspaceId, botId));
  }

  async function renameWorkspace(workspaceId: string, name: string) {
    setWorkspaces(await window.sahkarmi.team.renameWorkspace(workspaceId, name));
  }

  async function createFolder(input: CreateFolderInput) {
    setWorkspaces(await window.sahkarmi.team.createFolder(input));
  }

  async function renameFolder(folderId: string, name: string) {
    const before = workspaces();
    await optimistic({
      apply: () =>
        setWorkspaces({
          ...before,
          folders: (before.folders ?? []).map((folder) =>
            folder.id === folderId ? { ...folder, name } : folder,
          ),
        }),
      revert: () => setWorkspaces(before),
      request: () => window.sahkarmi.team.renameFolder(folderId, name).then(setWorkspaces),
      failedText: t("toastSaveFailed"),
    });
  }

  async function moveFolder(folderId: string, parentId: string | null) {
    setWorkspaces(await window.sahkarmi.team.moveFolder(folderId, parentId));
  }

  async function reorderFolder(folderId: string, direction: "up" | "down") {
    setWorkspaces(await window.sahkarmi.team.reorderFolder(folderId, direction));
  }

  async function deleteFolder(folderId: string) {
    setWorkspaces(await window.sahkarmi.team.deleteFolder(folderId));
  }

  async function setBotFolder(botId: string, folderId: string | null) {
    // The row moves at once; the bots-changed event then confirms the new placing.
    const bot = botList().find((candidate) => candidate.id === botId);
    const before = bot?.folderId ?? null;
    await optimistic({
      apply: () => {
        if (bot) bot.folderId = folderId;
      },
      revert: () => {
        if (bot) bot.folderId = before;
      },
      request: () => window.sahkarmi.team.setBotFolder(botId, folderId),
      failedText: t("toastSaveFailed"),
    });
  }

  /** A schedule's on/off switch flips at once and flips back if saving fails. */
  function toggleScheduleShown(task: ScheduledTask) {
    const before = schedules();
    void optimistic({
      apply: () =>
        setSchedules(
          before.map((item) => (item.id === task.id ? { ...item, enabled: !task.enabled } : item)),
        ),
      revert: () => setSchedules(before),
      request: () =>
        window.sahkarmi.schedules
          .setEnabled(task.id, !task.enabled)
          .then(() => window.sahkarmi.schedules.list().then(setSchedules)),
      failedText: t("toastSaveFailed"),
    });
  }

  /** A routine's on/off switch flips at once; errors still reach the Routines form. */
  async function setRoutineEnabledShown(routineId: string, enabled: boolean) {
    const before = routines();
    setRoutines({
      ...before,
      routines: before.routines.map((routine) =>
        routine.id === routineId ? { ...routine, enabled } : routine,
      ),
    });
    try {
      await routineAction(window.sahkarmi.routines.setEnabled(routineId, enabled));
    } catch (error) {
      setRoutines(before);
      showToast({ text: t("toastSaveFailed"), tone: "error" });
      throw error;
    }
  }

  onPressFailed((text) => showToast({ text, tone: "error" }));

  async function decideApproval(
    approvalId: string,
    decision: "approved" | "rejected",
    note: string,
  ) {
    const asked = approvals().find((approval) => approval.id === approvalId);
    await window.sahkarmi.approvals.decide({ approvalId, decision, note: note.trim() || null });
    if (decision === "rejected") {
      void import("./next-steps").then((steps) => steps.noteTimes("refused"));
    }
    // The answered card leaves one quiet line in the chat where the work goes on.
    if (asked?.botId) {
      addChatNote(asked.botId, {
        id: `approval-answer-${approvalId}`,
        author: "bot",
        body: t(decision === "approved" ? "approvalYouAllowed" : "approvalYouDenied", {
          what: asked.title,
        }),
        time: formatTime(new Date().toISOString()),
        receipt: true,
      });
    }
    const latest = await window.sahkarmi.approvals.list();
    withTransition("approval", () => setApprovals((current) => stableApprovals(current, latest)));
  }

  /** Errors propagate so the Routines view can show them next to the form. */
  async function routineAction(request: Promise<RoutinesState>): Promise<void> {
    setRoutines(await request);
  }

  async function scheduleMessage(text: string, cadence: ScheduleCadence): Promise<boolean> {
    const bot = activeBot();
    if (!bot || !text.trim()) return false;
    try {
      await window.sahkarmi.schedules.create({ botId: bot.id, text: text.trim(), cadence });
      setSchedules(await window.sahkarmi.schedules.list());
      return true;
    } catch (error) {
      appendUiError(bot.id, error, noteWord("schedule"));
      return false;
    }
  }

  function scheduleAction(action: () => Promise<unknown>) {
    const botId = activeBot()?.id;
    void action()
      .then(() => window.sahkarmi.schedules.list().then(setSchedules))
      .catch((error) => botId && appendUiError(botId, error, noteWord("schedule")));
  }

  function resumeQueue() {
    const bot = activeBot();
    if (!bot) return;
    void window.sahkarmi.agent
      .setQueuePaused({ botId: bot.id, paused: false })
      .catch((error) => appendUiError(bot.id, error, noteWord("resume")));
  }

  /** Stops one coworker's running turn (the team rail's Stop and Stop all). */
  function stopBotTurn(botId: string) {
    const turnId = activeTurns()[botId];
    if (!turnId) return;
    void window.sahkarmi.agent
      .interrupt({ botId, turnId })
      .catch((error) => appendUiError(botId, error, noteWord("stop")));
  }

  function stopActiveTurn() {
    const bot = activeBot();
    const turnId = bot ? activeTurns()[bot.id] : null;
    if (!bot || !turnId) return;
    void window.sahkarmi.agent
      .interrupt({ botId: bot.id, turnId })
      .catch((error) => appendUiError(bot.id, error, noteWord("stop")));
  }

  /** One grey line after a finished task that did something: steps, files, approvals, time. */
  function addReceipt(botId: string, turnId: string, startedAt: number) {
    const tools = (liveMessages()[botId] ?? []).filter(
      (message) => message.turnId === turnId && message.kind === "tool" && message.tool,
    );
    if (tools.length === 0) return;
    const files = new Set(
      tools.filter((message) => message.tool?.kind === "file").map((m) => m.tool?.input ?? m.id),
    ).size;
    const asked = approvals().filter(
      (approval) =>
        approval.botId === botId &&
        approval.status !== "pending" &&
        approval.decidedAt &&
        Date.parse(approval.decidedAt) >= startedAt,
    ).length;
    addChatNote(botId, {
      id: `receipt-${turnId}`,
      author: "bot",
      body: receiptText({
        steps: tools.length,
        files,
        approvals: asked,
        ms: Date.now() - startedAt,
      }),
      time: formatTime(new Date().toISOString()),
      receipt: true,
      workedMs: Date.now() - startedAt,
    });
  }

  function addChatNote(botId: string, added: BotMessage) {
    // A request that waits has no turn yet: the fault is of the one before it.
    const about =
      added.fix || added.goesOn
        ? liveMessages()[botId]?.findLast((item) => item.author === "you" && item.turnId)?.id
        : undefined;
    const note = about ? { ...added, about } : added;
    setUiErrors((current) => ({ ...current, [botId]: [...(current[botId] ?? []), note] }));
  }

  /** Adds a note to a coworker's chat; `status` is its title. */
  function appendUiError(
    botId: string,
    error: unknown,
    status: string,
    idPrefix = PROBLEM_NOTE_PREFIX,
    fix?: BotMessage["fix"],
    goesOn = false,
    resume = false,
  ) {
    // A note the app wrote itself (waiting, another AI took over) is already in plain words.
    const said =
      status === noteTitle()
        ? { body: serviceSentence(String(error)) ?? String(error) }
        : failureNote(error, fix);
    // "Send the message again" would do the first half twice.
    if (resume && fix && STOPS_MIDWAY.has(fix)) said.body = t("workStopped");
    // C0: the one fix that worked before for this, in this workspace.
    const place = botList().find((bot) => bot.id === botId)?.workspaceId ?? "";
    const worked = fix ? whatFixedIt(place, fix) : null;
    if (fix) taskFailed(botId, place, fix);
    if (worked) said.body += ` ${morningWord("worked", { what: morningWord(worked) })}`;
    const note: BotMessage = {
      id: `${idPrefix}${Date.now()}-${Math.random()}`,
      author: "bot",
      ...said,
      time: formatTime(new Date().toISOString()),
      status,
      ...(fix ? { fix } : {}),
      ...(goesOn ? { goesOn } : {}),
      ...(resume ? { resume } : {}),
    };
    if (idPrefix === WAIT_NOTE_PREFIX) {
      setUiErrors((current) => ({
        ...current,
        [botId]: [
          ...(current[botId] ?? []).filter((item) => !item.id.startsWith(WAIT_NOTE_PREFIX)),
          note,
        ],
      }));
      return;
    }
    addChatNote(botId, note);
  }

  /** "New rule, not in use yet: X" becomes "In use from now on: X". */
  const ruleOf = (body: string) =>
    body.slice(memoryWord("asks", { text: "" }).trimEnd().length).trim();

  /** The owner takes back something a coworker stored: it is removed for good. */
  async function undoLearned(botId: string, messageId: string, accept = false) {
    const note = uiErrors()[botId]?.find((item) => item.id === messageId);
    const learned = note?.learned;
    if (!learned || learned.undone) return;
    try {
      if (learned.source === "skill") {
        await window.sahkarmi.marketplace.removeLearnedSkill(learned.id);
      } else if (learned.source === "rule") {
        await window.sahkarmi.memory.act?.({
          id: learned.id,
          workspaceId: learned.workspaceId,
          act: { do: accept ? "confirm" : "reject" },
        });
      } else {
        await window.sahkarmi.memory.delete(learned.id, learned.workspaceId);
      }
    } catch (error) {
      appendUiError(botId, error, noteWord("notice"));
      return;
    }
    setUiErrors((current) => ({
      ...current,
      [botId]: (current[botId] ?? []).map((item) =>
        item.id === messageId
          ? {
              ...item,
              body: accept
                ? memoryWord("accepted", { text: ruleOf(item.body) })
                : t("learnedUndone"),
              status: accept ? undefined : t("learnedUndoneStatus"),
              learned: { ...learned, undone: true },
            }
          : item,
      ),
    }));
  }

  /** A19 point 6: the owner lets a stopped step through once, or turns the rule off. */
  async function answerRuleStop(botId: string, messageId: string, answer: "once" | "off") {
    const note = uiErrors()[botId]?.find((item) => item.id === messageId);
    const id = note?.ruleStop?.id;
    if (!id || note.ruleStop?.answered) return;
    const mark = (answered: boolean) =>
      setUiErrors((current) => ({
        ...current,
        [botId]: (current[botId] ?? []).map((item) =>
          item.id === messageId ? { ...item, ruleStop: { id, answered } } : item,
        ),
      }));
    // Marked at once, so a second press does not allow a second step.
    mark(true);
    try {
      await window.sahkarmi.rules.answerStop?.(id, botId, answer);
      addChatNote(botId, {
        id: `rule-answer-${messageId}`,
        author: "bot",
        body: ruleStopWord(answer === "off" ? "is-off" : "allowed"),
        time: formatTime(new Date().toISOString()),
        receipt: true,
      });
    } catch (error) {
      mark(false);
      appendUiError(botId, error, noteWord("answer"));
    }
  }

  /** The coworker started working: its "this message waits" note is no longer true. */
  function clearWaitNotes(botId: string, prefix = WAIT_NOTE_PREFIX) {
    const notes = uiErrors()[botId];
    if (!notes?.some((item) => item.id.startsWith(prefix))) return;
    setUiErrors((current) => ({
      ...current,
      [botId]: (current[botId] ?? []).filter((item) => !item.id.startsWith(prefix)),
    }));
  }

  const activeQueue = createMemo(() => {
    const bot = activeBot();
    return bot ? queues()[bot.id] : undefined;
  });
  /** The browser requests of the open coworker's own workspace; the others wait in theirs. */
  const takeoverHere = createMemo((): BrowserTakeoverState => {
    const own = activeBot()?.workspaceId;
    const { humanInControl, workspaceId, requests } = takeover();
    const bots = botList();
    return {
      humanInControl: humanInControl && (!workspaceId || workspaceId === own),
      requests: requests.filter((request) => {
        const from = bots.find((bot) => bot.id === request.botId)?.workspaceId;
        return from === undefined || from === own;
      }),
    };
  });
  const pendingApprovals = createMemo(() =>
    approvals().filter((approval) => approval.status === "pending"),
  );
  const asks = createMemo(() =>
    listOwnerAsks({
      secureInputs: secureInputs(),
      takeovers: takeover().requests,
      prompts: prompts(),
    }),
  );
  /** The one "Needs you" number: the side list, Home, the Board and Approvals all show it. */
  const needsYou = () => needsYouTotal(approvals(), asks());
  const coworkerStatuses = createMemo(() => {
    const asking = new Set<string>([
      ...pendingApprovals().map((approval) => approval.botId),
      ...takeover().requests.map((request) => request.botId),
      ...secureInputs().map((request) => request.botId),
    ]);
    const result: Record<string, CoworkerStatus> = {};
    for (const bot of botList()) {
      const queue = queues()[bot.id];
      const deliveries = queue?.deliveries ?? [];
      if (prompts()[bot.id] || asking.has(bot.id)) {
        result[bot.id] = "waiting";
      } else if (
        activeTurns()[bot.id] ||
        deliveries.some(
          (delivery) => delivery.status === "starting" || delivery.status === "running",
        )
      ) {
        result[bot.id] = "working";
      } else {
        const seen = seenTrouble()[bot.id];
        const notes = uiErrors()[bot.id] ?? [];
        const succeededAt = succeeded()[bot.id];
        const red = inTrouble({
          ...{ botId: bot.id, queues: queues(), notes },
          ...(seen ? { seen } : {}),
          ...(succeededAt ? { succeededAt } : {}),
        });
        result[bot.id] = red ? "error" : "idle";
      }
    }
    return result;
  });
  // Who is doing what, for every working coworker (sidebar rows and the CEO's team strip).
  const work = createMemo(() =>
    teamWork({
      bots: botList(),
      workingBotIds: Object.entries(coworkerStatuses())
        .filter(([, status]) => status === "working")
        .map(([botId]) => botId),
      queues: queues(),
      activeTurns: activeTurns(),
      messages: liveMessages(),
      planLines: planLines(),
      forTemplate: t("teamWorkFor", { doing: "{doing}", name: "{name}" }),
      now: Date.now(),
    }),
  );
  // The team list reads one store keyed by coworker (P1-11): a change for one coworker re-runs
  // only that coworker's row.
  const botView = createBotView(() => ({
    statuses: coworkerStatuses(),
    unread: unreadReplies(),
    planLines: planLines(),
    work: work(),
  }));

  /** The other coworkers working right now, shown on top of the CEO's chat. */
  const teamRunWorkers = createMemo(() => {
    const open = activeBot();
    const ceoBotId = workspaces().workspaces.find(
      (workspace) => workspace.id === workspaces().activeWorkspaceId,
    )?.ceoBotId;
    if (!open || open.id !== ceoBotId) return [];
    const doing = work();
    return workspaceBots()
      .filter((bot) => bot.id !== open.id && doing[bot.id])
      .map((bot) => ({ bot, work: doing[bot.id] }));
  });

  /** Any chat with a message from the owner: such a user is not new. */
  const hasHistory = createMemo(
    () =>
      botList().some((bot) => bot.preview !== NO_MESSAGES_PREVIEW) ||
      Object.values(liveMessages()).some((messages) =>
        messages.some((message) => message.author === "you"),
      ),
  );
  createEffect(() =>
    settleWelcomeForExistingUser({ botsLoaded: botsLoaded(), hasHistory: hasHistory() }),
  );
  // First result: a real job on a sample file that ships with the app, then one next step
  // (the owner's own file). The sample loads only when it is used.
  const [firstNext, setFirstNext] = createSignal<string | null>(null);
  /** The line on that card after a ready job. */
  const [ownDataLine, setOwnDataLine] = createSignal<string | null>(null);
  /** The finished task a next-step offer may sit under (Part F1). */
  const [offerFor, setOfferFor] = createSignal<{
    botId: string;
    taskId: string;
    away: boolean;
    usual: AfterTask["next"];
  } | null>(null);
  // What the offers learn from: a team run starting, the Board or the Office being opened.
  let teamLeads = new Set<string>();
  createEffect(() => {
    const leads = new Set(
      Object.values(work())
        .map((job) => job?.from)
        .filter((lead): lead is string => Boolean(lead)),
    );
    if ([...leads].some((lead) => !teamLeads.has(lead))) {
      void import("./next-steps").then((steps) => steps.noteTeamRun());
    }
    teamLeads = leads;
  });
  createEffect(() => {
    const place = view();
    void import("./next-steps").then((steps) => steps.noteOpened(place));
  });
  /** An accepted offer opens its place, filled with the owner's own work where it can be. */
  function acceptOffer(id: OfferId, botId: string) {
    if (id === "schedule-repeat") {
      const text = lastOwnerAsk.get(botId);
      if (text) setRoutineOffers((current) => ({ ...current, [botId]: { botId, text } }));
      else setView("schedules");
    } else if (id === "workflow-team") setView("workflows");
    else if (id === "office-busy") setView("office");
    else if (id === "library-file") setView("files");
    else if (id === "board-results") setView("board");
    else if (id === "phone-away") {
      rememberSettingsSection("telegram");
      setView("settings");
    } else if (id === "skill-repeat") {
      rememberSettingsSection("skills");
      setView("settings");
    } else if (id === "chat-long") {
      void window.sahkarmi.chat
        ?.compress(botId)
        .then((done) => showToast({ text: t(done ? "chatCompressed" : "compressNothing") }))
        .catch(() => showToast({ text: t("toastSaveFailed"), tone: "error" }));
    } else if (id === "team-ai") setTeamAis({});
    else if (id === "rule-guard") setView("routines");
    else if (id === "money-leaks") setView("money");
    else if (id === "value-page") {
      setMoneyTab("value");
      setView("money");
    } else if (id === "performance") setView("performance");
    else if (id === "goal-big") setView("orchestrator");
    else if (id === "mail-connect") {
      rememberSettingsSection("telegram");
      setView("settings");
    } else if (id === "dashboard") {
      void import("./components/moment-words").then((words) =>
        sendMessageToBot(botId, words.momentWord("ask-dashboard"), []),
      );
    } else if (id === "dive-voice") {
      void window.sahkarmi.live
        ?.command?.({ id: crypto.randomUUID(), type: "start" })
        .catch(pressFailed);
    } else if (id === "checkin") editBot(botId);
    else if (id === "share-coworker") setPackSheet({ source: { kind: "coworker", botId } });
  }
  /** Schedules made from a routine offer, by coworker and text, so a retry never doubles one. */
  const offerSchedules = new Map<string, string>();
  /** The sample job in flight: its coworker, and its turn once the turn has started. */
  let firstSample: { botId: string; turnId: string | null; own?: string } | null = null;
  const [sampleBusy, setSampleBusy] = createSignal(false);
  /** Shown on the welcome card when the sample could not be prepared or sent. */
  const [sampleError, setSampleError] = createSignal<string | null>(null);
  /**
   * Runs the sample job: exactly one sample file must be ready before anything is sent, a
   * second press does nothing while it runs, and the welcome card stays until the job was
   * really handed over (a failed file or send leaves it in place to try again).
   */
  async function tryFirstSample(botId?: string) {
    const { default: csv } = await import("./assets/samples/sample-sales.csv?raw");
    await runSample(async () => botId ?? activeBot()?.id, {
      name: "sample-sales.csv",
      csv,
      text: t("firstSamplePrompt"),
      open: Boolean(botId),
    });
  }

  /** C1b: a ready job on its own sample file, by its coworker, who is made if missing. */
  async function runReadyJob(job: ReadyJob) {
    const { readyJobWords } = await import("./ready-job-words");
    const words = readyJobWords(language());
    await runSample(
      async () => {
        const present = workspaceBots().find((bot) => bot.template?.id === job.coworker);
        if (present) return present.id;
        const { AGENT_CATALOG } = await import("../../shared/agent-catalog");
        const agent = AGENT_CATALOG.find((item) => item.id === job.coworker);
        return agent ? addMarketplaceAgent(agent) : undefined;
      },
      {
        name: job.sample.name,
        csv: job.sample.text,
        text: words.job(job.id),
        open: true,
        own: words.own,
        practice: { id: job.id, language: language() },
      },
    );
  }

  async function runSample(
    who: () => Promise<string | undefined>,
    job: {
      name: string;
      csv: string;
      text: string;
      open: boolean;
      own?: string;
      practice?: PracticeJob;
    },
  ) {
    if (sampleBusy()) return;
    setSampleBusy(true);
    setSampleError(null);
    try {
      const drafts = await window.sahkarmi.agent
        .importData([
          {
            name: job.name,
            mimeType: job.name.endsWith(".csv") ? "text/csv" : "text/plain",
            bytes: new TextEncoder().encode(job.csv),
          },
        ])
        .catch(() => []);
      if (drafts.length !== 1) {
        for (const draft of drafts) {
          void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(draft.id)).catch(
            () => undefined,
          );
        }
        setSampleError(t("firstSampleFailed"));
        return;
      }
      const botId = await who().catch(() => undefined);
      if (!botId) {
        void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(drafts[0].id)).catch(
          () => undefined,
        );
        setSampleError(t("firstSampleFailed"));
        return;
      }
      const sample = { botId, turnId: null as string | null, own: job.own };
      firstSample = sample;
      // A sample whose turn never starts (queued, then cancelled) lets go after 10 minutes, so
      // a later ordinary job is never taken for it.
      setTimeout(() => {
        if (firstSample === sample && sample.turnId === null) firstSample = null;
      }, 600_000);
      const sent = await sendMessageToBot(
        botId,
        job.text,
        [drafts[0].id],
        null,
        false,
        false,
        job.practice ? { start: "starter", practice: job.practice } : undefined,
      );
      if (!sent) {
        firstSample = null;
        void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(drafts[0].id)).catch(
          () => undefined,
        );
        setSampleError(t("firstSampleFailed"));
        return;
      }
      dismissWelcome();
      markFirstJobDone();
      noteUsageEvent({
        name: "feature_used",
        fields: { feature: "first-result", action: "started" },
      });
      // From Home: the answer arrives in that coworker's chat.
      if (job.open) selectBot(botId);
    } finally {
      setSampleBusy(false);
    }
  }

  /**
   * The simple menu. With the team list open it joins that column (places on top, Support,
   * Help and Settings at the foot), as in the design; with the list hidden it is the slim rail.
   */
  const columnNav = () => featureOn("simple-home") && !leftPanelCollapsed();
  const navigation = (layout?: "rail" | "places" | "footer") => (
    <AppNavigation
      faces={
        <RailFaces
          bots={botList()}
          statuses={coworkerStatuses()}
          work={work()}
          activeBotId={activeBot()?.id ?? ""}
          view={view()}
          activeWorkspaceId={workspaces().activeWorkspaceId}
          onSelectBot={selectBot}
        />
      }
      layout={layout}
      view={view()}
      pendingApprovals={needsYou()}
      onSelectView={(next) => {
        setView(next);
      }}
      onShowTeam={() => {
        setSidebarCollapsed(false);
        setCoworkerCards(true);
        setView("coworker");
      }}
      helpOpen={tourOpen()}
      onToggleHelp={startTour}
      statusPill={
        <RailStatusPill
          update={updateStatus()}
          newModels={
            aiNews(agentStatus(), runtimeStatus() ?? undefined, providerRefreshes()).addedModels
          }
          toolUpdates={
            aiNews(agentStatus(), runtimeStatus() ?? undefined, providerRefreshes()).toolUpdates
          }
          onOpen={() => {
            rememberSettingsSection("updates");
            setView("settings");
          }}
        />
      }
      onPrefetchView={prefetchView}
      onOpenSearch={() => {
        setPaletteChatOnly(false);
        withTransition("palette", () => setSearchOpen(true));
      }}
    />
  );

  const showWelcome = createMemo(() => {
    const botId = activeBot()?.id;
    return (
      welcomeEligible({ botsLoaded: botsLoaded(), hasHistory: hasHistory() }) &&
      // While AIs are still starting, "connect a provider" would not be true yet.
      agentStatus().phase !== "starting" &&
      agentStatus().phase !== "restarting" &&
      view() === "coworker" &&
      !permissionsOpen() &&
      !tourOpen() &&
      !pendingApprovals().some((approval) => approval.botId === botId) &&
      !secureInputs().some((request) => request.botId === botId) &&
      !takeover().requests.some((request) => request.botId === botId)
    );
  });
  function focusComposer() {
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(".composer-editor-surface")?.focus(),
    );
  }

  /** The screen and the chat to come back to when the tour ends. */
  let beforeTour: { view: CenterView; cards: boolean; section: string | null } | null = null;

  /** Every way into Help starts the tour (A21): the tile, Ctrl+K, a spoken command, Home. */
  function startTour() {
    if (tourOpen()) return;
    noteLink("help");
    dismissWelcome();
    beforeTour = {
      view: view(),
      cards: coworkerCards(),
      section: window.localStorage.getItem(SETTINGS_SECTION_KEY),
    };
    setTourOpen(true);
  }

  /** The tour opens a screen for a look: not counted as the owner's own visit. */
  function showForTour(stop: Stop) {
    if (stop.section) rememberSettingsSection(stop.section);
    batch(() => {
      if (stop.view === "chat") setCoworkerCards(false);
      if (stop.view === "coworker") setCoworkerCards(true);
      if (stop.view) setViewSignal(stop.view === "chat" ? "coworker" : stop.view);
    });
  }

  function returnFromTour() {
    const back = beforeTour;
    if (!back) return;
    try {
      if (back.section) window.localStorage.setItem(SETTINGS_SECTION_KEY, back.section);
      else window.localStorage.removeItem(SETTINGS_SECTION_KEY);
    } catch {
      // A convenience only.
    }
    batch(() => {
      setCoworkerCards(back.cards);
      setViewSignal(back.view);
    });
  }

  function tourAction(action: StopAction) {
    if (action === "connect") openAiSettings();
    else if (action === "routine") setView("routines");
    else if (action === "tools") {
      rememberSettingsSection("skills");
      setView("settings");
    } else {
      showChat();
      if (action === "task") focusComposer();
      else
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>('[data-tour="browser"]:not(.browser-toggle-open)')
            ?.click(),
        );
    }
  }

  function setSidebarCollapsed(collapsed: boolean) {
    setLeftPanelCollapsed(collapsed);
    try {
      window.localStorage.setItem(LEFT_PANEL_COLLAPSED_KEY, collapsed ? "true" : "false");
    } catch {
      // Storage may be unavailable; the choice still holds for this session.
    }
  }

  /** Errors reach InitialSetup, which shows them and stays open. */
  async function saveSetup(preferredProvider: AgentProviderId): Promise<void> {
    const state = await window.sahkarmi.saveSetup({ preferredProvider });
    setSetupState(state);
    setPermissionsOpen(false);
  }

  async function runUpdateAction(): Promise<void> {
    const status = updateStatus();
    const update = window.sahkarmi.update;
    if (status.phase === "ready") {
      await update.install();
      return;
    }
    const download =
      status.phase === "available" || (status.phase === "error" && !!status.availableVersion);
    setUpdateStatus(await (download ? update.download() : update.check()));
  }

  async function refreshModelsAndTools(): Promise<void> {
    setModelOptions(await window.sahkarmi.agent.refreshModels());
    setRuntimeStatus(await window.sahkarmi.aiRuntime.check());
  }

  async function updateAiTool(toolId: AiToolId): Promise<void> {
    setRuntimeStatus(await window.sahkarmi.aiRuntime.update(toolId));
    setModelOptions(await window.sahkarmi.agent.refreshModels());
  }

  // Ctrl+K: every place, settings section, coworker action and app switch as a command.
  onCleanup(
    registerAppCommands({
      bots: workspaceBots,
      setView: (next) => setView(next),
      // Spoken commands (Hands-on, Part C) use the same handlers as the buttons.
      view: () => view(),
      workspaces: () => workspaces().workspaces.map(({ id, name }) => ({ id, name })),
      activeWorkspaceId: () => workspaces().activeWorkspaceId,
      selectWorkspace,
      createWorkspace,
      renameWorkspace,
      routines: () => routines().routines.map(({ id, name }) => ({ id, name })),
      runRoutine: (routineId) => routineAction(window.sahkarmi.routines.runNow(routineId)),
      setFeature: async (featureId, enabled) =>
        applyFeatures(await window.sahkarmi.features.setEnabled(featureId, enabled)),
      sendToBot: (botId, text) => sendMessageToBot(botId, text, []),
      stopBot: stopBotTurn,
      isWorking: (botId) => Boolean(activeTurns()[botId]),
      schedules: () =>
        schedules()
          .filter((task) => workspaceBots().some((bot) => bot.id === task.botId))
          .map((task) => ({ id: task.id, name: task.text.slice(0, 80) })),
      runSchedule: (id) => scheduleAction(() => window.sahkarmi.schedules.runNow(id)),
      deleteBot,
      selectBot,
      editBot,
      markUnread,
      setBotMuted: (botId, muted) => {
        void updateBot(botId, { notifications: !muted }).catch(() => undefined);
      },
      createCoworker: () => setNamingCoworker(true),
      startLive: openDiveOn() ? () => openDive.open() : undefined,
      toggleSidebar: () => setSidebarCollapsed(!leftPanelCollapsed()),
      startTour,
      checkUpdates: () => {
        rememberSettingsSection("updates");
        setView("settings");
        void window.sahkarmi.update
          .check()
          .then(setUpdateStatus)
          .catch(() => undefined);
      },
      refreshModels: () => {
        void window.sahkarmi.agent
          .refreshModels()
          .then(setModelOptions)
          .catch(() => undefined);
      },
    }),
  );

  return (
    <>
      <BrowserPermissionCards
        asks={permissionAsks()}
        onAnswer={(id, decision) => {
          setPermissionAsks((asks) => asks.filter((ask) => ask.id !== id));
          void window.sahkarmi.browser.answerPermission?.(id, decision).catch(pressFailed);
        }}
      />
      <Show
        when={setupRead() && appInfo()}
        fallback={<div class="initial-setup-screen" role="status" aria-label={t("boardLoading")} />}
      >
        <Show
          when={setupState()?.completed}
          fallback={
            <Suspense
              fallback={
                <div class="initial-setup-screen" role="status" aria-label={t("boardLoading")} />
              }
            >
              <InitialSetup
                state={setupState() ?? { completed: false, preferredProvider: null }}
                agentStatus={agentStatus()}
                platform={appInfo()?.platform ?? "darwin"}
                onSave={saveSetup}
              />
            </Suspense>
          }
        >
          <div
            class="app-frame"
            classList={{
              "app-frame-sidebar-collapsed": leftPanelCollapsed(),
              "app-frame-simple": featureOn("simple-home"),
              "app-frame-hub": currentHub() !== null,
              "app-frame-column-nav": columnNav(),
            }}
            style={{
              "--left-panel-width": `${leftPanelCollapsed() ? 0 : leftPanelWidth()}px`,
            }}
          >
            <Show
              when={
                view() !== "settings" &&
                // With the sidebar open, its update bar shows progress; errors still float here.
                // In Simple mode the rail status pill carries all of this (P1-8).
                !featureOn("simple-home") &&
                (leftPanelCollapsed() || updateStatus().phase === "ready") &&
                ["available", "downloading", "ready", "error", "installing"].includes(
                  updateStatus().phase,
                )
              }
            >
              <aside class="update-notice" aria-label={frameWord("app-update")}>
                <Suspense>
                  <UpdateControl status={updateStatus()} onAction={runUpdateAction} />
                </Suspense>
              </aside>
            </Show>
            <Show when={!columnNav()}>{navigation()}</Show>
            <Show when={!leftPanelCollapsed()}>
              <Sidebar
                navigation={columnNav() ? navigation("places") : undefined}
                footerNavigation={columnNav() ? navigation("footer") : undefined}
                bots={workspaceBots()}
                planLines={botView.planLines}
                work={botView.work}
                activeBotId={activeBot()?.id ?? ""}
                view={view()}
                appInfo={appInfo()}
                workspaces={workspaces()}
                statuses={botView.statuses}
                waitsForMemory={(botId) => queues()[botId]?.waitsFor === "memory"}
                notDone={(botId) =>
                  ["interrupted", "failed"].includes(turnOutcomes()[botId]?.status ?? "")
                }
                unread={botView.unread}
                pendingApprovals={needsYou()}
                onSelectBot={selectBot}
                onPrefetchBot={warmChat}
                onStopBot={stopBotTurn}
                onGiveTask={(botId) => {
                  selectBot(botId);
                  focusComposer();
                }}
                onHandsOn={openDiveOn() ? (botId) => openDive.open(botId) : undefined}
                onCreateBot={() => setNamingCoworker(true)}
                onEditBot={editBot}
                onMarkUnread={markUnread}
                onClearChat={
                  window.sahkarmi.agent.clearConversation
                    ? async (botId) => {
                        await window.sahkarmi.agent.clearConversation?.(botId);
                        clearReplyIndicators(botId);
                      }
                    : undefined
                }
                onSetBotMuted={(botId, muted) => {
                  void updateBot(botId, { notifications: !muted }).catch(() => undefined);
                }}
                onDeleteBot={deleteBot}
                onSelectView={(next) => {
                  setView(next);
                }}
                onOpenAllFeatures={() => setView("features")}
                onSelectWorkspace={(workspaceId) => {
                  void selectWorkspace(workspaceId).catch(() => undefined);
                }}
                onCreateWorkspace={createWorkspace}
                onRenameWorkspace={renameWorkspace}
                onDeleteWorkspace={deleteWorkspace}
                onOpenTeamAis={() => setTeamAis({})}
                onShareBot={(botId) => setPackSheet({ source: { kind: "coworker", botId } })}
                onAddFromFile={openPackFile}
                onSetWorkspaceCeo={setWorkspaceCeo}
                onCreateFolder={createFolder}
                onRenameFolder={renameFolder}
                onMoveFolder={moveFolder}
                onReorderFolder={reorderFolder}
                onDeleteFolder={deleteFolder}
                onSetBotFolder={setBotFolder}
                onCollapse={() => setSidebarCollapsed(true)}
                updateStatus={updateStatus()}
                onUpdateAction={runUpdateAction}
                agentStatus={agentStatus()}
                modelOptions={modelOptions()}
                providerRefreshes={providerRefreshes()}
                onRefreshModels={refreshModelsAndTools}
                runtimeStatus={runtimeStatus() ?? undefined}
                onUpdateTool={updateAiTool}
              />
              <PanelResizer
                class="left-panel-resizer"
                label={frameWord("size-left")}
                controls="bot-sidebar"
                direction="left"
                value={leftPanelWidth()}
                defaultValue={LEFT_PANEL_DEFAULT}
                min={LEFT_PANEL_MIN}
                max={LEFT_PANEL_MAX}
                onResize={setLeftPanelWidth}
                onResizeEnd={(value) => savePanelWidth(LEFT_PANEL_WIDTH_KEY, value)}
              />
            </Show>
            <div class="app-top">
              <Show when={view() === "home"}>
                <SupportTicker />
              </Show>
              <TopBar
                view={view()}
                botName={
                  view() === "coworker" && !coworkerCards() && activeBot()
                    ? displayName(activeBot() as BotProfile, workspaceBots())
                    : undefined
                }
                waiting={needsYou()}
                onOpenPlace={(next) => {
                  if (next === "coworker") setCoworkerCards(true);
                  setView(next);
                }}
                onHandsOn={() => openDive.open()}
              />
              <Show when={currentHub()}>
                {(hub) => (
                  <HubTabs
                    hub={hub()}
                    current={view()}
                    onSelect={setView}
                    onPrefetch={prefetchView}
                  />
                )}
              </Show>
            </div>
            <Suspense fallback={<section class="center-view" aria-busy="true" />}>
              <Switch>
                <Match when={view() === "home"}>
                  <HomeView
                    bots={workspaceBots()}
                    workspaceName={
                      workspaces().workspaces.find(
                        (item) => item.id === workspaces().activeWorkspaceId,
                      )?.name
                    }
                    onStartTour={startTour}
                    memoryLine={<MemoryLine crowd={memoryCrowd()} />}
                    tryThis={
                      <Suspense>
                        <TryThisCard
                          onTry={(ability) => {
                            if (ability === "live") {
                              void window.sahkarmi.live
                                ?.command?.({ id: crypto.randomUUID(), type: "start" })
                                .catch(pressFailed);
                            } else setView(ability);
                          }}
                          onOpenAll={() => setView("features")}
                        />
                      </Suspense>
                    }
                    officeStrip={
                      showOffice() &&
                      workspaceBots().some((bot) => coworkerStatuses()[bot.id] === "working") ? (
                        <Suspense>
                          <OfficeStrip
                            bots={workspaceBots()}
                            statuses={coworkerStatuses()}
                            onOpen={() => setView("office")}
                          />
                        </Suspense>
                      ) : undefined
                    }
                    ceoBotId={
                      workspaces().workspaces.find(
                        (workspace) => workspace.id === workspaces().activeWorkspaceId,
                      )?.ceoBotId ?? null
                    }
                    pendingApprovals={needsYou()}
                    providers={agentStatus().providers}
                    busyBotIds={Object.entries(coworkerStatuses())
                      .filter(([, status]) => status === "working")
                      .map(([botId]) => botId)}
                    onSend={async (botId, text, attachmentDraftIds, options) => {
                      if (text.trim()) ownerAsks.set(botId, text.trim());
                      const model = botList().find((bot) => bot.id === botId)?.model;
                      await sendMessageToBot(
                        botId,
                        text,
                        attachmentDraftIds,
                        null,
                        false,
                        options?.understandFirst === true,
                        {
                          start: options?.start ?? "typed",
                          mode: modeOfModel(model, agentStatus(), modelOptions()) ?? undefined,
                        },
                      );
                    }}
                    onOpenCoworker={selectBot}
                    onCreateTeam={createTeamFromLine}
                    queues={queues()}
                    approvals={approvals()}
                    schedules={schedules()}
                    onOpenSchedules={() => setView("schedules")}
                    modelLabel={(botId) => {
                      const model = botList().find((bot) => bot.id === botId)?.model;
                      const mode = modeOfModel(model, agentStatus(), modelOptions());
                      return mode === "free"
                        ? t("aiFree")
                        : mode === "quick"
                          ? t("aiQuick")
                          : mode === "careful"
                            ? t("aiCareful")
                            : null;
                    }}
                    sampleReady={isAgentReady()}
                    sampleBusy={sampleBusy()}
                    sampleError={sampleError()}
                    onTrySample={(botId) => void tryFirstSample(botId)}
                    onRunReadyJob={(job) => void runReadyJob(job)}
                    onStartTeam={startTeamRun}
                    onOpenGoal={openGoal}
                    onOpenMoney={
                      featureOn("money-leaks")
                        ? (tab) => {
                            setMoneyTab(tab);
                            setView("money");
                          }
                        : undefined
                    }
                    workspaceId={workspaces().activeWorkspaceId}
                    onOpenTeamProject={(goal) => {
                      setTeamGoal(goal);
                      setView("orchestrator");
                    }}
                    onOpenApprovals={() => setView("approvals")}
                    onOpenActivity={() => setView("activity")}
                    whatsNewVersion={appInfo()?.version}
                    brief={
                      <Show
                        when={
                          !briefHidden() &&
                          featureOn("schedules") &&
                          (() => {
                            const brief = buildMorningBrief({
                              schedules: schedules(),
                              runs: routines().runs,
                              waiting: needsYou(),
                              work: workBrief(),
                            });
                            return showMorningBrief(
                              brief,
                              schedules().length > 0 || routines().routines.length > 0,
                            )
                              ? brief
                              : null;
                          })()
                        }
                      >
                        {(brief) => (
                          <Suspense>
                            <MorningBriefCard
                              brief={brief()}
                              onOpenApprovals={() => setView("approvals")}
                              onOpenSchedules={() => setView("schedules")}
                              onOpen={(place) => setView(place)}
                              onDismiss={() => {
                                dismissMorningBrief();
                                setBriefHidden(true);
                              }}
                            />
                          </Suspense>
                        )}
                      </Show>
                    }
                    onOpenBoard={() => setView("board")}
                    onOpenHeadsUp={(kind) => {
                      if (kind === "limit" || kind === "rest") {
                        setView("usage");
                        return;
                      }
                      if (kind === "late") {
                        setView("schedules");
                        return;
                      }
                      if (kind === "signin") {
                        openAiSettings();
                        return;
                      }
                      rememberSettingsSection(kind === "disk" ? "storage" : "devices");
                      setView("settings");
                    }}
                  />
                </Match>
                <Match when={view() === "tasks"}>
                  <TasksView
                    bots={workspaceBots()}
                    queues={queues()}
                    defaultBotId={activeBot()?.id ?? ""}
                    onSend={(botId, text) => sendMessageToBot(botId, text, [])}
                    onOpenCoworker={selectBot}
                  />
                </Match>
                <Match when={view() === "board"}>
                  <BoardView
                    bots={workspaceBots()}
                    queues={queues()}
                    approvals={approvals()}
                    asks={asks()}
                    leadBotId={
                      workspaces().workspaces.find(
                        (workspace) => workspace.id === workspaces().activeWorkspaceId,
                      )?.ceoBotId ?? null
                    }
                    defaultBotId={activeBot()?.id ?? ""}
                    onOpenCoworker={selectBot}
                    onOpenApprovals={() => setView("approvals")}
                    onStartTeam={(goal) => startTeamRun(goal, false)}
                    onOpenGoal={openGoal}
                    onDecide={decideApproval}
                    onSendMessage={(botId, text) => sendMessageToBot(botId, text, [], null, true)}
                    onOpenOffice={showOffice() ? () => setView("office") : undefined}
                    onOpenWorkflow={() => setView("workflows")}
                  />
                </Match>
                <Match when={view() === "workflows"}>
                  <WorkflowsView
                    bots={workspaceBots()}
                    onOpenCoworker={selectBot}
                    onOpenApprovals={() => setView("approvals")}
                    approvals={pendingApprovals()}
                    onDecide={decideApproval}
                    onOpenOffice={showOffice() ? () => setView("office") : undefined}
                    onOpenBoard={() => setView("board")}
                  />
                </Match>
                <Match when={view() === "orchestrator"}>
                  <OrchestratorView
                    bots={workspaceBots()}
                    onOpenCoworker={selectBot}
                    workspaceId={workspaces().activeWorkspaceId}
                    modelOptions={modelOptions()}
                    agentStatus={agentStatus()}
                    defaultModel={activeBot()?.model ?? null}
                    initialObjective={teamGoal()}
                    initialRunId={openGoalId()}
                  />
                </Match>
                <Match when={view() === "memory"}>
                  <MemoryView workspaceId={workspaces().activeWorkspaceId} bots={workspaceBots()} />
                </Match>
                <Match when={view() === "knowledge"}>
                  <KnowledgeView workspaceId={workspaces().activeWorkspaceId} bots={botList()} />
                </Match>
                <Match when={view() === "features"}>
                  <FeaturesView
                    setView={(next) => setView(next)}
                    openSettings={(section) => {
                      rememberSettingsSection(section);
                      setView("settings");
                    }}
                    startLive={() => openDive.open()}
                  />
                </Match>
                <Match when={view() === "approvals"}>
                  <Loaded load={reading.approvals}>
                    <ApprovalsView
                      approvals={approvals()}
                      asks={asks()}
                      bots={botList()}
                      onDecide={decideApproval}
                      onOpenCoworker={selectBot}
                      onSendMessage={(botId, text) => sendMessageToBot(botId, text, [], null, true)}
                    />
                  </Loaded>
                </Match>
                <Match when={view() === "office" && showOffice()}>
                  <OfficeView
                    bots={workspaceBots()}
                    statuses={coworkerStatuses()}
                    work={work()}
                    approvals={pendingApprovals()}
                    queues={queues()}
                    onOpenCoworker={selectBot}
                    onDecide={decideApproval}
                    onSendMessage={(botId, text) => sendMessageToBot(botId, text, [], null, true)}
                    onOpenBoard={() => setView("board")}
                    onOpenWorkflow={() => setView("workflows")}
                  />
                </Match>
                <Match when={view() === "files"}>
                  <SharedFilesView />
                </Match>
                <Match when={view() === "schedules"}>
                  <Loaded load={reading.schedules}>
                    <SchedulesView
                      onOpenRoutines={() => setView("routines")}
                      onCreate={async (input) => {
                        await window.sahkarmi.schedules.create(input);
                        setSchedules(await window.sahkarmi.schedules.list());
                      }}
                      schedules={schedules()}
                      routines={routines().routines}
                      runs={routines().runs}
                      bots={botList()}
                      onToggle={toggleScheduleShown}
                      onDelete={(task) =>
                        scheduleAction(() => window.sahkarmi.schedules.delete(task.id))
                      }
                      onRunNow={(task) =>
                        scheduleAction(() => window.sahkarmi.schedules.runNow(task.id))
                      }
                      onTogglePhone={
                        window.sahkarmi.schedules.setSendToPhone
                          ? (task) =>
                              scheduleAction(
                                () =>
                                  window.sahkarmi.schedules.setSendToPhone?.(
                                    task.id,
                                    !task.sendResultToPhone,
                                  ) ?? Promise.resolve(),
                              )
                          : undefined
                      }
                      onOpenCoworker={selectBot}
                    />
                  </Loaded>
                </Match>
                <Match when={view() === "routines"}>
                  <Loaded load={reading.routines}>
                    <RoutinesView
                      workspaceId={workspaces().activeWorkspaceId}
                      onShare={(id) => setPackSheet({ source: { kind: "routine", id } })}
                      state={routines()}
                      bots={botList()}
                      onSave={(input) => routineAction(window.sahkarmi.routines.save(input))}
                      onDelete={(routineId) =>
                        routineAction(window.sahkarmi.routines.delete(routineId))
                      }
                      onSetEnabled={setRoutineEnabledShown}
                      onRunNow={(routineId) =>
                        routineAction(window.sahkarmi.routines.runNow(routineId))
                      }
                      onRerunFrom={(runId, stepId) =>
                        routineAction(window.sahkarmi.routines.rerunFrom(runId, stepId))
                      }
                    />
                  </Loaded>
                </Match>
                <Match when={view() === "usage"}>
                  <ModelUsageView bots={botList()} workspaceId={workspaces().activeWorkspaceId} />
                </Match>
                <Match when={view() === "money"}>
                  <MoneyView
                    workspaceId={workspaces().activeWorkspaceId}
                    tab={moneyTab()}
                    coworkers={workspaceBots()}
                    isFeatureEnabled={featureOn}
                    onAsk={async (text, chosen) => {
                      const wanted = chosen ?? activeBot()?.id;
                      const bot = workspaceBots().find((item) => item.id === wanted);
                      const botId = (bot ?? workspaceBots()[0])?.id;
                      if (!botId) return false;
                      const sent = await sendMessageToBot(botId, text, []);
                      if (sent) selectBot(botId);
                      return sent;
                    }}
                  />
                </Match>
                <Match when={view() === "business"}>
                  <BusinessView bots={botList()} />
                </Match>
                <Match when={view() === "marketplace" || view() === "connections"}>
                  {/* Keyed: Marketplace and Connections each open on their own first tab. */}
                  <Show when={view()} keyed>
                    {(shown) => (
                      <MarketplaceView
                        connections={shown === "connections"}
                        bots={workspaceBots()}
                        onAddAgent={async (agent) => {
                          await addMarketplaceAgent(agent);
                        }}
                        onUpdateAgent={(botId, agent) =>
                          import("../../shared/agent-catalog").then(({ coworkerFromTemplate }) =>
                            updateBot(botId, coworkerFromTemplate(agent)),
                          )
                        }
                        onOpenCoworker={selectBot}
                        onConfigureCoworker={editBot}
                      />
                    )}
                  </Show>
                </Match>
                <Match when={view() === "activity"}>
                  <ActivityView
                    bots={botList()}
                    work={
                      <Suspense>
                        <ActivityRecentWork
                          bots={botList()}
                          queues={queues()}
                          approvals={approvals()}
                          onOpenCoworker={selectBot}
                          onOpenBoard={() => setView("board")}
                        />
                      </Suspense>
                    }
                  />
                </Match>
                <Match when={view() === "performance"}>
                  <div class="center-view">
                    <div class="center-view-body">
                      <PerformanceView page workspaceId={workspaces().activeWorkspaceId} />
                    </div>
                  </div>
                </Match>
                <Match when={view() === "intelligence"}>
                  <section
                    class="center-view intelligence-view"
                    aria-labelledby="intelligence-heading"
                  >
                    <header class="center-view-header window-drag">
                      <h1 id="intelligence-heading">{t("learnedTitle")}</h1>
                    </header>
                    <div class="center-view-body">
                      <Suspense>
                        <IntelligenceTop
                          bots={botList()}
                          queues={queues()}
                          approvals={approvals()}
                          workspaces={workspaces()}
                          onOpenCoworker={selectBot}
                          onOpenAssignments={() => {
                            rememberSettingsSection("assignments");
                            setView("settings");
                          }}
                        />
                      </Suspense>
                      {/* "Learning" scrolls here; the panel's own first heading names it. */}
                      <div id="intel-details">
                        <IntelligenceSettings />
                      </div>
                    </div>
                  </section>
                </Match>
                <Match when={view() === "settings"}>
                  <SettingsView
                    aiUpdates={
                      <ProviderUpdates
                        status={agentStatus()}
                        models={modelOptions()}
                        refreshes={providerRefreshes()}
                        onRefresh={refreshModelsAndTools}
                        runtime={runtimeStatus() ?? undefined}
                        onUpdateTool={updateAiTool}
                      />
                    }
                    appInfo={appInfo()}
                    agentStatus={agentStatus()}
                    updateStatus={updateStatus()}
                    bots={botList()}
                    modelOptions={modelOptions()}
                    onUpdateModel={(botId, model) => updateBot(botId, { model })}
                    onOpenPermissions={() => setPermissionsOpen(true)}
                    onUpdateAction={runUpdateAction}
                  />
                </Match>
                <Match when={view() === "coworker"}>
                  <Show
                    when={!coworkerCards()}
                    fallback={
                      <Suspense fallback={<section class="center-view" aria-busy="true" />}>
                        <CoworkersView
                          bots={workspaceBots()}
                          statuses={coworkerStatuses()}
                          stopped={(botId) => lastWorkStopped(queues()[botId])}
                          onOpenChat={selectBot}
                          onSkill={(botId, text) => {
                            selectBot(botId);
                            setDraftRequest({ botId, text, nonce: Date.now() });
                          }}
                          onSettings={editBot}
                          onNew={() => setNamingCoworker(true)}
                          onClearEmpty={async (botIds) => {
                            for (const botId of botIds) {
                              if ((liveMessages()[botId]?.length ?? 0) > 0) continue;
                              await window.sahkarmi.agent.deleteBot(botId);
                            }
                          }}
                        />
                      </Suspense>
                    }
                  >
                    <Conversation
                      drafts={composerDrafts}
                      onOfferSchedule={(botId, text) =>
                        setRoutineOffers((current) => ({ ...current, [botId]: { botId, text } }))
                      }
                      draftRequest={draftRequest()}
                      memoryLine={
                        <>
                          <MemoryLine
                            crowd={activeQueue()?.waitsFor === "memory" ? memoryCrowd() : null}
                            onStartAnyway={() =>
                              void window.sahkarmi.agent
                                .startAnyway?.(activeBotId())
                                .catch(() => undefined)
                            }
                          />
                          <Show when={activeBot()}>
                            {(bot) => (
                              <AiStartLine
                                waiting={activeQueue()?.waitsFor === "ai"}
                                provider={providerForModel(bot().model)}
                                ownModel={isOwnAiModel(bot().model)}
                                providers={agentStatus().providers ?? []}
                                nameOf={aiName}
                                onChoose={() => {
                                  rememberSettingsSection("ai");
                                  setView("settings");
                                }}
                                onAnswerWith={(provider) =>
                                  void window.sahkarmi.agent
                                    .answerWith?.({ botId: bot().id, provider })
                                    .catch(() => undefined)
                                }
                              />
                            )}
                          </Show>
                        </>
                      }
                      onDraftRequestUsed={() => setDraftRequest(null)}
                      onOpenDive={(botId) => openDive.open(botId)}
                      isLead={
                        activeBot()?.id ===
                        workspaces().workspaces.find(
                          (workspace) => workspace.id === workspaces().activeWorkspaceId,
                        )?.ceoBotId
                      }
                      topStrip={
                        <Suspense>
                          <TeamRunStrip workers={teamRunWorkers()} onOpenCoworker={selectBot} />
                        </Suspense>
                      }
                      dock={
                        <Show
                          when={firstNext() === activeBot()?.id ? firstNext() : undefined}
                          fallback={
                            <Show
                              when={
                                activeBot() && !activeTurns()[activeBot()?.id ?? ""]
                                  ? routineOffers()[activeBot()?.id ?? ""]
                                  : undefined
                              }
                              keyed
                              fallback={
                                <Show
                                  when={
                                    offerFor()?.botId === activeBot()?.id &&
                                    !activeTurns()[activeBot()?.id ?? ""]
                                      ? offerFor()
                                      : undefined
                                  }
                                  keyed
                                >
                                  {(target) => (
                                    <Suspense>
                                      <NextStepOffer
                                        botId={target.botId}
                                        taskId={target.taskId}
                                        away={target.away}
                                        statuses={coworkerStatuses}
                                        messages={() => liveMessages()[target.botId] ?? []}
                                        approvals={approvals}
                                        botName={
                                          botList().find((bot) => bot.id === target.botId)?.name ??
                                          ""
                                        }
                                        coworkers={workspaceBots().length}
                                        scheduled={schedules().map((task) => task.text)}
                                        // A receipt or a learned line is no error: it held every offer back.
                                        errorShown={() =>
                                          coworkerStatuses()[target.botId] === "error"
                                        }
                                        live={liveOn}
                                        phonePaired={phoneReady}
                                        usual={target.usual}
                                        onStartUsual={(job) => {
                                          setOfferFor(null);
                                          void sendMessageToBot(job.botId, job.text, []);
                                        }}
                                        onAccept={(id) => acceptOffer(id, target.botId)}
                                      />
                                    </Suspense>
                                  )}
                                </Show>
                              }
                            >
                              {(offer) => (
                                <Suspense>
                                  <RoutineOfferCard
                                    botName={
                                      botList().find((bot) => bot.id === offer.botId)?.name ?? ""
                                    }
                                    phoneReady={phoneReady()}
                                    onSave={async (cadence, sendResultToPhone) => {
                                      // A retry after an unconfirmed save checks the schedule it
                                      // already made; it never makes a second one.
                                      const key = `${offer.botId}\n${offer.text}`;
                                      let createdId = offerSchedules.get(key);
                                      if (!createdId) {
                                        const created = await window.sahkarmi.schedules.create({
                                          botId: offer.botId,
                                          text: offer.text,
                                          cadence,
                                          ...(sendResultToPhone ? { sendResultToPhone: true } : {}),
                                        });
                                        createdId = created.id;
                                        offerSchedules.set(key, createdId);
                                      }
                                      const list = await window.sahkarmi.schedules.list();
                                      setSchedules(list);
                                      // Done only when the saved schedule is really on and has a
                                      // next run; otherwise the card says to check Schedules.
                                      const saved = list.find((item) => item.id === createdId);
                                      return saved?.enabled && saved.nextRunAt
                                        ? { id: saved.id, nextRunAt: saved.nextRunAt }
                                        : false;
                                    }}
                                    onPause={async (scheduleId) => {
                                      await window.sahkarmi.schedules.setEnabled(scheduleId, false);
                                      setSchedules(await window.sahkarmi.schedules.list());
                                    }}
                                    onOpenSchedules={() => setView("schedules")}
                                    onNotNow={() => closeRoutineOffer(offer.botId)}
                                    onNever={() => {
                                      turnRoutineOfferOff();
                                      setRoutineOffers({});
                                    }}
                                  />
                                </Suspense>
                              )}
                            </Show>
                          }
                        >
                          <Suspense>
                            <FirstResultCard
                              line={ownDataLine()}
                              onChooseFile={async () => {
                                const attach = allCommands().find(
                                  (command) => command.id === "chat:attach",
                                );
                                // The card stays until a file is really in the draft: a
                                // cancelled picker keeps the invitation where it was.
                                const added = await Promise.resolve(attach?.run());
                                if (typeof added !== "number" || added <= 0) return;
                                setFirstNext(null);
                                noteUsageEvent({
                                  name: "feature_used",
                                  fields: { feature: "first-result", action: "next-step" },
                                });
                              }}
                              onClose={() => setFirstNext(null)}
                            />
                          </Suspense>
                        </Show>
                      }
                      agentStatus={agentStatus()}
                      bot={activeBot()}
                      bots={botList()}
                      status={coworkerStatuses()[activeBot()?.id ?? ""] ?? "idle"}
                      modelOptions={modelOptions()}
                      messages={activeMessages()}
                      loaded={conversationLoaded()[activeBot()?.id ?? ""] === true}
                      earlierCount={earlierCounts()[activeBot()?.id ?? ""] ?? 0}
                      onLoadEarlier={() => {
                        const botId = activeBot()?.id;
                        if (botId) void loadEarlier(botId);
                      }}
                      queue={activeQueue()}
                      schedules={schedules().filter((task) => task.botId === activeBot()?.id)}
                      takeover={takeoverHere()}
                      secureInputs={secureInputs().filter(
                        (request) => request.botId === activeBot()?.id,
                      )}
                      onSubmitSecureInput={async (id, value) => {
                        setSecureInputs(
                          await window.sahkarmi.browser.submitSecureInput({ id, value }),
                        );
                      }}
                      onFillSecureInputFromVault={
                        window.sahkarmi.browser.fillSecureInputFromVault
                          ? async (id, loginId) => {
                              const fill = window.sahkarmi.browser.fillSecureInputFromVault;
                              if (fill) setSecureInputs(await fill({ id, loginId }));
                            }
                          : undefined
                      }
                      onTakeOverSecureInput={(id) => {
                        void window.sahkarmi.browser
                          .takeOverSecureInput(id)
                          .then(setSecureInputs)
                          .catch(pressFailed);
                      }}
                      onDismissSecureInput={(id) => {
                        void window.sahkarmi.browser
                          .dismissSecureInput(id)
                          .then(setSecureInputs)
                          .catch(pressFailed);
                      }}
                      browserTabs={browserTabs()}
                      showRequest={showRequest()}
                      activeBrowserTabId={activeBrowserTabId()}
                      browserControlState={browserControlState()}
                      leftSidebarCollapsed={leftPanelCollapsed()}
                      prompt={prompts()[activeBot()?.id ?? ""]}
                      activityRetry={retries()[activeBot()?.id ?? ""] ?? null}
                      turnOutcome={turnOutcomes()[activeBot()?.id ?? ""] ?? null}
                      waitingForApproval={pendingApprovals().some(
                        (approval) =>
                          approval.botId === activeBot()?.id && approval.kind === "permission",
                      )}
                      pendingApprovals={pendingApprovals().filter(
                        (approval) => approval.botId === activeBot()?.id,
                      )}
                      onDecideApproval={decideApproval}
                      activeTurnId={activeTurns()[activeBot()?.id ?? ""] ?? null}
                      plan={plans()[activeBot()?.id ?? ""] ?? null}
                      settingsRequest={settingsRequest()}
                      onboardingRequest={onboardingRequest()}
                      welcome={
                        showWelcome() ? (
                          <Suspense>
                            <WelcomeCard
                              agentReady={isAgentReady()}
                              onTrySample={() => void tryFirstSample()}
                              sampleBusy={sampleBusy()}
                              sampleError={sampleError()}
                              onStart={() => {
                                dismissWelcome();
                                focusComposer();
                              }}
                              onConnect={() => {
                                dismissWelcome();
                                openAiSettings();
                              }}
                              onExplore={startTour}
                              onDismiss={() => dismissWelcome()}
                            />
                          </Suspense>
                        ) : undefined
                      }
                      onSelectAgent={selectBot}
                      onUpdateBot={updateBot}
                      onOpenFirst={(url) => {
                        const bot = activeBot();
                        void window.sahkarmi.browser
                          .open({
                            url,
                            ownerThreadId: bot?.threadId ?? null,
                            ownerBotId: bot?.id ?? null,
                          })
                          .catch(pressFailed);
                      }}
                      onRuleStop={(messageId, answer) => {
                        const bot = activeBot();
                        if (bot) void answerRuleStop(bot.id, messageId, answer);
                      }}
                      onUndoLearned={(messageId, accept) => {
                        const botId = activeBot()?.id;
                        if (botId) void undoLearned(botId, messageId, accept);
                      }}
                      suggestOn={featureOn("app-suggestions")}
                      onActOnSuggestion={async (found, botId) => {
                        const { actOnSuggestion } = await import("./suggestion-actions");
                        return actOnSuggestion(found, botId);
                      }}
                      onSwitchAi={async (botId, provider) => {
                        triedFix(botId, "other-ai");
                        const before = botList().find((bot) => bot.id === botId)?.model;
                        await updateBot(botId, { model: DEFAULT_MODEL_FOR_PROVIDER[provider] });
                        if (before && providerForModel(before) !== "opencode") return;
                        // Remembered: next time the free AI is used up, this AI takes over by
                        // itself and the chat says so in one line (C0).
                        const { orderAfterChoice } = await import("./ai-offer");
                        const settings = await window.sahkarmi.orchestrator.getEngineSettings();
                        await window.sahkarmi.orchestrator.setEngineSettings({
                          backupOrder: orderAfterChoice(settings.backupOrder ?? [], provider),
                        });
                      }}
                      onFixFailure={(reason) => {
                        const botId = activeBot()?.id;
                        if (reason === "chat-too-long") {
                          if (!botId) return;
                          triedFix(botId, "new-chat");
                          void window.sahkarmi.agent
                            .clearConversation?.(botId)
                            .then(() => clearReplyIndicators(botId))
                            .catch(pressFailed);
                          return;
                        }
                        if (reason === "tool-server") {
                          rememberSettingsSection("mcp");
                          setView("settings");
                          return;
                        }
                        if (botId && reason === "sign-in") triedFix(botId, "connect");
                        openAiSettings();
                      }}
                      onSendMessage={sendMessage}
                      onScheduleMessage={scheduleMessage}
                      onToggleSchedule={toggleScheduleShown}
                      onDeleteSchedule={(task) =>
                        scheduleAction(() => window.sahkarmi.schedules.delete(task.id))
                      }
                      onRunSchedule={(task) =>
                        scheduleAction(() => window.sahkarmi.schedules.runNow(task.id))
                      }
                      onCompleteOnboarding={completeOnboarding}
                      onAnswerPrompt={answerPrompt}
                      onCancelQueuedMessage={cancelQueuedMessage}
                      onSendQueuedNow={sendQueuedNow}
                      onEditQueuedMessage={editQueuedMessage}
                      onMoveQueuedMessage={moveQueuedMessage}
                      onPauseQueue={() => setQueuePaused(true)}
                      onResumeQueue={resumeQueue}
                      onActivateBrowserTab={activateBrowserTab}
                      onCloseBrowserTab={closeBrowserTab}
                      onTakeOverBrowser={async () => {
                        setTakeover(await window.sahkarmi.browser.takeOver());
                      }}
                      onHandBackBrowser={async (note, botId) => {
                        setTakeover(await window.sahkarmi.browser.handBack(note, botId));
                      }}
                      onDeclineTakeover={async (botId) => {
                        setTakeover(await window.sahkarmi.browser.declineTakeover(null, botId));
                      }}
                      onToggleLeftSidebar={() => setSidebarCollapsed(false)}
                      onOpenAiSettings={openAiSettings}
                      onOpenView={(next) => {
                        setView(next);
                      }}
                      onOpenAgentSetup={() => window.sahkarmi.openExternal("agent-setup")}
                      onStop={stopActiveTurn}
                      onDeleteBot={(botId) => {
                        void deleteBot(botId);
                      }}
                    />
                  </Show>
                </Match>
              </Switch>
            </Suspense>
            <Show when={permissionsOpen()}>
              <Suspense>
                <InitialSetup
                  reviewing
                  state={setupState() ?? { completed: true, preferredProvider: "opencode" }}
                  agentStatus={agentStatus()}
                  platform={appInfo()?.platform ?? "darwin"}
                  onSave={saveSetup}
                  onClose={() => setPermissionsOpen(false)}
                />
              </Suspense>
            </Show>
            <Show when={tourOpen()}>
              <Suspense>
                <GuidedTour
                  view={view()}
                  inChat={!coworkerCards()}
                  asking={needsYou()}
                  done={{
                    connect:
                      isAgentReady() ||
                      (agentStatus().providers ?? []).some(
                        (provider) => provider.state === "available",
                      ),
                    task: hasHistory(),
                    routine: routines().routines.length > 0,
                  }}
                  onGo={showForTour}
                  onReturn={returnFromTour}
                  onAction={tourAction}
                  onEnd={(result) => {
                    setTourOpen(false);
                    setTourResult(result);
                  }}
                />
              </Suspense>
            </Show>
            {/* Simple mode shows the release news as a card in Home's Today shelf instead. */}
            <Show when={!featureOn("simple-home")}>
              <WhatsNewDialog version={appInfo()?.version ?? "0.5.4"} />
            </Show>
            {/* Ctrl+K loads on first open: its fuzzy search is not part of the first screen. */}
            <Show when={searchOpen()}>
              <Suspense>
                <GlobalSearch
                  open={searchOpen()}
                  chatOnly={paletteChatOnly()}
                  bots={workspaceBots()}
                  workspaceId={workspaces().activeWorkspaceId || null}
                  startWith={paletteQuery()}
                  onClose={() => {
                    setSearchOpen(false);
                    setPaletteQuery("");
                  }}
                  onOpenCoworker={openSearchResult}
                />
              </Suspense>
            </Show>
            <Show when={backupNote()}>
              {(note) => (
                <div class="undo-toast backup-toast" role="status">
                  <span>
                    {note().text}
                    <small class="why-line"> {t("whyBackupAi")}</small>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBackupNote(null);
                      openAiSettings();
                    }}
                  >
                    {t("whyChange")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectBot(note().botId);
                      setBackupNote(null);
                    }}
                  >
                    {t("backupToastOpen")}
                  </button>
                  <button
                    type="button"
                    aria-label={t("backupToastClose")}
                    onClick={() => setBackupNote(null)}
                  >
                    ×
                  </button>
                </div>
              )}
            </Show>
            {/* One toast for the whole app (P1-9): deletes with Undo, failed saves, notices. */}
            <Toast />
            <Show when={packSheet()}>
              {(sheet) => (
                <Suspense>
                  <PackSheet
                    source={sheet().source}
                    pack={sheet().pack}
                    workspace={{
                      id: workspaces().activeWorkspaceId,
                      name: activeWorkspace()?.name ?? "",
                    }}
                    onAdded={(added) => {
                      const first = added.botIds[0];
                      if (first) selectBot(first);
                    }}
                    onClose={() => setPackSheet(null)}
                  />
                </Suspense>
              )}
            </Show>
            <Show when={teamAis()}>
              {(sheet) => (
                <Suspense>
                  <TeamAiSheet
                    workspaceId={workspaces().activeWorkspaceId}
                    workspaceName={activeWorkspace()?.name ?? ""}
                    bots={botList()}
                    leadBotId={activeWorkspace()?.ceoBotId ?? null}
                    working={
                      new Set(
                        Object.entries(activeTurns()).flatMap(([id, turn]) => (turn ? id : [])),
                      )
                    }
                    modelOptions={modelOptions()}
                    agentStatus={agentStatus()}
                    fresh={sheet().fresh}
                    onSave={(botId, model) => updateBot(botId, { model })}
                    onClose={() => setTeamAis(null)}
                    returnFocus={() => document.querySelector<HTMLElement>(".workspace-button")}
                  />
                </Suspense>
              )}
            </Show>
            <Show when={namingCoworker()}>
              <Suspense>
                <NewCoworkerDialog
                  onCreate={createAgent}
                  onClose={() => setNamingCoworker(false)}
                />
              </Suspense>
            </Show>
          </div>
        </Show>
      </Show>
    </>
  );
}

function toBotProfile(summary: BotSummary): BotProfile {
  const avatarColor = summary.avatarColor ?? "orange";
  let accent: BotProfile["accent"];
  if (summary.name.toLowerCase() === "new coworker") accent = "neutral";
  else if (summary.avatarColor) accent = accentForAvatarColor(avatarColor);
  else accent = accentForBot(summary.id);
  return {
    id: summary.id,
    workspaceId: summary.workspaceId,
    name: summary.name,
    role: summary.role,
    description: summary.description,
    notifications: summary.notifications,
    model: summary.model,
    reasoningEffort: summary.reasoningEffort,
    threadId: summary.threadId,
    updatedAt: summary.updatedAt,
    template: summary.template,
    sharedBy: summary.sharedBy,
    publishingAccounts: summary.publishingAccounts,
    avatarShape: summary.avatarShape ?? "blob",
    avatarColor,
    avatarModel: summary.avatarModel ?? null,
    pendingRuntime: summary.pendingRuntime ?? null,
    folderId: summary.folderId ?? null,
    branchedFrom: summary.branchedFrom ?? null,
    accent,
    time: summary.updatedAt ? formatTime(summary.updatedAt) : "now",
    preview: cleanPreview(summary.preview),
  };
}

/** Copies the fields of `source` that differ into `target`, keeping `target`'s identity. */
function copyChangedFields<T extends object>(target: T, source: T): void {
  const keys = new Set([...Object.keys(target), ...Object.keys(source)]) as Set<keyof T>;
  for (const key of keys) {
    if (key === "animate") continue;
    if (!sameJson(target[key], source[key])) target[key] = source[key];
  }
}

/** Newest messages a chat shows when opened. */
const CHAT_WINDOW = 80;

/** Puts `message` in place of its old copy, right after `afterId` (null: first). */
export function upsertMessage(
  messages: ConversationMessage[],
  message: ConversationMessage,
  afterId: string | null,
): void {
  const existing = messages.findIndex((candidate) => candidate.id === message.id);
  if (existing >= 0) messages.splice(existing, 1);
  if (afterId === null) {
    messages.unshift(message);
    return;
  }
  const after = messages.findIndex((candidate) => candidate.id === afterId);
  if (after >= 0) messages.splice(after + 1, 0, message);
  else if (existing >= 0) messages.splice(existing, 0, message);
  else messages.push(message);
}

const INBOX_AT_ZERO = /inbox\s+at\s+zero\s*[:,]?\s*/gi;
const SAVED_TEAM_PLAN = /^(?:```(?:json)?\s*)?\{\s*"tasks"\s*:/;

/** The sidebar's one-line preview of a chat. */
function cleanPreview(preview: string): string {
  const text = preview.replace(INBOX_AT_ZERO, "").replace(/ {2,}/g, " ").trim();
  if (SAVED_TEAM_PLAN.test(text)) return TEAM_PLAN_PREVIEW;
  return text || NO_MESSAGES_PREVIEW;
}

const COMPARED_FIELDS = [
  "id",
  "turnId",
  "author",
  "body",
  "time",
  "kind",
  "streaming",
  "itemType",
  "status",
  "senderBotId",
  "replyToMessageId",
  "reaction",
] as const satisfies ReadonlyArray<keyof BotMessage>;

function botMessagesEqual(left: BotMessage, right: BotMessage): boolean {
  return (
    COMPARED_FIELDS.every((field) => left[field] === right[field]) &&
    sameJson(left.attachments, right.attachments) &&
    sameJson(left.exchange, right.exchange) &&
    sameJson(left.items, right.items) &&
    sameJson(left.tool, right.tool)
  );
}

/** Most messages have none of these fields: skip serialising them on every snapshot. */
function sameJson(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (left == null || right == null) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}

function outcomeStatus(status: string): "completed" | "interrupted" | "failed" {
  if (status === "completed") return "completed";
  if (status === "interrupted" || status === "cancelled") return "interrupted";
  return "failed";
}
