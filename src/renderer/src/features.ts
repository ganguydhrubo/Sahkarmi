import { createSignal } from "solid-js";
import { FEATURES_OFF_BY_DEFAULT } from "../../shared/feature-defaults";
import type { FeatureState } from "../../shared/ipc";

const [features, setFeatures] = createSignal<FeatureState[]>([]);

export { features };

/** Remembered copy of the simple-home switch, read before the main process has answered. */
const SIMPLE_HOME_KEY = "sahkarmi:simple-home";

/** Loaded once at start-up and after every change in Settings → Features. */
export async function loadFeatures(): Promise<void> {
  try {
    applyFeatures(await window.sahkarmi.features.list());
  } catch {
    // Older preload or a failed read: keep defaults (everything built-in on).
  }
}

export function applyFeatures(next: FeatureState[]): void {
  setFeatures(next);
  const simple = next.find((feature) => feature.id === "simple-home");
  if (!simple) return;
  try {
    window.localStorage.setItem(SIMPLE_HOME_KEY, simple.enabled ? "1" : "0");
  } catch {
    // Storage unavailable: the next start guesses from the default.
  }
}

/**
 * Whether the app should open on Home right away, before the feature list arrives. Uses the
 * value remembered from the last run; a first run follows the built-in default (on).
 */
export function simpleHomeAtStart(): boolean {
  try {
    return window.localStorage.getItem(SIMPLE_HOME_KEY) !== "0";
  } catch {
    return true;
  }
}

/**
 * Built-in features are on unless the owner switched them off. The exceptions are the ones the
 * backend ships off (shared/feature-defaults.ts, tested against feature-registry.ts), so an
 * unanswered window shows the same app.
 */
export function featureOn(id: string): boolean {
  const feature = features().find((candidate) => candidate.id === id);
  return feature ? feature.enabled : !FEATURES_OFF_BY_DEFAULT.includes(id);
}
