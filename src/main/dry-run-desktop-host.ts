import type { DesktopHostLike } from "../backend/desktop/desktop-host";

/**
 * Development tests only (SAHKARMI_DESKTOP_DRYRUN=1, never in the installed app): a desktop host
 * that moves nothing. It answers as if a Notepad window were in front and records every request,
 * so the whole Live path (speech, intent, checks, desktop call) can be timed on a real computer
 * without touching its mouse or keyboard.
 */
export class DryRunDesktopHost implements DesktopHostLike {
  readonly requests: { at: number; body: Record<string, unknown> }[] = [];

  async request(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    this.requests.push({ at: Date.now(), body });
    const window = {
      handle: "0x1",
      title: "note.txt - Notepad",
      process: "notepad",
      pid: 1,
      x: 100,
      y: 100,
      width: 800,
      height: 600,
    };
    switch (body.op) {
      case "ping":
        return { ok: true };
      case "list_windows":
        return { ok: true, windows: [window], foreground: window.handle };
      case "read_ui":
        return {
          ok: true,
          window,
          nodes: [
            {
              depth: 0,
              type: "Window",
              name: window.title,
              x: 100,
              y: 100,
              width: 800,
              height: 600,
            },
            { depth: 1, type: "MenuItem", name: "File", x: 110, y: 130, width: 40, height: 20 },
            { depth: 1, type: "MenuItem", name: "Edit", x: 150, y: 130, width: 40, height: 20 },
            {
              depth: 1,
              type: "Document",
              name: "Text Editor",
              value: "",
              x: 110,
              y: 160,
              width: 780,
              height: 520,
            },
          ],
        };
      case "find_element":
        return {
          ok: true,
          element: { type: "MenuItem", name: body.name, x: 110, y: 130, width: 40, height: 20 },
          window,
        };
      case "cursor":
        return { ok: true, x: 0, y: 0 };
      case "guard_point":
        return { ok: true, window };
      case "screenshot":
        return { ok: true, width: 1, height: 1, left: 0, top: 0, data: "" };
      default:
        return { ok: true, window };
    }
  }

  async dispose(): Promise<void> {}
}
