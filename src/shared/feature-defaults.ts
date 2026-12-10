/**
 * Built-in features the backend ships switched off (feature-registry.ts, defaultEnabled false).
 * The window uses this list until the real feature list arrives, so a slow or failed answer
 * shows the same app. feature-defaults.test.ts keeps it equal to the registry.
 */
export const FEATURES_OFF_BY_DEFAULT: readonly string[] = [
  "cross-model-review",
  "background-tray",
  "browser-action-memory",
  "engine-open-model",
  "live-dictation",
  "model-suggestions",
  "intelligence-adaptive",
  "fair-turns",
  "page-budget",
  "leftover-cleanup",
  "mcp-connector-gallery",
];
