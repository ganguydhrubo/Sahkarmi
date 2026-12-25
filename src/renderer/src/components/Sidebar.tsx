import {
  children,
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  lazy,
  Match,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
  Switch,
} from "solid-js";
import { Portal } from "solid-js/web";
import type {
  AgentModelOption,
  AgentProviderId,
  AgentStatus,
  AiRuntimeStatus,
  AiToolId,
  AppInfo,
  CoworkerStatus,
  CreateFolderInput,
  DeleteWorkspaceInput,
  SidebarFolder,
  UpdateStatus,
  WorkspaceState,
} from "../../../shared/ipc";
import { MAX_FOLDER_DEPTH } from "../../../shared/ipc";
import type { ProviderRefresh } from "../ai-news";
import type { BotProfile } from "../data";
import { displayName, displayNames } from "../display-name";
import { previewLine } from "../empty-coworkers";
import { errorText } from "../failure-note";
import { featureOn } from "../features";
import { FOUNDER } from "../founder";
import { frameWord } from "../frame-words";
import { HUBS, type HubId, hubOf, hubTabs } from "../hubs";
import { type MessageKey, t } from "../i18n";
import { JOB_DONE_EVENT, replayAnimation } from "../job-done";
import { workingSince } from "../milestones";
import { pinnedCoworkers, togglePinnedCoworker } from "../pinned-coworkers";
import { menuStyle, pinnedPlaces, type RailPlace, railOrder } from "../place-order";
import { language, showOffice, speechLocale } from "../preferences";
import {
  DONE_FOR_MS,
  moveRailRow,
  moveRailRowBy,
  noteRailState,
  railDoneAt,
  railManualOrder,
  railPlans,
  railTimeline,
} from "../rail-memory";
import { noteMouseUse } from "../shortcut-tips";
import type { TeamWork } from "../team-work";
import { noteLink } from "../usage-count";
import { AgentAvatar } from "./AgentAvatar";
import { AvatarAura, statusAura } from "./AvatarAura";
import { LogoMark } from "./Logo";
import { railPlacesCompact } from "./rail-room";
import { ScrollLine } from "./ScrollLine";
import { StatusDot, statusLabel } from "./StatusDot";

import { menuPosition, reasonText, searchCoworkers } from "./sidebar/coworker-list";
import {
  ApprovalsIcon,
  DeleteIcon,
  EditIcon,
  MENU_GLYPHS,
  MenuGlyph,
  PlusIcon,
  SearchIcon,
  SidebarToggleIcon,
  UsageIcon,
} from "./sidebar/icons";
import { UsageRings } from "./UsageRings";

const ProviderUpdates = lazy(() =>
  import("./ProviderUpdates").then((module) => ({ default: module.ProviderUpdates })),
);
const DeleteWorkspaceDialog = lazy(() => import("./DeleteWorkspaceDialog"));
/** The workspace owner controls load when first opened, not at start-up. */
const WorkspaceTeamDialog = lazy(() =>
  import("./WorkspaceTeamDialog").then((module) => ({ default: module.WorkspaceTeamDialog })),
);
// Dialogs that open on a click load then: they are not part of the first screen.
const DeleteCoworkerDialog = lazy(() =>
  import("./sidebar/DeleteCoworkerDialog").then((module) => ({
    default: module.DeleteCoworkerDialog,
  })),
);
const TeamOptionsDialog = lazy(() => import("./sidebar/TeamOptionsDialog"));
/** Loads the click-only dialogs ahead (a menu opened, tests), so they open at once. */
export function preloadSidebarDialogs(): Promise<unknown> {
  return Promise.all([DeleteCoworkerDialog.preload(), TeamOptionsDialog.preload()]);
}

import { WorkBadge } from "./WorkBadge";

export type CenterView =
  | "home"
  | "coworker"
  | "tasks"
  | "board"
  | "workflows"
  | "orchestrator"
  | "memory"
  | "knowledge"
  | "files"
  | "approvals"
  | "schedules"
  | "routines"
  | "usage"
  | "performance"
  | "business"
  | "money"
  | "marketplace"
  // Apps, web APIs and skills in one place (A14 row 2; C0b builds its own page here).
  | "connections"
  | "activity"
  | "office"
  | "intelligence"
  | "settings"
  // All features: every feature once, from the same list as Ctrl+K.
  | "features"
  // Simple rail hubs: App opens the hub on its last tab (hubs.ts), so view() is never a hub.
  | HubId;

/** Rail groups, top to bottom; a thin divider separates each group. */
type RailGroup = "work" | "knowledge" | "automate" | "business" | "app";

const RAIL_ITEMS: Array<{
  view: Exclude<CenterView, "coworker" | "home">;
  label: MessageKey;
  feature: string | null;
  group: RailGroup;
  icon: () => JSX.Element;
}> = [
  { view: "tasks", label: "navTasks", feature: null, group: "work", icon: TasksIcon },
  { view: "board", label: "navBoard", feature: null, group: "work", icon: BoardIcon },
  {
    view: "orchestrator",
    label: "navOrchestrator",
    feature: null,
    group: "work",
    icon: OrchestratorIcon,
  },
  { view: "approvals", label: "approvals", feature: null, group: "work", icon: ApprovalsIcon },
  { view: "activity", label: "navActivity", feature: null, group: "work", icon: ActivityIcon },
  { view: "office", label: "navOffice", feature: null, group: "work", icon: OfficeIcon },
  { view: "memory", label: "navMemory", feature: null, group: "knowledge", icon: MemoryIcon },
  {
    view: "knowledge",
    label: "navKnowledge",
    feature: "knowledge-base",
    group: "knowledge",
    icon: KnowledgeIcon,
  },
  {
    view: "files",
    label: "sharedFiles",
    feature: "shared-files",
    group: "knowledge",
    icon: FilesIcon,
  },
  {
    view: "schedules",
    label: "navSchedules",
    feature: "schedules",
    group: "automate",
    icon: ScheduleIcon,
  },
  {
    view: "routines",
    label: "navRoutines",
    feature: "schedules",
    group: "automate",
    icon: RoutineIcon,
  },
  {
    view: "workflows",
    label: "navWorkflows",
    feature: null,
    group: "automate",
    icon: WorkflowIcon,
  },
  { view: "usage", label: "navUsage", feature: "model-usage", group: "business", icon: UsageIcon },
  {
    view: "business",
    label: "navBusiness",
    feature: "business-targets",
    group: "business",
    icon: BusinessIcon,
  },
  {
    view: "money",
    label: "navMoney",
    feature: "money-leaks",
    group: "business",
    icon: UsageIcon,
  },
  {
    view: "marketplace",
    label: "navMarketplace",
    feature: "marketplace",
    group: "business",
    icon: MarketplaceIcon,
  },
  { view: "settings", label: "settings", feature: null, group: "app", icon: SettingsIcon },
];

export { SidebarToggleIcon };

interface SidebarProps {
  /**
   * The simple menu drawn inside this column (one left column, as in the design): the places
   * under the workspace switcher, and Support, Help and Settings at the foot.
   */
  navigation?: JSX.Element;
  footerNavigation?: JSX.Element;
  bots: BotProfile[];
  activeBotId: string;
  view: CenterView;
  appInfo: AppInfo | null;
  workspaces: WorkspaceState;
  statuses: Record<string, CoworkerStatus>;
  unread: Record<string, number>;
  pendingApprovals: number;
  /** "Step 2 of 4: ..." per coworker; shown in place of the last message. */
  planLines?: Record<string, string | null>;
  /** What each working coworker is busy with right now. */
  work?: Record<string, TeamWork>;
  onSelectBot: (botId: string) => void;
  /** A row held under the pointer or focused for 150 ms: read its chat ahead (P1-10). */
  onPrefetchBot?: (botId: string) => void;
  /** Stops a coworker's running turn (row Stop, team block Stop all). */
  onStopBot?: (botId: string) => void;
  /** Opens the coworker's chat with the message box ready for a new task. */
  onGiveTask?: (botId: string) => void;
  /** Starts Hands-on (Live) with this coworker. */
  onHandsOn?: (botId: string) => void;
  onCreateBot: () => void;
  onEditBot: (botId: string) => void;
  onDeleteBot: (botId: string) => Promise<void>;
  onMarkUnread?: (botId: string) => void;
  /** Rejects with the reason while the coworker is still working. */
  onClearChat?: (botId: string) => Promise<void>;
  onSetBotMuted?: (botId: string, muted: boolean) => void;
  onSelectView: (view: CenterView) => void;
  onSelectWorkspace: (workspaceId: string) => void;
  /** True while a coworker's next job waits for free memory. */
  waitsForMemory?: (botId: string) => boolean;
  /** Its last task was stopped or failed: never "Done". */
  notDone?: (botId: string) => boolean;
  /** The page with every feature, from the team's ⋯ menu. */
  onOpenAllFeatures?: () => void;
  onCreateWorkspace: (name: string) => Promise<void>;
  onRenameWorkspace: (workspaceId: string, name: string) => Promise<void>;
  onDeleteWorkspace?: (input: DeleteWorkspaceInput) => Promise<void>;
  onOpenTeamAis?: () => void;
  /** Shares a coworker as one small file (C8). */
  onShareBot?: (botId: string) => void;
  onAddFromFile?: () => void;
  onSetWorkspaceCeo?: (workspaceId: string, botId: string | null) => Promise<void>;
  onCreateFolder?: (input: CreateFolderInput) => Promise<void>;
  onRenameFolder?: (folderId: string, name: string) => Promise<void>;
  onMoveFolder?: (folderId: string, parentId: string | null) => Promise<void>;
  onReorderFolder?: (folderId: string, direction: "up" | "down") => Promise<void>;
  onDeleteFolder?: (folderId: string) => Promise<void>;
  onSetBotFolder?: (botId: string, folderId: string | null) => Promise<void>;
  onCollapse: () => void;
  updateStatus?: UpdateStatus;
  onUpdateAction?: () => Promise<void>;
  agentStatus?: AgentStatus;
  modelOptions?: AgentModelOption[];
  providerRefreshes?: Partial<Record<AgentProviderId, ProviderRefresh>>;
  onRefreshModels?: () => Promise<void>;
  runtimeStatus?: AiRuntimeStatus;
  onUpdateTool?: (toolId: AiToolId) => Promise<void>;
}

/** The coworker actions menu that is open, and where it sits (viewport pixels). */
interface BotContextMenu {
  botId: string;
  x: number;
  y: number;
}

function MarketplaceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M3.5 7.5 4.6 3.8h10.8l1.1 3.7M3.5 7.5c0 1.2 1 2.1 2.2 2.1s2.1-.9 2.1-2.1c0 1.2 1 2.1 2.2 2.1s2.1-.9 2.1-2.1c0 1.2 1 2.1 2.2 2.1s2.2-.9 2.2-2.1M3.5 7.5h13M4.8 9.4v6.8h10.4V9.4M8.3 16.2v-3.6h3.4v3.6" />
    </svg>
  );
}

function OrchestratorIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="10" cy="4" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle cx="4.5" cy="15" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle cx="15.5" cy="15" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5" />
      <path
        d="M8.5 6 5.5 12.8M11.5 6l3 6.8M7.2 15h5.6"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path
        d="M5 3.5h10a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      />
      <path
        d="M7 7h6M7 10.5h6M7 14h4"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
  );
}

function KnowledgeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path
        d="M3.5 4.5A1.5 1.5 0 0 1 5 3h3.2c.8 0 1.5.4 1.8 1.1.3-.7 1-1.1 1.8-1.1H15a1.5 1.5 0 0 1 1.5 1.5v10.3a1 1 0 0 1-1 1h-3.7c-.8 0-1.5.4-1.8 1.1-.3-.7-1-1.1-1.8-1.1H4.5a1 1 0 0 1-1-1V4.5Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
      <path d="M10 4.5v12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      <path
        d="M6 7.5h2M6 10h2M12 7.5h2M12 10h2"
        stroke="currentColor"
        stroke-width="1.2"
        stroke-linecap="round"
      />
    </svg>
  );
}

/** Three columns of cards: the Board. */
function BoardIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M3.5 4h3.6v12H3.5zM8.2 4h3.6v7.5H8.2zM12.9 4h3.6v9.8h-3.6z" />
    </svg>
  );
}

/** All features: a grid of four, drawn like the other rail icons. */
function AllFeaturesIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M4 4h4.5v4.5H4zM11.5 4H16v4.5h-4.5zM4 11.5h4.5V16H4zM11.5 11.5H16V16h-4.5z" />
    </svg>
  );
}

function TasksIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="m3.5 5.5 1.3 1.3 2.4-2.6M3.5 11l1.3 1.3 2.4-2.6M9.5 5.6h7M9.5 11.1h7M9.5 15.8h7" />
    </svg>
  );
}

/** The lead's calm line while its team works (owner's point 16): "Leading the team · Step 2 of 4". */
function leadLineText(plan: { parts: number; done: number }): string {
  const step = Math.min(plan.done + 1, Math.max(plan.parts, 1));
  return t("railPlanLine", { step: String(step), parts: String(plan.parts) });
}

/** A count badge stays a short pill: 99 and over reads "99+" (owner's point 8, 20 Dec). */
export function badgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/** "Update ready → Restart" at the foot of the sidebar; wired to the normal update actions. */
/**
 * In the simple slim rail, Library, Insights and Connections have no item of their own: All
 * features is the way in, so it stays marked there (reviewer, 19 Dec), and on its own page.
 */
function viaAllFeatures(view: CenterView): boolean {
  if (view === "features" || view === "connections") return true;
  const hub = hubOf(view);
  return hub === "library" || hub === "insights";
}

export function SidebarUpdateBar(props: { status: UpdateStatus; onAction: () => Promise<void> }) {
  const [failed, setFailed] = createSignal(false);
  const phase = () => props.status.phase;
  const label = () => {
    switch (phase()) {
      case "ready":
        return t("updateBarReady");
      case "downloading":
        return t("updateBarDownloading", { progress: String(props.status.progress ?? 0) });
      case "installing":
        return t("updateBarInstalling");
      case "error":
        return t("updateActionFailed");
      default:
        return t("updateBarAvailable");
    }
  };
  const action = () =>
    phase() === "ready"
      ? t("updateBarRestart")
      : phase() === "error"
        ? t("updateRetry")
        : phase() === "available"
          ? t("updateBarDownload")
          : null;
  return (
    <Show when={["available", "downloading", "ready", "installing", "error"].includes(phase())}>
      <div class="sidebar-update-bar" role="status" aria-live="polite">
        <span class="sidebar-update-label">
          {label()}
          <Show when={props.status.availableVersion}>
            {(version) => <small> v{version()}</small>}
          </Show>
        </span>
        <Show when={action()}>
          {(text) => (
            <button
              type="button"
              class="sidebar-update-action"
              onClick={() => {
                setFailed(false);
                void props.onAction().catch(() => setFailed(true));
              }}
            >
              {text()}
            </button>
          )}
        </Show>
        <Show when={phase() === "downloading"}>
          <progress
            class="sidebar-update-progress"
            max="100"
            value={props.status.progress ?? 0}
            aria-label={label()}
          />
        </Show>
        <Show when={failed()}>
          <small class="sidebar-update-error">{t("updateActionFailed")}</small>
        </Show>
        <Show when={props.status.message}>
          <small class="sidebar-update-error">{props.status.message}</small>
        </Show>
      </div>
    </Show>
  );
}

function FilesIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M3 6.2c0-.9.7-1.7 1.7-1.7h3.2l1.6 1.8h5.8c.9 0 1.7.7 1.7 1.7v6.8c0 .9-.7 1.7-1.7 1.7H4.7c-.9 0-1.7-.7-1.7-1.7Z" />
    </svg>
  );
}

function ScheduleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="10" cy="10.5" r="6.5" />
      <path d="M10 6.8v3.9l2.6 1.6M7.5 2.8h5" />
    </svg>
  );
}

function BusinessIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="10" cy="10" r="6.8" />
      <circle cx="10" cy="10" r="3.6" />
      <circle cx="10" cy="10" r=".9" />
    </svg>
  );
}

function RoutineIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <rect x="2.8" y="3" width="6" height="5" rx="1.4" />
      <rect x="11.2" y="12" width="6" height="5" rx="1.4" />
      <path d="M5.8 8v3.5a1 1 0 0 0 1 1h4.4" />
    </svg>
  );
}

function WorkflowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <rect x="2" y="7.5" width="4.5" height="5" rx="1.2" />
      <rect x="13.5" y="2.8" width="4.5" height="5" rx="1.2" />
      <rect x="13.5" y="12.2" width="4.5" height="5" rx="1.2" />
      <path d="M6.5 10h3m0-4.7v9.4m0-9.4h4m-4 9.4h4" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M2.8 10h3.4l2-5 3.6 10 2-5h3.4" />
    </svg>
  );
}

/** A desk with a screen: the pixel Office. */
function OfficeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <rect x="6" y="3.5" width="8" height="5.6" rx="1" />
      <path d="M10 9.100v2.300M2.800 11.400h14.400M4.600 11.400v5.100M15.400 11.400v5.100" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      {/* A gear with teeth: the old round one with rays read as a sun (A14 row 1). */}
      <circle cx="10" cy="9.5" r="2.4" />
      <path d="M8.6 2.6h2.8l.4 2 1.6.9 1.9-.7 1.4 2.4-1.5 1.4v1.8l1.5 1.4-1.4 2.4-1.9-.7-1.6.9-.4 2H8.6l-.4-2-1.6-.9-1.9.7-1.4-2.4 1.5-1.4V8.6L3.3 7.2l1.4-2.4 1.9.7 1.6-.9Z" />
    </svg>
  );
}

type RailTone = "work" | "need" | "fail" | "rest" | "done" | "wait";

const RAIL_STATE_PATHS: Record<RailTone, string> = {
  work: "M6 2.2a3.8 3.8 0 1 1-3.8 3.8",
  need: "M6 2.4v4.4M6 9.3v.1",
  fail: "m3 3 6 6M9 3 3 9",
  rest: "M6 3.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z",
  done: "m2.5 6.3 2.4 2.4 4.6-5",
  wait: "M3 2h6M3 10h6M3.6 2c0 2.4 4.8 5.6 4.8 8M8.4 2c0 2.4-4.8 5.6-4.8 8",
};

/** The small sign before a coworker's state, so the state never rests on colour alone. */
function RailStateIcon(props: { tone: RailTone }) {
  return (
    <svg class="rail-state-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d={RAIL_STATE_PATHS[props.tone]} />
    </svg>
  );
}

function RailSearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="8.8" cy="8.8" r="5.3" />
      <path d="m12.8 12.8 3.7 3.7" />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="10" cy="10" r="7.2" />
      <path d="M7.9 7.8a2.2 2.2 0 1 1 3.2 2c-.7.4-1.1.9-1.1 1.7v.3M10 14.4v.1" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="workspace-chevron">
      <path d="m6 8 4 4 4-4" />
    </svg>
  );
}

/** Moves a fixed menu back inside the window when its words made it wider or taller. */
function keepInWindow(element: HTMLElement) {
  // Its laid-out size: while the menu grows into place its box on the screen is still smaller.
  const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = element;
  if (left + width > window.innerWidth - 8)
    element.style.left = `${Math.max(8, window.innerWidth - 8 - width)}px`;
  if (top + height > window.innerHeight - 8)
    element.style.top = `${Math.max(8, window.innerHeight - 8 - height)}px`;
}

/** The team search and filters show in the one column once the team is this big. */
const TEAM_SEARCH_FROM = 12;

export function Sidebar(props: SidebarProps) {
  // The places follow the room: icons when the team list has no room (rail-room.ts), unless the
  // person pinned icons or a list in the team's ⋯ menu (kept on this computer).
  const MENU_PIN_KEY = "sahkarmi:rail-menu-pin";
  const [menuPin, setMenuPinShown] = createSignal<"icons" | "list" | null>(
    (() => {
      try {
        const saved = window.localStorage.getItem(MENU_PIN_KEY);
        return saved === "icons" || saved === "list" ? saved : null;
      } catch {
        return null;
      }
    })(),
  );
  const setMenuPin = (next: "icons" | "list" | null) => {
    setMenuPinShown(next);
    try {
      if (next) window.localStorage.setItem(MENU_PIN_KEY, next);
      else window.localStorage.removeItem(MENU_PIN_KEY);
    } catch {
      // The choice holds until the app closes.
    }
    requestAnimationFrame(() => measureRoom());
  };
  const [placesCompact, setPlacesCompact] = createSignal(false);
  let railAside: HTMLElement | undefined;
  let placesExtra = 110;
  const measureRoom = () => {
    const list = railAside?.querySelector<HTMLElement>(".team-list");
    if (!railAside || !list) return;
    const row = list.querySelector<HTMLElement>(".team-row-wrap");
    const was = placesCompact();
    const places = railAside.querySelector<HTMLElement>(".simple-rail-places");
    const next = railPlacesCompact({
      listHeight: list.clientHeight,
      rowHeight: row?.offsetHeight ?? 0,
      coworkers: props.bots.length,
      compact: was,
      listExtra: placesExtra,
      windowHeight: window.innerHeight,
      pinned: menuPin(),
    });
    if (next === was) return;
    const listHeight = places?.offsetHeight ?? 0;
    setPlacesCompact(next);
    // Learn how much room the list of places takes, for the way back.
    if (next && places && listHeight) {
      requestAnimationFrame(() => {
        const extra = listHeight - places.offsetHeight;
        if (extra > 0) placesExtra = extra;
      });
    }
  };
  onMount(() => {
    const list = railAside?.querySelector<HTMLElement>(".team-list");
    const observer = new ResizeObserver(() => measureRoom());
    if (list) observer.observe(list);
    window.addEventListener("resize", measureRoom);
    onCleanup(() => {
      observer.disconnect();
      window.removeEventListener("resize", measureRoom);
    });
  });
  createEffect(
    on(
      () => props.bots.length,
      () => requestAnimationFrame(measureRoom),
    ),
  );
  // P1-10: 150 ms on a row means "about to open": App reads that chat ahead.
  let intentTimer: ReturnType<typeof setTimeout> | undefined;
  const dropIntent = () => {
    if (intentTimer) clearTimeout(intentTimer);
    intentTimer = undefined;
  };
  const intendBot = (botId: string) => {
    dropIntent();
    if (!props.onPrefetchBot) return;
    intentTimer = setTimeout(() => props.onPrefetchBot?.(botId), 150);
  };
  onCleanup(dropIntent);

  /** Coworkers pinned to the top of the list: shared with the Coworkers page. */
  const pinned = pinnedCoworkers;
  const togglePinned = togglePinnedCoworker;

  /** Stop all asks once more before it stops every working coworker. */
  const [stopAllAsk, setStopAllAsk] = createSignal(false);

  /** The row a file is being held over, and the moment it opens that chat. */
  const [fileOver, setFileOver] = createSignal<string | null>(null);
  let fileTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => {
    if (fileTimer) clearTimeout(fileTimer);
  });

  /** The peek card beside the column: which coworker, and where (owner, 18 Dec). */
  const [peek, setPeek] = createSignal<{
    botId: string;
    place: { top?: string; bottom?: string; left: string; width: string };
  } | null>(null);
  let peekTimer: ReturnType<typeof setTimeout> | undefined;
  const peekLater = (botId: string, row: HTMLElement) => {
    if (peekTimer) clearTimeout(peekTimer);
    if (dragBotId() || !oneColumn()) return;
    peekTimer = setTimeout(() => {
      const box = row.getBoundingClientRect();
      // Under the row and as wide as the list, or above it: never over the chat (A13 point 18).
      const room = window.innerHeight - box.bottom > 200;
      setPeek({
        botId,
        place: {
          ...(room
            ? { top: `${box.bottom + 4}px` }
            : { bottom: `${window.innerHeight - box.top + 4}px` }),
          left: `${box.left}px`,
          width: `${box.width}px`,
        },
      });
    }, 650);
  };
  const peekOff = () => {
    if (peekTimer) clearTimeout(peekTimer);
    peekTimer = undefined;
    setPeek(null);
  };
  onCleanup(peekOff);

  // Ctrl+1 to Ctrl+9 open the first nine coworkers in the order the list shows them.
  onMount(() => {
    const jump = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (!/^[1-9]$/.test(event.key)) return;
      const rows = document.querySelectorAll<HTMLButtonElement>(".left-rail .team-list .team-row");
      const row = rows[Number(event.key) - 1];
      if (!row) return;
      event.preventDefault();
      row.click();
    };
    window.addEventListener("keydown", jump);
    onCleanup(() => window.removeEventListener("keydown", jump));
  });
  /** The menu drawn in this column (one left column); built once, read in three places. */
  const columnNavigation = children(() => props.navigation);
  const [query, setQuery] = createSignal("");
  const [contextMenu, setContextMenu] = createSignal<BotContextMenu | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = createSignal<string | null>(null);
  const [removing, setRemoving] = createSignal(false);
  const [removeError, setRemoveError] = createSignal<string | null>(null);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = createSignal(false);
  const [workspaceSearch, setWorkspaceSearch] = createSignal("");
  const shownWorkspaces = () => {
    const words = workspaceSearch().trim().toLocaleLowerCase();
    return props.workspaces.workspaces.filter((workspace) =>
      workspace.name.toLocaleLowerCase().includes(words),
    );
  };
  const [teamDialogOpen, setTeamDialogOpen] = createSignal(false);
  /** A12: the workspace whose Delete was pressed on its own row in the switcher. */
  const [deletingWorkspace, setDeletingWorkspace] = createSignal<string | null>(null);
  const isCeo = (botId: string) => activeWorkspace()?.ceoBotId === botId;
  /**
   * A team needs someone to share out the work. An empty workspace says its first coworker
   * will lead; a team of two or more with no CEO offers to choose one.
   */
  const ceoNudge = (): "empty" | "none" | null => {
    const workspace = activeWorkspace();
    if (!workspace) return null;
    const members = props.bots.filter((bot) => bot.workspaceId === workspace.id);
    if (members.length === 0) return "empty";
    if (members.length >= 2 && !members.some((bot) => bot.id === workspace.ceoBotId)) {
      return "none";
    }
    return null;
  };
  const [workspaceEditor, setWorkspaceEditor] = createSignal<
    { mode: "create" } | { mode: "rename"; workspaceId: string } | null
  >(null);
  const [workspaceName, setWorkspaceName] = createSignal("");
  const [workspaceError, setWorkspaceError] = createSignal<string | null>(null);
  /** "Edit coworker", focused as soon as the actions menu opens. */
  let menuFirstItem: HTMLButtonElement | undefined;
  let workspaceInput: HTMLInputElement | undefined;

  const activeWorkspace = createMemo(
    () =>
      props.workspaces.workspaces.find(
        (workspace) => workspace.id === props.workspaces.activeWorkspaceId,
      ) ?? props.workspaces.workspaces[0],
  );
  // All / Unread tabs above the list: Unread keeps only coworkers with new replies.
  const [listFilter, setListFilter] = createSignal<"all" | "unread">("all");
  /** One column: Team options (find, unread, CEO, folders), and the search shown on demand. */
  const [teamOptionsOpen, setTeamOptionsOpen] = createSignal(false);
  const [searchOnDemand, setSearchOnDemand] = createSignal(false);
  const oneColumn = () => props.navigation !== undefined;

  // The search row shows for a big team, when asked for, or while a filter is on (so it can
  // always be cleared): never a filter the owner cannot see.
  const showTeamSearch = () =>
    props.bots.length > 0 &&
    (!oneColumn() ||
      props.bots.length > TEAM_SEARCH_FROM ||
      searchOnDemand() ||
      query().trim() !== "" ||
      listFilter() === "unread");
  let teamSearchInput: HTMLInputElement | undefined;
  const unreadBots = createMemo(() => props.bots.filter((bot) => (props.unread[bot.id] ?? 0) > 0));
  const filteredBots = createMemo(() =>
    searchCoworkers(listFilter() === "unread" ? unreadBots() : props.bots, query()),
  );

  const topBots = createMemo(() => {
    return [...props.bots]
      .sort((a, b) => {
        const unreadA = props.unread[a.id] ?? 0;
        const unreadB = props.unread[b.id] ?? 0;
        if (unreadB !== unreadA) return unreadB - unreadA;
        const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return timeB - timeA;
      })
      .slice(0, 5);
  });

  interface WorkspaceGroup {
    id: string;
    name: string;
    bots: BotProfile[];
  }

  const workspaceGroups = createMemo<WorkspaceGroup[]>(() => {
    const bots = filteredBots();
    if (bots.length === 0) return [];

    const activeWs = activeWorkspace();
    const activeWsId = activeWs?.id ?? "default";
    const activeWsName = activeWs?.name ?? "Main Team";

    const allWorkspaces = props.workspaces?.workspaces ?? [];
    const wsMap = new Map<string, WorkspaceGroup>();

    // Put active workspace first
    wsMap.set(activeWsId, {
      id: activeWsId,
      name: activeWsName,
      bots: [],
    });

    for (const bot of bots) {
      const wsId = bot.workspaceId || "default";
      let group = wsMap.get(wsId);
      if (!group) {
        const matchingWs = allWorkspaces.find((w) => w.id === wsId);
        group = {
          id: wsId,
          name: matchingWs?.name || (wsId === "default" ? "Unassigned" : "Other"),
          bots: [],
        };
        wsMap.set(wsId, group);
      }
      group.bots.push(bot);
    }

    return Array.from(wsMap.values()).filter((g) => g.bots.length > 0);
  });

  const deleteTarget = createMemo(() => {
    const id = confirmDeleteId();
    return id ? props.bots.find((bot) => bot.id === id) : undefined;
  });

  // ---- Sidebar folders: three levels deep, inside the active workspace ----
  const COLLAPSED_KEY = "sahkarmi:collapsed-folders";
  const readCollapsed = (): string[] => {
    try {
      const raw = localStorage.getItem(COLLAPSED_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  };
  const [collapsedFolders, setCollapsedFolders] = createSignal<string[]>(readCollapsed());
  const collapsed = (id: string) => collapsedFolders().includes(id);
  const toggleCollapsed = (id: string) => {
    const next = collapsed(id)
      ? collapsedFolders().filter((entry) => entry !== id)
      : [...collapsedFolders(), id];
    setCollapsedFolders(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
    } catch {
      /* Remembering the fold is a convenience only. */
    }
  };
  const allFolders = () => props.workspaces.folders ?? [];
  const folderIds = createMemo(() => new Set(allFolders().map((folder) => folder.id)));
  const childFolders = (workspaceId: string, parentId: string | null) =>
    allFolders().filter(
      (folder) => folder.workspaceId === workspaceId && folder.parentId === parentId,
    );
  const folderById = (id: string | null | undefined) =>
    id ? allFolders().find((folder) => folder.id === id) : undefined;
  const folderDepth = (id: string): number => {
    let depth = 1;
    let current = folderById(id);
    while (current?.parentId && depth < 10) {
      depth += 1;
      current = folderById(current.parentId);
    }
    return depth;
  };
  /** "Clients / Acme Robotics": a nested folder shows its path. */
  const folderPath = (folder: SidebarFolder): string => {
    const names = [folder.name];
    let current = folderById(folder.parentId);
    while (current && names.length < 10) {
      names.unshift(current.name);
      current = folderById(current.parentId);
    }
    return names.join(" / ");
  };
  const countIn = (folderId: string, bots: BotProfile[]): number => {
    const inside = new Set<string>([folderId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const folder of allFolders()) {
        if (folder.parentId && inside.has(folder.parentId) && !inside.has(folder.id)) {
          inside.add(folder.id);
          grew = true;
        }
      }
    }
    return bots.filter((bot) => bot.folderId && inside.has(bot.folderId)).length;
  };
  const [folderMenu, setFolderMenu] = createSignal<{
    folderId: string;
    x: number;
    y: number;
  } | null>(null);
  const [folderEditor, setFolderEditor] = createSignal<
    | { mode: "create"; workspaceId: string; parentId: string | null }
    | { mode: "rename"; folderId: string }
    | null
  >(null);
  const [folderName, setFolderName] = createSignal("");
  const [folderError, setFolderError] = createSignal<string | null>(null);
  const [botMenuMode, setBotMenuMode] = createSignal<"main" | "move">("main");
  const [dragBotId, setDragBotId] = createSignal<string | null>(null);
  /** The row a dragged coworker would be placed before. */
  const [dropRowId, setDropRowId] = createSignal<string | null>(null);
  const [dragFolderId, setDragFolderId] = createSignal<string | null>(null);
  const [dropFolderId, setDropFolderId] = createSignal<string | null>(null);
  let folderInput: HTMLInputElement | undefined;
  const clearDrag = () => {
    setDragBotId(null);
    setDropRowId(null);
    setDragFolderId(null);
    setDropFolderId(null);
  };
  const openFolderMenu = (folderId: string, x: number, y: number) => {
    setContextMenu(null);
    setFolderMenu({
      folderId,
      x: Math.max(8, Math.min(x, window.innerWidth - 200)),
      y: Math.max(8, Math.min(y, window.innerHeight - 220)),
    });
  };
  const runFolderAction = async (action: () => Promise<void> | undefined) => {
    setFolderMenu(null);
    setFolderError(null);
    try {
      await action();
    } catch (error) {
      setFolderError(errorText(error));
    }
  };
  const submitFolderEditor = async () => {
    const editor = folderEditor();
    const name = folderName().trim();
    if (!editor || !name) return;
    setFolderError(null);
    try {
      if (editor.mode === "create") {
        await props.onCreateFolder?.({
          workspaceId: editor.workspaceId,
          name,
          parentId: editor.parentId,
        });
      } else {
        await props.onRenameFolder?.(editor.folderId, name);
      }
      setFolderEditor(null);
      setFolderName("");
    } catch (error) {
      setFolderError(errorText(error));
    }
  };
  /** A coworker or a folder dropped on a folder header (or on the workspace header: null). */
  const dropOn = async (folderId: string | null) => {
    const botId = dragBotId();
    const movedFolder = dragFolderId();
    clearDrag();
    try {
      if (botId) await props.onSetBotFolder?.(botId, folderId);
      else if (movedFolder && movedFolder !== folderId)
        await props.onMoveFolder?.(movedFolder, folderId);
    } catch (error) {
      setFolderError(errorText(error));
    }
  };
  /** Right-click opens the folder menu; the header can also be dragged into another folder. */
  const folderHeaderHandlers = (folderId: string) => ({
    ...dragHandlers(folderId),
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      openFolderMenu(folderId, event.clientX, event.clientY);
    },
    onDragStart: (event: DragEvent) => {
      setDragFolderId(folderId);
      event.dataTransfer?.setData("text/plain", folderId);
    },
    onDragEnd: clearDrag,
  });
  const dragHandlers = (folderId: string | null) => ({
    onDragOver: (event: DragEvent) => {
      if (!dragBotId() && !dragFolderId()) return;
      event.preventDefault();
      setDropFolderId(folderId);
    },
    onDragLeave: () => setDropFolderId((current) => (current === folderId ? null : current)),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      void dropOn(folderId);
    },
  });

  const folderTree = (
    group: WorkspaceGroup,
    parentId: string | null,
    depth: number,
  ): JSX.Element => (
    <>
      <For each={childFolders(group.id, parentId)}>
        {(folder) => (
          <div class="folder-section">
            <div
              class="folder-header"
              classList={{
                "folder-drop-target": dropFolderId() === folder.id,
                "folder-collapsed": collapsed(folder.id),
              }}
              style={{ "padding-left": `${16 + depth * 14}px` }}
              draggable={Boolean(props.onMoveFolder)}
              {...folderHeaderHandlers(folder.id)}
            >
              <button
                type="button"
                class="folder-toggle"
                aria-expanded={!collapsed(folder.id)}
                aria-label={folderPath(folder)}
                onClick={() => toggleCollapsed(folder.id)}
                onKeyDown={(event) => {
                  if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    openFolderMenu(folder.id, bounds.left + 28, bounds.top + 28);
                  }
                }}
              >
                <span class="folder-chevron" aria-hidden="true">
                  ▾
                </span>
                <span class="folder-name">{depth > 0 ? folderPath(folder) : folder.name}</span>
                <span class="workspace-group-count">{countIn(folder.id, group.bots)}</span>
              </button>
              <button
                type="button"
                class="folder-menu-button"
                aria-label={t("folderMenu")}
                onClick={(event) => {
                  event.stopPropagation();
                  const bounds = event.currentTarget.getBoundingClientRect();
                  openFolderMenu(folder.id, bounds.left, bounds.bottom + 4);
                }}
              >
                ⋯
              </button>
            </div>
            <Show when={!collapsed(folder.id)}>
              <For each={group.bots.filter((bot) => bot.folderId === folder.id)}>
                {(bot) => botRow(bot, depth + 1)}
              </For>
              {folderTree(group, folder.id, depth + 1)}
            </Show>
          </div>
        )}
      </For>
      <Show when={parentId === null}>
        {(() => {
          // Sorted once per change: every row asks for the list to find the row above it.
          const rows = createMemo(() =>
            railOrder(group.bots.filter((bot) => !bot.folderId || !folderIds().has(bot.folderId))),
          );
          return (
            <For each={rows()}>
              {(bot, index) => (
                <>
                  {/* More than eight: a quiet label where the kind of row changes. */}
                  <Show
                    when={
                      rows().length > 8 &&
                      (index() === 0 ||
                        railGroupOf(rows()[index() - 1] as BotProfile) !== railGroupOf(bot))
                    }
                  >
                    <p class="rail-group-label">{t(railGroupOf(bot))}</p>
                  </Show>
                  {botRow(bot, depth)}
                </>
              )}
            </For>
          );
        })()}
      </Show>
    </>
  );

  // Only the statuses and work lines are watched (field by field, as they change in place); what
  // it records never re-triggers it.
  createEffect(
    on(
      () =>
        JSON.stringify([
          props.statuses,
          Object.entries(props.work ?? {}).map(([id, job]) => [id, job?.from, job?.line]),
        ]),
      () =>
        noteRailState(
          { ...props.statuses },
          { ...(props.work ?? {}) },
          Date.now(),
          Object.fromEntries(props.bots.map((bot) => [bot.id, Date.parse(bot.updatedAt ?? "")])),
        ),
    ),
  );
  /** A clock for "Done 2 min ago": ticks once a minute only while such a line shows. */
  const [minute, setMinute] = createSignal(Date.now());
  createEffect(() => {
    if (railDoneAt().size === 0) return;
    const timer = setInterval(() => setMinute(Date.now()), 60_000);
    onCleanup(() => clearInterval(timer));
  });
  const ago = (at: number): string => {
    const minutes = Math.max(0, Math.round((minute() - at) / 60_000));
    try {
      // Under a minute reads "now" in each language's own words, never "this minute" (B6).
      const words = new Intl.RelativeTimeFormat(speechLocale(language()), { numeric: "auto" });
      return minutes === 0 ? words.format(0, "second") : words.format(-minutes, "minute");
    } catch {
      return `${minutes} min`;
    }
  };
  /** The group label above a row when the list is long (more than eight). */
  const railGroupOf = (bot: BotProfile): MessageKey => {
    if (pinned().includes(bot.id)) return "railGroupPinned";
    const rank = railRank(bot);
    return rank === 0
      ? "railGroupNeeds"
      : rank === 1
        ? "railGroupFailed"
        : rank === 2
          ? "railGroupWorking"
          : "railGroupEveryone";
  };

  /** The coworker whose "Clear this chat" was pressed once and waits for the second press. */
  const [clearAskId, setClearAskId] = createSignal<string | null>(null);

  /**
   * The team list's order (owner, 18 Dec): who needs the owner first, then who is working, then
   * everyone else in their usual order. Only real states move a row.
   */
  const needsYouCount = () => props.pendingApprovals;
  const railRank = (bot: BotProfile) => {
    const status = props.statuses[bot.id] ?? "idle";
    return status === "waiting" ? 0 : status === "error" ? 1 : status === "working" ? 2 : 3;
  };
  const railOrder = (bots: BotProfile[]) => {
    // Everything is read once per coworker, never again in each comparison of the sort (A7).
    const own = railManualOrder();
    const pins = pinned();
    return bots
      .map((bot, index) => {
        // The owner's own order (drag a row onto another) wins over the saved order.
        const manual = own.indexOf(bot.id);
        const pin = pins.indexOf(bot.id);
        return {
          bot,
          index: manual < 0 ? 1000 + index : manual,
          pin: pin < 0 ? 1e6 : pin,
          // Once the owner has set an order, rows stay put; "needs you" shows as a dot and a
          // count above the list instead of moving the row (A12).
          rank: own.length > 0 ? 0 : railRank(bot),
        };
      })
      .sort(
        (a, b) =>
          // Pinned coworkers stay on top, in the order they were pinned.
          a.pin - b.pin || a.rank - b.rank || a.index - b.index,
      )
      .map((entry) => entry.bot);
  };

  // Worked out once for the whole list; a row then changes only when its own part changed.
  const names = createMemo(() => displayNames(props.bots));
  const leads = createMemo(
    () => new Set(Object.values(props.work ?? {}).flatMap((job) => (job.from ? [job.from] : []))),
  );

  /** One coworker in the team list; `depth` is how deep its folder sits (0 = top level). */
  const botRow = (bot: BotProfile, depth: number): JSX.Element => {
    const status = createMemo((): CoworkerStatus => props.statuses[bot.id] ?? "idle");
    const busy = () => status() === "working";
    const aura = statusAura(status);
    const selected = () => props.view === "coworker" && props.activeBotId === bot.id;
    const liveLine = createMemo(() => (busy() ? (props.work?.[bot.id]?.line ?? "") : ""));
    const planLine = createMemo(() => props.planLines?.[bot.id] ?? "");
    const waitsForMemory = createMemo(() => props.waitsForMemory?.(bot.id) === true);
    const notDone = createMemo(() => props.notDone?.(bot.id) === true);
    const leading = createMemo(() => leads().has(bot.id));
    const helping = createMemo(() => Boolean(busy() && props.work?.[bot.id]?.from));
    // 0.41's live line, kept: what it is doing (and for whom), then its plan step.
    const summary = () => liveLine() || planLine() || previewLine(bot.preview) || bot.role || "—";
    /**
     * Line 2 of the row, always present so every row has the same height: real state only.
     * One of six states with an icon (A14 row 3): Working (what it is doing), Needs you,
     * Couldn't finish, Waiting for memory, Done, or its role while it is free.
     */
    const railLine = (): {
      parts: string[];
      text: string;
      tone: RailTone;
    } => {
      const now = status();
      const line = (parts: string[], tone: RailTone) => {
        const kept = parts.filter(Boolean);
        return { parts: kept, text: kept.join(" · "), tone };
      };
      if (now === "working") {
        // The work line already carries the plan step when there is one; a lead shows its plan.
        const plan = railPlans().get(bot.id);
        // A lead shows its team plan in place of its own step, so the line is never cut short.
        const parts = [plan ? leadLineText(plan) : liveLine() || planLine()].filter(Boolean);
        return line(parts.length ? parts : [statusLabel(now)], "work");
      }
      const plan = railPlans().get(bot.id);
      const leadLine = plan ? leadLineText(plan) : "";
      if (now === "waiting")
        return line([t("railNeedsYou"), planLine() || previewLine(bot.preview)], "need");
      if (now === "error")
        return line([t("railCouldnt"), planLine() || previewLine(bot.preview)], "fail");
      if (waitsForMemory()) return line([t("railWaitsMemory")], "wait");
      if (leadLine) return line([leadLine], "work");
      // The last frame of a job: Working, Needs you, then Done for half an hour.
      const finished = railDoneAt().get(bot.id);
      if (finished && minute() - finished < DONE_FOR_MS && !notDone()) {
        return line([t("railDoneAgo", { time: ago(finished) })], "done");
      }
      return line([bot.role || t("railFree")], "rest");
    };
    const unreadCount = () => props.unread[bot.id] ?? 0;
    const name = createMemo(() => names().get(bot.id) ?? bot.name);
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: a drop target for dragged files only; the chat's paperclip is the keyboard way
      <div
        class="team-row-wrap"
        // A file held over a row for a moment opens that coworker's chat, so dropping it there
        // attaches it to that chat (nothing is sent until the owner sends).
        onDragEnter={(event) => {
          if (!Array.from(event.dataTransfer?.types ?? []).includes("Files")) return;
          setFileOver(bot.id);
          if (fileTimer) clearTimeout(fileTimer);
          fileTimer = setTimeout(() => props.onSelectBot(bot.id), 450);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          if (fileTimer) clearTimeout(fileTimer);
          setFileOver(null);
        }}
        onDragOver={(event) => {
          // A coworker row dragged over another row: drop it there to reorder.
          const dragged = dragBotId();
          if (dragged && dragged !== bot.id) {
            event.preventDefault();
            setDropRowId(bot.id);
          }
        }}
        onDrop={() => {
          if (fileTimer) clearTimeout(fileTimer);
          if (fileOver() === bot.id && !selected()) props.onSelectBot(bot.id);
          setFileOver(null);
          const dragged = dragBotId();
          if (dragged && dragged !== bot.id) {
            moveRailRow(
              railOrder(props.bots).map((item) => item.id),
              dragged,
              bot.id,
            );
          }
          setDropRowId(null);
        }}
        classList={{
          // A team job: the lead and the coworkers it gave parts to share a quiet tint.
          "team-row-for": helping(),
          "team-row-lead": leading(),
          "team-row-file-over": fileOver() === bot.id,
          "team-row-drop": dropRowId() === bot.id,
          "team-row-wrap-active": selected(),
          [`team-row-state-${status()}`]: true,
        }}
      >
        <button
          type="button"
          class="bot-row team-row"
          classList={{
            "bot-row-active": selected(),
            "bot-row-menu-open": contextMenu()?.botId === bot.id,
          }}
          style={depth > 0 ? { "padding-left": `${8 + depth * 14}px` } : undefined}
          draggable={true}
          aria-pressed={selected()}
          aria-label={`${name()}, ${bot.role || t("newCoworker")}, ${statusLabel(status())}`}
          title={`${name()} · ${railLine().text}`}
          onClick={() => props.onSelectBot(bot.id)}
          onPointerEnter={(event) => {
            intendBot(bot.id);
            peekLater(bot.id, event.currentTarget);
          }}
          onPointerLeave={() => {
            dropIntent();
            peekOff();
          }}
          onFocus={() => intendBot(bot.id)}
          onBlur={dropIntent}
          onContextMenu={(event) => {
            event.preventDefault();
            openContextMenu(bot.id, event.clientX, event.clientY, event.currentTarget);
          }}
          onKeyDown={(event) => {
            const menuKey = event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
            if (!menuKey) return;
            event.preventDefault();
            const box = event.currentTarget.getBoundingClientRect();
            openContextMenu(bot.id, box.left + 28, box.top + 32);
          }}
          onDragStart={(event) => {
            setDragBotId(bot.id);
            event.dataTransfer?.setData("text/plain", bot.id);
          }}
          onDragEnd={clearDrag}
        >
          {/* A12: a visible handle, so people find that rows can be dragged. */}
          <span class="bot-row-grip" aria-hidden="true" title={t("dragToMove")}>
            ⠿
          </span>
          <span class="bot-row-avatar" classList={{ [`rail-face-${status()}`]: true }}>
            <AvatarAura state={aura()}>
              <AgentAvatar bot={bot} />
            </AvatarAura>
            <StatusDot status={status()} class="team-row-status" />
            <WorkBadge kind={busy() ? (props.work?.[bot.id]?.kind ?? null) : null} />
            <span class="rail-face-mark" aria-hidden="true" />
          </span>
          <span class="bot-row-copy">
            <span class="bot-row-heading">
              <span class="bot-row-title-wrap">
                <strong title={name()}>{name()}</strong>
                <Show when={isCeo(bot.id)}>
                  <span class="team-row-ceo" title={t("workspaceCeoHint")}>
                    {t("ceoTag")}
                  </span>
                </Show>
              </span>
              <Show when={bot.time && bot.time !== "now"}>
                <time class="bot-row-time">
                  <bdi>{bot.time}</bdi>
                </time>
              </Show>
            </span>
            <Show when={bot.role}>
              <span class="team-row-job" title={bot.role}>
                {bot.role}
              </span>
            </Show>
            <ScrollLine
              text={summary()}
              class="team-row-role"
              classList={{
                "team-row-plan": Boolean(planLine() || liveLine()),
                "team-row-live": busy(),
              }}
            />
            <span class={`rail-line rail-line-${railLine().tone}`}>
              <RailStateIcon tone={railLine().tone} />
              {/* Each part in its own direction and shortened at its own end, so a task in
                  another script keeps its first words (Arabic screen, owner 18 Dec). */}
              <For each={railLine().parts}>
                {(part, index) => (
                  <>
                    <Show when={index() > 0}>
                      <span class="rail-line-sep" aria-hidden="true">
                        ·
                      </span>
                    </Show>
                    <span class="rail-line-part" dir="auto">
                      {part}
                    </span>
                  </>
                )}
              </For>
            </span>
          </span>
          <Show when={unreadCount() > 0}>
            <span class="team-row-unread" aria-hidden="true">
              {unreadCount()}
            </span>
          </Show>
        </button>
        {/* Always in place (only their opacity changes), so nothing moves on hover. */}
        <span class="rail-actions">
          <Show when={busy() && props.onStopBot}>
            <button
              type="button"
              class="rail-action rail-action-stop own-look"
              aria-label={t("railStop", { name: name() })}
              title={t("railStop", { name: name() })}
              onClick={(event) => {
                event.stopPropagation();
                props.onStopBot?.(bot.id);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <rect x="6" y="6" width="8" height="8" rx="1.5" />
              </svg>
            </button>
          </Show>
          <button
            type="button"
            class="rail-action own-look"
            aria-label={t("railGiveTask", { name: name() })}
            title={t("railGiveTask", { name: name() })}
            onClick={() => (props.onGiveTask ?? props.onSelectBot)(bot.id)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 5.5h12v8H9l-4 3v-3H4zM10 7.5v4M8 9.5h4" />
            </svg>
          </button>
          <Show when={props.onHandsOn}>
            <button
              type="button"
              class="rail-action own-look"
              aria-label={`${t("railHandsOn", { name: name() })}: ${t("topHandsOnHint")}`}
              title={`${t("railHandsOn", { name: name() })}: ${t("topHandsOnHint")}`}
              onClick={() => props.onHandsOn?.(bot.id)}
            >
              {/* The top bar's phone: one Open Dive icon everywhere (reviewer, 20 Dec). */}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
              </svg>
            </button>
          </Show>
          <button
            type="button"
            class="rail-action own-look"
            aria-label={t("railMore", { name: name() })}
            title={t("railMore", { name: name() })}
            onClick={(event) => {
              event.stopPropagation();
              const box = event.currentTarget.getBoundingClientRect();
              openContextMenu(bot.id, box.left, box.bottom + 4);
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            ⋯
          </button>
        </span>
      </div>
    );
  };

  /** How many coworkers the open workspace has (shown as "MY TEAM · 9"). */
  const teamCount = () =>
    props.bots.filter(
      (bot) =>
        (bot.workspaceId ?? props.workspaces.activeWorkspaceId) ===
        props.workspaces.activeWorkspaceId,
    ).length;

  /** Coworkers working or waiting right now: a team at work shows as one small block. */
  const railBusy = createMemo(() => {
    const team = props.bots;
    const working = team.filter((bot) => props.statuses[bot.id] === "working").length;
    const waiting = team.filter((bot) => props.statuses[bot.id] === "waiting").length;
    return { working, waiting, show: working >= 2 };
  });

  /** Shuts every floating piece of the sidebar: menus and the workspace name editor. */
  const closeFloating = () => {
    setFolderMenu(null);
    setContextMenu(null);
    setWorkspaceMenuOpen(false);
    setWorkspaceEditor(null);
  };

  // The logo sweeps once at launch (CSS) and once more for each finished job.
  let brand: HTMLDivElement | undefined;
  onMount(() => {
    const sweep = () => replayAnimation(brand?.querySelectorAll(".logo-sweep") ?? []);
    window.addEventListener(JOB_DONE_EVENT, sweep);
    onCleanup(() => window.removeEventListener(JOB_DONE_EVENT, sweep));
  });

  onMount(() => {
    const onPress = () => closeFloating();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The hover card goes on Esc too, without moving the pointer (WCAG 1.4.13).
      setPeek(null);
      if (confirmDeleteId() !== null) setConfirmDeleteId(null);
      else {
        const hadMenu = contextMenu() !== null;
        closeFloating();
        // Esc hands focus back to the row or button that opened the coworker menu.
        if (hadMenu && (!document.activeElement || document.activeElement === document.body))
          menuOpener?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("pointerdown", onPress);
    window.addEventListener("blur", onPress);
    window.addEventListener("keydown", onKey);
    onCleanup(() => {
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("blur", onPress);
      window.removeEventListener("keydown", onKey);
    });
  });

  let menuOpener: HTMLElement | null = null;
  function openContextMenu(botId: string, x: number, y: number, opener?: HTMLElement) {
    menuOpener =
      opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setRemoveError(null);
    setBotMenuMode("main");
    setFolderMenu(null);
    setContextMenu({ botId, ...menuPosition(x, y) });
    void preloadSidebarDialogs();
    requestAnimationFrame(() => menuFirstItem?.focus());
  }

  async function confirmDelete() {
    const target = deleteTarget();
    if (!target || removing()) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await props.onDeleteBot(target.id);
      setConfirmDeleteId(null);
    } catch (error) {
      setRemoveError(reasonText(error));
    } finally {
      setRemoving(false);
    }
  }

  async function clearChat(botId: string) {
    try {
      await props.onClearChat?.(botId);
    } catch (error) {
      window.alert(reasonText(error));
    }
  }

  function startWorkspaceEditor(mode: "create" | "rename", workspaceId?: string) {
    const workspace = workspaceId
      ? props.workspaces.workspaces.find((item) => item.id === workspaceId)
      : activeWorkspace();
    setWorkspaceError(null);
    setWorkspaceName(mode === "rename" ? (workspace?.name ?? "") : "");
    setWorkspaceEditor(
      mode === "rename" && workspace ? { mode, workspaceId: workspace.id } : { mode: "create" },
    );
    requestAnimationFrame(() => workspaceInput?.focus());
  }

  async function saveWorkspace(event: SubmitEvent) {
    event.preventDefault();
    const editor = workspaceEditor();
    const name = workspaceName().trim();
    if (!editor || !name) return;
    try {
      if (editor.mode === "create") await props.onCreateWorkspace(name);
      else await props.onRenameWorkspace(editor.workspaceId, name);
      setWorkspaceEditor(null);
      setWorkspaceMenuOpen(false);
    } catch (error) {
      setWorkspaceError(errorText(error));
    }
  }

  return (
    <aside
      id="bot-sidebar"
      aria-label={frameWord("nav")}
      class="sidebar left-rail panel-edge"
      classList={{ "rail-places-compact": placesCompact() }}
      ref={(element) => {
        railAside = element;
      }}
    >
      <div class="window-drag sidebar-topbar rail-topbar">
        <div
          class="rail-brand"
          ref={(element) => (brand = element)}
          title={t("milestoneSince", {
            since: new Intl.DateTimeFormat(speechLocale(), {
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(new Date(workingSince())),
          })}
        >
          <LogoMark size={26} motion="shine" />
          <span class="rail-brand-name">
            <strong>Sahkarmi</strong>
            <small>(Coworkers)</small>
          </span>
        </div>
        <button
          type="button"
          class="sidebar-icon-button sidebar-toggle-button no-drag"
          aria-label={frameWord("hide-bar")}
          title={frameWord("hide-bar")}
          aria-controls="bot-sidebar"
          aria-expanded="true"
          onClick={() => props.onCollapse()}
        >
          <SidebarToggleIcon />
        </button>
      </div>

      <div class="workspace-switcher" onPointerDown={(event) => event.stopPropagation()}>
        <button
          type="button"
          class="workspace-button"
          aria-haspopup="menu"
          aria-expanded={workspaceMenuOpen()}
          aria-label={`${t("workspace")}: ${activeWorkspace()?.name ?? ""}`}
          onClick={() => {
            setWorkspaceMenuOpen((open) => !open);
            setWorkspaceSearch("");
            setWorkspaceEditor(null);
          }}
        >
          <span class="workspace-initial" aria-hidden="true">
            {(activeWorkspace()?.name ?? "S").slice(0, 1).toUpperCase()}
          </span>
          <span class="workspace-copy">
            <small>{t("workspace")}</small>
            <strong>{activeWorkspace()?.name}</strong>
          </span>
          <ChevronDownIcon />
        </button>
        <Show when={workspaceMenuOpen()}>
          <div class="workspace-menu" role="menu" aria-label={t("workspace")}>
            <p class="workspace-menu-count">
              {t("workspacesCount", { count: String(props.workspaces.workspaces.length) })}
            </p>
            <Show when={props.workspaces.workspaces.length > 8}>
              <input
                type="search"
                class="workspace-menu-search"
                value={workspaceSearch()}
                placeholder={t("workspacesFind")}
                aria-label={t("workspacesFind")}
                onInput={(event) => setWorkspaceSearch(event.currentTarget.value)}
              />
            </Show>
            <div class="workspace-menu-list">
              <For each={shownWorkspaces()}>
                {(workspace) => (
                  <div class="workspace-menu-row">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={workspace.id === props.workspaces.activeWorkspaceId}
                      class="workspace-menu-item"
                      onClick={() => {
                        props.onSelectWorkspace(workspace.id);
                        setWorkspaceMenuOpen(false);
                      }}
                    >
                      <span class="workspace-initial" aria-hidden="true">
                        {workspace.name.slice(0, 1).toUpperCase()}
                      </span>
                      {workspace.name}
                    </button>
                    {/* A12: each workspace's own Rename and Delete, where people look for them. */}
                    <button
                      type="button"
                      role="menuitem"
                      class="workspace-row-action own-look"
                      aria-label={`${t("renameWorkspace")}: ${workspace.name}`}
                      title={t("renameWorkspace")}
                      onClick={() => startWorkspaceEditor("rename", workspace.id)}
                    >
                      <EditIcon />
                    </button>
                    <Show when={props.onDeleteWorkspace}>
                      <button
                        type="button"
                        role="menuitem"
                        class="workspace-row-action own-look"
                        aria-label={`${t("deleteWorkspace")}: ${workspace.name}`}
                        title={t("deleteWorkspace")}
                        onClick={() => {
                          setWorkspaceMenuOpen(false);
                          setDeletingWorkspace(workspace.id);
                        }}
                      >
                        <DeleteIcon />
                      </button>
                    </Show>
                  </div>
                )}
              </For>
            </div>
            <div class="bot-context-separator" />
            <Show
              when={workspaceEditor()}
              fallback={
                <>
                  <button
                    type="button"
                    role="menuitem"
                    class="workspace-menu-item"
                    onClick={() => startWorkspaceEditor("create")}
                  >
                    <PlusIcon /> {t("newWorkspace")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="workspace-menu-item"
                    onClick={() => startWorkspaceEditor("rename")}
                  >
                    <EditIcon /> {t("renameWorkspace")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="workspace-menu-item"
                    onClick={() => {
                      setWorkspaceMenuOpen(false);
                      setTeamDialogOpen(true);
                    }}
                  >
                    <EditIcon /> {t("workspaceTeam")}
                  </button>
                  <Show when={props.onOpenTeamAis}>
                    <button
                      type="button"
                      role="menuitem"
                      class="workspace-menu-item"
                      onClick={() => {
                        setWorkspaceMenuOpen(false);
                        props.onOpenTeamAis?.();
                      }}
                    >
                      <EditIcon /> {t("teamAis")}
                    </button>
                  </Show>
                  <Show when={props.onAddFromFile}>
                    <button
                      type="button"
                      role="menuitem"
                      class="workspace-menu-item"
                      onClick={() => {
                        setWorkspaceMenuOpen(false);
                        props.onAddFromFile?.();
                      }}
                    >
                      <PlusIcon /> {t("packAdd")}
                    </button>
                  </Show>
                </>
              }
            >
              <form class="workspace-editor" onSubmit={(event) => void saveWorkspace(event)}>
                <input
                  ref={(element) => (workspaceInput = element)}
                  value={workspaceName()}
                  maxLength={60}
                  aria-label={t("workspaceNamePrompt")}
                  placeholder={t("workspaceNamePrompt")}
                  onInput={(event) => setWorkspaceName(event.currentTarget.value)}
                />
                <button type="submit" class="button-primary" disabled={!workspaceName().trim()}>
                  OK
                </button>
              </form>
              <Show when={workspaceError()}>
                <p class="workspace-error">{workspaceError()}</p>
              </Show>
            </Show>
          </div>
        </Show>
      </div>

      {columnNavigation()}
      <Show when={props.navigation !== undefined}>
        <div class="column-team-head">
          <p class="column-team-label">
            {t("colMyTeam")}
            <span class="column-team-count" title={t("teamCountHint")}>
              {" "}
              · {teamCount()}
            </span>
            {/* The same number as the bell and the Approvals entry (A14 row 4). */}
            <Show when={needsYouCount() > 0}>
              <span class="column-team-needs" role="status">
                <span class="column-team-needs-dot" aria-hidden="true" />
                {t("railNeedsYou")} · {needsYouCount()}
              </span>
            </Show>
          </p>
          <button
            type="button"
            class="column-team-add"
            aria-label={t("teamOptions")}
            title={t("teamOptions")}
            aria-haspopup="dialog"
            onClick={() => setTeamOptionsOpen(true)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="4.5" cy="10" r="1.5" />
              <circle cx="10" cy="10" r="1.5" />
              <circle cx="15.5" cy="10" r="1.5" />
            </svg>
          </button>
          <button
            type="button"
            class="column-team-add"
            aria-label={t("newCoworker")}
            title={t("newCoworker")}
            onClick={() => props.onCreateBot()}
          >
            <PlusIcon />
          </button>
        </div>
      </Show>
      {/* A small team needs no search; it appears once the list is long, or from Team options. */}
      <Show when={showTeamSearch()}>
        <div class="sidebar-search-wrap">
          <label class="search-field">
            <span class="sr-only">{t("searchTeam")}</span>
            <SearchIcon />
            <input
              ref={(element) => (teamSearchInput = element)}
              type="search"
              value={query()}
              placeholder={t("searchTeam")}
              aria-label={t("searchTeam")}
              onInput={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && oneColumn()) {
                  setQuery("");
                  setListFilter("all");
                  setSearchOnDemand(false);
                }
              }}
            />
          </label>
          <div class="sidebar-list-tabs" role="tablist" aria-label={t("listTabsLabel")}>
            <button
              type="button"
              role="tab"
              class="sidebar-list-tab"
              aria-selected={listFilter() === "all"}
              onClick={() => setListFilter("all")}
            >
              {t("listTabAll")}
            </button>
            <button
              type="button"
              role="tab"
              class="sidebar-list-tab"
              aria-selected={listFilter() === "unread"}
              onClick={() => setListFilter("unread")}
            >
              {t("listTabUnread")}
              <Show when={unreadBots().length > 0}>
                <span class="sidebar-list-tab-count">{unreadBots().length}</span>
              </Show>
            </button>
          </div>
        </div>
      </Show>

      <Show when={topBots().length > 1 && !query().trim() && props.navigation === undefined}>
        <div class="pinned-coworkers-strip" role="toolbar" aria-label={t("railGroupPinned")}>
          <For each={topBots()}>
            {(bot) => {
              const unread = () => props.unread[bot.id] ?? 0;
              const isSelected = () => props.view === "coworker" && props.activeBotId === bot.id;
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Pinned coworkers quick-bar item
                <div
                  class="pinned-coworker-item"
                  onClick={() => props.onSelectBot(bot.id)}
                  title={bot.name}
                >
                  <div
                    class="pinned-coworker-avatar-wrap"
                    classList={{ "pinned-active": isSelected() }}
                  >
                    <AgentAvatar bot={bot} />
                    <Show when={unread() > 0}>
                      <span class="team-row-unread-badge" aria-hidden="true">
                        {unread()}
                      </span>
                    </Show>
                  </div>
                  <span class="pinned-coworker-name">{pinnedLabel(bot, topBots())}</span>
                </div>
              );
            }}
          </For>
        </div>
      </Show>

      <Show when={!oneColumn() && ceoNudge()}>
        {(nudge) => (
          <div
            class="ceo-nudge"
            role="note"
            title={nudge() === "none" ? t("ceoNoneBody") : undefined}
          >
            <strong>{t(nudge() === "empty" ? "ceoEmptyTitle" : "ceoNoneTitle")}</strong>
            <p>{t(nudge() === "empty" ? "ceoEmptyBody" : "ceoNoneBody")}</p>
            <Show when={nudge() === "none"}>
              <button
                type="button"
                class="ceo-nudge-action"
                onClick={() => setTeamDialogOpen(true)}
              >
                {t("ceoChoose")}
              </button>
            </Show>
          </div>
        )}
      </Show>
      <Show when={oneColumn() && railBusy().show}>
        <div class="rail-team-run-wrap">
          <Show when={props.onStopBot}>
            <button
              type="button"
              class="rail-stop-all own-look"
              classList={{ "rail-stop-all-ask": stopAllAsk() }}
              aria-label={stopAllAsk() ? t("railStopAllSure") : t("railStopAll")}
              title={stopAllAsk() ? t("railStopAllSure") : t("railStopAll")}
              onClick={() => {
                if (!stopAllAsk()) {
                  setStopAllAsk(true);
                  setTimeout(() => setStopAllAsk(false), 4000);
                  return;
                }
                setStopAllAsk(false);
                for (const bot of props.bots)
                  if (props.statuses[bot.id] === "working") props.onStopBot?.(bot.id);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <rect x="6" y="6" width="8" height="8" rx="1.5" />
              </svg>
            </button>
          </Show>
          <button
            type="button"
            class="rail-team-run own-look"
            onClick={() => props.onSelectView("board")}
            title={t("railTeamAtWork")}
          >
            <span class="rail-team-run-pulse" aria-hidden="true" />
            <strong>{t("railTeamAtWork")}</strong>
            {/* Numbers with an icon each (working, needs you), so the line never cuts in any
                language; the words are in the tips and for screen readers. */}
            <span class="rail-team-counts">
              <Show when={railBusy().working}>
                <span
                  class="rail-count rail-count-work"
                  title={t("railWorkingCount", { count: String(railBusy().working) })}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z" />
                  </svg>
                  {railBusy().working}
                </span>
              </Show>
              <Show when={railBusy().waiting}>
                <span
                  class="rail-count rail-count-need"
                  title={t("railNeedsCount", { count: String(railBusy().waiting) })}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M8 2a4 4 0 0 0-4 4v3l-1.5 2h11L12 9V6a4 4 0 0 0-4-4ZM6.5 13a1.5 1.5 0 0 0 3 0" />
                  </svg>
                  {railBusy().waiting}
                </span>
              </Show>
              <span class="sr-only">
                {[
                  railBusy().working
                    ? t("railWorkingCount", { count: String(railBusy().working) })
                    : "",
                  railBusy().waiting
                    ? t("railNeedsCount", { count: String(railBusy().waiting) })
                    : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </span>
          </button>
        </div>
      </Show>
      {/* The team timeline: who gave whom a part, and who finished it, with Open. Shown while a
          team works and for half an hour after; a short list only. */}
      <Show
        when={
          oneColumn() &&
          railTimeline().length > 0 &&
          (railBusy().show || minute() - (railTimeline()[0]?.at ?? 0) < DONE_FOR_MS)
        }
      >
        <ol class="rail-timeline" aria-label={t("railTimelineTitle")}>
          <For each={railTimeline().slice(0, 4)}>
            {(entry) => {
              const who = (id: string) => props.bots.find((bot) => bot.id === id)?.name ?? "";
              return (
                <li class={`rail-timeline-item rail-timeline-${entry.kind}`}>
                  <span class="rail-timeline-text" title={entry.line}>
                    {entry.kind === "gave"
                      ? t("railTimelineGave", { lead: who(entry.lead), name: who(entry.botId) })
                      : t("railTimelineDone", { name: who(entry.botId) })}
                    <small>{ago(entry.at)}</small>
                  </span>
                  <Show when={entry.kind === "done"}>
                    <button
                      type="button"
                      class="rail-timeline-open own-look"
                      onClick={() => props.onSelectBot(entry.botId)}
                    >
                      {t("railTimelineOpen")}
                    </button>
                  </Show>
                </li>
              );
            }}
          </For>
        </ol>
      </Show>
      <nav
        aria-label={t("team")}
        class="bot-list team-list"
        classList={{ "team-list-long": props.bots.length > 30 }}
      >
        <Show
          when={workspaceGroups().length > 0}
          fallback={
            <p class="empty-search">{props.bots.length ? t("noMatches") : t("noCoworkers")}</p>
          }
        >
          <For each={workspaceGroups()}>
            {(group) => (
              <div
                class="workspace-group-section"
                classList={{
                  // One column, one workspace, no folders: "MY TEAM" already names the list.
                  "workspace-group-solo":
                    oneColumn() &&
                    workspaceGroups().length === 1 &&
                    childFolders(group.id, null).length === 0,
                }}
              >
                <div
                  class="workspace-group-header"
                  classList={{
                    "folder-drop-target":
                      dropFolderId() === null && Boolean(dragBotId() || dragFolderId()),
                  }}
                  {...dragHandlers(null)}
                >
                  <span>{group.name}</span>
                  <span class="workspace-group-header-end">
                    <span class="workspace-group-count">{group.bots.length}</span>
                    <Show when={props.onCreateFolder}>
                      <button
                        type="button"
                        class="folder-menu-button"
                        aria-label={t("newFolder")}
                        title={t("newFolder")}
                        onClick={() => {
                          setFolderName("");
                          setFolderError(null);
                          setFolderEditor({
                            mode: "create",
                            workspaceId: group.id,
                            parentId: null,
                          });
                          requestAnimationFrame(() => folderInput?.focus());
                        }}
                      >
                        +
                      </button>
                    </Show>
                  </span>
                </div>
                <Show when={query().trim()} fallback={folderTree(group, null, 0)}>
                  <For each={group.bots}>{(bot) => botRow(bot, 0)}</For>
                </Show>
              </div>
            )}
          </For>
        </Show>
        {/* One New coworker only: the pinned row below the list replaces this one when shown. */}
        <Show when={!oneColumn()}>
          <button
            type="button"
            class="new-coworker-button"
            onClick={(event) => {
              if (event.detail > 0) noteMouseUse("new-coworker");
              props.onCreateBot();
            }}
          >
            <span class="new-coworker-plus" aria-hidden="true">
              <PlusIcon />
            </span>
            {t("newCoworker")}
          </button>
        </Show>
      </nav>
      <Show when={peek()}>
        {(open) => {
          const bot = () => props.bots.find((candidate) => candidate.id === open().botId);
          return (
            <Show when={bot()}>
              {(shown) => {
                const status = () => props.statuses[shown().id] ?? "idle";
                const live = () =>
                  (status() === "working" ? props.work?.[shown().id]?.line : "") ||
                  props.planLines?.[shown().id] ||
                  "";
                return (
                  <Portal>
                    <div class="rail-peek" role="tooltip" style={open().place}>
                      <div class="rail-peek-head">
                        <AgentAvatar bot={shown()} />
                        <span>
                          <strong>{displayName(shown(), props.bots)}</strong>
                          <small>
                            {shown().role || (status() === "idle" ? t("railFree") : "")}
                          </small>
                        </span>
                        <span class={`rail-peek-state rail-peek-${status()}`}>
                          {statusLabel(status())}
                        </span>
                      </div>
                      <Show when={live()}>
                        <p class="rail-peek-live" dir="auto">
                          {live()}
                        </p>
                      </Show>
                      <Show when={shown().preview}>
                        <p class="rail-peek-last" dir="auto">
                          {previewLine(shown().preview)}
                        </p>
                      </Show>
                    </div>
                  </Portal>
                );
              }}
            </Show>
          );
        }}
      </Show>
      {/* New coworker stays in sight below the list, never after the last row. */}
      <Show when={oneColumn()}>
        <button type="button" class="column-team-new own-look" onClick={() => props.onCreateBot()}>
          <PlusIcon />
          <span>{t("newCoworker")}</span>
        </button>
      </Show>

      <div class="coworker-panel-footer">
        {props.footerNavigation}
        {/* In Simple mode the rail status pill carries this news (P1-8); Classic keeps it here. */}
        <Show when={!featureOn("simple-home") && props.agentStatus && props.onRefreshModels}>
          <Suspense>
            <ProviderUpdates
              status={props.agentStatus as AgentStatus}
              models={props.modelOptions ?? []}
              refreshes={props.providerRefreshes ?? {}}
              onRefresh={() => props.onRefreshModels?.() ?? Promise.resolve()}
              runtime={props.runtimeStatus}
              onUpdateTool={props.onUpdateTool}
            />
          </Suspense>
        </Show>
        <Show when={!featureOn("simple-home") && props.updateStatus && props.onUpdateAction}>
          <SidebarUpdateBar
            status={props.updateStatus as UpdateStatus}
            onAction={() => props.onUpdateAction?.() ?? Promise.resolve()}
          />
        </Show>

        <p class="rail-tagline">
          {t("tagline")}
          <Show when={props.appInfo}>
            {(info) => (
              <span class="sr-only" data-testid="app-version">
                {`Version ${info().version} · ${info().platform}`}
              </span>
            )}
          </Show>
        </p>
      </div>

      <Show when={contextMenu()}>
        {(menu) => {
          const id = () => menu().botId;
          const owner = () => props.bots.find((bot) => bot.id === id());
          const muted = () => owner()?.notifications === false;
          const ownFolders = () =>
            allFolders().filter((folder) => folder.workspaceId === owner()?.workspaceId);
          const moveTo = (folderId: string | null) => {
            const botId = id();
            setContextMenu(null);
            void runFolderAction(() => props.onSetBotFolder?.(botId, folderId));
          };
          const closeThen = (action: (botId: string) => void) => {
            const botId = id();
            setContextMenu(null);
            action(botId);
          };
          return (
            <Portal>
              <div
                ref={(element) => requestAnimationFrame(() => keepInWindow(element))}
                class="bot-context-menu"
                role="menu"
                aria-label={t("editCoworker")}
                style={{ left: `${menu().x}px`, top: `${menu().y}px` }}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Show
                  when={botMenuMode() === "move"}
                  fallback={
                    <>
                      <button
                        ref={(element) => (menuFirstItem = element)}
                        type="button"
                        role="menuitem"
                        onClick={() => closeThen((botId) => props.onSelectBot(botId))}
                      >
                        <MenuGlyph d={MENU_GLYPHS.chat} />
                        <span>{t("cwOpenChat")}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => closeThen((botId) => props.onEditBot(botId))}
                      >
                        <EditIcon />
                        <span>{t("editCoworker")}</span>
                      </button>
                      <Show when={props.onShareBot}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => closeThen((botId) => props.onShareBot?.(botId))}
                        >
                          <MenuGlyph d={MENU_GLYPHS.share} />
                          <span>{t("packShare")}</span>
                        </button>
                      </Show>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => closeThen((botId) => togglePinned(botId))}
                      >
                        <MenuGlyph d={MENU_GLYPHS.pin} />
                        <span>
                          {pinned().includes(contextMenu()?.botId ?? "")
                            ? t("railUnpin")
                            : t("railPin")}
                        </span>
                      </button>
                      {/* A12: moving a coworker without finding the drag. */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          closeThen((botId) =>
                            moveRailRowBy(
                              railOrder(props.bots).map((item) => item.id),
                              botId,
                              "up",
                            ),
                          )
                        }
                      >
                        <MenuGlyph d={MENU_GLYPHS.up} />
                        <span>{t("moveUp")}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          closeThen((botId) =>
                            moveRailRowBy(
                              railOrder(props.bots).map((item) => item.id),
                              botId,
                              "down",
                            ),
                          )
                        }
                      >
                        <MenuGlyph d={MENU_GLYPHS.down} />
                        <span>{t("moveDown")}</span>
                      </button>
                      <Show when={props.onMarkUnread}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => closeThen((botId) => props.onMarkUnread?.(botId))}
                        >
                          <MenuGlyph d={MENU_GLYPHS.unread} />
                          <span>{t("menuMarkUnread")}</span>
                        </button>
                      </Show>
                      <Show when={props.onSetBotMuted}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            const mute = !muted();
                            closeThen((botId) => props.onSetBotMuted?.(botId, mute));
                          }}
                        >
                          <MenuGlyph d={muted() ? MENU_GLYPHS.unmute : MENU_GLYPHS.mute} />
                          <span>{muted() ? t("menuUnmute") : t("menuMute")}</span>
                        </button>
                      </Show>
                      <Show when={props.onSetBotFolder && allFolders().length > 0}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => setBotMenuMode("move")}
                        >
                          <MenuGlyph d={MENU_GLYPHS.folder} />
                          <span>{`${t("moveToFolder")}…`}</span>
                        </button>
                      </Show>
                    </>
                  }
                >
                  <button type="button" role="menuitem" onClick={() => moveTo(null)}>
                    <MenuGlyph d={MENU_GLYPHS.folder} />
                    <span>{t("noFolder")}</span>
                  </button>
                  <For each={ownFolders()}>
                    {(folder) => (
                      <button type="button" role="menuitem" onClick={() => moveTo(folder.id)}>
                        <MenuGlyph d={MENU_GLYPHS.folder} />
                        <span>{folderPath(folder)}</span>
                      </button>
                    )}
                  </For>
                </Show>
                <div class="bot-context-separator" />
                <Show when={props.onClearChat}>
                  <button
                    type="button"
                    role="menuitem"
                    class="bot-context-danger"
                    onClick={() => {
                      if (clearAskId() !== id()) {
                        setClearAskId(id());
                        return;
                      }
                      setClearAskId(null);
                      closeThen((botId) => void clearChat(botId));
                    }}
                  >
                    <MenuGlyph d={MENU_GLYPHS.clear} />
                    <span>
                      {clearAskId() === id() ? t("menuClearChatSure") : t("menuClearChat")}
                    </span>
                  </button>
                </Show>
                <button
                  type="button"
                  role="menuitem"
                  class="bot-context-danger"
                  onClick={() => closeThen((botId) => setConfirmDeleteId(botId))}
                >
                  <DeleteIcon />
                  <span>{t("deleteCoworker")}</span>
                </button>
              </div>
            </Portal>
          );
        }}
      </Show>

      <Show when={folderMenu()}>
        {(menu) => {
          const folder = () => folderById(menu().folderId);
          return (
            <Portal>
              <div
                class="bot-context-menu folder-context-menu"
                role="menu"
                aria-label={t("folderMenu")}
                style={{ left: `${menu().x}px`, top: `${menu().y}px` }}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Show when={folderDepth(menu().folderId) < MAX_FOLDER_DEPTH}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const current = folder();
                      setFolderMenu(null);
                      if (!current) return;
                      setFolderName("");
                      setFolderError(null);
                      setFolderEditor({
                        mode: "create",
                        workspaceId: current.workspaceId,
                        parentId: current.id,
                      });
                      requestAnimationFrame(() => folderInput?.focus());
                    }}
                  >
                    <MenuGlyph d={MENU_GLYPHS.newFolder} />
                    <span>{t("newFolderInside")}</span>
                  </button>
                </Show>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const current = folder();
                    setFolderMenu(null);
                    if (!current) return;
                    setFolderName(current.name);
                    setFolderError(null);
                    setFolderEditor({ mode: "rename", folderId: current.id });
                    requestAnimationFrame(() => folderInput?.focus());
                  }}
                >
                  <MenuGlyph d={MENU_GLYPHS.rename} />
                  <span>{t("renameFolder")}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    void runFolderAction(() => props.onReorderFolder?.(menu().folderId, "up"))
                  }
                >
                  <MenuGlyph d={MENU_GLYPHS.up} />
                  <span>{t("moveUp")}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    void runFolderAction(() => props.onReorderFolder?.(menu().folderId, "down"))
                  }
                >
                  <MenuGlyph d={MENU_GLYPHS.down} />
                  <span>{t("moveDown")}</span>
                </button>
                <Show when={folder()?.parentId}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      void runFolderAction(() =>
                        props.onMoveFolder?.(
                          menu().folderId,
                          folderById(folder()?.parentId)?.parentId ?? null,
                        ),
                      )
                    }
                  >
                    <MenuGlyph d={MENU_GLYPHS.moveOut} />
                    <span>{t("moveOutOfFolder")}</span>
                  </button>
                </Show>
                <div class="bot-context-separator" />
                <button
                  type="button"
                  role="menuitem"
                  class="bot-context-danger"
                  onClick={() =>
                    void runFolderAction(() => props.onDeleteFolder?.(menu().folderId))
                  }
                >
                  <DeleteIcon />
                  <span>{t("deleteFolder")}</span>
                </button>
              </div>
            </Portal>
          );
        }}
      </Show>

      <Show when={folderEditor()}>
        <Portal>
          <div class="folder-editor-backdrop" onPointerDown={() => setFolderEditor(null)}>
            <form
              class="folder-editor"
              onPointerDown={(event) => event.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault();
                void submitFolderEditor();
              }}
            >
              <label>
                <span>{t("folderNamePrompt")}</span>
                <input
                  ref={(element) => (folderInput = element)}
                  value={folderName()}
                  maxLength={60}
                  onInput={(event) => setFolderName(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setFolderEditor(null);
                  }}
                />
              </label>
              <Show when={folderError()}>
                <p class="folder-editor-error" role="alert">
                  {folderError()}
                </p>
              </Show>
              <div class="folder-editor-actions">
                <button type="button" class="link-button" onClick={() => setFolderEditor(null)}>
                  {t("cancel")}
                </button>
                <button type="submit" class="primary-button" disabled={!folderName().trim()}>
                  {t("save")}
                </button>
              </div>
            </form>
          </div>
        </Portal>
      </Show>

      <Show when={folderError() && !folderEditor()}>
        <p class="folder-editor-error sidebar-folder-error" role="alert">
          {folderError()}
        </p>
      </Show>

      <Show when={deleteTarget()}>
        {(bot) => (
          <DeleteCoworkerDialog
            bot={bot()}
            busy={removing()}
            error={removeError()}
            onCancel={() => setConfirmDeleteId(null)}
            onConfirm={() => void confirmDelete()}
            returnFocus={() => (menuOpener?.isConnected ? menuOpener : null)}
          />
        )}
      </Show>
      <Show when={teamOptionsOpen()}>
        <TeamOptionsDialog
          noCeo={ceoNudge() !== null}
          unreadOn={listFilter() === "unread"}
          canFolders={Boolean(props.onCreateFolder)}
          menuPin={menuPin()}
          onMenuPin={setMenuPin}
          onClose={() => setTeamOptionsOpen(false)}
          onAllFeatures={
            props.onOpenAllFeatures
              ? () => {
                  setTeamOptionsOpen(false);
                  props.onOpenAllFeatures?.();
                }
              : undefined
          }
          onFind={() => {
            setTeamOptionsOpen(false);
            setSearchOnDemand(true);
            requestAnimationFrame(() => teamSearchInput?.focus());
          }}
          onUnread={() => {
            setTeamOptionsOpen(false);
            setListFilter((current) => (current === "unread" ? "all" : "unread"));
          }}
          onChooseCeo={() => {
            setTeamOptionsOpen(false);
            setTeamDialogOpen(true);
          }}
          onFolders={() => {
            setTeamOptionsOpen(false);
            const group = workspaceGroups()[0];
            setFolderName("");
            setFolderError(null);
            setFolderEditor({
              mode: "create",
              workspaceId: group?.id ?? activeWorkspace()?.id ?? "default",
              parentId: null,
            });
            requestAnimationFrame(() => folderInput?.focus());
          }}
        />
      </Show>
      <Show when={deletingWorkspace()}>
        {(workspaceId) => (
          <Suspense>
            <DeleteWorkspaceDialog
              workspaceId={workspaceId()}
              workspaces={props.workspaces}
              onClose={() => setDeletingWorkspace(null)}
              returnFocus={() => document.querySelector<HTMLElement>(".workspace-button")}
              onDelete={(input) => props.onDeleteWorkspace?.(input) ?? Promise.resolve()}
            />
          </Suspense>
        )}
      </Show>
      <Show when={teamDialogOpen()}>
        <Suspense>
          <WorkspaceTeamDialog
            workspaces={props.workspaces}
            bots={props.bots}
            onClose={() => setTeamDialogOpen(false)}
            returnFocus={() => document.querySelector<HTMLElement>(".workspace-button")}
            onSetCeo={(workspaceId, botId) =>
              props.onSetWorkspaceCeo?.(workspaceId, botId) ?? Promise.resolve()
            }
            onDelete={(input) => props.onDeleteWorkspace?.(input) ?? Promise.resolve()}
          />
        </Suspense>
      </Show>
    </aside>
  );
}

interface NavigationProps {
  view: CenterView;
  pendingApprovals: number;
  onSelectView: (view: CenterView) => void;
  onShowTeam: () => void;
  helpOpen?: boolean;
  onToggleHelp?: () => void;
  /** Opens Ctrl+K "Do or find anything" (Simple rail only; Classic stays as it was). */
  onOpenSearch?: () => void;
  /** Pointer or focus on a place: start loading that screen (P1-10). */
  onPrefetchView?: (view: CenterView) => void;
  /** The update and AI news pill (Simple rail only; Classic keeps its old update surfaces). */
  statusPill?: JSX.Element;
  /**
   * Where the simple menu is drawn: the slim icon rail (default, and whenever the team list is
   * hidden), or split into one column with the team list: the places at its top ("places")
   * and Support, Help and Settings at its foot ("footer"). Same buttons, same handlers.
   */
  layout?: "rail" | "places" | "footer";
  /** The team as faces, shown in the slim rail when the team column is hidden. */
  faces?: JSX.Element;
}

function HomeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M3.5 9.2 10 3.6l6.5 5.6M5.2 8v8.2h3.4v-4.4h2.8v4.4h3.4V8" />
    </svg>
  );
}

function CoworkersIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <circle cx="7.2" cy="7" r="2.6" />
      <path d="M2.6 16c.4-2.6 2.2-4.2 4.6-4.2s4.2 1.6 4.6 4.2M13.4 4.6a2.5 2.5 0 0 1 0 4.8M14.6 11.9c1.6.5 2.6 1.9 2.9 4.1" />
    </svg>
  );
}

function ConnectionsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M7.2 3v3.2M12.8 3v3.2M5 6.2h10v3.3a5 5 0 0 1-10 0V6.2ZM10 14.5V17" />
    </svg>
  );
}

function CommunityIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M10 16.5s-5.8-3.4-5.8-7.6A3.3 3.3 0 0 1 10 6.900a3.3 3.3 0 0 1 5.8 2c0 4.2-5.8 7.6-5.8 7.6Z" />
    </svg>
  );
}

/** Plain line icons for the Support links (the design's quiet sheet). */
const LINK_GLYPHS: Record<string, string> = {
  support: "M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6Z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z",
  discord: "M4 5h16v11H9l-5 4Z",
  telegram: "M21 4 3 11l6 2 2 6 3-4 5 4Z",
  website:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z",
  agency: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6Z",
};

function LinkGlyph(props: { kind: string }) {
  return (
    <span class="rail-link-glyph" aria-hidden="true">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={LINK_GLYPHS[props.kind] ?? LINK_GLYPHS.website} />
      </svg>
    </span>
  );
}

/** The Community menu: ways to get help, follow and support Sahkarmi. */
const COMMUNITY_LINKS = [
  {
    kind: "star" as const,
    label: "railStar" as const,
    hint: "railStarHint" as const,
    url: "https://github.com/ganguydhrubo/Sahkarmi",
  },
  {
    kind: "discord" as const,
    label: "railDiscord" as const,
    hint: "railDiscordHint" as const,
    url: "https://discord.com/invite/unk83wqPUD",
  },
  {
    kind: "telegram" as const,
    label: "railTelegram" as const,
    hint: "railTelegramHint" as const,
    url: "https://t.me/druboG",
  },
  {
    kind: "website" as const,
    label: "railWebsite" as const,
    hint: "railWebsiteHint" as const,
    url: "https://sahkarmi.site",
  },
  {
    kind: "agency" as const,
    label: "tickerCustom" as const,
    hint: "railAgencyHint" as const,
    url: FOUNDER.site,
  },
];

const HUB_ICONS: Record<HubId, () => JSX.Element> = {
  work: BoardIcon,
  automate: RoutineIcon,
  library: KnowledgeIcon,
  insights: ActivityIcon,
};

/**
 * The simple menu: each place once, with its name — Home, Coworkers, Work, Approvals, Automate,
 * Library, Insights — then Search, Help and Settings. Every other screen is a tab inside a hub
 * (and in Ctrl+K); there is no More list repeating them (owner, 10 Dec).
 */
function SimpleNavigation(props: NavigationProps) {
  /** The Community links (support, star, Discord, Telegram, website) open beside the rail. */
  const [communityOpen, setCommunityOpen] = createSignal(false);
  let communityRoot: HTMLDivElement | undefined;
  onMount(() => {
    const close = (event: MouseEvent) => {
      if (communityOpen() && communityRoot && !communityRoot.contains(event.target as Node)) {
        setCommunityOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCommunityOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeOnEscape);
    onCleanup(() => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeOnEscape);
    });
  });

  const go = (view: CenterView) => {
    props.onSelectView(view);
  };

  /** A hub (Work, Automate, Library, Insights): opens its last tab; lit on any of its tabs. */
  const hubButton = (hub: HubId) => (
    <Show when={hubTabs(hub).length > 0}>
      <button
        type="button"
        class="simple-rail-place"
        classList={{ "rail-nav-active": hubOf(props.view) === hub }}
        data-hub={hub}
        onPointerEnter={() => props.onPrefetchView?.(hub)}
        onFocus={() => props.onPrefetchView?.(hub)}
        title={t(HUBS.find((entry) => entry.id === hub)?.label ?? "hubWork")}
        data-tour={hub === "work" ? "orchestrator" : undefined}
        aria-current={hubOf(props.view) === hub ? "page" : undefined}
        onClick={() => go(hub)}
      >
        {HUB_ICONS[hub]()}
        <span>{t(HUBS.find((entry) => entry.id === hub)?.label ?? "hubWork")}</span>
      </button>
    </Show>
  );

  /** One rail place (P2-6: drawn in the owner's order, see place-order.ts). */
  const placeButton = (place: RailPlace) => {
    switch (place) {
      case "home":
        return (
          <button
            type="button"
            class="simple-rail-place"
            classList={{ "rail-nav-active": props.view === "home" }}
            title={t("navHome")}
            aria-current={props.view === "home" ? "page" : undefined}
            onClick={() => go("home")}
          >
            <HomeIcon />
            <span>{t("navHome")}</span>
          </button>
        );
      case "coworkers":
        return (
          <button
            type="button"
            class="simple-rail-place"
            classList={{ "rail-nav-active": props.view === "coworker" }}
            title={t("navCoworkers")}
            aria-current={props.view === "coworker" ? "page" : undefined}
            onClick={() => props.onShowTeam()}
          >
            <CoworkersIcon />
            <span>{t("navCoworkers")}</span>
          </button>
        );
      case "approvals":
        return (
          <button
            type="button"
            class="simple-rail-place"
            classList={{ "rail-nav-active": props.view === "approvals" }}
            title={t("approvals")}
            data-tour="approvals"
            aria-current={props.view === "approvals" ? "page" : undefined}
            onClick={() => go("approvals")}
          >
            <ApprovalsIcon />
            <span>{t("approvals")}</span>
            <Show when={props.pendingApprovals > 0}>
              <span class="rail-badge">
                {badgeCount(props.pendingApprovals)}
                <span class="sr-only"> {t("pending")}</span>
              </span>
            </Show>
          </button>
        );
      case "connections":
        return (
          <button
            type="button"
            class="simple-rail-place"
            classList={{ "rail-nav-active": props.view === "connections" }}
            title={t("setGroupConnections")}
            aria-current={props.view === "connections" ? "page" : undefined}
            onClick={() => go("connections")}
          >
            <ConnectionsIcon />
            <span>{t("setGroupConnections")}</span>
          </button>
        );
      default:
        return hubButton(place);
    }
  };

  const places = () => (
    <div class="simple-rail-places">
      <For
        each={railOrder(props.layout === "places").filter(
          // The design lists Approvals as a place at all times (it shows how many wait).
          (place) =>
            place !== "approvals" ||
            props.layout === "places" ||
            menuStyle() === "full" ||
            pinnedPlaces().includes(place) ||
            props.pendingApprovals > 0,
        )}
      >
        {(place) => placeButton(place)}
      </For>
      {/* In the open column, All features is in the team's ⋯ menu (A14 row 2). */}
      <Show when={menuStyle() === "simple" && props.layout !== "places"}>
        <button
          type="button"
          class="simple-rail-place rail-all-features"
          classList={{ "rail-nav-active": viaAllFeatures(props.view) }}
          title={t("navAllFeatures")}
          aria-current={
            props.view === "features" ? "page" : viaAllFeatures(props.view) ? "true" : undefined
          }
          onClick={() => go("features")}
        >
          <AllFeaturesIcon />
          <span>{t("navAllFeatures")}</span>
        </button>
      </Show>
    </div>
  );
  const support = () => (
    <div class="simple-rail-more" ref={communityRoot}>
      <button
        type="button"
        class="simple-rail-place rail-support-place"
        classList={{ "rail-nav-active": communityOpen() }}
        title={t("railSupport")}
        aria-expanded={communityOpen()}
        aria-haspopup="menu"
        onClick={() => setCommunityOpen((open) => !open)}
      >
        <CommunityIcon />
        <span>{t("railSupport")}</span>
      </button>
      <div
        class="simple-more-menu rail-community-menu"
        classList={{ "simple-more-open": communityOpen() }}
        role="menu"
        aria-label={t("railSupportGroup")}
      >
        {/* The design's quiet Support sheet: free for everyone, six plain links, no pressure. */}
        <div class="rail-support-head">
          <span class="rail-support-heart" aria-hidden="true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6Z" />
            </svg>
          </span>
          <span>
            <strong>{t("supFreeTitle")}</strong>
            <small>{t("supFreeLine")}</small>
          </span>
        </div>
        <button
          type="button"
          role="menuitem"
          class="simple-more-item rail-community-item"
          onClick={() => {
            setCommunityOpen(false);
            noteLink("sponsor");
            void window.sahkarmi.openUrl?.("https://github.com/sponsors/ganguydhrubo");
          }}
        >
          <LinkGlyph kind="support" />
          <span class="rail-community-text">
            <strong>{t("railSupportCta")}</strong>
            <small>github.com/sponsors</small>
          </span>
          <span class="rail-community-arrow" aria-hidden="true">
            ↗
          </span>
        </button>
        <For each={COMMUNITY_LINKS}>
          {(link) => (
            <button
              type="button"
              role="menuitem"
              class="simple-more-item rail-community-item"
              onClick={() => {
                setCommunityOpen(false);
                noteLink(link.kind);
                void window.sahkarmi.openUrl?.(link.url);
              }}
            >
              <LinkGlyph kind={link.kind} />
              <span class="rail-community-text">
                <strong>{t(link.label)}</strong>
                <small>{new URL(link.url).host}</small>
              </span>
              <span class="rail-community-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          )}
        </For>
        <p class="rail-support-foot">{t("supFooter")}</p>
      </div>
    </div>
  );
  const helpAndSettings = () => (
    <>
      <Show when={props.onToggleHelp}>
        <button
          type="button"
          class="simple-rail-place"
          classList={{ "rail-nav-active": props.helpOpen === true }}
          title={t("helpButton")}
          data-help-button
          aria-expanded={props.helpOpen === true}
          aria-haspopup="dialog"
          onClick={() => props.onToggleHelp?.()}
        >
          <HelpIcon />
          <span>{t("helpButton")}</span>
        </button>
      </Show>
      <button
        type="button"
        class="simple-rail-place"
        classList={{ "rail-nav-active": props.view === "settings" }}
        aria-current={props.view === "settings" ? "page" : undefined}
        title={t("settings")}
        onClick={(event) => {
          if (event.detail > 0) noteMouseUse("settings");
          go("settings");
        }}
      >
        <SettingsIcon />
        <span>{t("settings")}</span>
      </button>
    </>
  );

  return (
    <Switch
      fallback={
        <nav class="app-icon-rail simple-rail" aria-label="Sahkarmi">
          <button
            type="button"
            class="app-rail-brand"
            aria-label="Sahkarmi"
            title={t("navHome")}
            onClick={() => go("home")}
          >
            <LogoMark size={36} motion="shine" />
          </button>
          {places()}
          {/* The collapsed column keeps the team as a rail of faces with the same states. */}
          {props.faces}
          <div class="app-rail-bottom">
            {props.statusPill}
            <UsageRings onOpenUsage={() => go("usage")} />
            {support()}
            <Show when={props.onOpenSearch}>
              <button
                type="button"
                class="simple-rail-place"
                data-search-button
                title={t("cmdSearchButton")}
                aria-label={t("cmdSearchButton")}
                aria-haspopup="dialog"
                onClick={(event) => {
                  if (event.detail > 0) noteMouseUse("search");
                  props.onOpenSearch?.();
                }}
              >
                <RailSearchIcon />
                <span>{t("colSearch")}</span>
              </button>
            </Show>
            {helpAndSettings()}
          </div>
        </nav>
      }
    >
      <Match when={props.layout === "places"}>
        <nav class="column-nav" aria-label="Sahkarmi">
          <Show when={props.onOpenSearch}>
            <button
              type="button"
              class="column-search"
              data-search-button
              aria-label={t("cmdSearchButton")}
              aria-haspopup="dialog"
              onClick={(event) => {
                if (event.detail > 0) noteMouseUse("search");
                props.onOpenSearch?.();
              }}
            >
              <RailSearchIcon />
              <span>{t("colSearch")}</span>
              <kbd>{t("searchShortcut")}</kbd>
            </button>
          </Show>
          {places()}
        </nav>
      </Match>
      <Match when={props.layout === "footer"}>
        <div class="column-nav-footer">
          {props.statusPill}
          <UsageRings onOpenUsage={() => go("usage")} />
          {support()}
          {helpAndSettings()}
        </div>
      </Match>
    </Switch>
  );
}

/** Persistent app navigation, separate from the collapsible coworker list. */
export function AppNavigation(props: NavigationProps) {
  return (
    <Show when={featureOn("simple-home")} fallback={<ClassicNavigation {...props} />}>
      <SimpleNavigation {...props} />
    </Show>
  );
}

/** The full icon menu, shown when "Simple Home and five-place menu" is switched off. */
function ClassicNavigation(props: NavigationProps) {
  const railItems = () =>
    RAIL_ITEMS.filter(
      (item) =>
        item.view !== "settings" &&
        (item.view !== "office" || showOffice()) &&
        (item.feature === null ||
          featureOn(item.feature) ||
          (item.feature === "business-targets" && featureOn("integrations"))),
    );

  return (
    <nav class="app-icon-rail" aria-label="Sahkarmi">
      <button
        type="button"
        class="app-rail-brand"
        classList={{ "rail-nav-active": props.view === "coworker" }}
        aria-current={props.view === "coworker" ? "page" : undefined}
        aria-label={t("team")}
        title={t("team")}
        onClick={props.onShowTeam}
      >
        <LogoMark size={28} />
      </button>
      <div class="app-rail-links">
        <For each={railItems()}>
          {(item, index) => (
            <>
              <Show when={index() > 0 && railItems()[index() - 1]?.group !== item.group}>
                <span class="app-rail-divider" aria-hidden="true" />
              </Show>
              <button
                type="button"
                class="rail-nav-item app-rail-button"
                classList={{
                  "rail-nav-active":
                    props.view === item.view ||
                    (item.view === "features" && viaAllFeatures(props.view)),
                }}
                data-tour={item.view}
                aria-label={t(item.label)}
                title={t(item.label)}
                aria-current={
                  props.view === item.view
                    ? "page"
                    : item.view === "features" && viaAllFeatures(props.view)
                      ? "true"
                      : undefined
                }
                onClick={() => props.onSelectView(item.view)}
              >
                {item.icon()}
                <Show when={item.view === "approvals" && props.pendingApprovals > 0}>
                  <span class="rail-badge">
                    {badgeCount(props.pendingApprovals)}
                    <span class="sr-only"> {t("pending")}</span>
                  </span>
                </Show>
              </button>
            </>
          )}
        </For>
      </div>
      <div class="app-rail-bottom">
        <UsageRings onOpenUsage={() => props.onSelectView("usage")} />
        <Show when={props.onToggleHelp}>
          <button
            type="button"
            class="rail-nav-item app-rail-button"
            classList={{ "rail-nav-active": props.helpOpen === true }}
            data-help-button
            aria-label={t("helpButton")}
            title={t("helpButton")}
            aria-expanded={props.helpOpen === true}
            aria-haspopup="dialog"
            onClick={() => props.onToggleHelp?.()}
          >
            <HelpIcon />
          </button>
        </Show>
        <button
          type="button"
          class="rail-nav-item app-rail-button"
          classList={{ "rail-nav-active": props.view === "settings" }}
          aria-label={t("settings")}
          title={t("settings")}
          aria-current={props.view === "settings" ? "page" : undefined}
          onClick={() => props.onSelectView("settings")}
        >
          <SettingsIcon />
        </button>
      </div>
    </nav>
  );
}

/**
 * A short name for the quick bar. The first word, unless another pinned coworker starts with
 * the same word ("SMM - Outreach - Sahkarmi" and "SMM - Outreach - GoLiv"): then the last part.
 */
export function pinnedLabel(bot: BotProfile, pinned: BotProfile[]): string {
  const words = (name: string) => name.split(/[\s\-–—·|/]+/).filter(Boolean);
  const first = words(bot.name)[0] ?? bot.name;
  const clash = pinned.some(
    (other) =>
      other.id !== bot.id && (words(other.name)[0] ?? "").toLowerCase() === first.toLowerCase(),
  );
  if (!clash) return first;
  const parts = words(bot.name);
  return parts[parts.length - 1] ?? first;
}

/**
 * The team as a column of faces for the slim rail (the column hidden): who needs the owner first,
 * then who is working; each face shows the same state marks as the team list, its line in the
 * tooltip, and opens that chat.
 */
export function RailFaces(props: {
  bots: BotProfile[];
  statuses: Record<string, CoworkerStatus>;
  work?: Record<string, TeamWork>;
  activeBotId: string;
  view: CenterView;
  activeWorkspaceId: string;
  onSelectBot: (botId: string) => void;
}) {
  const rank = (bot: BotProfile) => {
    const status = props.statuses[bot.id] ?? "idle";
    return status === "waiting" ? 0 : status === "error" ? 1 : status === "working" ? 2 : 3;
  };
  const team = () =>
    props.bots
      .filter((bot) => (bot.workspaceId ?? props.activeWorkspaceId) === props.activeWorkspaceId)
      .map((bot, index) => ({ bot, index }))
      .sort((a, b) => rank(a.bot) - rank(b.bot) || a.index - b.index)
      .map((entry) => entry.bot);
  return (
    <nav class="rail-faces" aria-label={t("team")}>
      <For each={team()}>
        {(bot) => {
          const status = () => props.statuses[bot.id] ?? "idle";
          const line = () =>
            (status() === "working" ? props.work?.[bot.id]?.line : "") ||
            (status() === "waiting" ? t("railNeedsYou") : "") ||
            (status() === "error" ? t("railCouldnt") : "") ||
            bot.role ||
            t("railFree");
          return (
            <button
              type="button"
              class="rail-face-button"
              classList={{
                "rail-face-on": props.view === "coworker" && props.activeBotId === bot.id,
              }}
              title={`${displayName(bot, props.bots)} · ${line()}`}
              aria-label={`${displayName(bot, props.bots)}, ${line()}`}
              onClick={() => props.onSelectBot(bot.id)}
            >
              <span class="bot-row-avatar" classList={{ [`rail-face-${status()}`]: true }}>
                <AgentAvatar bot={bot} />
                <span class="rail-face-mark" aria-hidden="true" />
              </span>
            </button>
          );
        }}
      </For>
    </nav>
  );
}
