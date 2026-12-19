// Usage counts from the window (the list is shared/usage-counts.ts). Each call sends one count
// name to the main process, which adds it up on this computer and drops it while "Send anonymous
// usage data" is off. Only names built from the fixed lists can be made here; a part that is not
// on its list (a file name, a typed word) makes no count at all.
import {
  type APPROVAL_RESULTS,
  type APPROVAL_WAYS,
  type COUNT_FEATURES,
  type COUNT_SETTINGS,
  type COUNT_VIEWS,
  type CountGroupName,
  countKey,
  type LIVE_ENDS,
  type MOMENT_ACTIONS,
  type MONEY_SIGNALS,
  type OFFER_ANSWERS,
  type OFFER_KINDS,
  type PANE_TABS,
  previewKindOf,
  type TIMED_SCREENS,
  timeBand,
  type VOICE_OUTCOMES,
  type VOICE_RISKS,
} from "../../shared/usage-counts";

/** Sends one count name to the main process; never throws, never waits. */
function send(group: CountGroupName, ...parts: string[]): void {
  try {
    const key = countKey(group, ...parts);
    if (!key) return;
    void window.sahkarmi?.usageSignals?.note("count", key)?.catch(() => undefined);
  } catch {
    // Usage data never gets in the way of the app.
  }
}

/** Screens that belong to one registry feature: opening the screen counts as using it today. */
const VIEW_FEATURES: Partial<
  Record<(typeof COUNT_VIEWS)[number], (typeof COUNT_FEATURES)[number]>
> = {
  approvals: "approvals",
  schedules: "schedules",
  routines: "schedules",
  knowledge: "knowledge-base",
  marketplace: "marketplace",
  usage: "model-usage",
  business: "business-targets",
  intelligence: "intelligence-core",
  files: "shared-files",
  tasks: "task-queue",
};

/** A screen was opened (also counts its registry feature as used today). */
export function countView(view: string): void {
  send("view", view);
  const feature = VIEW_FEATURES[view as (typeof COUNT_VIEWS)[number]];
  if (feature) send("used", feature);
}

/** A Settings section was opened. */
export function countSettings(section: (typeof COUNT_SETTINGS)[number] | string): void {
  send("settings", section);
}

/** A registry feature was used (counted once a day per feature). */
export function countFeature(id: (typeof COUNT_FEATURES)[number] | string): void {
  send("used", id);
}

/** The Preview pane opened a file or a local site; only its kind is counted, never the name. */
export function countPreview(fileNameOrLocalUrl: string): void {
  send("preview", previewKindOf(fileNameOrLocalUrl));
  send("pane", "preview");
}

/** A side pane tab was chosen. */
export function countPaneTab(tab: (typeof PANE_TABS)[number]): void {
  send("pane", tab);
}

/**
 * The side pane's mode as Conversation keeps it (RightPanelMode): "settings" is the Coworker tab.
 * "none" (closed) counts nothing.
 */
export function countPaneMode(mode: string): void {
  const tab = mode === "settings" ? "coworker" : mode;
  if (tab !== "none") send("pane", tab);
}

/** The risk word for a command table risk level (0 look, 1 reversible, 2 hard to undo, 3 critical). */
export function voiceRiskOf(level: number): (typeof VOICE_RISKS)[number] | null {
  return (["look", "reversible", "hard-undo", "critical"] as const)[level] ?? null;
}

/** A voice app-command: its id from the command table, its risk level and what happened. */
export function countVoiceCommand(
  commandId: string,
  risk: (typeof VOICE_RISKS)[number],
  outcome: (typeof VOICE_OUTCOMES)[number],
): void {
  send("voice", commandId, risk, outcome);
}

/** An approval answered in the window (the main process counts button, voice and phone itself). */
export function countApproval(
  way: (typeof APPROVAL_WAYS)[number],
  result: (typeof APPROVAL_RESULTS)[number],
): void {
  send("approval", way, result);
}

/** A Hands-on Live session ended: how long it lasted and how it ended. */
export function countLiveEnded(durationMs: number, how: (typeof LIVE_ENDS)[number]): void {
  send("live-time", timeBand(durationMs));
  send("live-end", how);
}

/** A Moment was shown, closed or clicked; the moment id from the owner's file only. */
export function countMoment(momentId: string, action: (typeof MOMENT_ACTIONS)[number]): void {
  send("moment", momentId, action);
}

/** Part F1: a next-step offer shown, taken or put off (kind word only). */
export function countOffer(
  kind: (typeof OFFER_KINDS)[number],
  answer: (typeof OFFER_ANSWERS)[number],
): void {
  send("offer", kind, answer);
}

/** Part F1: the "Suggest next steps" switch. */
export function countOffersSetting(on: boolean): void {
  send("offers-setting", on ? "on" : "off");
}

/** "Show all steps" was used. */
export function countShowAllSteps(): void {
  send("steps", "show-all");
}

/** Pro waiting list opened, a plan-limit screen seen, or a support / sponsor link. */
export function countMoney(signal: (typeof MONEY_SIGNALS)[number]): void {
  send("money", signal);
}

let timed: { screen: (typeof TIMED_SCREENS)[number]; since: number } | null = null;

/**
 * Time on Home, a chat or the Board: call with the screen now shown (or null for any other).
 * The visit that ends is counted in a time band. Also counts the view itself.
 */
export function countScreenTime(
  screen: (typeof TIMED_SCREENS)[number] | null,
  now = Date.now(),
): void {
  if (timed && timed.screen !== screen) {
    send("time", timed.screen, timeBand(now - timed.since));
    timed = null;
  }
  if (screen && !timed) timed = { screen, since: now };
}

/** The view a timed screen stands for ("coworker" is the chat). */
export function timedScreenOf(view: string): (typeof TIMED_SCREENS)[number] | null {
  if (view === "home") return "home";
  if (view === "coworker") return "chat";
  if (view === "board") return "board";
  return null;
}

/** The screen changed: counts the view and the time spent on the screen before it. */
export function countViewChange(view: string): void {
  countView(view);
  countScreenTime(timedScreenOf(view));
}
