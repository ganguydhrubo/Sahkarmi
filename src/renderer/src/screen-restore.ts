/**
 * The screen the owner is on, kept for this window only (sessionStorage). When the window page
 * crashes, the main process loads it again; it comes back to this screen instead of Home.
 * A new start of the app has an empty sessionStorage and opens as usual.
 */
const SCREEN_KEY = "sahkarmi.open-screen";
let recoveryScreenCleared = false;

export interface OpenScreen {
  view?: string;
  botId?: string;
  /** Each coworker's right panel (browser, files, settings, none). */
  panels?: Record<string, string>;
}

export function readOpenScreen(): OpenScreen | null {
  try {
    // A crashed view may immediately crash again. A recovery reload opens Home once.
    if (
      !recoveryScreenCleared &&
      new URLSearchParams(window.location.search).has("crash-recovery")
    ) {
      recoveryScreenCleared = true;
      sessionStorage.removeItem(SCREEN_KEY);
      return null;
    }
    const raw = sessionStorage.getItem(SCREEN_KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? (value as OpenScreen) : null;
  } catch {
    return null;
  }
}

export function saveOpenScreen(patch: OpenScreen): void {
  try {
    sessionStorage.setItem(SCREEN_KEY, JSON.stringify({ ...readOpenScreen(), ...patch }));
  } catch {
    // Storage is optional; a crash then lands on the first screen as before.
  }
}
