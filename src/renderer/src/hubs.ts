import type { CenterView } from "./components/Sidebar";
import { featureOn } from "./features";
import type { MessageKey } from "./i18n";
import { showOffice } from "./preferences";

/**
 * The Simple rail's hubs: each groups existing screens as tabs. The screens themselves do not
 * change, and every old screen id still works: setView("board") lands on Work › Board.
 */
export type HubId = "work" | "automate" | "library" | "insights";

export interface HubTab {
  view: CenterView;
  label: MessageKey;
  /** Feature that must be on for the tab to show (as in the rail). */
  feature?: string;
}

export const HUBS: Array<{ id: HubId; label: MessageKey; tabs: HubTab[] }> = [
  {
    id: "work",
    label: "hubWork",
    tabs: [
      { view: "board", label: "navBoard" },
      { view: "office", label: "navOffice" },
      { view: "orchestrator", label: "navOrchestrator" },
      { view: "workflows", label: "navWorkflows" },
      { view: "tasks", label: "navTasks" },
    ],
  },
  {
    id: "automate",
    label: "hubAutomate",
    tabs: [
      { view: "schedules", label: "navSchedules", feature: "schedules" },
      { view: "routines", label: "navRoutines", feature: "schedules" },
    ],
  },
  {
    id: "library",
    label: "hubLibrary",
    tabs: [
      { view: "knowledge", label: "navKnowledge", feature: "knowledge-base" },
      { view: "memory", label: "navMemory" },
      { view: "files", label: "sharedFiles", feature: "shared-files" },
      { view: "marketplace", label: "navMarketplace", feature: "marketplace" },
      { view: "business", label: "navBusiness", feature: "business-targets" },
    ],
  },
  {
    id: "insights",
    label: "hubInsights",
    tabs: [
      { view: "activity", label: "navActivity" },
      { view: "money", label: "navMoney", feature: "money-leaks" },
      { view: "usage", label: "navUsage", feature: "model-usage" },
      { view: "performance", label: "performanceTitle" },
      // The same component as Settings › Intelligence.
      { view: "intelligence", label: "learnedTitle" },
    ],
  },
];

export const HUB_IDS: readonly HubId[] = HUBS.map((hub) => hub.id);

export function isHub(view: string): view is HubId {
  return (HUB_IDS as readonly string[]).includes(view);
}

function tabShown(tab: HubTab): boolean {
  if (tab.view === "office" && !showOffice()) return false;
  if (!tab.feature) return true;
  // Business also opens when only its Integrations list is on (as in the rail).
  return featureOn(tab.feature) || (tab.view === "business" && featureOn("integrations"));
}

/** Whether a screen that is a hub's tab shows now (a screen outside the hubs always does). */
export function tabOn(view: CenterView): boolean {
  const tab = HUBS.flatMap((hub) => hub.tabs).find((entry) => entry.view === view);
  return !tab || tabShown(tab);
}

/** The tabs a hub shows now (switched-off features and the hidden Office are left out). */
export function hubTabs(hub: HubId): HubTab[] {
  return HUBS.find((entry) => entry.id === hub)?.tabs.filter(tabShown) ?? [];
}

/** The hub a screen belongs to, or null (Home, chats, Approvals, Settings). */
export function hubOf(view: CenterView): HubId | null {
  return HUBS.find((hub) => hub.tabs.some((tab) => tab.view === view))?.id ?? null;
}

const LAST_TAB_KEY = "sahkarmi:hub-tab:";

/** Remembers the tab last opened in its hub, so the hub reopens where the owner left it. */
export function rememberHubTab(view: CenterView): void {
  const hub = hubOf(view);
  if (!hub) return;
  try {
    window.localStorage.setItem(`${LAST_TAB_KEY}${hub}`, view);
  } catch {
    // A convenience only.
  }
}

/** The screen a hub opens on: its last tab if that still shows, else its first tab. */
export function hubEntry(hub: HubId): CenterView {
  const tabs = hubTabs(hub);
  let last: string | null = null;
  try {
    last = window.localStorage.getItem(`${LAST_TAB_KEY}${hub}`);
  } catch {
    last = null;
  }
  return tabs.find((tab) => tab.view === last)?.view ?? tabs[0]?.view ?? "home";
}
