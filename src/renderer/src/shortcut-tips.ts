import { createSignal } from "solid-js";
import { t } from "./i18n";
import { showToast } from "./toast";

/**
 * P2-6 shortcut coaching: when the owner does the same thing with the mouse twice in one
 * session, a tip names its key once (never a dialog). Counts live for the session only;
 * Settings › General can switch tips off.
 */
export const SHORTCUT_KEYS = {
  search: "Ctrl+K",
  settings: "Ctrl+,",
  "new-coworker": "Ctrl+N",
} as const;
export type CoachedAction = keyof typeof SHORTCUT_KEYS;

const TIPS_KEY = "sahkarmi:shortcut-tips";
const COUNT_KEY = "sahkarmi:mouse-uses";

function readTips(): boolean {
  try {
    return window.localStorage.getItem(TIPS_KEY) !== "off";
  } catch {
    return true;
  }
}

const [shortcutTips, setShortcutTipsSignal] = createSignal(readTips());

export { shortcutTips };

export function setShortcutTips(on: boolean): void {
  setShortcutTipsSignal(on);
  try {
    window.localStorage.setItem(TIPS_KEY, on ? "on" : "off");
  } catch {
    // The switch still holds for this session.
  }
}

function readCounts(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(COUNT_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Without session storage the counts still last until the page reloads. */
let fallbackCounts: Record<string, number> = {};

/**
 * Notes one mouse use of an action; the second one in a session shows its key once. Call it
 * only for a real pointer click (event.detail > 0), not for a keyboard press of the button.
 */
export function noteMouseUse(action: CoachedAction): void {
  let counts = readCounts();
  if (Object.keys(counts).length === 0) counts = fallbackCounts;
  const next = (counts[action] ?? 0) + 1;
  counts = { ...counts, [action]: next };
  fallbackCounts = counts;
  try {
    window.sessionStorage.setItem(COUNT_KEY, JSON.stringify(counts));
  } catch {
    // Kept in fallbackCounts.
  }
  if (next === 2 && shortcutTips()) {
    showToast({ text: t("shortcutTip", { keys: SHORTCUT_KEYS[action] }) });
  }
}
