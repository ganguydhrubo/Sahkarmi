import { BrowserWindow, screen } from "electron";

/**
 * The ring that shows where Open Dive is about to click (B1 point 6). A tiny window of its own:
 * clicks pass through it, it never takes the focus, and it is left out of screen captures, so the
 * AI never sees it. It is gone before the click itself, so nothing lies under the pointer.
 */
const SIZE = 56;
const SHOWN_MS = 220;
const PAGE = `data:text/html,${encodeURIComponent(
  `<style>html,body{margin:0;background:transparent;overflow:hidden}
i{position:absolute;inset:6px;border:3px solid #E8772E;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.85);animation:p .22s ease-out}
@keyframes p{from{transform:scale(1.35);opacity:.2}}
@media (prefers-reduced-motion:reduce){i{animation:none}}</style><i></i>`,
)}`;

export class ClickPointer {
  #window: BrowserWindow | null = null;

  /** Shows the ring at this screen point (the host's pixels) for a moment, then hides it. */
  async show(x: number, y: number): Promise<void> {
    const window = this.#window && !this.#window.isDestroyed() ? this.#window : await this.#open();
    const point = process.platform === "win32" ? screen.screenToDipPoint({ x, y }) : { x, y };
    window.setBounds({
      x: Math.round(point.x - SIZE / 2),
      y: Math.round(point.y - SIZE / 2),
      width: SIZE,
      height: SIZE,
    });
    window.showInactive();
    await new Promise((resolve) => setTimeout(resolve, SHOWN_MS));
    if (!window.isDestroyed()) window.hide();
  }

  /** The call ended: the window goes, so people who never use it pay nothing. */
  close(): void {
    if (this.#window && !this.#window.isDestroyed()) this.#window.destroy();
    this.#window = null;
  }

  async #open(): Promise<BrowserWindow> {
    const window = new BrowserWindow({
      width: SIZE,
      height: SIZE,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    window.setIgnoreMouseEvents(true);
    window.setAlwaysOnTop(true, "screen-saver");
    window.setContentProtection(true);
    this.#window = window;
    await window.loadURL(PAGE);
    return window;
  }
}
