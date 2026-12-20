/**
 * Point 19b (owner, 20 Dec): the free AI does not start with the app. When the person puts the
 * cursor in a message box or types in one (Home, a chat, Team project), it starts now, so it is
 * warm by the time they send. The main process starts it once; this asks at most every 30 s.
 */
const MESSAGE_BOX = "#home-ask-box, .composer-editor-root, .orch-composer textarea";
let askedAt = 0;

function warm(event: Event): void {
  const target = event.target as Element | null;
  if (!target?.closest?.(MESSAGE_BOX)) return;
  const now = Date.now();
  if (now - askedAt < 30_000) return;
  askedAt = now;
  void window.sahkarmi?.agent?.warmFreeAi?.().catch(() => undefined);
}

export function watchMessageBoxes(root: Document = document): () => void {
  root.addEventListener("focusin", warm);
  root.addEventListener("keydown", warm);
  return () => {
    root.removeEventListener("focusin", warm);
    root.removeEventListener("keydown", warm);
  };
}

/** Tests start again from a clean slate. */
export function resetWarmFreeAi(): void {
  askedAt = 0;
}
