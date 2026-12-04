import { createSignal } from "solid-js";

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
  | { name: "feature_used"; fields: { feature: string; action: string } };

/**
 * Tells the main process about one of three events. Only words from fixed lists get through
 * (backend/usage-events.ts); the main process drops everything while usage data is off.
 */
export function noteUsageEvent(event: PageEvent): void {
  try {
    void window.sahkarmi.usageSignals?.note("event", event)?.catch(() => undefined);
  } catch {
    // Usage data never gets in the way of the app.
  }
}
