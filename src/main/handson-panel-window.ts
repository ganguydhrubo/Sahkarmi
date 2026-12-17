import { join } from "node:path";
import { BrowserWindow, nativeTheme, screen } from "electron";

/**
 * The small Hands-on panel that stays on top of other apps while Live runs: the coworker's
 * name, the microphone, what it heard, what it is doing, Stop and "Open chat". It is only a view
 * of the Live session in the main window (state from the Live hub), never a second session.
 * Made on first use, closed when Live ends, so people who never use it pay no memory. It is
 * left out of screen captures, so it never appears in the pictures sent to the AI.
 */
const WIDTH = 340;
const HEIGHT = 132;

export function createHandsOnPanel(url: string): BrowserWindow {
  const area = screen.getPrimaryDisplay().workArea;
  const panel = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    x: area.x + area.width - WIDTH - 24,
    y: area.y + area.height - HEIGHT - 24,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    title: "Sahkarmi Hands-on",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0F1220" : "#FBF7F0",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  // Above ordinary windows (also full-screen ones on a Mac), never in screen captures.
  panel.setAlwaysOnTop(true, "floating");
  panel.setContentProtection(true);
  if (process.platform === "darwin") panel.setVisibleOnAllWorkspaces(true);
  panel.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  panel.webContents.on("will-navigate", (event) => event.preventDefault());
  panel.once("ready-to-show", () => panel.showInactive());
  void panel.loadURL(`${url}#handson-panel`);
  return panel;
}
