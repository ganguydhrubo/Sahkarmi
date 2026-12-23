// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IPC_CHANNELS, type LiveContext } from "../shared/ipc";

type Handler = (...args: unknown[]) => unknown;
const handlers = new Map<string, Handler>();
const panels: FakeWindow[] = [];
class FakeWindow {
  destroyed = false;
  minimized = false;
  visible = true;
  shown = 0;
  sent: Array<[string, ...unknown[]]> = [];
  readonly listeners = new Map<string, () => void>();
  webContents = {
    send: (channel: string, ...args: unknown[]) => void this.sent.push([channel, ...args]),
    on: () => undefined,
  };
  on(event: string, listener: () => void) {
    this.listeners.set(event, listener);
  }
  isDestroyed() {
    return this.destroyed;
  }
  isMinimized() {
    return this.minimized;
  }
  isVisible() {
    return this.visible;
  }
  restore() {
    this.minimized = false;
  }
  show() {}
  focus() {}
  showInactive() {
    this.shown += 1;
  }
  close() {
    this.destroy();
  }
  destroy() {
    this.destroyed = true;
    this.listeners.get("closed")?.();
  }
}

vi.mock("electron", () => ({
  globalShortcut: { register: () => true, unregister: () => undefined, isRegistered: () => true },
}));
vi.mock("./trusted-ipc", () => ({
  handleTrusted: (channel: string, handler: Handler) => void handlers.set(channel, handler),
}));
vi.mock("./handson-panel-window", () => ({
  createHandsOnPanel: () => {
    const panel = new FakeWindow();
    panels.push(panel);
    return panel;
  },
  fitPanel: () => undefined,
}));
const { setupLiveControl } = await import("./live-control");

let folder = "";
let main: FakeWindow;
const gone = vi.fn();
const call = (channel: string, ...args: unknown[]) => handlers.get(channel)?.(...args);
const context = (id: string) => ({ nonce: 1, bot: { id, name: id } }) as unknown as LiveContext;

async function setup() {
  return setupLiveControl({
    userDataPath: folder,
    appUrl: "app://x",
    mainWindow: () => main as never,
    onPopupGone: gone,
    log: () => undefined,
  });
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "sahkarmi-dive-"));
  main = new FakeWindow();
  panels.length = 0;
  gone.mockClear();
});
afterEach(() => rm(folder, { recursive: true, force: true }));

describe("the Open Dive pop-up (B0)", () => {
  it("opens with no coworker and the main window minimised, and only once", async () => {
    main.minimized = true;
    const control = await setup();
    control.open();
    control.open();
    expect(panels).toHaveLength(1);
    expect(main.minimized).toBe(true);
    expect(main.sent[0]?.[1]).not.toHaveProperty("botId");
    control.dispose();
  });

  it("keeps one session while the person changes coworker ten times", async () => {
    const control = await setup();
    control.open();
    call(IPC_CHANNELS.liveHubReport, "s1", { phase: "preparing", botId: "maya" });
    for (let round = 0; round < 10; round += 1) {
      call(IPC_CHANNELS.liveContextSet, context(round % 2 ? "maya" : "ravi"));
      call(IPC_CHANNELS.liveHubCommand, { id: `c${round}`, type: "start", botId: "ravi" });
    }
    expect(panels).toHaveLength(1);
    expect(call(IPC_CHANNELS.liveHubGet)).toMatchObject({ sessionId: "s1", phase: "preparing" });
    expect(gone).not.toHaveBeenCalled();
    control.dispose();
  });

  it("sends stop and mute to the pop-up, not to the main window", async () => {
    const control = await setup();
    control.open();
    call(IPC_CHANNELS.liveHubReport, "s1", { phase: "preparing", botId: "maya" });
    call(IPC_CHANNELS.liveHubCommand, { id: "m", type: "mute" });
    expect(panels[0]?.sent.at(-1)).toEqual([
      IPC_CHANNELS.liveCommandRun,
      { id: "m", type: "mute" },
    ]);
    expect(main.sent.filter(([channel]) => channel === IPC_CHANNELS.liveCommandRun)).toHaveLength(
      1,
    );
    control.dispose();
  });

  it("passes an app command to the main window and its answer back, showing the place", async () => {
    main.minimized = true;
    const control = await setup();
    control.open();
    const answer = call(IPC_CHANNELS.liveAppCall, { fn: "run", id: "go:board" });
    const [, id] = main.sent.at(-1) ?? [];
    call(IPC_CHANNELS.liveAppCallAnswer, id, { done: true }, true);
    await expect(answer).resolves.toEqual({ done: true });
    expect(main.minimized).toBe(false);
    control.dispose();
  });

  it("ends everything the session held when the pop-up closes", async () => {
    const control = await setup();
    control.open();
    call(IPC_CHANNELS.liveContextSet, context("maya"));
    call(IPC_CHANNELS.liveApprovalShown, "a1");
    call(IPC_CHANNELS.liveHubReport, "s1", { phase: "preparing", botId: "maya" });
    expect(control.shownApproval()).toMatchObject({ id: "a1" });
    call(IPC_CHANNELS.livePopupClose);
    expect(gone).toHaveBeenCalledWith("maya");
    expect(call(IPC_CHANNELS.liveHubGet)).toMatchObject({ phase: "off" });
    expect(call(IPC_CHANNELS.liveContextGet)).toBeNull();
    expect(control.shownApproval()).toBeNull();
    control.dispose();
  });
});
