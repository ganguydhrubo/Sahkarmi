import { APP_SCHEME } from "./startup/app-schemes";

export const RELOAD_AFTER_CRASH_URL = `${APP_SCHEME}://app/index.html?crash-recovery=1`;
export const RESTART_AFTER_CRASH_URL = `${APP_SCHEME}://app/restart-after-crash`;

const english = {
  title: "Sahkarmi's window stopped working.",
  detail: "Your coworkers can keep working. You can reopen the window or restart Sahkarmi.",
  reload: "Reload",
  restart: "Restart Sahkarmi",
};

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ??
      character,
  );
}

/** This page uses no renderer bundle, script, network request, or saved user content. */
export function recoveryPageUrl(language = "en", words = english): string {
  const html = `<!doctype html><html lang="${escapeHtml(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${escapeHtml(words.title)}</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf7f0;color:#1e2a5a;font:14px "Inter Variable","Mukta","Hind Siliguri","Segoe UI",system-ui,sans-serif}
main{max-width:30rem;padding:32px}h1{font-size:20px;line-height:1.25}p{line-height:1.5}
a{display:inline-block;margin:8px 8px 0 0;padding:12px 16px;border-radius:8px;background:#1e2a5a;color:white;text-decoration:none;font-size:14px}
a+a{background:#f7f1e6;color:#1e2a5a;border:1px solid #1e2a5a}
a:focus-visible{outline:3px solid #e8772e;outline-offset:3px}
</style></head><body><main><h1>${escapeHtml(words.title)}</h1><p>${escapeHtml(words.detail)}</p>
<a href="${RELOAD_AFTER_CRASH_URL}">${escapeHtml(words.reload)}</a><a href="${RESTART_AFTER_CRASH_URL}">${escapeHtml(words.restart)}</a>
</main></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

export const RECOVERY_PAGE_URL = recoveryPageUrl();

export function safeRendererUrl(url: string): string {
  const safe = new URL(url);
  safe.searchParams.set("crash-recovery", "1");
  return safe.toString();
}

export function recoveryAction(
  currentUrl: string,
  destination: string,
  pageUrl: string,
): "reload" | "restart" | null {
  if (currentUrl !== pageUrl) return null;
  if (destination === RELOAD_AFTER_CRASH_URL) return "reload";
  if (destination === RESTART_AFTER_CRASH_URL) return "restart";
  return null;
}

export interface RecoveryWindow {
  isDestroyed(): boolean;
  loadURL(url: string): Promise<void>;
}

/** Limits automatic retries and ends a failed retry at the recovery page. */
export class WindowCrashRecovery {
  readonly #window: RecoveryWindow;
  readonly #rendererUrl: string;
  readonly #pageUrl: () => string;
  #shownPageUrl: string | null = null;
  readonly #now: () => number;
  readonly #reloads: number[] = [];

  constructor(
    window: RecoveryWindow,
    rendererUrl: string,
    now: () => number = Date.now,
    pageUrl: () => string = () => RECOVERY_PAGE_URL,
  ) {
    this.#window = window;
    this.#rendererUrl = rendererUrl;
    this.#now = now;
    this.#pageUrl = pageUrl;
  }

  get shownPageUrl(): string | null {
    return this.#shownPageUrl;
  }

  stopped(): boolean {
    if (this.#window.isDestroyed()) return false;
    const now = this.#now();
    while (this.#reloads.length && now - (this.#reloads[0] ?? 0) > 5 * 60_000)
      this.#reloads.shift();
    if (this.#reloads.length >= 3) {
      void this.showRecovery();
      return false;
    }
    this.#reloads.push(now);
    // The first reload preserves the open screen. A second crash skips that screen.
    const url = this.#reloads.length === 1 ? this.#rendererUrl : safeRendererUrl(this.#rendererUrl);
    void this.#window.loadURL(url).catch(() => this.showRecovery());
    return true;
  }

  retry(): void {
    this.#reloads.length = 0;
    if (!this.#window.isDestroyed()) {
      void this.#window
        .loadURL(safeRendererUrl(this.#rendererUrl))
        .catch(() => this.showRecovery());
    }
  }

  showRecovery(): Promise<void> {
    if (this.#window.isDestroyed()) return Promise.resolve();
    this.#shownPageUrl = this.#pageUrl();
    return this.#window.loadURL(this.#shownPageUrl).catch(() => undefined);
  }
}
