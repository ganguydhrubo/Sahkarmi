import type { JSX, Signal } from "solid-js";
import type {
  AgentEvent,
  AgentModelId,
  AgentModelOption,
  AgentReasoningEffort,
  AgentStatus,
  ApprovalRequest,
  AttachmentSummary,
  BotAvatarColor,
  BotAvatarShape,
  BrowserControlState,
  BrowserTab,
  BrowserTakeoverState,
  CoworkerStatus,
  DraftAttachment,
  QueueSnapshot,
  ScheduleCadence,
  ScheduledTask,
  SecureInputRequest,
  TurnPlan,
  UpdateBotInput,
} from "../../../../shared/ipc";
import type { BotMessage, BotProfile } from "../../data";

type PanelRequest = { botId: string; nonce: number } | null;

/** Everything App passes to the chat screen. */
export interface ConversationProps {
  /** Held by the app, so half-written words stay while another screen is open. */
  drafts?: Signal<ComposerDrafts>;
  /** Offers to repeat a task by itself (the card the person confirms). */
  onOfferSchedule?: (botId: string, text: string) => void;
  /** Text to put in this coworker's box (the Coworkers page's skill); the owner sends it. */
  draftRequest?: { botId: string; text: string; nonce: number } | null;
  /** Called once the draft request filled the box, so it is not used again. */
  /** Why this coworker's task waits when the PC is full, given by App. */
  memoryLine?: JSX.Element;
  onDraftRequestUsed?: () => void;
  /** "Talk to this coworker": opens the Open Dive pop-up pointed at this coworker (B0). */
  onOpenDive?: (botId: string) => void;
  /** This coworker leads the workspace (CEO): its empty chat also offers a team example. */
  isLead?: boolean;
  agentStatus: AgentStatus;
  bot: BotProfile | undefined;
  bots: BotProfile[];
  status: CoworkerStatus;
  schedules: ScheduledTask[];
  takeover: BrowserTakeoverState;
  modelOptions: AgentModelOption[];
  messages: BotMessage[];
  loaded: boolean;
  activeTurnId: string | null | undefined;
  settingsRequest: PanelRequest;
  onboardingRequest: PanelRequest;
  queue: QueueSnapshot | undefined;
  browserTabs: BrowserTab[];
  /** The owner asked this coworker to show a page or a file. */
  showRequest?: { requestId: string; botId: string; tabId?: string; file?: string } | null;
  activeBrowserTabId: string | null;
  browserControlState: BrowserControlState;
  leftSidebarCollapsed: boolean;
  prompt: Extract<AgentEvent, { type: "prompt" }> | undefined;

  secureInputs?: SecureInputRequest[];
  plan?: TurnPlan | null;
  earlierCount?: number;
  welcome?: JSX.Element;
  activityRetry?: { attempt: number | null; maxRetries: number | null } | null;
  topStrip?: JSX.Element;
  /** Docked above the message box, under any waiting approval (e.g. the routine offer). */
  dock?: JSX.Element;
  turnOutcome?: { status: "completed" | "interrupted" | "failed"; at: number } | null;
  waitingForApproval?: boolean;
  pendingApprovals?: ApprovalRequest[];

  onSelectAgent: (botId: string) => void;
  onUpdateBot: (botId: string, updates: Omit<UpdateBotInput, "botId">) => Promise<void>;
  onSendMessage: (
    body: string,
    attachmentDraftIds: string[],
    replyToMessageId: string | null,
    /** For anonymous usage data only: how the message began and the Quick/Careful/Free choice. */
    extra?: {
      start?: "starter" | "typed" | "suggestion" | "voice";
      mode?: "quick" | "careful" | "free";
    },
  ) => Promise<boolean>;
  onScheduleMessage: (text: string, cadence: ScheduleCadence) => Promise<boolean>;
  onToggleSchedule: (task: ScheduledTask) => void;
  onDeleteSchedule: (task: ScheduledTask) => void;
  onRunSchedule: (task: ScheduledTask) => void;
  onPauseQueue: () => void;
  onTakeOverBrowser: () => void;
  onHandBackBrowser: (note: string | null, botId: string | null) => void;
  onCompleteOnboarding: (
    answer: string,
    model: AgentModelId,
    reasoningEffort: AgentReasoningEffort,
  ) => Promise<boolean>;
  onAnswerPrompt: (answers: Record<string, string[]>) => Promise<boolean>;
  onCancelQueuedMessage: (deliveryId: string) => void;
  onResumeQueue: () => void;
  onActivateBrowserTab: (tabId: string) => void;
  onCloseBrowserTab: (tabId: string) => void;
  onToggleLeftSidebar: () => void;
  onOpenAgentSetup: () => Promise<void>;
  onStop: () => void;

  onSubmitSecureInput?: (id: string, value: string) => Promise<void>;
  onFillSecureInputFromVault?: (id: string, loginId: string) => Promise<void>;
  onTakeOverSecureInput?: (id: string) => void;
  onDismissSecureInput?: (id: string) => void;
  onLoadEarlier?: () => void;
  onDecideApproval?: (
    approvalId: string,
    decision: "approved" | "rejected",
    note: string,
  ) => Promise<void>;
  onUndoLearned?: (messageId: string, accept?: boolean) => void;
  onOpenFirst?: (url: string) => void;
  onRuleStop?: (messageId: string, answer: "once" | "off") => void;
  /** The fix button on a failure note: open settings, or start a new chat. */
  onFixFailure?: (reason: import("../../../../shared/turn-failure").TurnErrorReason) => void;
  /** C0b: false when the owner switched app suggestions off (Settings > Features). */
  suggestOn?: boolean;
  /** C0b: opens the normal flow for a suggestion (sign-in page, install, key card, Marketplace). */
  onActOnSuggestion?: (
    suggestion: import("../../../../backend/suggest/matcher").Suggestion,
    botId: string,
  ) => Promise<boolean | undefined>;
  /** C0: moves the coworker to another AI already on this PC (its default model). */
  onSwitchAi?: (
    botId: string,
    provider: import("../../../../shared/ipc").AgentProviderId,
  ) => Promise<void>;
  onDeleteBot?: (botId: string) => void;
  onDeclineTakeover?: (botId: string | null) => void;
  onSendQueuedNow?: (deliveryId: string) => void;
  onEditQueuedMessage?: (deliveryId: string, text: string) => Promise<boolean>;
  onMoveQueuedMessage?: (deliveryId: string, direction: "up" | "down") => void;
  onOpenAiSettings?: () => void;
  onOpenView?: (view: "files" | "tasks" | "approvals") => void;
}

/** What the owner is writing to one coworker. */
export interface ComposerDraft {
  text: string;
  attachments: DraftAttachment[];
  replyToMessageId: string | null;
}

export interface MediaPreview {
  attachment: AttachmentSummary;
  text: string | null;
  loading: boolean;
  error: string | null;
}

export type RightPanelMode = "none" | "browser" | "settings" | "files" | "schedule" | "preview";

/** Half-written messages by coworker. */
export type ComposerDrafts = Record<string, ComposerDraft>;
export const EMPTY_DRAFT: ComposerDraft = { text: "", attachments: [], replyToMessageId: null };

/** A draft carries at most this many files. */
export const MAX_DRAFT_ATTACHMENTS = 10;
/** A text preview shows at most this many characters. */
export const MAX_TEXT_PREVIEW_CHARS = 1_000_000;

export const ONBOARDING_CHOICES = ["Accounts", "Sales", "Support"];

export const SETTINGS_PANEL_STORAGE_KEY = "sahkarmi:settings-panel-width";
export const SETTINGS_PANEL_DEFAULT = 296;
export const SETTINGS_PANEL_MIN = 180;
export const SETTINGS_PANEL_MAX = 1600;

export const BROWSER_PANEL_STORAGE_KEY = "sahkarmi:browser-panel-width";
export const BROWSER_PANEL_DEFAULT = 380;
export const BROWSER_PANEL_MIN = 220;
export const BROWSER_PANEL_MAX = 1600;
/** The chat always keeps at least this much room beside a right panel. */
export const CONVERSATION_PANEL_MIN = 96;

export const AVATAR_COLOR_LABELS: Record<BotAvatarColor, string> = {
  black: "Black",
  brown: "Brown",
  red: "Red",
  orange: "Orange",
  yellow: "Yellow",
  green: "Green",
  cyan: "Cyan",
  blue: "Blue",
  violet: "Violet",
  magenta: "Magenta",
  gray: "Gray",
};

export const AVATAR_SHAPE_LABELS: Record<BotAvatarShape, string> = {
  blob: "blob",
  pebble: "pebble",
  squircle: "squircle",
  tablet: "tablet",
  wedge: "wedge",
  hex: "hex",
  cloud: "cloud",
  teardrop: "teardrop",
};

/** Readable name of a reasoning effort: "xhigh" reads "Extra high", the rest are capitalised. */
export function reasoningLabel(effort: AgentReasoningEffort): string {
  if (effort === "xhigh") return "Extra high";
  return effort.charAt(0).toUpperCase() + effort.slice(1);
}
