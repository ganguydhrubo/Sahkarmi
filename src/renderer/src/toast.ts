import { createSignal } from "solid-js";
import { withTransition } from "./view-transition";

/** One short line at the foot of the window, with at most one Undo (P1-9). */
export interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "error";
  undo?: () => void;
}

const [toast, setToast] = createSignal<ToastMessage | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;

export { toast };

/** Shows a toast in the one slot; a newer toast replaces an older one. Returns its id. */
export function showToast(
  message: { text: string; tone?: "info" | "error"; undo?: () => void },
  durationMs = 6_000,
): number {
  if (timer) clearTimeout(timer);
  const item: ToastMessage = { id: nextId++, tone: message.tone ?? "info", ...message };
  withTransition("toast", () => setToast(item));
  timer = setTimeout(() => dismissToast(item.id), durationMs);
  return item.id;
}

/** Hides the toast (only that one when an id is given). */
export function dismissToast(id?: number): void {
  if (id !== undefined && toast()?.id !== id) return;
  if (timer) clearTimeout(timer);
  timer = undefined;
  setToast(null);
}

/**
 * Shows a change on screen at once, then saves it. If saving fails, the change is put back and
 * the toast says so. Nothing waits on the main process before the screen changes.
 */
export async function optimistic<T>(options: {
  apply: () => void;
  revert: () => void;
  request: () => Promise<T>;
  failedText: string;
}): Promise<T | undefined> {
  options.apply();
  try {
    return await options.request();
  } catch {
    options.revert();
    showToast({ text: options.failedText, tone: "error" });
    return undefined;
  }
}
