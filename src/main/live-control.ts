import { randomUUID } from "node:crypto";
import { type BrowserWindow, globalShortcut } from "electron";
import { IPC_CHANNELS } from "../shared/ipc";
import { createHandsOnPanel } from "./handson-panel-window";
import { HandsOnShortcut } from "./handson-shortcut";
import { type LiveCommand, type LiveCommandType, LiveHub, type LiveHubReport } from "./live-hub";
import { handleTrusted } from "./trusted-ipc";

/**
 * Hands-on from any app: the Live hub (one owner of Live's state), the small panel on top of
 * other apps, the shortcut that opens Hands-on and the stop key that works while another app is
 * in front. The Live session itself stays in the main window; everything here shows it and
 * passes commands to it once.
 */
const COMMANDS: ReadonlySet<LiveCommandType> = new Set([
  "start",
  "stop",
  "end",
  "mute",
  "unmute",
  "open-chat",
]);

export interface LiveControl {
  /** How the Live session now starting was opened (the shortcut in the last 30 s, or the chat). */
  openedVia(): "shortcut" | "chat";
  /** The main window closed, reloaded or crashed: Live is over. */
  mainWindowGone(): void;
  /** The main window came to the front or left it: the panel hides or shows. */
  mainWindowFocusChanged(): void;
  dispose(): void;
}

export async function setupLiveControl(options: {
  userDataPath: string;
  appUrl: string;
  mainWindow: () => BrowserWindow | null;
  log: (level: "info" | "warn", message: string, detail?: unknown) => void;
}): Promise<LiveControl> {
  let panel: BrowserWindow | null = null;
  let shortcutStartAt = 0;
  const windows = () =>
    [options.mainWindow(), panel].filter(
      (window): window is BrowserWindow => window !== null && !window.isDestroyed(),
    );

  const updatePanel = () => {
    const live = hub.state.phase !== "off";
    if (!live) {
      if (panel && !panel.isDestroyed()) panel.close();
      panel = null;
      return;
    }
    const main = options.mainWindow();
    const mainInFront =
      main !== null &&
      !main.isDestroyed() &&
      main.isVisible() &&
      !main.isMinimized() &&
      main.isFocused();
    if (mainInFront) {
      if (panel && !panel.isDestroyed() && panel.isVisible()) panel.hide();
      return;
    }
    if (!panel || panel.isDestroyed()) {
      panel = createHandsOnPanel(options.appUrl);
      panel.on("closed", () => {
        panel = null;
      });
    } else if (!panel.isVisible()) {
      panel.showInactive();
    }
  };

  const hub = new LiveHub({
    onChange: (state) => {
      for (const window of windows()) window.webContents.send(IPC_CHANNELS.liveHubState, state);
      shortcut.setLive(state.phase !== "off");
      updatePanel();
    },
    onCommand: (command) => {
      const main = options.mainWindow();
      if (!main || main.isDestroyed()) return;
      if (command.type === "open-chat" || (command.type === "start" && main.isMinimized())) {
        if (main.isMinimized()) main.restore();
        main.show();
        if (command.type === "open-chat") main.focus();
      }
      main.webContents.send(IPC_CHANNELS.liveCommandRun, command);
    },
  });

  const shortcut = new HandsOnShortcut({
    userDataPath: options.userDataPath,
    globalShortcut,
    onOpen: () => {
      if (hub.state.phase === "off") {
        shortcutStartAt = Date.now();
        hub.command({ id: randomUUID(), type: "start" });
      } else {
        updatePanel();
        panel?.showInactive();
      }
    },
    onStop: () => {
      hub.command({ id: randomUUID(), type: "stop" });
    },
  });
  const loaded = await shortcut.load();
  if (loaded.problem) options.log("warn", "Hands-on shortcut not registered", loaded.problem);

  handleTrusted(IPC_CHANNELS.liveHubReport, (sessionId: unknown, change: unknown) => {
    if (typeof sessionId !== "string" || !change || typeof change !== "object") return false;
    return hub.report(sessionId, change as LiveHubReport);
  });
  handleTrusted(IPC_CHANNELS.liveHubGet, () => hub.state);
  handleTrusted(IPC_CHANNELS.liveHubCommand, (input: unknown) => {
    if (!input || typeof input !== "object") return false;
    const command = input as Partial<LiveCommand>;
    if (typeof command.id !== "string" || !COMMANDS.has(command.type as LiveCommandType)) {
      return false;
    }
    return hub.command({
      id: command.id,
      type: command.type as LiveCommandType,
      ...(typeof command.botId === "string" && command.botId ? { botId: command.botId } : {}),
    });
  });
  handleTrusted(IPC_CHANNELS.handsOnShortcutGet, () => shortcut.state());
  handleTrusted(IPC_CHANNELS.handsOnShortcutSet, (input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid shortcut.");
    const change = input as { accelerator?: unknown; enabled?: unknown };
    return shortcut.set({
      ...(typeof change.accelerator === "string" ? { accelerator: change.accelerator } : {}),
      ...(typeof change.enabled === "boolean" ? { enabled: change.enabled } : {}),
    });
  });

  return {
    openedVia: () => (Date.now() - shortcutStartAt < 30_000 ? "shortcut" : "chat"),
    mainWindowGone: () => hub.reset(),
    mainWindowFocusChanged: () => updatePanel(),
    dispose: () => {
      shortcut.dispose();
      if (panel && !panel.isDestroyed()) panel.destroy();
      panel = null;
    },
  };
}
