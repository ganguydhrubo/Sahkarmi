/**
 * Chromium features switched off before the app is ready.
 *
 * AccessibilityBlockFlowIterator: when an assistive client (a screen reader, voice typing, UI
 * Automation tools) reads the page while text changes inside a `content-visibility: auto` box,
 * blink::AXBlockFlowData::ComputeNeighborOnLine fails a CHECK and the window page crashes
 * (exit 0x80000003). Every chat message uses content-visibility, and replies stream text into
 * it, so this hit the owner seven times on 15–16 Dec 2026 (Electron 43.4.0, symbolised from the
 * crash dumps). Without the feature Chromium uses its older line navigation: screen readers keep
 * working and the window no longer crashes.
 */
export const DISABLED_CHROMIUM_FEATURES = ["AccessibilityBlockFlowIterator"];

export function applyChromiumSwitches(app: {
  commandLine: {
    appendSwitch: (name: string, value?: string) => void;
    getSwitchValue: (name: string) => string;
  };
}): void {
  const existing = app.commandLine
    .getSwitchValue("disable-features")
    .split(",")
    .map((feature) => feature.trim())
    .filter(Boolean);
  const features = [...new Set([...existing, ...DISABLED_CHROMIUM_FEATURES])];
  app.commandLine.appendSwitch("disable-features", features.join(","));
}
