import { randomUUID } from "node:crypto";
import { type BrowserWindow, globalShortcut, type WebContents } from "electron";
import { IPC_CHANNELS, type LiveAppCall, type LiveContext } from "../shared/ipc";
import { createHandsOnPanel, fitPanel } from "./handson-panel-window";
import { HandsOnShortcut } from "./handson-shortcut";
import { type LiveCommand, type LiveCommandType, LiveHub, type LiveHubReport } from "./live-hub";
import { handleTrusted } from "./trusted-ipc";
import type { ShownApproval } from "./voice-approval";

/**
 * Open Dive from any app (B0): the Live hub (one owner of Live's state), the pop-up window the
 * one session runs in, the shortcut that opens it and the stop key that works while another app
 * is in front. The main window sends the pop-up what it must know (LiveContext) and runs the
 * app's own commands for it; both pass through here.
 */
const APP_CALL_MS = 8_000;
const COMMANDS: ReadonlySet<LiveCommandType> = new Set([
  "start",
  "stop",
  "end",
  "mute",
  "unmute",
  "open-chat",
  "learn",
]);

export interface LiveControl {
  /** How the Live session now starting was opened (the shortcut in the last 30 s, or the chat). */
  openedVia(): "shortcut" | "chat";
  /** Opens the pop-up and starts listening, with no coworker chosen (tray, shortcut). */
  open(): void;
  /** The main window closed for good: nothing is left to drive, so the pop-up closes too. */
  mainWindowGone(): void;
  /** Sends to the pop-up, when it is open. */
  send(channel: string, payload: unknown): void;
  /** Whether this is the pop-up's page (it may use the microphone). */
  isPopup(contents: WebContents | null): boolean;
  /** The request the pop-up shows now, for a spoken answer. */
  shownApproval(): ShownApproval | null;
  /** One of the app's own commands, run in the main window (as the pop-up asks for it). */
  app(call: LiveAppCall): Promise<unknown>;
  /** The coworker for work on this PC when none is chosen. */
  currentBotId(): string | null;
  dispose(): void;
}

export async function setupLiveControl(options: {
  userDataPath: string;
  appUrl: string;
  mainWindow: () => BrowserWindow | null;
  /** The pop-up is gone (closed or crashed): end what its session held. */
  onPopupGone: (botId: string | null) => void;
  log: (level: "info" | "warn", message: string, detail?: unknown) => void;
}): Promise<LiveControl> {
  let panel: BrowserWindow | null = null;
  let shortcutStartAt = 0;
  const windows = () =>
    [options.mainWindow(), panel].filter(
      (window): window is BrowserWindow => window !== null && !window.isDestroyed(),
    );

  let context: LiveContext | null = null;
  let shown: ShownApproval | null = null;
  const appCalls = new Map<string, (result: unknown) => void>();
  const sendMain = (channel: string, ...args: unknown[]) => {
    const main = options.mainWindow();
    if (!main || main.isDestroyed()) return false;
    main.webContents.send(channel, ...args);
    return true;
  };
  const sendPanel = (channel: string, payload: unknown) => {
    if (panel && !panel.isDestroyed()) panel.webContents.send(channel, payload);
  };
  const showMain = (focus: boolean) => {
    const main = options.mainWindow();
    if (!main || main.isDestroyed()) return;
    if (main.isMinimized()) main.restore();
    if (focus) {
      main.show();
      main.focus();
    } else if (!main.isVisible()) main.showInactive();
  };
  const panelGone = () => {
    if (!panel) return;
    panel = null;
    context = null;
    shown = null;
    const botId = hub.state.botId;
    hub.reset();
    options.onPopupGone(botId);
  };
  /** One pop-up, never two: opening it again only brings it forward. */
  const openPanel = () => {
    if (panel && !panel.isDestroyed()) {
      panel.showInactive();
      return;
    }
    const opened = createHandsOnPanel(options.appUrl);
    panel = opened;
    opened.on("closed", () => {
      if (panel === opened) panelGone();
    });
    opened.webContents.on("render-process-gone", (_event, details) => {
      options.log("warn", "Open Dive window stopped", details.reason);
      if (!opened.isDestroyed()) opened.destroy();
    });
  };

  const hub = new LiveHub({
    onChange: (state) => {
      for (const window of windows()) window.webContents.send(IPC_CHANNELS.liveHubState, state);
      shortcut.setLive(state.phase !== "off");
    },
    onCommand: (command) => {
      if (command.type === "start") {
        // The main window need not show: it only says who and what the pop-up works with.
        openPanel();
        sendMain(IPC_CHANNELS.liveCommandRun, command);
      } else if (command.type === "open-chat" || command.type === "learn") {
        showMain(true);
        sendMain(IPC_CHANNELS.liveCommandRun, command);
      } else sendPanel(IPC_CHANNELS.liveCommandRun, command);
    },
  });

  const shortcut = new HandsOnShortcut({
    userDataPath: options.userDataPath,
    globalShortcut,
    onOpen: () => {
      if (hub.state.phase === "off") {
        shortcutStartAt = Date.now();
        hub.command({ id: randomUUID(), type: "start" });
      } else openPanel();
    },
    onStop: () => {
      hub.command({ id: randomUUID(), type: "stop" });
    },
  });
  const loaded = await shortcut.load();
  if (loaded.problem) options.log("warn", "Call shortcut not registered", loaded.problem);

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
  handleTrusted(IPC_CHANNELS.liveContextSet, (input: unknown) => {
    // Late news for a pop-up that closed is dropped.
    if (!input || typeof input !== "object" || !panel) return;
    context = input as LiveContext;
    sendPanel(IPC_CHANNELS.liveContextEvent, context);
  });
  handleTrusted(IPC_CHANNELS.liveContextGet, () => context);
  const appCall = (call: LiveAppCall) => {
    const id = randomUUID();
    return new Promise<unknown>((resolve) => {
      const timer = setTimeout(() => {
        appCalls.delete(id);
        resolve(null);
      }, APP_CALL_MS);
      appCalls.set(id, (result) => {
        clearTimeout(timer);
        appCalls.delete(id);
        resolve(result);
      });
      if (!sendMain(IPC_CHANNELS.liveAppCallRun, id, call)) appCalls.get(id)?.(null);
    });
  };
  handleTrusted(IPC_CHANNELS.liveAppCall, (call: LiveAppCall) => appCall(call));
  handleTrusted(IPC_CHANNELS.liveAppCallAnswer, (id: unknown, result: unknown, show: unknown) => {
    // A place that opened is no use behind a minimised window.
    if (show === true) showMain(false);
    appCalls.get(String(id))?.(result);
  });
  handleTrusted(IPC_CHANNELS.liveApprovalShown, (id: unknown) => {
    if (typeof id !== "string" || !id) shown = null;
    else if (shown?.id !== id) shown = { id, at: Date.now() };
  });
  handleTrusted(IPC_CHANNELS.livePopupFit, (height: unknown) => {
    if (typeof height === "number" && panel && !panel.isDestroyed()) fitPanel(panel, height);
  });
  handleTrusted(IPC_CHANNELS.livePopupClose, () => {
    if (panel && !panel.isDestroyed()) panel.close();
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
    open: () => {
      hub.command({ id: randomUUID(), type: "start" });
    },
    mainWindowGone: () => {
      if (panel && !panel.isDestroyed()) panel.destroy();
      hub.reset();
    },
    send: sendPanel,
    isPopup: (contents) =>
      contents !== null && panel !== null && !panel.isDestroyed() && contents === panel.webContents,
    shownApproval: () => shown,
    app: appCall,
    currentBotId: () => context?.bot?.id ?? null,
    dispose: () => {
      shortcut.dispose();
      if (panel && !panel.isDestroyed()) panel.destroy();
      panel = null;
    },
  };
}
