// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { IPC_CHANNELS } from "../shared/ipc";

/*
 * Black-box tests for the main-process regions of src/main/index.ts.
 * The entry file exports nothing, so it is imported with
 * Electron and every service module replaced by recording stand-ins, and its behaviour is read
 * from what it hands to Electron: the CSP header, the window options, the protocol handlers and
 * the IPC handlers. Nothing here touches a real user folder: HOME, USERPROFILE, APPDATA,
 * LOCALAPPDATA and TEMP point at a temp folder before the file is loaded.
 */

type Fn = (...args: unknown[]) => unknown;

const h = vi.hoisted(() => {
  type AnyFn = (...args: unknown[]) => unknown;
  const calls: Array<{ path: string; args: unknown[] }> = [];
  const state = {
    root: "",
    packaged: false,
    lock: true,
    failStart: false,
    ready: Promise.resolve() as Promise<void>,
    screenAccess: "not-determined" as string,
    trustedAccessibility: false,
    attachments: new Map<string, { path: string; mimeType: string }>(),
  };
  const handlers = new Map<string, AnyFn>();
  const windows: Array<Record<string, unknown>> = [];

  const record = (path: string, args: unknown[]) => {
    calls.push({ path, args });
  };

  /**
   * A value that accepts any property access, call or `new`, and records calls by path. It also
   * acts as an already-resolved promise (whose value is the same stub minus the promise part),
   * so `.then`, `.catch` and `await` chains keep going.
   */
  function stub(path: string, overrides: Record<string, unknown> = {}, settled = false): unknown {
    const target = function stubTarget() {};
    const resolved = () => Promise.resolve(stub(path, overrides, true));
    return new Proxy(target, {
      get(_target, key) {
        if (typeof key === "string" && Object.hasOwn(overrides, key)) return overrides[key];
        if (key === "then") {
          return settled
            ? undefined
            : (onDone?: AnyFn, onFail?: AnyFn) => resolved().then(onDone, onFail);
        }
        if (key === "catch") {
          if (!settled) return (onFail?: AnyFn) => resolved().catch(onFail);
        }
        if (key === "finally") {
          if (!settled) return (onEnd?: () => void) => resolved().finally(onEnd);
        }
        if (key === Symbol.toPrimitive) return () => "stub";
        if (key === Symbol.iterator) return function* empty() {};
        if (key === Symbol.asyncIterator) return async function* emptyAsync() {};
        if (typeof key === "symbol") return undefined;
        return stub(`${path}.${key}`);
      },
      has() {
        return true;
      },
      apply(_target, _this, args) {
        record(path, args);
        return stub(`${path}()`);
      },
      construct(_target, args) {
        record(`new ${path}`, args);
        return stub(`${path}#`) as object;
      },
    });
  }

  /** A module whose named exports are recording stubs, except the given overrides. */
  function mod(path: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return new Proxy({} as Record<string, unknown>, {
      get(_target, key) {
        if (typeof key === "string" && Object.hasOwn(overrides, key)) return overrides[key];
        if (key === "then" || typeof key === "symbol") return undefined;
        return stub(`${path}.${key}`);
      },
      has() {
        return true;
      },
    });
  }

  /** A real object whose missing members fall back to recording stubs. */
  function withFallback<T extends object>(value: T, path: string): T {
    return new Proxy(value, {
      get(target, key, receiver) {
        if (key in target) return Reflect.get(target, key, receiver);
        if (key === "then" || typeof key === "symbol") return undefined;
        return stub(`${path}.${String(key)}`);
      },
    });
  }

  const rec =
    (path: string, impl: AnyFn = () => undefined): AnyFn =>
    (...args: unknown[]) => {
      record(path, args);
      return impl(...args);
    };

  class FakeWindow {
    options: Record<string, unknown>;
    listeners = new Map<string, AnyFn[]>();
    contentsListeners = new Map<string, AnyFn[]>();
    openHandler: AnyFn | null = null;
    loaded: string[] = [];
    sent: Array<[string, unknown]> = [];
    log: string[] = [];
    destroyed = false;
    minimized = false;
    visible = true;
    focused = false;
    webContents: Record<string, unknown>;
    constructor(options: Record<string, unknown>) {
      this.options = options;
      const self = this;
      this.webContents = withFallback(
        {
          on(event: string, fn: AnyFn) {
            const list = self.contentsListeners.get(event) ?? [];
            list.push(fn);
            self.contentsListeners.set(event, list);
          },
          send(channel: string, payload: unknown) {
            self.sent.push([channel, payload]);
          },
          setWindowOpenHandler(fn: AnyFn) {
            self.openHandler = fn;
          },
          setVisualZoomLevelLimits: () => Promise.resolve(),
          getURL: () => "sahkarmi-app://app/index.html",
          session: stub("window.session"),
        },
        "window.webContents",
      );
      const proxy = withFallback(this, "BrowserWindow#");
      windows.push(proxy as unknown as Record<string, unknown>);
      // biome-ignore lint/correctness/noConstructorReturn: the stand-in hands out its recording proxy.
      return proxy;
    }
    on(event: string, fn: AnyFn) {
      const list = this.listeners.get(event) ?? [];
      list.push(fn);
      this.listeners.set(event, list);
      return this;
    }
    once(event: string, fn: AnyFn) {
      return this.on(event, fn);
    }
    emit(event: string, ...args: unknown[]) {
      for (const fn of this.listeners.get(event) ?? []) fn(...args);
    }
    emitContents(event: string, ...args: unknown[]) {
      for (const fn of this.contentsListeners.get(event) ?? []) fn(...args);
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
    isFocused() {
      return this.focused;
    }
    isMaximized() {
      return false;
    }
    getBounds() {
      return { x: 10, y: 20, width: 1300, height: 900 };
    }
    show() {
      this.log.push("show");
      this.visible = true;
    }
    hide() {
      this.log.push("hide");
      this.visible = false;
    }
    focus() {
      this.log.push("focus");
    }
    restore() {
      this.log.push("restore");
      this.minimized = false;
    }
    maximize() {
      this.log.push("maximize");
    }
    setBackgroundColor(color: string) {
      this.log.push(`background ${color}`);
    }
    setIcon() {}
    loadURL(url: string) {
      this.loaded.push(url);
      return Promise.resolve();
    }
  }

  const userDataPath = () => join(state.root, "userData");
  const app = stub("app", {
    get isPackaged() {
      return state.packaged;
    },
    getPath: (name: string) =>
      name === "userData"
        ? userDataPath()
        : name === "appData"
          ? join(state.root, "AppData")
          : join(state.root, name),
    getAppPath: () => process.cwd(),
    getName: () => "Sahkarmi",
    getVersion: () => "9.9.9",
    requestSingleInstanceLock: rec("app.requestSingleInstanceLock", () => state.lock),
    whenReady: rec("app.whenReady", () => state.ready),
  });

  const electron = mod("electron", {
    app,
    BrowserWindow: FakeWindow,
    Notification: class {
      static isSupported() {
        return false;
      }
      on() {}
      show() {}
    },
    nativeTheme: stub("nativeTheme", { shouldUseDarkColors: false }),
    screen: stub("screen", {
      getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }],
      getPrimaryDisplay: () => ({ workAreaSize: { width: 1920, height: 1040 } }),
      getDisplayNearestPoint: () => ({ workAreaSize: { width: 1920, height: 1040 } }),
    }),
    nativeImage: stub("nativeImage", {
      createFromPath: () => ({ isEmpty: () => true }),
      createEmpty: () => ({ isEmpty: () => true }),
    }),
    dialog: stub("dialog", {
      showErrorBox: rec("dialog.showErrorBox"),
      showMessageBox: rec("dialog.showMessageBox", () => Promise.resolve({ response: 0 })),
      showOpenDialog: rec("dialog.showOpenDialog", () =>
        Promise.resolve({ canceled: true, filePaths: [] }),
      ),
    }),
    shell: stub("shell", {
      openExternal: rec("shell.openExternal", () => Promise.resolve()),
      openPath: rec("shell.openPath", () => Promise.resolve("")),
      showItemInFolder: rec("shell.showItemInFolder"),
    }),
    systemPreferences: stub("systemPreferences", {
      getMediaAccessStatus: () => state.screenAccess,
      isTrustedAccessibilityClient: rec(
        "systemPreferences.isTrustedAccessibilityClient",
        () => state.trustedAccessibility,
      ),
    }),
    desktopCapturer: stub("desktopCapturer", {
      getSources: rec("desktopCapturer.getSources", () => Promise.resolve([])),
    }),
  });

  class FakeBotStore {
    sharedRoot = join(state.root, "Shared");
    botsRoot = join(state.root, "Bots");
    downloadsRoot = join(state.root, "Downloads");
    constructor() {
      // biome-ignore lint/correctness/noConstructorReturn: the stand-in hands out its proxy.
      return withFallback(this, "BotStore#");
    }
    async initialize() {
      if (state.failStart) throw new Error("coworker list is locked");
    }
    list() {
      return [];
    }
    allShared() {
      return [this.sharedRoot];
    }
  }

  class FakeMailbox {
    constructor() {
      // biome-ignore lint/correctness/noConstructorReturn: the stand-in hands out its proxy.
      return withFallback(this, "MailboxStore#");
    }
    async initialize() {}
    async resolveAttachment(id: string) {
      return state.attachments.get(id) ?? null;
    }
  }

  return {
    calls,
    state,
    handlers,
    windows,
    stub,
    mod,
    rec,
    electron,
    FakeBotStore,
    FakeMailbox,
  };
});

vi.mock("electron", () => h.electron);
vi.mock("electron-updater", () => h.mod("electron-updater"));
vi.mock("qrcode", () => h.mod("qrcode"));
vi.mock("node:child_process", () =>
  h.mod("child_process", {
    execFile: (...args: unknown[]) => {
      const callback = args.at(-1);
      if (typeof callback === "function") callback(new Error("not in tests"), "", "");
      return h.stub("child");
    },
    spawn: h.rec("child_process.spawn", () => h.stub("spawned")),
  }),
);
vi.mock("./trusted-ipc", () => ({
  handleTrusted: (channel: string, handler: Fn) => {
    h.handlers.set(channel, handler);
  },
}));
vi.mock("../backend/bot-store", () => h.mod("bot-store", { BotStore: h.FakeBotStore }));
vi.mock("../backend/mailbox-store", () => h.mod("mailbox-store", { MailboxStore: h.FakeMailbox }));
vi.mock("./background-tray", () => h.mod("background-tray", { shouldHideToTray: () => false }));
vi.mock("./setup-store", () =>
  h.mod("setup-store", {
    readSetupState: async () => ({ preferredProvider: null }),
    writeSetupState: h.rec("writeSetupState", async (_file: unknown, provider: unknown) => ({
      preferredProvider: provider,
    })),
  }),
);
vi.mock("../backend/adaptive-orchestrator", () => h.mod("adaptive-orchestrator"));
vi.mock("../backend/agent-memory-store", () => h.mod("agent-memory-store"));
vi.mock("../backend/agent-service", () => h.mod("agent-service"));
vi.mock("../backend/ai-accounts", () => h.mod("ai-accounts"));
vi.mock("../backend/api-integrations/api-service", () => h.mod("api-service"));
vi.mock("../backend/app-memory", () => h.mod("app-memory"));
vi.mock("../backend/approval-store", () => h.mod("approval-store"));
vi.mock("../backend/browser-factory", () => h.mod("browser-factory"));
vi.mock("../backend/browser-guard", () => h.mod("browser-guard"));
vi.mock("../backend/browser-host", () => h.mod("browser-host"));
vi.mock("../backend/browser-profiles", () => h.mod("browser-profiles"));
vi.mock("../backend/browser-state", () => h.mod("browser-state"));
vi.mock("../backend/budget-store", () => h.mod("budget-store"));
vi.mock("../backend/business-store", () => h.mod("business-store"));
vi.mock("../backend/cli", () => h.mod("cli"));
vi.mock("../backend/context-menu", () => h.mod("context-menu"));
vi.mock("../backend/custom-skills", () => h.mod("custom-skills"));
vi.mock("../backend/desktop/desktop-host", () => h.mod("desktop-host"));
vi.mock("../backend/desktop/desktop-mac-host", () => h.mod("desktop-mac-host"));
vi.mock("../backend/desktop/desktop-tools", () => h.mod("desktop-tools"));
vi.mock("../backend/devices", () => h.mod("devices"));
vi.mock("../backend/engine-settings", () => h.mod("engine-settings"));
vi.mock("../backend/feature-registry", () => h.mod("feature-registry"));
vi.mock("../backend/gemini-accounts", () => h.mod("gemini-accounts"));
vi.mock("../backend/home-understand", () => h.mod("home-understand"));
vi.mock("../backend/host-server", () => h.mod("host-server"));
vi.mock("../backend/integrations/composio-client", () => h.mod("composio-client"));
vi.mock("../backend/intelligence/error-signature", () => h.mod("error-signature"));
vi.mock("../backend/intelligence/intelligence-service", () => h.mod("intelligence-service"));
vi.mock("../backend/json-file", () => h.mod("json-file"));
vi.mock("../backend/knowledge/knowledge-host", () => h.mod("knowledge-host"));
vi.mock("../backend/database-ready", () => h.mod("database-ready"));
vi.mock("../backend/engine-guard", () => h.mod("engine-guard"));
vi.mock("../backend/leftover-processes", () => h.mod("leftover-processes"));
vi.mock("../backend/login-vault", () => h.mod("login-vault"));
vi.mock("../backend/mac-path", () => h.mod("mac-path"));
vi.mock("../backend/mcp/adapter-template", () => h.mod("adapter-template"));
vi.mock("../backend/mcp/installer", () => h.mod("mcp-installer"));
vi.mock("../backend/mcp/shared-bridge", () => h.mod("shared-bridge"));
vi.mock("../backend/mcp/windows-env", () => h.mod("windows-env"));
vi.mock("../backend/mcp-servers", () => h.mod("mcp-servers"));
vi.mock("../backend/memory-pressure", () => h.mod("memory-pressure"));
vi.mock("../backend/my-chrome-bridge", () => h.mod("my-chrome-bridge"));
vi.mock("../backend/orchestrator-store", () => h.mod("orchestrator-store"));
vi.mock("../backend/own-ai", () => h.mod("own-ai"));
vi.mock("../backend/permission-policy", () => h.mod("permission-policy"));
vi.mock("../backend/permission-service", () => h.mod("permission-service"));
vi.mock("../backend/pin-store", () => h.mod("pin-store"));
vi.mock("../backend/provider-setup", () => h.mod("provider-setup"));
vi.mock("../backend/resource-assignments", () => h.mod("resource-assignments"));
vi.mock("../backend/routine-designer", () => h.mod("routine-designer"));
vi.mock("../backend/routine-executor", () => h.mod("routine-executor"));
vi.mock("../backend/routine-store", () => h.mod("routine-store"));
vi.mock("../backend/routine-webhooks", () => h.mod("routine-webhooks"));
vi.mock("../backend/run-events", () => h.mod("run-events"));
vi.mock("../backend/workflow-engine", () => h.mod("workflow-engine"));
vi.mock("../backend/workflow-graph-store", () => h.mod("workflow-graph-store"));
vi.mock("../backend/schedule-store", () => h.mod("schedule-store"));
vi.mock("../backend/secret-store", () => h.mod("secret-store"));
vi.mock("../backend/shared-files", () => h.mod("shared-files"));
vi.mock("../backend/side-question", () => h.mod("side-question"));
vi.mock("../backend/skill-library", () => h.mod("skill-library"));
vi.mock("../backend/startup-timings", () => h.mod("startup-timings"));
vi.mock("../backend/tailscale", () => h.mod("tailscale"));
vi.mock("../backend/team-members", () => h.mod("team-members"));
vi.mock("../backend/telegram-bridge", () => h.mod("telegram-bridge"));
vi.mock("../backend/usage-ping", () => h.mod("usage-ping"));
vi.mock("../backend/usage-service", () => h.mod("usage-service"));
vi.mock("../backend/usage-signals", () => h.mod("usage-signals"));
vi.mock("../backend/verification-repair-engine", () => h.mod("verification-repair-engine"));
vi.mock("../backend/voice/voice-service", () => h.mod("voice-service"));
vi.mock("../backend/workflow-export", () => h.mod("workflow-export"));
vi.mock("./agent-initialization", () => h.mod("agent-initialization"));
vi.mock("./agent-notifications", () => h.mod("agent-notifications"));
vi.mock("./ai-runtime-service", () => h.mod("ai-runtime-service"));
vi.mock("./app-log", () => h.mod("app-log"));
vi.mock("./cache-trim", () => h.mod("cache-trim"));
vi.mock("./claude-account", () => h.mod("claude-account"));
vi.mock("./crash-dumps", () => h.mod("crash-dumps"));
vi.mock("./gpu-guard", () => h.mod("gpu-guard"));
vi.mock("./maintenance-service", () => h.mod("maintenance-service"));
vi.mock("./runtime-cleanup", () => h.mod("runtime-cleanup"));
vi.mock("./storage-cleanup", () => h.mod("storage-cleanup"));
vi.mock("./update-service", () => h.mod("update-service"));
vi.mock("./windows-installer", () => h.mod("windows-installer"));

interface FakeWin {
  options: Record<string, unknown>;
  openHandler: Fn | null;
  loaded: string[];
  sent: Array<[string, unknown]>;
  log: string[];
  destroyed: boolean;
  minimized: boolean;
  emit(event: string, ...args: unknown[]): void;
  emitContents(event: string, ...args: unknown[]): void;
}

const SAVED_ENV = { ...process.env };
const PLATFORM = Object.getOwnPropertyDescriptor(process, "platform");
let root = "";
let tempRootCounter = 0;

function setPlatform(platform: NodeJS.Platform): void {
  Object.defineProperty(process, "platform", { value: platform, configurable: true });
}

function callsTo(path: string): unknown[][] {
  return h.calls.filter((call) => call.path === path).map((call) => call.args);
}

function appListener(event: string): Fn {
  const found = callsTo("app.on").filter((args) => args[0] === event);
  const last = found.at(-1);
  if (!last) throw new Error(`no app "${event}" listener`);
  return last[1] as Fn;
}

function handler(channel: string): Fn {
  const found = h.handlers.get(channel);
  if (!found) throw new Error(`no handler for ${channel}`);
  return found;
}

async function invoke(channel: string, ...args: unknown[]): Promise<unknown> {
  return await handler(channel)(...args);
}

async function waitFor(check: () => boolean, label: string): Promise<void> {
  for (let tries = 0; tries < 400; tries += 1) {
    if (check()) return;
    await new Promise((done) => setTimeout(done, 5));
  }
  throw new Error(`timed out waiting for ${label}`);
}

/** Loads the entry file afresh for one platform/situation and waits for start-up to settle. */
/** As in a real quit: open databases are closed, or their files could not be removed. */
function closeLastApp(): void {
  for (const [event, listener] of callsTo("app.on")) {
    if (event === "will-quit") (listener as Fn)();
  }
}

async function startApp(options: {
  platform: NodeJS.Platform;
  packaged?: boolean;
  lock?: boolean;
  failStart?: boolean;
  waitFor?: "renderer" | "error" | "none";
}): Promise<void> {
  closeLastApp();
  h.calls.length = 0;
  h.handlers.clear();
  h.windows.length = 0;
  tempRootCounter += 1;
  h.state.root = join(root, `run-${tempRootCounter}`);
  await mkdir(join(h.state.root, "userData"), { recursive: true });
  h.state.packaged = options.packaged ?? false;
  h.state.lock = options.lock ?? true;
  h.state.failStart = options.failStart ?? false;
  setPlatform(options.platform);
  const before = {
    uncaught: process.listeners("uncaughtException"),
    rejection: process.listeners("unhandledRejection"),
  };
  vi.resetModules();
  await import("./index");
  // The entry file adds process-wide error listeners; keep the test runner's own only.
  for (const listener of process.listeners("uncaughtException")) {
    if (!before.uncaught.includes(listener)) process.removeListener("uncaughtException", listener);
  }
  for (const listener of process.listeners("unhandledRejection")) {
    if (!before.rejection.includes(listener))
      process.removeListener("unhandledRejection", listener);
  }
  const wanted = options.waitFor ?? "renderer";
  if (wanted === "renderer") {
    await waitFor(
      () =>
        h.windows.some((window) =>
          (window as unknown as FakeWin).sent.some(
            ([channel]) => channel === IPC_CHANNELS.appReady,
          ),
        ),
      "the main process to tell the page it is ready",
    );
  } else if (wanted === "error") {
    await waitFor(() => callsTo("dialog.showErrorBox").length > 0, "the start-up error");
  }
}

function firstWindow(): FakeWin {
  const window = h.windows[0];
  if (!window) throw new Error("no window was created");
  return window as unknown as FakeWin;
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-main-regions-"));
  for (const name of ["home", "appdata", "localappdata", "temp"]) {
    await mkdir(join(root, name), { recursive: true });
  }
  process.env.HOME = join(root, "home");
  process.env.USERPROFILE = join(root, "home");
  process.env.APPDATA = join(root, "appdata");
  process.env.LOCALAPPDATA = join(root, "localappdata");
  process.env.TEMP = join(root, "temp");
  process.env.TMP = join(root, "temp");
  process.env.SAHKARMI_DEV_USER_DATA = join(root, "dev-profile");
  delete process.env.ELECTRON_RENDERER_URL;
});

afterAll(async () => {
  closeLastApp();
  if (PLATFORM) Object.defineProperty(process, "platform", PLATFORM);
  for (const key of Object.keys(process.env)) {
    if (!(key in SAVED_ENV)) delete process.env[key];
  }
  Object.assign(process.env, SAVED_ENV);
  await rm(root, { recursive: true, force: true });
});

describe("start-up on Windows (development run)", () => {
  // 30 s: under a full parallel run on a busy laptop the first start needs more than 10 s.
  beforeAll(async () => {
    await startApp({ platform: "win32" });
  }, 30_000);

  it("uses the development profile folder and turns the sandbox on", () => {
    expect(callsTo("app.setPath")).toContainEqual(["userData", join(root, "dev-profile")]);
    expect(callsTo("app.enableSandbox")).toHaveLength(1);
  });

  it("gives development runs their own Windows app ID", () => {
    expect(callsTo("app.setAppUserModelId")).toEqual([["in.sahkarmi.desktop.dev"]]);
  });

  it("asks for the single-instance lock and registers both app schemes as privileged", () => {
    expect(callsTo("app.requestSingleInstanceLock")).toHaveLength(1);
    expect(callsTo("electron.protocol.registerSchemesAsPrivileged")).toEqual([
      [
        [
          {
            scheme: "sahkarmi-app",
            privileges: { standard: true, secure: true, supportFetchAPI: true },
          },
          {
            scheme: "sahkarmi-attachment",
            privileges: { standard: true, secure: true, supportFetchAPI: true },
          },
        ],
      ],
    ]);
  });

  it("adds the Content-Security-Policy header (with local dev server sources) to every response", () => {
    const registered = callsTo("electron.session.defaultSession.webRequest.onHeadersReceived");
    expect(registered).toHaveLength(1);
    const listener = registered[0]?.[0] as Fn;
    let result: unknown = null;
    listener({ responseHeaders: { "X-Kept": ["yes"] } }, (value: unknown) => {
      result = value;
    });
    expect(result).toEqual({
      responseHeaders: {
        "X-Kept": ["yes"],
        "Content-Security-Policy": [
          [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: sahkarmi-attachment: https:",
            "font-src 'self' data:",
            "media-src 'self' blob:",
            "connect-src 'self' http://localhost:* ws://localhost:*",
            "object-src 'none'",
            "frame-src 'self' sahkarmi-attachment:",
            "base-uri 'none'",
          ].join("; "),
        ],
      },
    });
  });

  it("creates a hidden, sandboxed window with the preload script", () => {
    const options = firstWindow().options;
    expect(options).toMatchObject({
      show: false,
      title: "Sahkarmi",
      backgroundColor: "#FBF7F0",
      minWidth: 960,
      minHeight: 640,
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    });
    const preload = (options.webPreferences as { preload: string }).preload;
    expect(resolve(preload)).toBe(resolve(__dirname, "../preload/index.cjs"));
    expect(options).not.toHaveProperty("titleBarStyle");
  });

  it("denies new windows and blocks navigation away from the app page", () => {
    const window = firstWindow();
    expect(window.openHandler?.({ url: "https://example.com" })).toEqual({ action: "deny" });
    const away = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    window.emitContents("will-navigate", away, "https://example.com/");
    expect(away.prevented).toBe(true);
    const home = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    window.emitContents("will-navigate", home, "sahkarmi-app://app/index.html");
    expect(home.prevented).toBe(false);
  });

  it("loads the renderer from the app scheme when no dev server URL is set", () => {
    expect(firstWindow().loaded).toEqual(["sahkarmi-app://app/index.html"]);
  });

  it("registers protocol handlers for both schemes", () => {
    const schemes = callsTo("electron.session.defaultSession.protocol.handle").map(
      (args) => args[0],
    );
    expect(schemes).toEqual(expect.arrayContaining(["sahkarmi-app", "sahkarmi-attachment"]));
  });

  it("wires the updater: current version, off in development, shutdown before install", () => {
    const made = callsTo("new update-service.UpdateService");
    expect(made).toHaveLength(1);
    const options = made[0]?.[1] as Record<string, unknown>;
    expect(options.currentVersion).toBe("9.9.9");
    expect(options.enabled).toBe(false);
    expect(typeof options.beforeInstall).toBe("function");
    expect(callsTo("update-service.UpdateService#.start")).toHaveLength(1);
  });

  it("forwards update status and agent events to the window", () => {
    const statusListener = callsTo("update-service.UpdateService#.on").find(
      (args) => args[0] === "status",
    )?.[1] as Fn;
    const window = firstWindow();
    window.sent.length = 0;
    statusListener({ phase: "idle" });
    expect(window.sent).toContainEqual([IPC_CHANNELS.updateEvent, { phase: "idle" }]);
    const eventListeners = callsTo("agent-service.AgentService#.on")
      .filter((args) => args[0] === "event")
      .map((args) => args[1] as Fn);
    expect(eventListeners.length).toBeGreaterThan(0);
    window.sent.length = 0;
    const event = { type: "bots-changed", bots: [] };
    for (const listener of eventListeners) listener(event);
    expect(window.sent).toContainEqual([IPC_CHANNELS.agentEvent, event]);
  });

  it("removes the menu bar on Windows", () => {
    expect(callsTo("electron.Menu.setApplicationMenu")).toEqual([[null]]);
  });

  it("brings the window back when a second copy is started", () => {
    const window = firstWindow();
    window.minimized = true;
    window.log.length = 0;
    appListener("second-instance")();
    expect(window.log).toEqual(["restore", "show", "focus"]);
  });

  it("shows the window again on activate", () => {
    const window = firstWindow();
    window.log.length = 0;
    appListener("activate")();
    expect(window.log).toContain("show");
  });

  it("lets the window close on Windows when the tray is off", () => {
    const event = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    firstWindow().emit("close", event);
    expect(event.prevented).toBe(false);
  });

  it("quits when every window is closed on Windows", () => {
    const before = callsTo("app.quit").length;
    appListener("window-all-closed")();
    expect(callsTo("app.quit").length).toBe(before + 1);
  });

  it("Windows shutting down ends every AI program", () => {
    const before = callsTo("engine-guard.endEngines").length;
    firstWindow().emit("session-end", {});
    expect(callsTo("engine-guard.endEngines").length).toBe(before + 1);
  });

  it("finishes shutdown before quitting, once", async () => {
    const quitsBefore = callsTo("app.quit").length;
    const endedBefore = callsTo("engine-guard.endEngines").length;
    const first = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    appListener("before-quit")(first);
    expect(first.prevented).toBe(true);
    await waitFor(() => callsTo("app.quit").length > quitsBefore, "the quit after shutdown");
    // Every AI program ends before the app goes.
    expect(callsTo("engine-guard.endEngines").length).toBe(endedBefore + 1);
    const second = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    appListener("before-quit")(second);
    expect(second.prevented).toBe(false);
  });
});

describe("an update's restart", () => {
  it("ends every AI program before the installer starts", async () => {
    await startApp({ platform: "win32" });
    const made = callsTo("new update-service.UpdateService").at(-1) as unknown[];
    const { beforeInstall } = made[1] as { beforeInstall: () => Promise<void> };
    const before = callsTo("engine-guard.endEngines").length;
    await beforeInstall();
    expect(callsTo("engine-guard.endEngines").length).toBe(before + 1);
  });
});

describe("app and attachment schemes", () => {
  let appScheme: Fn;
  let attachmentScheme: Fn;

  beforeAll(async () => {
    await startApp({ platform: "win32" });
    const handles = callsTo("electron.session.defaultSession.protocol.handle");
    appScheme = handles.find((args) => args[0] === "sahkarmi-app")?.[1] as Fn;
    attachmentScheme = handles.find((args) => args[0] === "sahkarmi-attachment")?.[1] as Fn;
  });

  const get = async (scheme: Fn, url: string) => (await scheme({ url })) as Response;

  it("serves the renderer page with no-store and nosniff headers", async () => {
    const response = await get(appScheme, "sahkarmi-app://app/index.html");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const expected = await readFile(resolve(__dirname, "../renderer/index.html"), "utf8");
    expect(await response.text()).toBe(expected);
  });

  it("treats the bare root as index.html", async () => {
    const response = await get(appScheme, "sahkarmi-app://app/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
  });

  it("labels scripts by extension and unknown files as octet-stream", async () => {
    const script = await get(appScheme, "sahkarmi-app://app/public/theme-init.js");
    expect(script.status).toBe(200);
    expect(script.headers.get("Content-Type")).toBe("text/javascript; charset=utf-8");
    const other = await get(appScheme, "sahkarmi-app://app/index-html.test.ts");
    expect(other.status).toBe(200);
    expect(other.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  it("answers 404 for another host, a missing file or a path outside the renderer", async () => {
    expect((await get(appScheme, "sahkarmi-app://other/index.html")).status).toBe(404);
    expect((await get(appScheme, "sahkarmi-app://app/nope.html")).status).toBe(404);
    expect((await get(appScheme, "sahkarmi-app://app/%2e%2e/main/index.ts")).status).toBe(404);
    expect((await get(appScheme, "sahkarmi-app://app/..%2fmain%2findex.ts")).status).toBe(404);
  });

  it("serves a chat attachment inline with its stored MIME type", async () => {
    const file = join(h.state.root, "note.txt");
    await writeFile(file, "hello");
    h.state.attachments.set("att-1", { path: file, mimeType: "text/plain" });
    const response = await get(attachmentScheme, "sahkarmi-attachment://file/att-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/plain");
    expect(response.headers.get("Content-Disposition")).toBe("inline");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await response.text()).toBe("hello");
  });

  it("answers 404 for an unknown attachment", async () => {
    expect((await get(attachmentScheme, "sahkarmi-attachment://file/missing")).status).toBe(404);
  });

  it("serves a coworker file under the coworker or Shared folders, and nothing else", async () => {
    const shared = join(h.state.root, "Shared");
    await mkdir(shared, { recursive: true });
    const inside = join(shared, "chart.png");
    await writeFile(inside, "png-bytes");
    const id = (path: string) => Buffer.from(path, "utf8").toString("base64url");
    const ok = await get(attachmentScheme, `sahkarmi-attachment://local/${id(inside)}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Type")).toBe("image/png");
    expect(ok.headers.get("Content-Disposition")).toBe("inline");
    const outside = join(h.state.root, "secret.txt");
    await writeFile(outside, "no");
    const denied = await get(attachmentScheme, `sahkarmi-attachment://local/${id(outside)}`);
    expect(denied.status).toBe(404);
  });
});

describe("IPC handlers", () => {
  beforeAll(async () => {
    await startApp({ platform: "win32" });
  });

  it("reports the app name, version and platform", async () => {
    expect(await invoke(IPC_CHANNELS.getAppInfo)).toEqual({
      name: "Sahkarmi",
      version: "9.9.9",
      platform: "win32",
      // The processor family (Muse Glimmer: only an Apple-silicon Mac shares memory with graphics).
      arch: process.arch,
    });
  });

  it("checks the setup choice before saving it", async () => {
    await expect(invoke(IPC_CHANNELS.saveSetup, null)).rejects.toThrow("Setup input is required.");
    await expect(invoke(IPC_CHANNELS.saveSetup, { preferredProvider: "nope" })).rejects.toThrow(
      "Unknown provider.",
    );
    await invoke(IPC_CHANNELS.saveSetup, { preferredProvider: "claude" });
    const saved = callsTo("writeSetupState").at(-1);
    expect(saved?.[0]).toBe(join(h.state.root, "userData", "sahkarmi-setup-v2.json"));
    expect(saved?.[1]).toBe("claude");
  });

  it("answers macOS permission questions with 'unknown' elsewhere", async () => {
    expect(await invoke(IPC_CHANNELS.getMacPermissions)).toEqual({
      screenRecording: "unknown",
      accessibility: "unknown",
    });
    expect(await invoke(IPC_CHANNELS.requestMacPermission, "accessibility")).toEqual({
      screenRecording: "unknown",
      accessibility: "unknown",
    });
    await expect(invoke(IPC_CHANNELS.requestMacPermission, "camera")).rejects.toThrow(
      "Unknown macOS permission.",
    );
  });

  it("opens only the fixed outside destinations", async () => {
    const expected: Record<string, string> = {
      "agent-setup": "https://github.com/ganguydhrubo/Sahkarmi/blob/main/docs/TROUBLESHOOTING.md",
      feedback: "https://github.com/ganguydhrubo/Sahkarmi/issues/new/choose",
      message: "https://github.com/ganguydhrubo/Sahkarmi/discussions",
      "tailscale-download": "https://tailscale.com/download",
    };
    for (const [destination, url] of Object.entries(expected)) {
      await invoke(IPC_CHANNELS.openExternal, destination);
      expect(callsTo("shell.openExternal").at(-1)).toEqual([url]);
    }
    await expect(invoke(IPC_CHANNELS.openExternal, "toString")).rejects.toThrow(
      "Unknown external destination.",
    );
    await expect(invoke(IPC_CHANNELS.openExternal, 3)).rejects.toThrow(
      "Unknown external destination.",
    );
  });

  it("opens web and email links outside, and nothing else", async () => {
    await invoke(IPC_CHANNELS.openUrl, "https://example.com/a b");
    expect(callsTo("shell.openExternal").at(-1)).toEqual(["https://example.com/a%20b"]);
    await invoke(IPC_CHANNELS.openUrl, "mailto:owner@example.com");
    expect(callsTo("shell.openExternal").at(-1)).toEqual(["mailto:owner@example.com"]);
    await expect(invoke(IPC_CHANNELS.openUrl, "file:///C:/Windows")).rejects.toThrow(
      "Only HTTP(S) and email links can open outside Sahkarmi.",
    );
    await expect(invoke(IPC_CHANNELS.openUrl, "  ")).rejects.toThrow("URL is required.");
  });

  it("passes the update actions to the update service", async () => {
    await invoke(IPC_CHANNELS.updateGetStatus);
    await invoke(IPC_CHANNELS.updateCheck);
    await invoke(IPC_CHANNELS.updateDownload);
    await invoke(IPC_CHANNELS.updateInstall);
    for (const method of ["getStatus", "checkForUpdates", "downloadUpdate", "installUpdate"]) {
      expect(callsTo(`update-service.UpdateService#.${method}`).length).toBeGreaterThan(0);
    }
  });

  it("checks a message before sending it", async () => {
    const send = (input: unknown) => invoke(IPC_CHANNELS.agentSendMessage, input);
    await expect(send("hi")).rejects.toThrow("Invalid send message request.");
    await expect(send({ botId: "b", text: "x", attachmentDraftIds: [1] })).rejects.toThrow(
      "Invalid attachment drafts.",
    );
    await expect(send({ botId: "b" })).rejects.toThrow("text is required.");
    await expect(send({ botId: "b", text: "  " })).rejects.toThrow(
      "A message or attachment is required.",
    );
    await expect(send({ botId: "b", text: "x", replyToMessageId: 4 })).rejects.toThrow(
      "Invalid reply target.",
    );
    await expect(send({ botId: " ", text: "x" })).rejects.toThrow("botId is required.");
    await send({ botId: "b", text: "  ", attachmentDraftIds: ["d1"], replyToMessageId: " m1 " });
    expect(callsTo("agent-service.AgentService#.sendMessage").at(-1)).toEqual([
      { botId: "b", text: "  ", attachmentDraftIds: ["d1"], replyToMessageId: "m1" },
    ]);
    await send({
      botId: "b",
      text: "go",
      replyToMessageId: "  ",
      steer: true,
      understandFirst: true,
      origin: "schedule",
    });
    expect(callsTo("agent-service.AgentService#.sendMessage").at(-1)).toEqual([
      {
        botId: "b",
        text: "go",
        attachmentDraftIds: [],
        replyToMessageId: null,
        steer: true,
        understandFirst: true,
      },
    ]);
    await send({ botId: "b", text: "go", steer: "yes", understandFirst: 1 });
    expect(callsTo("agent-service.AgentService#.sendMessage").at(-1)).toEqual([
      { botId: "b", text: "go", attachmentDraftIds: [], replyToMessageId: null },
    ]);
  });

  it("checks a reaction", async () => {
    const react = (input: unknown) => invoke(IPC_CHANNELS.agentSetMessageReaction, input);
    await expect(react(null)).rejects.toThrow("Invalid message reaction request.");
    await expect(react({ botId: "b", messageId: "m", emoji: "not-an-emoji" })).rejects.toThrow(
      "Invalid message reaction.",
    );
    await react({ botId: "b", messageId: "m", emoji: null });
    expect(callsTo("agent-service.AgentService#.setMessageReaction").at(-1)).toEqual([
      { botId: "b", messageId: "m", emoji: null },
    ]);
    await expect(react({ botId: "b", emoji: null })).rejects.toThrow("messageId is required.");
  });

  it("checks a coworker update field by field", async () => {
    const update = (input: unknown) => invoke(IPC_CHANNELS.agentUpdateBot, input);
    await expect(update([])).rejects.toThrow("Invalid bot update request.");
    await expect(update({ botId: "b", name: 1 })).rejects.toThrow("Invalid name.");
    await expect(update({ botId: "b", role: false })).rejects.toThrow("Invalid role.");
    await expect(update({ botId: "b", description: {} })).rejects.toThrow("Invalid description.");
    await expect(update({ botId: "b", notifications: "yes" })).rejects.toThrow(
      "Invalid notifications value.",
    );
    await expect(update({ botId: "b", model: "no-such-model" })).rejects.toThrow(
      "Invalid agent model.",
    );
    await expect(update({ botId: "b", reasoningEffort: "extreme!" })).rejects.toThrow(
      "Invalid reasoning effort.",
    );
    await expect(update({ botId: "b", avatarShape: "blob!" })).rejects.toThrow(
      "Invalid avatar shape.",
    );
    await expect(update({ botId: "b", avatarColor: "plaid!" })).rejects.toThrow(
      "Invalid avatar color.",
    );
    await expect(update({ botId: "b", avatarModel: "robot-x!" })).rejects.toThrow(
      "Invalid crew avatar.",
    );
    await expect(update({ botId: "b", template: 5 })).rejects.toThrow("Invalid coworker template.");
    await update({ botId: "b", name: "Ana", notifications: false, avatarModel: null, extra: 1 });
    expect(callsTo("agent-service.AgentService#.updateBot").at(-1)).toEqual([
      { botId: "b", name: "Ana", notifications: false, avatarModel: null },
    ]);
  });

  it("checks dropped or pasted attachments", async () => {
    const add = (input: unknown) => invoke(IPC_CHANNELS.agentImportAttachments, input);
    await expect(add({ paths: [] })).rejects.toThrow("Invalid attachment import.");
    await expect(add({ paths: [""], data: [] })).rejects.toThrow("Invalid attachment path.");
    await expect(
      add({ paths: [], data: [{ name: "a", mimeType: "text/plain", bytes: [1] }] }),
    ).rejects.toThrow("Invalid attachment data.");
    const bytes = new Uint8Array([1, 2]);
    await add({
      paths: ["C:/a.txt"],
      data: [{ name: "a.png", mimeType: "image/png", bytes, extra: true }],
    });
    expect(callsTo("agent-service.AgentService#.prepareImportedAttachments").at(-1)).toEqual([
      ["C:/a.txt"],
      [{ name: "a.png", mimeType: "image/png", bytes }],
    ]);
  });

  it("returns no attachments when the file picker is cancelled", async () => {
    expect(await invoke(IPC_CHANNELS.agentChooseAttachments)).toEqual([]);
    const shown = callsTo("dialog.showOpenDialog").at(-1);
    expect(shown?.at(-1)).toEqual({ properties: ["openFile", "multiSelections"] });
  });

  it("opens or reveals a stored attachment", async () => {
    const file = join(h.state.root, "open-me.txt");
    await writeFile(file, "x");
    h.state.attachments.set("att-open", { path: file, mimeType: "text/plain" });
    const open = (input: unknown) => invoke(IPC_CHANNELS.agentOpenAttachment, input);
    await expect(open({ attachmentId: "att-open", action: "print" })).rejects.toThrow(
      "Invalid attachment action.",
    );
    await expect(open({ attachmentId: "gone", action: "open" })).rejects.toThrow(
      "Attachment was not found.",
    );
    await open({ attachmentId: "att-open", action: "reveal" });
    expect(callsTo("shell.showItemInFolder").at(-1)).toEqual([file]);
    await open({ attachmentId: "att-open", action: "open" });
    expect(callsTo("shell.openPath").at(-1)).toEqual([file]);
  });

  it("shows a linked file outside the folders in its folder, but never opens it", async () => {
    const file = join(h.state.root, "elsewhere.html");
    await writeFile(file, "x");
    const id = (path: string) => `local:${Buffer.from(path, "utf8").toString("base64url")}`;
    const open = (path: string, action: string) =>
      invoke(IPC_CHANNELS.agentOpenAttachment, { attachmentId: id(path), action });
    await expect(open(file, "open")).rejects.toThrow("Attachment was not found.");
    await open(file, "reveal");
    expect(callsTo("shell.showItemInFolder").at(-1)).toEqual([file]);
    await expect(open(`${file}.gone`, "reveal")).rejects.toThrow("Attachment was not found.");
    await expect(open("\\\\server\\share\\x.html", "reveal")).rejects.toThrow(
      "Attachment was not found.",
    );
  });

  it("checks queue, interrupt and prompt requests", async () => {
    await expect(invoke(IPC_CHANNELS.agentCancelQueuedMessage, 1)).rejects.toThrow(
      "Invalid queue cancellation request.",
    );
    await expect(invoke(IPC_CHANNELS.agentCancelQueuedMessage, { botId: "b" })).rejects.toThrow(
      "deliveryId is required.",
    );
    await invoke(IPC_CHANNELS.agentCancelQueuedMessage, { botId: "b", deliveryId: "d" });
    expect(callsTo("agent-service.AgentService#.cancelQueuedMessage").at(-1)).toEqual(["b", "d"]);
    await expect(invoke(IPC_CHANNELS.agentSetQueuePaused, { botId: "b" })).rejects.toThrow(
      "Invalid queue pause request.",
    );
    await invoke(IPC_CHANNELS.agentSetQueuePaused, { botId: "b", paused: true });
    expect(callsTo("agent-service.AgentService#.setQueuePaused").at(-1)).toEqual(["b", true]);
    await expect(invoke(IPC_CHANNELS.agentInterrupt, null)).rejects.toThrow(
      "Invalid interrupt request.",
    );
    await invoke(IPC_CHANNELS.agentInterrupt, { botId: "b", turnId: "t" });
    expect(callsTo("agent-service.AgentService#.interrupt").at(-1)).toEqual(["b", "t"]);
    await expect(invoke(IPC_CHANNELS.agentRespondToPrompt, { answers: {} })).rejects.toThrow(
      "Invalid prompt response.",
    );
    await expect(invoke(IPC_CHANNELS.agentRespondToPrompt, { requestId: 1 })).rejects.toThrow(
      "Prompt answers are required.",
    );
    await expect(
      invoke(IPC_CHANNELS.agentRespondToPrompt, { requestId: 1, answers: { q: "a" } }),
    ).rejects.toThrow("Invalid prompt answer.");
    await invoke(IPC_CHANNELS.agentRespondToPrompt, { requestId: 7, answers: { q: ["a"] } });
    expect(callsTo("agent-service.AgentService#.respondToPrompt").at(-1)).toEqual([
      { requestId: 7, answers: { q: ["a"] } },
    ]);
  });

  it("requires ids for single-id coworker requests", async () => {
    for (const [channel, field] of [
      [IPC_CHANNELS.agentDeleteBot, "botId"],
      [IPC_CHANNELS.agentReadConversation, "botId"],
      [IPC_CHANNELS.agentListQueue, "botId"],
      [IPC_CHANNELS.agentDiscardDraftAttachment, "attachmentId"],
      [IPC_CHANNELS.browserActivate, "tabId"],
      [IPC_CHANNELS.browserClose, "tabId"],
    ] as const) {
      await expect(invoke(channel, "")).rejects.toThrow(`${field} is required.`);
    }
  });

  it("checks browser open requests", async () => {
    const open = (input: unknown) => invoke(IPC_CHANNELS.browserOpen, input);
    await expect(open("https://x")).rejects.toThrow("Invalid browser open request.");
    await expect(open({})).rejects.toThrow("url is required.");
    await expect(open({ url: "https://x", ownerBotId: "" })).rejects.toThrow(
      "ownerBotId is required.",
    );
    await open({ url: "https://x" });
    expect(callsTo("browser-factory.createCoworkerBrowser().open").at(-1)).toEqual([
      "https://x",
      null,
      null,
    ]);
    await open({ url: "https://y", ownerThreadId: "t", ownerBotId: "b", tabId: "" });
    expect(callsTo("browser-factory.createCoworkerBrowser().open").at(-1)).toEqual([
      "https://y",
      "t",
      "b",
    ]);
  });

  it("checks browser visibility and bounds", async () => {
    const show = (input: unknown) => invoke(IPC_CHANNELS.browserSetVisible, input);
    await expect(show({})).rejects.toThrow("Invalid browser visibility request.");
    await expect(show({ visible: true, bounds: [] })).rejects.toThrow("Invalid browser bounds.");
    await expect(
      show({ visible: true, bounds: { x: 0, y: 0, width: Number.NaN, height: 1 } }),
    ).rejects.toThrow("Invalid browser bound: width.");
    await expect(show({ visible: true, botId: "" })).rejects.toThrow("botId is required.");
    await show({
      visible: true,
      bounds: { x: 1, y: 2, width: 3, height: 4, z: 9 },
      botId: null,
      threadId: "t",
    });
    expect(callsTo("browser-factory.createCoworkerBrowser().setVisible").at(-1)).toEqual([
      { visible: true, bounds: { x: 1, y: 2, width: 3, height: 4 }, botId: null, threadId: "t" },
    ]);
    await show({ visible: false });
    expect(callsTo("browser-factory.createCoworkerBrowser().setVisible").at(-1)).toEqual([
      { visible: false, bounds: undefined },
    ]);
  });
});

describe("start-up on macOS", () => {
  beforeAll(async () => {
    await startApp({ platform: "darwin" });
  });

  it("does not set a Windows app ID and uses the hidden title bar", () => {
    expect(callsTo("app.setAppUserModelId")).toEqual([]);
    expect(firstWindow().options).toMatchObject({
      titleBarStyle: "hidden",
      trafficLightPosition: { x: 13, y: 14 },
    });
  });

  it("builds the app menu with Stop all agents and Check for Updates", () => {
    const template = callsTo("electron.Menu.buildFromTemplate")[0]?.[0] as Array<
      Record<string, unknown>
    >;
    expect(template.map((item) => item.role)).toEqual([
      "appMenu",
      "editMenu",
      "viewMenu",
      "windowMenu",
    ]);
    const submenu = template[0]?.submenu as Array<Record<string, unknown>>;
    expect(submenu.map((item) => item.label ?? item.role ?? item.type)).toEqual([
      "Stop all agents",
      "separator",
      "Check for Updates…",
      "separator",
      "hide",
      "hideOthers",
      "unhide",
      "separator",
      "quit",
    ]);
    expect(submenu[0]?.accelerator).toBe("CommandOrControl+.");
    const click = (index: number) => {
      const action = submenu[index]?.click;
      if (typeof action !== "function") throw new Error(`menu item ${index} has no action`);
      action();
    };
    const stops = callsTo("agent-service.AgentService#.interruptAll").length;
    click(0);
    expect(callsTo("agent-service.AgentService#.interruptAll").length).toBe(stops + 1);
    const checks = callsTo("update-service.UpdateService#.checkForUpdates").length;
    click(2);
    expect(callsTo("update-service.UpdateService#.checkForUpdates").length).toBe(checks + 1);
  });

  it("hides the window instead of closing it while not quitting", () => {
    const window = firstWindow();
    window.log.length = 0;
    const event = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    window.emit("close", event);
    expect(event.prevented).toBe(true);
    expect(window.log).toContain("hide");
  });

  it("keeps running when every window is closed", () => {
    const before = callsTo("app.quit").length;
    appListener("window-all-closed")();
    expect(callsTo("app.quit").length).toBe(before);
  });

  it("reads the screen-recording and accessibility permissions", async () => {
    h.state.screenAccess = "granted";
    h.state.trustedAccessibility = true;
    expect(await invoke(IPC_CHANNELS.getMacPermissions)).toEqual({
      screenRecording: "granted",
      accessibility: "granted",
    });
    h.state.trustedAccessibility = false;
    expect(await invoke(IPC_CHANNELS.getMacPermissions)).toEqual({
      screenRecording: "granted",
      accessibility: "not-determined",
    });
  });

  it("asks for screen recording the right way for each state", async () => {
    h.state.screenAccess = "not-determined";
    await invoke(IPC_CHANNELS.requestMacPermission, "screen-recording");
    expect(callsTo("desktopCapturer.getSources").at(-1)).toEqual([
      { types: ["screen"], thumbnailSize: { width: 0, height: 0 } },
    ]);
    h.state.screenAccess = "denied";
    await invoke(IPC_CHANNELS.requestMacPermission, "screen-recording");
    expect(callsTo("shell.openExternal").at(-1)).toEqual([
      "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
    ]);
  });

  it("prompts for accessibility and opens its settings pane when still off", async () => {
    h.state.trustedAccessibility = false;
    await invoke(IPC_CHANNELS.requestMacPermission, "accessibility");
    expect(callsTo("systemPreferences.isTrustedAccessibilityClient")).toContainEqual([true]);
    expect(callsTo("shell.openExternal").at(-1)).toEqual([
      "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
    ]);
  });
});

describe("other start-up situations", () => {
  it("leaves at once when another copy holds the lock", async () => {
    await startApp({ platform: "win32", lock: false, waitFor: "none" });
    expect(callsTo("app.exit")).toContainEqual([0]);
    expect(callsTo("app.quit").length).toBeGreaterThan(0);
    expect(callsTo("app.whenReady")).toEqual([]);
  });

  it("shows the start-up error box and quits when start-up fails", async () => {
    await startApp({ platform: "win32", failStart: true, waitFor: "error" });
    expect(callsTo("dialog.showErrorBox")).toEqual([
      [
        "Sahkarmi couldn’t start",
        "coworker list is locked\n\nYour local data was not reset or overwritten. See the troubleshooting guide for recovery steps.",
      ],
    ]);
    expect(callsTo("app.quit").length).toBeGreaterThan(0);
  });

  it("uses the installed app ID and a CSP without dev sources when packaged", async () => {
    const resources = join(root, "resources");
    await mkdir(resources, { recursive: true });
    const previous = Object.getOwnPropertyDescriptor(process, "resourcesPath");
    Object.defineProperty(process, "resourcesPath", { value: resources, configurable: true });
    try {
      await startApp({ platform: "win32", packaged: true, waitFor: "none" });
      await waitFor(
        () => callsTo("electron.session.defaultSession.webRequest.onHeadersReceived").length > 0,
        "the CSP",
      );
      expect(callsTo("app.setAppUserModelId")).toEqual([["in.sahkarmi.desktop"]]);
      expect(callsTo("app.setPath").some((args) => args[0] === "userData")).toBe(false);
      const listener = callsTo(
        "electron.session.defaultSession.webRequest.onHeadersReceived",
      )[0]?.[0] as Fn;
      let csp = "";
      listener({ responseHeaders: {} }, (value: { responseHeaders: Record<string, string[]> }) => {
        csp = value.responseHeaders["Content-Security-Policy"]?.[0] ?? "";
      });
      expect(csp).toContain("connect-src 'self'; object-src 'none'");
      expect(csp).not.toContain("localhost");
    } finally {
      if (previous) Object.defineProperty(process, "resourcesPath", previous);
      else Reflect.deleteProperty(process, "resourcesPath");
    }
  });
});
