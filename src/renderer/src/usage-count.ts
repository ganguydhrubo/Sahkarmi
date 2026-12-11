import { createSignal } from "solid-js";
import { outcomeModels } from "./components/AiOutcomeChoice";

export type UsageCountChoice = "ask" | "on" | "off";

/** "Send anonymous usage data" (Settings > About): on unless the person said no. */
const [choice, setChoice] = createSignal<UsageCountChoice | null>(null);
let requested = false;

export function usageCountChoice(): UsageCountChoice | null {
  if (!requested) {
    requested = true;
    void (window.sahkarmi.usageCount?.get() ?? Promise.resolve(null))
      .then((value) => setChoice(value))
      .catch(() => undefined);
  }
  return choice();
}

/** The one switch: it turns the daily count, app health and usage events on or off together. */
export async function chooseUsageCount(enabled: boolean): Promise<void> {
  setChoice(await window.sahkarmi.usageCount.set(enabled));
  setSignals(enabled ? "on" : "off");
}

/** App health: part of the same switch; off only after an earlier no. */
const [signals, setSignals] = createSignal<UsageCountChoice | null>(null);
let signalsRequested = false;

export function usageSignalsChoice(): UsageCountChoice | null {
  if (!signalsRequested) {
    signalsRequested = true;
    void (window.sahkarmi.usageSignals?.get() ?? Promise.resolve(null))
      .then((value) => setSignals(value))
      .catch(() => undefined);
  }
  return signals();
}

export async function chooseUsageSignals(enabled: boolean): Promise<void> {
  const api = window.sahkarmi.usageSignals;
  if (!api) throw new Error("Not available in this copy.");
  setSignals(await api.set(enabled));
}

/** Tells the main process a screen was opened or which language is in use; never anything else. */
export function noteSignal(kind: "screen" | "language", value: string): void {
  if (signals() !== "on") return;
  void window.sahkarmi.usageSignals?.note(kind, value)?.catch(() => undefined);
}

type PageEvent =
  | { name: "setup_step"; fields: { step: string; state: string } }
  | { name: "provider_connected"; fields: { provider: string; plan: string } }
  | { name: "feature_used"; fields: { feature: string; action: string } }
  | { name: "first_task_shown"; fields: Record<string, never> }
  | { name: "link_clicked"; fields: { which: string } }
  | { name: "share_clicked"; fields: { place: string } }
  | { name: "notification"; fields: { kind: string; state: string } };

/**
 * Tells the main process about one event the window saw. Only words from fixed lists get
 * through (backend/usage-events.ts); the main process drops everything while usage data is off.
 */
export function noteUsageEvent(event: PageEvent): void {
  try {
    void window.sahkarmi.usageSignals?.note("event", event)?.catch(() => undefined);
  } catch {
    // Usage data never gets in the way of the app.
  }
}

/** A link inside the app was clicked (support, star, help…): the fixed word only. */
export function noteLink(which: string): void {
  noteUsageEvent({ name: "link_clicked", fields: { which } });
}

/** The window's own preferences for the daily picture: the usual Quick/Careful/Free, the brief. */
export function noteUsagePrefs(prefs: { mode?: string | null; brief?: boolean }): void {
  try {
    void window.sahkarmi.usageSignals
      ?.note("prefs", { ...(prefs.mode ? { mode: prefs.mode } : {}), brief: prefs.brief === true })
      ?.catch(() => undefined);
  } catch {
    // Usage data never gets in the way of the app.
  }
}

/** The Quick / Careful / Free choice a model stands for, or null when it is none of them. */
export function modeOfModel(
  model: string | null | undefined,
  agentStatus: { providers?: Array<{ id: string; state: string }> } | null | undefined,
  modelOptions: Array<{ id: string }>,
): "quick" | "careful" | "free" | null {
  if (!model) return null;
  const available = (agentStatus?.providers ?? [])
    .filter((provider) => provider.state === "available")
    .map((provider) => provider.id);
  const models = outcomeModels(available as never[], modelOptions as never[]);
  if (models.free === model) return "free";
  if (models.quick === model) return "quick";
  if (models.careful === model) return "careful";
  return null;
}
