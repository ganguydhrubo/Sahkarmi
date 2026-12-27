import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MEETING_NOTES_DESCRIPTION } from "./browser-host/meeting-notes";
import { WAIT_DESCRIPTION } from "./browser-host/page-wait";
import old from "./fixtures/data-0.42.json";

// A small stand-in for the parts of Electron the built-in browser touches. Every page is a fake
// that records what was asked of it, so the browser's behaviour can be checked without a window.
const fake = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => unknown;

  class Emitter {
    readonly handlers = new Map<string, Handler[]>();
    on(event: string, handler: Handler): this {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
      return this;
    }
    once(event: string, handler: Handler): this {
      const wrapped: Handler = (...args) => {
        this.off(event, wrapped);
        return handler(...args);
      };
      return this.on(event, wrapped);
    }
    off(event: string, handler: Handler): this {
      this.handlers.set(
        event,
        (this.handlers.get(event) ?? []).filter((candidate) => candidate !== handler),
      );
      return this;
    }
    emit(event: string, ...args: unknown[]): unknown[] {
      return [...(this.handlers.get(event) ?? [])].map((handler) => handler(...args));
    }
  }

  const state = {
    failing: new Set<string>(),
    languages: ["en-IN", "hi"] as string[],
    /** What a page's script returns, by what the script looks like. */
    pageAnswer: (_script: string): unknown => undefined,
    scripts: [] as string[],
    sessions: new Map<string, FakeSession>(),
    views: [] as FakeView[],
    windows: [] as { seen: unknown[]; closed: boolean; options: Record<string, unknown> }[],
  };

  class FakeSession extends Emitter {
    agent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Sahkarmi/0.40.0 Chrome/146.0.0.0 Electron/43.4.0 Safari/537.36";
    languageList = "";
    beforeSend: Handler | null = null;
    permissionRequest: Handler | null = null;
    permissionCheck: Handler | null = null;
    displayMedia: Handler | null = null;
    constructor(readonly partition: string) {
      super();
    }
    getUserAgent(): string {
      return this.agent;
    }
    setUserAgent(agent: string, languages: string): void {
      this.agent = agent;
      this.languageList = languages;
    }
    readonly webRequest = {
      onBeforeSendHeaders: (handler: Handler) => {
        this.beforeSend = handler;
      },
    };
    setPermissionRequestHandler(handler: Handler): void {
      this.permissionRequest = handler;
    }
    setPermissionCheckHandler(handler: Handler): void {
      this.permissionCheck = handler;
    }
    setDisplayMediaRequestHandler(handler: Handler): void {
      this.displayMedia = handler;
    }
    readonly cookies = Object.assign(new Emitter(), {
      get: async () => [],
      set: async () => undefined,
      flushStore: async () => undefined,
    });
    getCacheSize = async () => 0;
    clearCache = async () => undefined;
    clearCodeCaches = async () => undefined;
    clearStorageData = async () => undefined;
  }

  class FakeContents extends Emitter {
    url = "";
    title = "";
    destroyed = false;
    loads: Array<{ url: string; options: unknown }> = [];
    reloads = 0;
    windowOpen: Handler | null = null;
    readonly navigationHistory = {
      canGoBack: () => false,
      canGoForward: () => false,
      goBack: () => undefined,
      goForward: () => undefined,
    };
    readonly debugger = {
      isAttached: () => false,
      attach: () => undefined,
      detach: () => undefined,
      sendCommand: async () => ({}),
      on: () => undefined,
      off: () => undefined,
    };
    constructor(readonly session: FakeSession) {
      super();
    }
    async loadURL(url: string, options?: unknown): Promise<void> {
      this.loads.push({ url, options });
      if (state.failing.has(url)) throw new Error("boom");
      this.url = url;
      this.emit("did-start-loading");
      this.emit("did-navigate", {}, url, 200);
      this.emit("did-stop-loading");
    }
    getURL(): string {
      return this.url;
    }
    getTitle(): string {
      return this.title;
    }
    isLoading(): boolean {
      return false;
    }
    isDestroyed(): boolean {
      return this.destroyed;
    }
    close(): void {
      this.destroyed = true;
      this.emit("destroyed");
    }
    setWindowOpenHandler(handler: Handler): void {
      this.windowOpen = handler;
    }
    async executeJavaScript(script: string): Promise<unknown> {
      state.scripts.push(script);
      return state.pageAnswer(script);
    }
    reload(): void {
      this.reloads += 1;
    }
    invalidate(): void {}
    focus(): void {}
    setBackgroundThrottling(): void {}
    setAudioMuted(): void {}
    isAudioMuted(): boolean {
      return false;
    }
    isCurrentlyAudible(): boolean {
      return false;
    }
    isOffscreen(): boolean {
      return false;
    }
  }

  class FakeView {
    readonly webContents: FakeContents;
    background = "";
    visible = true;
    bounds = { x: 0, y: 0, width: 0, height: 0 };
    constructor(readonly options: { webPreferences: Record<string, unknown> }) {
      this.webContents = new FakeContents(options.webPreferences.session as FakeSession);
      state.views.push(this);
    }
    setBackgroundColor(color: string): void {
      this.background = color;
    }
    setVisible(visible: boolean): void {
      this.visible = visible;
    }
    getVisible(): boolean {
      return this.visible;
    }
    setBounds(bounds: { x: number; y: number; width: number; height: number }): void {
      this.bounds = bounds;
    }
    getBounds() {
      return this.bounds;
    }
  }

  const electron = {
    app: {
      getName: () => "Sahkarmi",
      getPreferredSystemLanguages: () => state.languages,
      getLocale: () => "en-US",
    },
    session: {
      fromPartition: (partition: string) => {
        let found = state.sessions.get(partition);
        if (!found) {
          found = new FakeSession(partition);
          state.sessions.set(partition, found);
        }
        return found;
      },
    },
    WebContentsView: FakeView,
    BrowserWindow: class {
      readonly seen: unknown[] = [];
      readonly contentView = {
        addChildView: (view: unknown) => this.seen.push(view),
        removeChildView: () => undefined,
      };
      closed = false;
      constructor(readonly options: Record<string, unknown>) {
        state.windows.push(this);
      }
      showInactive(): void {}
      destroy(): void {
        this.closed = true;
      }
    },
    webContents: { fromFrame: () => null },
    clipboard: { readText: () => "" },
    desktopCapturer: { getSources: async () => [] },
    Menu: { buildFromTemplate: () => ({ popup: () => undefined }) },
  };

  return { state, electron, FakeView, FakeContents, FakeSession };
});

vi.mock("electron", () => fake.electron);

const host = await import("./browser-host");
const { ACT_DESCRIPTION, OPEN_DESCRIPTION, SCREENSHOT_DESCRIPTION, SNAPSHOT_DESCRIPTION } =
  await import("./browser-act");
const {
  ANY_REVISION,
  BROWSER_DYNAMIC_TOOLS,
  BrowserControlTracker,
  BrowserHost,
  SAHKARMI_BROWSER_NAMESPACE,
  browserUserAgent,
  delay,
  isAllowedMainUrl,
  isInputPoint,
  idleSleepAfter,
  isEmptyPage,
  isPersistableBrowserUrl,
  isSnapshotElement,
  normalizeBrowserUrl,
  readBrowserState,
  runBrowserTool,
  snapshotScript,
  uniqueDownloadPath,
  validateBounds,
  withTimeout,
} = host;

type ToolCall = Parameters<typeof runBrowserTool>[2];
type ToolTarget = Parameters<typeof runBrowserTool>[0];
type FakeViewT = InstanceType<typeof fake.FakeView>;
type FakeSessionT = InstanceType<typeof fake.FakeSession>;

const scratch = mkdtempSync(join(tmpdir(), "sahkarmi-browser-host-test-"));
let folderCount = 0;
function freshFolder(): string {
  folderCount += 1;
  const folder = join(scratch, `case-${folderCount}`);
  mkdirSync(folder, { recursive: true });
  return folder;
}

function call(tool: string, args: unknown, extra: Partial<ToolCall> = {}): ToolCall {
  return {
    threadId: "thread-a",
    turnId: "turn-1",
    callId: "call-1",
    namespace: SAHKARMI_BROWSER_NAMESPACE,
    tool,
    arguments: args,
    ...extra,
  };
}

function textOf(result: { contentItems: Array<Record<string, unknown>> }): string {
  const first = result.contentItems[0];
  return first && typeof first.text === "string" ? first.text : "";
}

// ---------------------------------------------------------------------------------------------
// The tool list the coworker's runtime sees.

describe("the sahkarmi_browser tool list", () => {
  const target = (props: Record<string, unknown>, required: string[]) => ({
    type: "object",
    properties: props,
    required,
    additionalProperties: false,
  });

  it("is one namespace with eight tools and exact argument schemas", () => {
    expect(SAHKARMI_BROWSER_NAMESPACE).toBe("sahkarmi_browser");
    expect(BROWSER_DYNAMIC_TOOLS).toEqual([
      {
        type: "namespace",
        name: "sahkarmi_browser",
        description: expect.stringContaining(
          "Operate Sahkarmi's private, persistent local browser.",
        ),
        tools: [
          {
            type: "function",
            name: "open",
            description: OPEN_DESCRIPTION,
            inputSchema: target({ url: { type: "string" }, show: { type: "boolean" } }, ["url"]),
          },
          {
            type: "function",
            name: "list_tabs",
            description: "List the browser tabs.",
            inputSchema: { type: "object", properties: {}, additionalProperties: false },
          },
          {
            type: "function",
            name: "snapshot",
            description: SNAPSHOT_DESCRIPTION,
            inputSchema: target(
              { tabId: { type: "string" }, offset: { type: "integer", minimum: 0 } },
              ["tabId"],
            ),
          },
          {
            type: "function",
            name: "act",
            description: ACT_DESCRIPTION,
            inputSchema: target(
              {
                tabId: { type: "string" },
                revision: { type: "integer" },
                snapshot: { type: "boolean" },
                action: {
                  type: "object",
                  properties: {
                    type: {
                      type: "string",
                      enum: [
                        "click",
                        "type",
                        "key",
                        "paste",
                        "scroll",
                        "upload",
                        "back",
                        "forward",
                        "reload",
                      ],
                    },
                    ref: { type: "string" },
                    paths: { type: "array", items: { type: "string" } },
                    text: { type: "string" },
                    submit: { type: "boolean" },
                    key: { type: "string" },
                    deltaY: { type: "number" },
                  },
                  required: ["type"],
                  additionalProperties: false,
                },
              },
              ["tabId", "revision", "action"],
            ),
          },
          {
            type: "function",
            name: "screenshot",
            description: SCREENSHOT_DESCRIPTION,
            inputSchema: target({ tabId: { type: "string" }, ref: { type: "string" } }, ["tabId"]),
          },
          {
            type: "function",
            name: "wait",
            description: WAIT_DESCRIPTION,
            inputSchema: target(
              {
                tabId: { type: "string" },
                text: { type: "string" },
                gone: { type: "string" },
                element: { type: "string" },
                download: { type: "boolean" },
                minutes: { type: "number" },
                ownerLimit: { type: "boolean" },
              },
              ["tabId"],
            ),
          },
          {
            type: "function",
            name: "close_tab",
            description: "Close a browser tab.",
            inputSchema: target({ tabId: { type: "string" } }, ["tabId"]),
          },
          {
            type: "function",
            name: "meeting_notes",
            description: MEETING_NOTES_DESCRIPTION,
            inputSchema: target(
              {
                tabId: { type: "string" },
                action: { type: "string", enum: ["start", "read", "stop"] },
              },
              ["tabId", "action"],
            ),
          },
        ],
      },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// Addresses, identity, bounds and other pure helpers.

describe("web addresses", () => {
  it("adds https:// to a bare host and returns the normalised address", () => {
    expect(normalizeBrowserUrl("  example.com  ")).toBe("https://example.com/");
    expect(normalizeBrowserUrl("http://Example.com/a b")).toBe("http://example.com/a%20b");
    // "localhost:3000" reads as a scheme of its own, so it is refused like any other scheme.
    expect(() => normalizeBrowserUrl("localhost:3000/x")).toThrow("Only HTTP(S)");
  });

  it("refuses an empty address and anything that is not http or https", () => {
    expect(() => normalizeBrowserUrl("   ")).toThrow("A browser URL is required.");
    expect(() => normalizeBrowserUrl("file:///C:/secret.txt")).toThrow(
      "Only HTTP(S) browser URLs are allowed.",
    );
    expect(() => normalizeBrowserUrl("javascript:alert(1)")).toThrow(
      "Only HTTP(S) browser URLs are allowed.",
    );
  });

  it("keeps only http(s) pages, and lets a page navigate to about:blank too", () => {
    expect(isPersistableBrowserUrl("https://a.test/x")).toBe(true);
    expect(isPersistableBrowserUrl("http://a.test")).toBe(true);
    expect(isPersistableBrowserUrl("about:blank")).toBe(false);
    expect(isPersistableBrowserUrl("not a url")).toBe(false);
    expect(isAllowedMainUrl("about:blank")).toBe(true);
    expect(isAllowedMainUrl("https://a.test/")).toBe(true);
    expect(isAllowedMainUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedMainUrl("chrome://settings")).toBe(false);
  });
});

describe("the browser's User-Agent", () => {
  const raw =
    "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) sahkarmi/1.2.3 Chrome/146.0.0.0 Electron/43.4.0 Safari/537.36";

  it("removes the Electron and app product tokens, whatever their case", () => {
    expect(browserUserAgent(raw)).toBe(
      "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
    );
    expect(browserUserAgent(raw, "https://mail.google.com/")).not.toContain("Electron");
  });

  it("puts the real Electron token back for Google's sign-in host only", () => {
    const agent = browserUserAgent(raw, "https://accounts.google.com./signin");
    expect(agent).toContain(`Chrome/146.0.0.0 Electron/${process.versions.electron} Safari`);
    expect(agent.toLowerCase()).not.toContain("sahkarmi");
  });
});

describe("page bounds from the renderer", () => {
  it("refuses bounds that are not finite numbers", () => {
    expect(() => validateBounds({ x: 0, y: 0, width: Number.NaN, height: 10 })).toThrow(
      "Invalid browser bounds.",
    );
    expect(() =>
      validateBounds({ x: 0, y: Number.POSITIVE_INFINITY, width: 10, height: 10 }),
    ).toThrow("Invalid browser bounds.");
  });

  it("snaps to whole pixels, clamps at the origin and is never empty", () => {
    expect(validateBounds({ x: -4.2, y: 7.6, width: 50.2, height: 0 })).toEqual({
      x: 0,
      y: 7,
      width: 46,
      height: 1,
    });
    expect(validateBounds({ x: 3, y: 4, width: 100.0000123, height: 20 })).toEqual({
      x: 3,
      y: 4,
      width: 100,
      height: 20,
    });
  });

  it("scales CSS pixels by the window zoom, ignoring a zoom that is not positive", () => {
    expect(validateBounds({ x: 10, y: 10, width: 100, height: 50 }, 1.5)).toEqual({
      x: 15,
      y: 15,
      width: 150,
      height: 75,
    });
    expect(validateBounds({ x: 10, y: 10, width: 100, height: 50 }, 0)).toEqual({
      x: 10,
      y: 10,
      width: 100,
      height: 50,
    });
  });
});

describe("small helpers other browser code shares", () => {
  it("accepts only a finite point as a click target", () => {
    expect(isInputPoint({ x: 1, y: 2 })).toBe(true);
    expect(isInputPoint({ x: 1, y: 2, direct: true })).toBe(true);
    expect(isInputPoint({ x: Number.NaN, y: 2 })).toBe(false);
    expect(isInputPoint({ x: "1", y: 2 })).toBe(false);
    expect(isInputPoint(null)).toBe(false);
  });

  it("accepts only complete snapshot elements", () => {
    const element = { ref: "1:0", tag: "a", role: null, name: "Home", disabled: false };
    expect(isSnapshotElement(element)).toBe(true);
    expect(isSnapshotElement({ ...element, role: "link" })).toBe(true);
    expect(isSnapshotElement({ ...element, role: undefined })).toBe(false);
    expect(isSnapshotElement({ ...element, disabled: "no" })).toBe(false);
    expect(isSnapshotElement({ ...element, name: 3 })).toBe(false);
  });

  it("names downloads uniquely inside the downloads folder", () => {
    const folder = freshFolder();
    expect(uniqueDownloadPath(folder, "report.pdf", new Set())).toBe(join(folder, "report.pdf"));
    writeFileSync(join(folder, "report.pdf"), "x");
    expect(uniqueDownloadPath(folder, "report.pdf", new Set())).toBe(
      join(folder, "report (2).pdf"),
    );
    expect(
      uniqueDownloadPath(folder, "report.pdf", new Set([join(folder, "report (2).pdf")])),
    ).toBe(join(folder, "report (3).pdf"));
    expect(uniqueDownloadPath(folder, "README", new Set([join(folder, "README")]))).toBe(
      join(folder, "README (2)"),
    );
  });

  it("waits, and gives up with the caller's message after the time limit", async () => {
    vi.useFakeTimers();
    try {
      const never = new Promise<string>(() => undefined);
      const timed = withTimeout(never, 10_000, "Browser snapshot timed out.");
      const outcome = expect(timed).rejects.toThrow("Browser snapshot timed out.");
      await vi.advanceTimersByTimeAsync(10_000);
      await outcome;
      await expect(withTimeout(Promise.resolve(7), 10, "late")).resolves.toBe(7);
      let done = false;
      void delay(300).then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(299);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The saved tab list (browser-tabs state file).

describe("reading the saved tabs", () => {
  const empty = { version: 1, activeTabId: null, tabs: [] };

  it("reads a file in the stored format unchanged", async () => {
    const path = join(freshFolder(), "browser-state.json");
    const stored = {
      version: 1,
      activeTabId: "tab-2",
      tabs: [
        { id: "tab-1", url: "https://example.com/", ownerThreadId: null, ownerBotId: null },
        {
          id: "tab-2",
          url: "https://www.facebook.com/messages",
          ownerThreadId: "thread-9",
          ownerBotId: "bot-x1",
        },
      ],
    };
    writeFileSync(path, `${JSON.stringify(stored)}\n`);
    expect(await readBrowserState(path)).toEqual(stored);
  });

  it("starts empty when the file is missing, unreadable JSON or another version", async () => {
    const folder = freshFolder();
    expect(await readBrowserState(join(folder, "none.json"))).toEqual(empty);
    writeFileSync(join(folder, "bad.json"), "{not json");
    expect(await readBrowserState(join(folder, "bad.json"))).toEqual(empty);
    writeFileSync(join(folder, "v2.json"), JSON.stringify({ version: 2, tabs: [] }));
    expect(await readBrowserState(join(folder, "v2.json"))).toEqual(empty);
  });

  it("drops broken and duplicate tabs, strips sign-in details and checks the active id", async () => {
    const path = join(freshFolder(), "state.json");
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        activeTabId: 42,
        tabs: [
          { id: "a", url: "https://user:pw@site.test/x", ownerThreadId: null, ownerBotId: null },
          { id: "a", url: "https://other.test/", ownerThreadId: null, ownerBotId: null },
          { id: "", url: "https://site.test/", ownerThreadId: null, ownerBotId: null },
          { id: "b", url: "file:///C:/x", ownerThreadId: null, ownerBotId: null },
          { id: "c", url: "https://site.test/", ownerThreadId: 5, ownerBotId: null },
          { id: "d", url: "https://site.test/", ownerThreadId: null, ownerBotId: false },
          "junk",
          { id: "e", url: "http://plain.test/", ownerThreadId: "t", ownerBotId: "bot-1" },
        ],
      }),
    );
    expect(await readBrowserState(path)).toEqual({
      version: 1,
      activeTabId: null,
      tabs: [
        { id: "a", url: "https://site.test/x", ownerThreadId: null, ownerBotId: null },
        { id: "e", url: "http://plain.test/", ownerThreadId: "t", ownerBotId: "bot-1" },
      ],
    });
  });

  it("treats a tabs field that is not a list as no tabs", async () => {
    const path = join(freshFolder(), "state.json");
    writeFileSync(path, JSON.stringify({ version: 1, activeTabId: "x", tabs: "nope" }));
    expect(await readBrowserState(path)).toEqual({ version: 1, activeTabId: "x", tabs: [] });
  });

  it("passes on any other read error", async () => {
    await expect(readBrowserState(freshFolder())).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------------------------
// The page script that reads a snapshot, run in this test's DOM.

describe("the snapshot page script", () => {
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "innerText", {
      configurable: true,
      get(this: HTMLElement) {
        return this.textContent ?? "";
      },
    });
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const size = this.dataset.size === "0" ? 0 : 10;
      return { x: 0, y: 0, left: 0, top: 0, width: size, height: size } as DOMRect;
    };
  });
  afterAll(() => {
    HTMLElement.prototype.getBoundingClientRect = originalRect;
    Reflect.deleteProperty(HTMLElement.prototype, "innerText");
  });

  const run = (revision: number) =>
    new Function(`return ${snapshotScript(revision)};`)() as {
      title: string;
      url: string;
      text: string;
      elements: Array<{
        ref: string;
        tag: string;
        role: string | null;
        name: string;
        disabled: boolean;
      }>;
    };

  it("stamps each visible control with revision:index and names it", () => {
    document.title = "Sign in";
    document.body.innerHTML = `
      <button aria-label="Close" title="t">x</button>
      <a href="#" title="Help">?</a>
      <input placeholder="Email" value="me@x.test">
      <input id="pw" type="password" value="hunter2">
      <div role="tab" aria-disabled="true">Inbox</div>
      <button disabled>Pay</button>
      <button style="display:none">Hidden</button>
      <button data-size="0">Empty</button>
      <span tabindex="0">Focusable</span>`;
    const page = run(7);
    expect(page.title).toBe("Sign in");
    expect(page.url).toBe(location.href);
    expect(page.elements).toEqual([
      { ref: "7:0", tag: "button", role: null, name: "Close", disabled: false },
      { ref: "7:1", tag: "a", role: null, name: "Help", disabled: false },
      { ref: "7:2", tag: "input", role: null, name: "Email", disabled: false },
      { ref: "7:3", tag: "input", role: null, name: "", disabled: false },
      { ref: "7:4", tag: "div", role: "tab", name: "Inbox", disabled: true },
      { ref: "7:5", tag: "button", role: null, name: "Pay", disabled: true },
      { ref: "7:6", tag: "span", role: null, name: "Focusable", disabled: false },
    ]);
    expect(document.querySelector("#pw")?.getAttribute("data-sahkarmi-ref")).toBe("7:3");
    expect(page.text).toContain("Inbox");
  });

  it("moves the stamps to the new revision and stops at 500 elements", () => {
    document.body.innerHTML = `${"<button>b</button>".repeat(510)}<p>${"z".repeat(100_050)}</p>`;
    run(1);
    const page = run(2);
    expect(page.elements).toHaveLength(500);
    expect(page.elements[499]?.ref).toBe("2:499");
    expect(document.querySelectorAll('[data-sahkarmi-ref^="1:"]')).toHaveLength(0);
    expect(document.querySelectorAll("[data-sahkarmi-ref]")).toHaveLength(500);
    expect(page.text.length).toBe(100_000);
  });
});

// ---------------------------------------------------------------------------------------------
// Which coworker turn drives the browser (shown on the tabs and in the chat).

describe("browser control sessions", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows a call as acting, then waiting, then gone after the grace time", () => {
    const tracker = new BrowserControlTracker();
    const states: unknown[] = [];
    tracker.onChanged((state) => states.push(state));
    const params = call("act", { tabId: "tab-1", action: { type: "click", ref: "1:0" } });
    tracker.begin(params, params.arguments as Record<string, unknown>);
    const [session] = tracker.getState().sessions;
    expect(session).toEqual({
      id: "thread-a:turn-1",
      threadId: "thread-a",
      turnId: "turn-1",
      callId: "call-1",
      tabId: "tab-1",
      action: "click",
      phase: "acting",
      startedAt: expect.any(String),
    });
    tracker.finish(params);
    expect(tracker.getState().sessions[0]?.phase).toBe("waiting");
    vi.advanceTimersByTime(BrowserHost.CONTROL_IDLE_GRACE_MS - 1);
    expect(tracker.getState().sessions).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(tracker.getState().sessions).toEqual([]);
    expect(states).toHaveLength(3);
    expect(BrowserHost.CONTROL_IDLE_GRACE_MS).toBe(1_200);
  });

  it("names the action of every tool and keeps the first start time of a turn", () => {
    const tracker = new BrowserControlTracker();
    const actionOf = (tool: string, args: Record<string, unknown> = {}) => {
      tracker.begin(call(tool, args), args);
      return tracker.getState().sessions[0]?.action;
    };
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    expect(actionOf("open")).toBe("open");
    vi.setSystemTime(new Date("2026-01-01T00:00:05.000Z"));
    expect(actionOf("list_tabs")).toBe("list-tabs");
    expect(actionOf("snapshot")).toBe("snapshot");
    expect(actionOf("screenshot")).toBe("screenshot");
    expect(actionOf("close_tab")).toBe("close-tab");
    for (const type of [
      "click",
      "type",
      "key",
      "paste",
      "scroll",
      "upload",
      "back",
      "forward",
      "reload",
    ]) {
      expect(actionOf("act", { action: { type } })).toBe(type);
    }
    expect(actionOf("act", { action: { type: "hover" } })).toBe("snapshot");
    expect(actionOf("act", {})).toBe("snapshot");
    expect(actionOf("mystery")).toBe("snapshot");
    expect(tracker.getState().sessions).toHaveLength(1);
    expect(tracker.getState().sessions[0]?.startedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(tracker.getState().sessions[0]?.tabId).toBeNull();
  });

  it("ignores a finish or tab update from an older call of the same turn", () => {
    const tracker = new BrowserControlTracker();
    tracker.begin(call("open", {}, { callId: "old" }), {});
    tracker.begin(call("snapshot", { tabId: "t" }, { callId: "new" }), { tabId: "t" });
    tracker.finish(call("open", {}, { callId: "old" }));
    tracker.updateTab(call("open", {}, { callId: "old" }), "other");
    expect(tracker.getState().sessions[0]).toMatchObject({ phase: "acting", tabId: "t" });
    tracker.updateTab(call("snapshot", {}, { callId: "new" }), "tab-9");
    expect(tracker.getState().sessions[0]?.tabId).toBe("tab-9");
  });

  it("a new call in the waiting time keeps the session; end and clear remove at once", () => {
    const tracker = new BrowserControlTracker();
    const first = call("snapshot", { tabId: "t" });
    tracker.begin(first, { tabId: "t" });
    tracker.finish(first);
    const second = call("snapshot", { tabId: "t" }, { callId: "call-2" });
    tracker.begin(second, { tabId: "t" });
    vi.advanceTimersByTime(5_000);
    expect(tracker.getState().sessions[0]?.phase).toBe("acting");

    tracker.begin(call("open", {}, { threadId: "thread-b" }), {});
    const listener = vi.fn();
    const stop = tracker.onChanged(listener);
    tracker.end("thread-a", "turn-1");
    expect(tracker.getState().sessions.map((session) => session.threadId)).toEqual(["thread-b"]);
    tracker.end("thread-a", "turn-1");
    expect(listener).toHaveBeenCalledTimes(1);
    tracker.clear();
    expect(tracker.getState().sessions).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
    tracker.clear();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    tracker.begin(first, {});
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("lists sessions oldest first, as copies", () => {
    const tracker = new BrowserControlTracker();
    vi.setSystemTime(new Date("2026-01-01T00:00:09.000Z"));
    tracker.begin(call("open", {}, { threadId: "late" }), {});
    vi.setSystemTime(new Date("2026-01-01T00:00:01.000Z"));
    tracker.begin(call("open", {}, { threadId: "early" }), {});
    const state = tracker.getState();
    expect(state.sessions.map((session) => session.threadId)).toEqual(["early", "late"]);
    (state.sessions[0] as { phase: string }).phase = "waiting";
    expect(tracker.getState().sessions[0]?.phase).toBe("acting");
  });
});

// ---------------------------------------------------------------------------------------------
// One tool call, run against any browser engine.

describe("running a browser tool call", () => {
  function engine(overrides: Partial<Record<keyof ToolTarget, unknown>> = {}) {
    const calls: unknown[][] = [];
    const tab = {
      id: "tab-1",
      title: "T",
      url: "https://a.test/",
      loading: false,
      ownerThreadId: "thread-a",
      ownerBotId: null,
    };
    const target = {
      activeTabId: "tab-1",
      listTabs: () => [tab],
      open: async (...args: unknown[]) => {
        calls.push(["open", ...args]);
        return { ...tab, id: "tab-new" };
      },
      snapshot: async (...args: unknown[]) => {
        calls.push(["snapshot", ...args]);
        return { tabId: "tab-1", revision: 3, title: "T", url: tab.url, text: "hi", elements: [] };
      },
      act: async (...args: unknown[]) => {
        calls.push(["act", ...args]);
        return { tabId: "tab-1", revision: 4, title: "T", url: tab.url, text: "", elements: [] };
      },
      screenshot: async (...args: unknown[]) => {
        calls.push(["screenshot", ...args]);
        return "data:image/jpeg;base64,AAAA";
      },
      close: async (...args: unknown[]) => {
        calls.push(["close", ...args]);
      },
      ...overrides,
    };
    return { target: target as unknown as ToolTarget, calls };
  }

  async function run(target: ToolTarget, params: ToolCall, tracker = new BrowserControlTracker()) {
    const result = await runBrowserTool(target, tracker, params);
    return result as { success: boolean; contentItems: Array<Record<string, unknown>> };
  }

  it("opens a page for the calling chat and coworker and points the session at it", async () => {
    const { target, calls } = engine();
    const tracker = new BrowserControlTracker();
    const result = await run(
      target,
      call("open", { url: "example.com" }, { botId: "bot-1" }),
      tracker,
    );
    expect(result.success).toBe(true);
    expect(JSON.parse(textOf(result))).toEqual({
      tab: expect.objectContaining({ id: "tab-new" }),
    });
    expect(calls).toEqual([["open", "example.com", "thread-a", "bot-1"]]);
    expect(tracker.getState().sessions[0]).toMatchObject({ tabId: "tab-new", phase: "waiting" });
    await run(target, call("open", { url: "b.test" }));
    expect(calls[1]).toEqual(["open", "b.test", "thread-a", null]);
  });

  it("lists every tab with the shown one for the owner's own calls", async () => {
    const { target } = engine();
    const result = await run(target, call("list_tabs", {}));
    expect(JSON.parse(textOf(result))).toEqual({
      tabs: [expect.objectContaining({ id: "tab-1" })],
      activeTabId: "tab-1",
    });
  });

  it("reads, captures and closes the named tab", async () => {
    const { target, calls } = engine();
    const snap = await run(target, call("snapshot", { tabId: "tab-1" }));
    expect(JSON.parse(textOf(snap))).toMatchObject({ tabId: "tab-1", revision: 3, text: "hi" });

    const shot = await run(target, call("screenshot", { tabId: "tab-1", ref: " 3:2 " }));
    expect(shot).toEqual({
      success: true,
      contentItems: [{ type: "inputImage", imageUrl: "data:image/jpeg;base64,AAAA" }],
    });
    await run(target, call("screenshot", { tabId: "tab-1", ref: "  " }));

    const closed = await run(target, call("close_tab", { tabId: "tab-1" }));
    expect(closed).toEqual({
      success: true,
      contentItems: [{ type: "inputText", text: JSON.stringify({ closed: true }) }],
    });
    expect(calls).toEqual([
      ["snapshot", "tab-1"],
      ["screenshot", "tab-1", "3:2"],
      ["screenshot", "tab-1", undefined],
      ["close", "tab-1"],
    ]);
  });

  it("passes the revision and a parsed action to act", async () => {
    const { target, calls } = engine();
    const act = (action: unknown, extra: Record<string, unknown> = {}) =>
      run(target, call("act", { tabId: "tab-1", revision: 4, action, ...extra }));
    await act({ type: "click", ref: "4:1" });
    await act({ type: "type", ref: "4:2", text: "hello", submit: true });
    await act({ type: "type", ref: "4:2", text: "hi", submit: "yes" });
    await act({ type: "key", key: "Enter" });
    await act({ type: "scroll", deltaY: -300 });
    await act({ type: "back" });
    await act({ type: "forward" });
    await act({ type: "reload", ref: "ignored" });
    await act({ type: "upload", ref: "4:3", paths: ["C:\\a.png", "", 5] });
    await act({ type: "upload", ref: "4:3", path: "C:\\b.png" });
    await act({ type: "click", ref: "4:3", paths: ["C:\\c.png"] });
    expect(calls.map((entry) => entry.slice(1, 4))).toEqual([
      ["tab-1", 4, { type: "click", ref: "4:1" }],
      ["tab-1", 4, { type: "type", ref: "4:2", text: "hello", submit: true }],
      ["tab-1", 4, { type: "type", ref: "4:2", text: "hi", submit: false }],
      ["tab-1", 4, { type: "key", key: "Enter" }],
      ["tab-1", 4, { type: "scroll", deltaY: -300 }],
      ["tab-1", 4, { type: "back" }],
      ["tab-1", 4, { type: "forward" }],
      ["tab-1", 4, { type: "reload" }],
      ["tab-1", 4, { type: "upload", ref: "4:3", paths: ["C:\\a.png"] }],
      ["tab-1", 4, { type: "upload", ref: "4:3", paths: ["C:\\b.png"] }],
      ["tab-1", 4, { type: "upload", ref: "4:3", paths: ["C:\\c.png"] }],
    ]);
  });

  it("answers a failed call with the error text and still finishes the session", async () => {
    const { target } = engine();
    const tracker = new BrowserControlTracker();
    const failure = async (tool: string, args: unknown) => {
      const result = await run(target, call(tool, args), tracker);
      expect(result.success).toBe(false);
      expect(result.contentItems).toHaveLength(1);
      expect(result.contentItems[0]?.type).toBe("inputText");
      return textOf(result);
    };
    expect(await failure("open", {})).toBe("Error: url is required.");
    expect(await failure("open", { url: "   " })).toBe("Error: url is required.");
    expect(await failure("snapshot", {})).toBe("Error: tabId is required.");
    expect(await failure("close_tab", { tabId: 5 })).toBe("Error: tabId is required.");
    expect(await failure("act", { tabId: "tab-1", revision: 1, action: "click" })).toBe(
      "Error: Invalid browser action.",
    );
    expect(await failure("act", { tabId: "tab-1", revision: 1, action: { type: "hover" } })).toBe(
      "Error: Unknown browser action: hover",
    );
    expect(await failure("act", { tabId: "tab-1", revision: 1, action: { type: "click" } })).toBe(
      "Error: ref is required.",
    );
    expect(
      await failure("act", { tabId: "tab-1", revision: 1, action: { type: "type", ref: "1:0" } }),
    ).toBe("Error: text is required.");
    expect(await failure("act", { tabId: "tab-1", revision: 1, action: { type: "key" } })).toBe(
      "Error: key is required.",
    );
    expect(
      await failure("act", {
        tabId: "tab-1",
        revision: 1,
        action: { type: "scroll", deltaY: "100" },
      }),
    ).toBe("Error: deltaY must be a number.");
    expect(
      await failure("act", {
        tabId: "tab-1",
        revision: 1,
        action: { type: "upload", ref: "1:0", paths: [] },
      }),
    ).toBe("Error: paths is required: full paths of the files to upload.");
    expect(await failure("hover", {})).toBe("Error: Unknown browser tool: hover");
    expect(tracker.getState().sessions[0]?.phase).toBe("waiting");
    tracker.clear();
  });

  it("reports an engine error as the call's answer", async () => {
    const { target } = engine({
      close: async () => {
        throw new Error("Unknown browser tab: gone");
      },
    });
    const result = await run(target, call("close_tab", { tabId: "gone" }));
    expect(result).toEqual({
      success: false,
      contentItems: [{ type: "inputText", text: "Error: Unknown browser tab: gone" }],
    });
  });

  it("treats arguments that are not an object as empty", async () => {
    const { target } = engine();
    const result = await run(target, call("list_tabs", "nonsense"));
    expect(result.success).toBe(true);
    expect(ANY_REVISION).toBe(-1);
  });
});

// ---------------------------------------------------------------------------------------------
// The built-in browser itself, against the Electron stand-in above.

describe("the built-in browser", () => {
  const live: InstanceType<typeof BrowserHost>[] = [];
  const window = () => {
    const children: unknown[] = [];
    return {
      children,
      contentView: {
        addChildView: (view: unknown) => children.push(view),
        removeChildView: (view: unknown) => children.splice(children.indexOf(view), 1),
      },
      webContents: { getZoomFactor: () => 1 },
      isDestroyed: () => false,
      getContentSize: () => [1200, 800],
    };
  };
  const snapshotAnswer = {
    title: "Example",
    url: "https://example.com/",
    text: "Hello",
    elements: [
      { ref: "x", tag: "a", role: null, name: "More", disabled: false },
      { ref: "y", tag: "a", role: null, name: 5, disabled: false },
    ],
  };

  function make(folder = freshFolder()) {
    const win = window();
    const statePath = join(folder, "browser-tabs.json");
    const downloads = join(folder, "downloads");
    mkdirSync(downloads, { recursive: true });
    const browser = new BrowserHost(
      win as unknown as ConstructorParameters<typeof BrowserHost>[0],
      downloads,
      statePath,
    );
    live.push(browser);
    return { browser, win, statePath, downloads };
  }

  it("gives a card a small picture and a covered page its own size (fault 34)", async () => {
    const { browser } = make();
    const tab = await browser.open("https://example.com/");
    const picture = (width: number) => ({
      isEmpty: () => false,
      getSize: () => ({ width, height: 900 }),
      resize: (size: { width: number }) => picture(size.width),
      toJPEG: () => Buffer.from(`${width} wide`),
    });
    const view = fake.state.views.at(-1) as unknown as {
      setVisible: (on: boolean) => void;
      webContents: { capturePage?: unknown };
    };
    view.webContents.capturePage = async () => picture(1900);
    view.setVisible(true);
    const seen = (data: string | null) =>
      Buffer.from(data?.split(",")[1] ?? "", "base64").toString();
    expect(seen(await browser.preview(tab.id))).toBe("480 wide");
    expect(seen(await browser.preview(tab.id, true))).toBe("1900 wide");
  });

  it("a page keeps a real size while the window is minimised, and gets its own back (fault 38)", async () => {
    const { browser, win } = make();
    const tab = await browser.open("https://example.com/");
    const view = fake.state.views.at(-1) as unknown as FakeViewT;
    const panel = { x: 500, y: 80, width: 678, height: 516 };
    await browser.setVisible({ visible: true, bounds: panel });
    expect(view.bounds).toEqual(panel);
    const sizes: unknown[] = [];
    fake.state.pageAnswer = (script) => {
      sizes.push([view.bounds.width, view.bounds.height]);
      return script.includes("const revision") ? snapshotAnswer : {};
    };
    const scroll = () =>
      browser.act(tab.id, -1, { type: "scroll", deltaY: 5 }, { snapshot: false });
    // Minimised: the window has no size, and the panel tells of a box without one.
    win.getContentSize = () => [0, 0];
    browser.setWindowHidden(true);
    await scroll();
    await browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 0, height: 0 } });
    await scroll();
    expect(sizes.length).toBeGreaterThan(1);
    expect(new Set(sizes.map(String))).toEqual(new Set(["678,516"]));
    expect(view.bounds).toMatchObject({ width: 678, height: 516 });
    // Back on the screen: at its place, before the panel says anything.
    win.getContentSize = () => [1200, 800];
    browser.setWindowHidden(false);
    expect(view.bounds).toEqual(panel);
    expect(view.visible).toBe(true);
    // A page that never had a size gets the fixed one.
    expect(workSize({ width: 1, height: 1 })).toEqual({ width: 1200, height: 800 });
  });

  it("a page opened while the window is minimised gets a size out of sight (fault 38)", async () => {
    const { browser, win } = make();
    win.getContentSize = () => [0, 0];
    const tab = await browser.open("https://example.com/");
    const view = fake.state.views.at(-1) as unknown as FakeViewT;
    const unseen = () => fake.state.windows;
    unseen().length = 0;
    fake.state.pageAnswer = (script) => {
      if (script === "innerWidth")
        return unseen().some((one) => one.seen.includes(view)) ? 1200 : 0;
      return script.includes("const revision") ? snapshotAnswer : {};
    };
    await browser.act(tab.id, -1, { type: "scroll", deltaY: 5 }, { snapshot: false });
    await browser.act(tab.id, -1, { type: "scroll", deltaY: 5 }, { snapshot: false });
    // Once, never in front of the owner, and the page is back in the app's own window.
    expect(unseen()).toHaveLength(1);
    expect(unseen()[0]).toMatchObject({
      closed: true,
      options: { width: 1200, height: 800, show: false, focusable: false, skipTaskbar: true },
    });
    expect(win.children.at(-1)).toBe(view);
    expect(view.visible).toBe(false);
  });

  it("no click and no picture is reported from a page that has no size (fault 38)", async () => {
    const { browser } = make();
    const tab = await browser.open("https://example.com/");
    fake.state.pageAnswer = (script) => {
      if (script.includes("const revision")) return snapshotAnswer;
      const said = /innerWidth < 2[^}]*error: ("[^"]*")/.exec(script)?.[1];
      return said ? { error: JSON.parse(said) } : {};
    };
    await expect(browser.act(tab.id, -1, { type: "click", ref: "1:1" })).rejects.toThrow(
      "Not clicked: the page has no size",
    );
    const empty = { isEmpty: () => true, getSize: () => ({ width: 0, height: 0 }) };
    expect(() => screenshotDataUrl(empty as unknown as Electron.NativeImage)).toThrow("no picture");
  });

  const saved = (path: string) => JSON.parse(readFileSync(path, "utf8"));
  const lastView = (): FakeViewT => fake.state.views[fake.state.views.length - 1] as FakeViewT;
  const sessionOf = (partition: string) => fake.state.sessions.get(partition) as FakeSessionT;

  beforeEach(() => {
    BrowserHost.PERSIST_DELAY_MS = 0;
    fake.state.failing.clear();
    fake.state.views.length = 0;
    fake.state.scripts.length = 0;
    fake.state.pageAnswer = (script) => (script.includes("const revision") ? snapshotAnswer : {});
  });
  afterEach(async () => {
    for (const browser of live.splice(0)) await browser.destroy();
  });

  it("uses the shared partition and sets its identity, languages and permissions", () => {
    make();
    const shared = sessionOf("persist:sahkarmi-browser");
    expect(shared).toBeDefined();
    expect(shared.agent).not.toMatch(/Electron|Sahkarmi/);
    expect(shared.languageList).toBe("en-IN,hi");
    const headers = { "user-agent": "x", "accept-language": "y", Cookie: "c=1" };
    let sent: Record<string, string> = {};
    shared.beforeSend?.({ requestHeaders: headers, url: "https://a.test/" }, (answer: unknown) => {
      sent = (answer as { requestHeaders: Record<string, string> }).requestHeaders;
    });
    expect(sent).toEqual({
      Cookie: "c=1",
      "User-Agent": shared.agent,
      "Accept-Language": "en-IN,hi;q=0.9",
    });
    const answers: unknown[] = [];
    shared.permissionRequest?.({}, "media", (allowed: boolean) => answers.push(allowed));
    expect(answers).toEqual([false]);
    expect(shared.permissionCheck?.({}, "notifications")).toBe(false);
  });

  it("lets a meeting page ask for mic and camera again after an unanswered question", () => {
    const { browser } = make();
    const shared = sessionOf("persist:sahkarmi-browser");
    // No one to ask: the device stays blocked.
    expect(
      shared.permissionCheck?.({}, "media", "https://meet.google.com", { mediaType: "audio" }),
    ).toBe(false);
    browser.setPermissionAsker({
      ask: async () => false,
      allowedAlways: () => false,
    } as unknown as Parameters<typeof browser.setPermissionAsker>[0]);
    // The page may try again (each try asks the owner); notifications still need "always".
    expect(
      shared.permissionCheck?.({}, "media", "https://meet.google.com", { mediaType: "audio" }),
    ).toBe(true);
    expect(
      shared.permissionCheck?.({}, "media", "https://meet.google.com", { mediaType: "video" }),
    ).toBe(true);
    expect(shared.permissionCheck?.({}, "notifications", "https://meet.google.com", {})).toBe(
      false,
    );
    const answers: unknown[] = [];
    shared.permissionRequest?.({}, "media", (allowed: boolean) => answers.push(allowed), {
      mediaTypes: ["audio"],
      requestingUrl: "https://meet.google.com/abc",
    });
    return new Promise<void>((done) =>
      setTimeout(() => {
        expect(answers).toEqual([false]);
        done();
      }, 0),
    );
  });

  it("opens a page in a hardened view, makes it the shown tab and saves the list", async () => {
    const { browser, win, statePath } = make();
    const changes: Array<[unknown[], string | null]> = [];
    browser.onChanged((tabs, active) => changes.push([tabs, active]));
    const tab = await browser.open("example.com", "thread-a", "bot-1");
    expect(tab).toEqual({
      id: expect.any(String),
      title: "New tab",
      url: "https://example.com/",
      loading: false,
      ownerThreadId: "thread-a",
      ownerBotId: "bot-1",
      canGoBack: false,
      canGoForward: false,
    });
    expect(browser.activeTabId).toBe(tab.id);
    expect(browser.listTabs()).toEqual([tab]);
    expect(changes[0]?.[1]).toBe(tab.id);

    const view = lastView();
    expect(view.options.webPreferences).toEqual({
      session: sessionOf("persist:sahkarmi-browser-bot-1"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    });
    expect(view.background).toBe("#ffffff");
    expect(win.children).toContain(view);
    expect(view.webContents.loads[0]).toEqual({
      url: "https://example.com/",
      options: { extraHeaders: "Cache-Control: no-cache\nPragma: no-cache" },
    });
    expect(readFileSync(statePath, "utf8").endsWith("}\n")).toBe(true);
    expect(saved(statePath)).toEqual({
      version: 1,
      activeTabId: tab.id,
      tabs: [
        {
          id: tab.id,
          url: "https://example.com/",
          ownerThreadId: "thread-a",
          ownerBotId: "bot-1",
          lastUsed: expect.any(Number),
        },
      ],
    });
  });

  it("shows the tab a coworker works in, but never over another coworker's page", async () => {
    const { browser } = make();
    const first = await browser.open("https://one.test/", "thread-a", "bot-1");
    const second = await browser.open("https://two.test/", "thread-a", "bot-1", "tab-2");
    await browser.activate(first.id);
    await browser.setVisible({
      visible: true,
      botId: "bot-1",
      threadId: "thread-a",
      bounds: { x: 0, y: 0, width: 300, height: 200 },
    });
    expect(browser.activeTabId).toBe(first.id);

    // The owner just picked the first tab: their choice stays a while, so nothing jumps.
    await browser.snapshot(second.id);
    expect(browser.activeTabId).toBe(first.id);
    const hold = BrowserHost.OWNER_PICK_HOLD_MS;
    BrowserHost.OWNER_PICK_HOLD_MS = 0;
    try {
      // After that the coworker's working tab comes to the panel, so the owner watches it live.
      await browser.snapshot(second.id);
      expect(browser.activeTabId).toBe(second.id);
      await browser.activate(first.id);
      await browser.act(second.id, ANY_REVISION, { type: "scroll", deltaY: 50 });
      expect(browser.activeTabId).toBe(second.id);
    } finally {
      BrowserHost.OWNER_PICK_HOLD_MS = hold;
    }

    // The owner looks at bot-1: bot-2 working in its own tab does not take the panel.
    const other = await browser.open("https://three.test/", "thread-b", "bot-2", "tab-3");
    expect(browser.activeTabId).toBe(second.id);
    await browser.snapshot(other.id);
    expect(browser.activeTabId).toBe(second.id);
  });

  it("a page the owner opens without a coworker uses the shared browser", async () => {
    const { browser } = make();
    await browser.open("https://owner.test/");
    expect(lastView().options.webPreferences.session).toBe(sessionOf("persist:sahkarmi-browser"));
  });

  it("removes a tab whose first load fails and says which address failed", async () => {
    const { browser, statePath } = make();
    const kept = await browser.open("https://ok.test/");
    fake.state.failing.add("https://down.test/");
    await expect(browser.open("down.test")).rejects.toThrow(
      "Unable to open https://down.test/: Error: boom",
    );
    expect(browser.listTabs().map((tab) => tab.id)).toEqual([kept.id]);
    expect(browser.activeTabId).toBe(kept.id);
    expect(lastView().webContents.destroyed).toBe(true);
    expect(saved(statePath).tabs.map((tab: { id: string }) => tab.id)).toEqual([kept.id]);
  });

  it("refuses an unsupported address before making a tab", async () => {
    const { browser } = make();
    await expect(browser.open("ftp://files.test/")).rejects.toThrow(
      "Only HTTP(S) browser URLs are allowed.",
    );
    expect(browser.listTabs()).toEqual([]);
  });

  it("a page that waits for the owner is the page shown (A13 point 32)", async () => {
    const { browser } = make();
    const signIn = await browser.open("https://mail.test/", "thread-a", "bot-1");
    for (let index = 0; index < 20; index += 1) {
      await browser.open(`https://site${index}.test/`, "thread-a", "bot-1");
    }
    const other = browser.listTabs()[7];
    const panel = (botId: string, visible = true) =>
      browser.setVisible({
        visible,
        botId,
        threadId: "thread-a",
        bounds: { x: 0, y: 0, width: 300, height: 200 },
      });
    await panel("bot-1");
    // The owner just picked another tab: the request still wins.
    await browser.activate(other.id);
    browser.setNeeds([{ botId: "bot-1", tabId: signIn.id }]);
    expect(browser.activeTabId).toBe(signIn.id);
    expect(browser.isShown(signIn.id)).toBe(true);
    expect(browser.listTabs().filter((tab) => tab.needsYou)).toHaveLength(1);
    // The coworker working in another tab does not take it away.
    const hold = BrowserHost.OWNER_PICK_HOLD_MS;
    BrowserHost.OWNER_PICK_HOLD_MS = 0;
    try {
      await browser.snapshot(other.id);
    } finally {
      BrowserHost.OWNER_PICK_HOLD_MS = hold;
    }
    expect(browser.activeTabId).toBe(signIn.id);
    // The owner looks elsewhere and comes back: the page is there again.
    await browser.activate(other.id);
    await panel("bot-1", false);
    await panel("bot-1");
    expect(browser.activeTabId).toBe(signIn.id);
    browser.setNeeds([]);
    expect(browser.listTabs().some((tab) => tab.needsYou)).toBe(false);
  });

  it("another coworker's request does not take the panel until its chat is opened", async () => {
    const { browser } = make();
    const mine = await browser.open("https://one.test/", "thread-a", "bot-1");
    const bounds = { x: 0, y: 0, width: 300, height: 200 };
    await browser.setVisible({ visible: true, botId: "bot-1", threadId: "thread-a", bounds });
    const theirs = await browser.open("https://two.test/", "thread-b", "bot-2");
    await browser.open("https://three.test/", "thread-b", "bot-2");
    browser.setNeeds([{ botId: "bot-2", tabId: theirs.id }]);
    expect(browser.activeTabId).toBe(mine.id);
    await browser.setVisible({ visible: true, botId: "bot-2", threadId: "thread-b", bounds });
    expect(browser.activeTabId).toBe(theirs.id);
  });

  it("closes what a finished task left, keeps the owner's own, and lists the rest (A13 point 31)", async () => {
    const { browser } = make();
    const mine = await browser.open("https://mine.test/", "thread-a", "bot-1");
    browser.keepForOwner(mine.id);
    const other = await browser.open("https://other.test/", "thread-b", "bot-2");
    for (let task = 0; task < 12; task += 1) {
      await browser.open(`https://site${task}.test/`, "thread-a", "bot-1");
      await browser.tidyTabs("bot-1", null);
    }
    const own = browser.listTabs().filter((tab) => tab.ownerBotId === "bot-1");
    expect(own).toHaveLength(6);
    expect(own.map((tab) => tab.id)).toContain(mine.id);
    expect(browser.listTabs().map((tab) => tab.id)).toContain(other.id);
    const closed = await browser.recentlyClosed("bot-1");
    expect(closed.tabs.map((tab) => tab.url)).toContain("https://site0.test/");
    expect((await browser.recentlyClosed("bot-2")).tabs).toEqual([]);
  });

  it("tidies an old list once at start and saves many changes in one write", async () => {
    const folder = freshFolder();
    const statePath = join(folder, "browser-tabs.json");
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        activeTabId: null,
        tabs: Array.from({ length: 1_154 }, (_, index) => ({
          id: `t${index}`,
          url: `https://site${index}.test/`,
          ownerThreadId: null,
          ownerBotId: `bot-${index % 31}`,
        })),
      }),
    );
    const { browser } = make(folder);
    await browser.restore();
    expect(browser.listTabs().length).toBeLessThan(100);
    const closed = await browser.recentlyClosed("bot-3");
    expect(closed.tidied).toBe(1_154 - browser.listTabs().length);
    expect(closed.tabs.length).toBeGreaterThan(30);

    BrowserHost.PERSIST_DELAY_MS = 60_000;
    await browser.open("https://a.test/", null, "bot-1");
    const first = readFileSync(statePath, "utf8");
    await browser.open("https://b.test/", null, "bot-1");
    expect(readFileSync(statePath, "utf8")).toBe(first);
    await browser.destroy();
    expect(readFileSync(statePath, "utf8")).toContain("https://b.test/");
  });

  it("puts the least recently used idle page to sleep before one more opens (A16)", async () => {
    const { browser } = make();
    const saved = [BrowserHost.MAX_AWAKE_TABS, BrowserHost.PRESSURE_IDLE_MS] as const;
    BrowserHost.MAX_AWAKE_TABS = 2;
    try {
      for (const site of ["one", "two", "three"]) await browser.open(`https://${site}.test/`);
      // All three were used a moment ago: a coworker may be between two steps on them.
      expect(browser.awakePageCount()).toBe(3);
      BrowserHost.PRESSURE_IDLE_MS = -1;
      await browser.open("https://four.test/");
      expect(browser.awakePageCount()).toBe(2);
      expect(browser.listTabs()).toHaveLength(4);
    } finally {
      [BrowserHost.MAX_AWAKE_TABS, BrowserHost.PRESSURE_IDLE_MS] = saved;
    }
  });

  it("frees memory now: idle pages rest, a working coworker's page stays (A7)", async () => {
    const { browser } = make();
    await browser.open("https://one.test/", null, "bot-1");
    await browser.open("https://two.test/", null, "bot-2");
    expect(browser.restIdlePages(new Set(["bot-2"]))).toBe(1);
    expect(browser.awakePageCount("bot-1")).toBe(0);
    expect(browser.awakePageCount("bot-2")).toBe(1);
    expect(browser.listTabs()).toHaveLength(2);
    expect(browser.restIdlePages(new Set(["bot-2"]))).toBe(0);
  });

  it("uses a sleeping tab of the same site again", async () => {
    const folder = freshFolder();
    writeFileSync(
      join(folder, "browser-tabs.json"),
      JSON.stringify({
        version: 1,
        activeTabId: null,
        tabs: [{ id: "one", url: "https://a.test/x", ownerThreadId: null, ownerBotId: "bot-1" }],
      }),
    );
    const { browser } = make(folder);
    await browser.restore();
    expect((await browser.open("https://a.test/y", null, "bot-1")).id).toBe("one");
    // Awake now: a second page of the site gets a tab of its own.
    expect((await browser.open("https://a.test/z", null, "bot-1")).id).not.toBe("one");
  });

  it("switches and closes tabs, and names a missing tab", async () => {
    const { browser, statePath } = make();
    const first = await browser.open("https://one.test/");
    const second = await browser.open("https://two.test/");
    await browser.activate(first.id);
    expect(browser.activeTabId).toBe(first.id);
    expect(saved(statePath).activeTabId).toBe(first.id);
    await browser.close(first.id);
    expect(browser.listTabs().map((tab) => tab.id)).toEqual([second.id]);
    expect(browser.activeTabId).toBe(second.id);
    expect(saved(statePath)).toMatchObject({ activeTabId: second.id, tabs: [{ id: second.id }] });
    await expect(browser.activate("nope")).rejects.toThrow("Unknown browser tab: nope");
    await expect(browser.close("nope")).rejects.toThrow("Unknown browser tab: nope");
    await expect(browser.snapshot("nope")).rejects.toThrow("Unknown browser tab: nope");
    await browser.close(second.id);
    expect(browser.activeTabId).toBeNull();
    expect(saved(statePath)).toEqual({ version: 1, activeTabId: null, tabs: [] });
  });

  it("reads a snapshot, trimmed and with only well-formed elements", async () => {
    const { browser } = make();
    const tab = await browser.open("https://example.com/");
    const snapshot = await browser.snapshot(tab.id);
    expect(snapshot).toEqual({
      tabId: tab.id,
      revision: expect.any(Number),
      title: "Example",
      url: "https://example.com/",
      text: "Hello",
      elements: [{ ref: "x", tag: "a", role: null, name: "More", disabled: false }],
    });
    const again = await browser.snapshot(tab.id);
    expect(again.revision).toBe(snapshot.revision + 1);

    fake.state.pageAnswer = () => ({
      title: "t".repeat(600),
      text: "x".repeat(100_010),
      elements: "none",
    });
    const trimmed = await browser.snapshot(tab.id);
    expect(trimmed.title).toHaveLength(500);
    expect(trimmed.text).toHaveLength(100_000);
    expect(trimmed.url).toBe("https://example.com/");
    expect(trimmed.elements).toEqual([]);

    fake.state.pageAnswer = () => "not an object";
    await expect(browser.snapshot(tab.id)).rejects.toThrow("Browser returned an invalid snapshot.");
  });

  it("refuses an action with old references and acts with the current revision", async () => {
    const { browser } = make();
    const tab = await browser.open("https://example.com/");
    const snapshot = await browser.snapshot(tab.id);
    await expect(
      browser.act(tab.id, snapshot.revision - 1, { type: "scroll", deltaY: 50 }),
    ).rejects.toThrow("Stale browser references. Take a fresh snapshot before acting.");
    const after = await browser.act(tab.id, snapshot.revision, { type: "scroll", deltaY: 50_000 });
    expect(after.revision).toBe(snapshot.revision + 1);
    expect(fake.state.scripts).toContain("window.scrollBy({ top: 10000, behavior: 'instant' })");
    const anyRevision = await browser.act(tab.id, ANY_REVISION, { type: "reload" });
    expect(anyRevision.revision).toBe(after.revision + 1);
    expect(lastView().webContents.reloads).toBe(1);
  });

  it("answers the tool calls end to end", async () => {
    const { browser } = make();
    const opened = await browser.handleDynamicTool(call("open", { url: "example.com" }));
    const tab = JSON.parse(textOf(opened as never)).tab;
    expect(tab.url).toBe("https://example.com/");
    const listed = await browser.handleDynamicTool(call("list_tabs", {}));
    expect(JSON.parse(textOf(listed as never))).toEqual({
      tabs: [expect.objectContaining({ id: tab.id })],
      activeTabId: tab.id,
    });
    expect(browser.getControlState().sessions[0]).toMatchObject({
      action: "list-tabs",
      phase: "waiting",
    });
    browser.endControl("thread-a", "turn-1");
    expect(browser.getControlState().sessions).toEqual([]);
    const listener = vi.fn();
    browser.onControlChanged(listener);
    await browser.handleDynamicTool(call("close_tab", { tabId: tab.id }));
    expect(listener).toHaveBeenCalled();
    browser.clearControls();
    expect(browser.getControlState().sessions).toEqual([]);
    expect(browser.listTabs()).toEqual([]);
  });

  it("keeps the page from leaving the web, and turns plain new-window links into tabs", async () => {
    const { browser } = make();
    const tab = await browser.open("https://example.com/", "thread-a", "bot-1");
    const contents = lastView().webContents;
    const blocked = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    contents.emit("will-navigate", blocked, "file:///C:/Windows");
    expect(blocked.prevented).toBe(true);
    const allowed = {
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
    };
    contents.emit("will-navigate", allowed, "about:blank");
    expect(allowed.prevented).toBe(false);

    expect(
      contents.windowOpen?.({
        url: "javascript:alert(1)",
        disposition: "foreground-tab",
        features: "",
      }),
    ).toEqual({ action: "deny" });
    expect(
      contents.windowOpen?.({
        url: "https://news.test/",
        disposition: "foreground-tab",
        features: "",
      }),
    ).toEqual({ action: "deny" });
    await delay(0);
    const child = browser.listTabs().find((candidate) => candidate.id !== tab.id);
    expect(child).toMatchObject({
      url: "https://news.test/",
      ownerThreadId: "thread-a",
      ownerBotId: "bot-1",
    });

    const popup = contents.windowOpen?.({
      url: "https://accounts.test/o/oauth",
      disposition: "foreground-tab",
      features: "width=500,height=600",
    }) as { action: string; overrideBrowserWindowOptions: Record<string, unknown> };
    expect(popup.action).toBe("allow");
    expect(popup.overrideBrowserWindowOptions).toMatchObject({
      width: 540,
      height: 720,
      title: "Sign in",
      webPreferences: {
        session: contents.session,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
  });

  it("follows the page's address and title, and saves the address without sign-in details", async () => {
    const { browser, statePath } = make();
    const tab = await browser.open("https://example.com/");
    const contents = lastView().webContents;
    contents.title = "Example Domain";
    contents.emit("page-title-updated", {}, "Example Domain");
    contents.url = "https://user:pw@example.com/next";
    contents.emit("did-navigate", {}, contents.url, 200);
    expect(browser.listTabs()[0]).toMatchObject({ id: tab.id, title: "Example Domain" });
    await browser.activate(tab.id);
    expect(saved(statePath).tabs[0].url).toBe("https://example.com/next");
  });

  it("says that a link to another program was not followed, until the next page (34)", async () => {
    const { browser } = make();
    await browser.open("https://example.com/");
    const contents = lastView().webContents;
    const prevented = vi.fn();
    contents.emit("will-navigate", { preventDefault: prevented }, "https://example.com/next");
    expect(prevented).not.toHaveBeenCalled();
    expect(browser.listTabs()[0]?.refused).toBeUndefined();
    contents.emit("will-navigate", { preventDefault: prevented }, "mailto:shop@example.com");
    expect(prevented).toHaveBeenCalledTimes(1);
    expect(browser.listTabs()[0]?.refused).toBe(true);
    contents.emit("did-navigate", {}, "https://example.com/next", 200);
    expect(browser.listTabs()[0]?.refused).toBeUndefined();
  });

  it("says when a page did not load at all, and stops saying it once a page is there (A20)", async () => {
    const { browser } = make();
    await browser.open("https://example.com/");
    const contents = lastView().webContents;
    // A click that left the page (-3) and a frame inside it are no fault of the page.
    contents.emit("did-fail-load", {}, -3, "", "https://example.com/", true);
    contents.emit("did-fail-load", {}, -105, "", "https://ads.test/", false);
    expect(browser.listTabs()[0]?.failed).toBeUndefined();
    contents.emit("did-fail-load", {}, -105, "", "https://example.com/", true);
    expect(browser.listTabs()[0]?.failed).toBe(true);
    contents.emit("did-navigate", {}, "https://example.com/", 200);
    expect(browser.listTabs()[0]?.failed).toBeUndefined();
  });

  it("saves downloads under a safe unique name in the downloads folder", async () => {
    const { downloads } = make();
    const shared = sessionOf("persist:sahkarmi-browser");
    const download = (name: string) => {
      const item = Object.assign(
        new (
          fake.FakeContents as unknown as new (
            s: unknown,
          ) => {
            emit(event: string): void;
          }
        )(shared),
        {
          savePath: "",
          getFilename: () => name,
          setSavePath(path: string) {
            this.savePath = path;
          },
          getURL: () => "https://files.test/x",
          getState: () => "progressing",
          pause: vi.fn(),
          resume: vi.fn(),
          cancel: vi.fn(),
          canResume: () => true,
        },
      );
      shared.emit("will-download", {}, item, null);
      return item;
    };
    const first = download("re:port?.pdf");
    expect(first.savePath).toBe(join(downloads, "re_port_.pdf"));
    expect(first.pause).not.toHaveBeenCalled();
    const second = download("re:port?.pdf");
    expect(second.savePath).toBe(join(downloads, "re_port_ (2).pdf"));
    first.emit("done");
    expect(download("re:port?.pdf").savePath).toBe(join(downloads, "re_port_.pdf"));
    expect(download("").savePath).toMatch(/download-\d+$/);
  });

  it("waits on a page until the result is there, and Stop ends it at once (3r)", async () => {
    const { browser } = make();
    const tab = await browser.open("https://pictures.test/", null, "maya");
    let ready = false;
    Object.assign(lastView().webContents, {
      executeJavaScriptInIsolatedWorld: async () => ({ element: ready, busy: !ready }),
    });
    const call = (minutes: number) =>
      browser.handleDynamicTool({
        namespace: "sahkarmi_browser",
        tool: "wait",
        threadId: "t",
        turnId: "u",
        callId: "c",
        botId: "maya",
        arguments: { tabId: tab.id, element: "img.result", minutes },
      });
    const first = call(5);
    setTimeout(() => {
      ready = true;
    }, 50);
    expect(JSON.stringify(await first)).toContain('\\"done\\":true');
    ready = false;
    const second = call(5);
    setTimeout(() => browser.stopWaits("maya"), 50);
    const began = Date.now();
    expect(JSON.stringify(await second)).toContain("The owner stopped the wait.");
    expect(Date.now() - began).toBeLessThan(900);
  });

  it("ends the help when the owner closes the page they were helping on (F20)", async () => {
    const { browser } = make();
    const asked = await browser.open("https://site.test/login", null, "maya");
    const heard: string[] = [];
    browser.onOwnerHelp((_tab, step) => heard.push(step));
    browser.setAskedTabs([asked.id]);
    lastView().webContents.emit("input-event", {}, { type: "keyDown" });
    await browser.close(asked.id);
    expect(heard).toEqual(["began", "left"]);
  });

  it("notices the owner's own work on a page a coworker asked about (3o G)", async () => {
    const before = BrowserHost.HELP_LOOK_MS;
    BrowserHost.HELP_LOOK_MS = 5;
    const start = Date.now();
    const clock = vi.spyOn(Date, "now");
    try {
      const { browser } = make();
      const asked = await browser.open("https://site.test/login", null, "maya");
      const contents = lastView().webContents;
      const other = await browser.open("https://news.test/", null, "maya");
      const otherContents = lastView().webContents;
      let secret = true;
      Object.assign(contents, {
        executeJavaScriptInIsolatedWorld: async () => ({ secret, fileChosen: false }),
      });
      const heard: string[] = [];
      browser.onOwnerHelp((tabId, step) => heard.push(`${tabId === asked.id} ${step}`));
      browser.setAskedTabs([asked.id]);
      await browser.activate(asked.id);
      await browser.setVisible({
        visible: true,
        bounds: { x: 0, y: 0, width: 800, height: 600 },
      });
      const looks = () => new Promise((resolve) => setTimeout(resolve, 60));

      otherContents.emit("input-event", {}, { type: "mouseDown" });
      expect(other.id).not.toBe(asked.id);
      expect(heard).toEqual([]);
      contents.emit("input-event", {}, { type: "mouseMove" });
      expect(heard).toEqual([]);
      contents.emit("input-event", {}, { type: "keyDown" });
      expect(heard).toEqual(["true began"]);

      // Half a password, and a long pause: nothing is handed back.
      clock.mockReturnValue(start + 600_000);
      await looks();
      expect(heard).toEqual(["true began"]);
      // Signed in, the page moved on, and the owner's hands are still.
      secret = false;
      await contents.loadURL("https://site.test/home");
      await looks();
      expect(heard).toEqual(["true began", "true done"]);
      await looks();
      expect(heard).toHaveLength(2);
    } finally {
      clock.mockRestore();
      BrowserHost.HELP_LOOK_MS = before;
    }
  });

  it("saves the file a tab shows into its coworker's folder (fault 15)", async () => {
    const { browser, downloads } = make();
    const tab = await browser.open("https://files.test/bill.pdf", null, "maya");
    const view = lastView();
    const shared = sessionOf("persist:sahkarmi-browser");
    let done: (event: unknown, state: string) => void = () => undefined;
    let end = "completed";
    const downloadURL = vi.fn(() => {
      done = () => undefined;
      const item = {
        getURLChain: () => ["https://files.test/bill.pdf"],
        getFilename: () => "bill.pdf",
        setSavePath: vi.fn(),
        once: (_event: string, listener: typeof done) => {
          const before = done;
          done = (event, state) => {
            before(event, state);
            listener(event, state);
          };
        },
        getURL: () => "https://files.test/bill.pdf",
        getState: () => "progressing",
        getReceivedBytes: () => 2_048,
        pause: vi.fn(),
        resume: vi.fn(),
        cancel: vi.fn(),
        canResume: () => true,
      };
      // Something else of the same tab comes down first: it is not the page.
      shared.emit(
        "will-download",
        {},
        {
          ...item,
          getFilename: () => "other.bin",
          getURLChain: () => ["https://files.test/other"],
        },
        view.webContents,
      );
      shared.emit("will-download", {}, item, view.webContents);
      setTimeout(() => done({}, end), 0);
    });
    Object.assign(view.webContents, { downloadURL });
    await expect(browser.savePage(tab.id)).resolves.toEqual({
      path: join(downloads, "bill.pdf"),
      bytes: 2_048,
    });
    expect(downloadURL).toHaveBeenCalledWith("https://files.test/bill.pdf");
    // A download that is refused or breaks off is an error, never "saved".
    end = "cancelled";
    await expect(browser.savePage(tab.id)).rejects.toThrow("The file was not saved");
  });

  it("brings back saved tabs asleep, with their owners and the shown tab", async () => {
    const folder = freshFolder();
    const statePath = join(folder, "browser-tabs.json");
    writeFileSync(
      statePath,
      `${JSON.stringify({
        version: 1,
        activeTabId: "tab-2",
        tabs: [
          { id: "tab-1", url: "https://one.test/", ownerThreadId: null, ownerBotId: null },
          { id: "tab-2", url: "https://two.test/", ownerThreadId: "thread-7", ownerBotId: null },
        ],
      })}\n`,
    );
    const { browser } = make(folder);
    await browser.restore({ botOfThread: (thread) => (thread === "thread-7" ? "bot-7" : null) });
    expect(browser.activeTabId).toBe("tab-2");
    expect(browser.listTabs()).toEqual([
      expect.objectContaining({ id: "tab-1", url: "https://one.test/", title: "New tab" }),
      expect.objectContaining({
        id: "tab-2",
        url: "https://two.test/",
        ownerThreadId: "thread-7",
        ownerBotId: "bot-7",
        loading: false,
      }),
    ]);
    expect(browser.liveTabCount).toBe(0);
  });

  it("keeps every tab of 0.42 when Recently closed cannot be written (3a, fault 3)", async () => {
    const folder = freshFolder();
    const statePath = join(folder, "browser-tabs.json");
    const tabs = Array.from({ length: 8 }, (_, index) => ({
      id: `tab-${index}`,
      url: `https://site.test/${index}`,
      ownerThreadId: null,
      ownerBotId: "bot-1",
    }));
    writeFileSync(statePath, JSON.stringify({ version: 1, activeTabId: null, tabs }));
    mkdirSync(join(folder, "sahkarmi-browser-closed-v1.json"));
    const { browser } = make(folder);
    await browser.restore();
    expect(browser.listTabs()).toHaveLength(8);
    expect(await browser.recentlyClosed("bot-1")).toEqual({ tabs: [], tidied: 0 });

    rmSync(join(folder, "sahkarmi-browser-closed-v1.json"), { recursive: true });
    const { browser: next } = make(folder);
    await next.restore();
    expect(next.listTabs()).toHaveLength(3);
    expect((await next.recentlyClosed("bot-1")).tabs).toHaveLength(5);
  });

  it("writes the same tab list again when it did not reach the disk (F19)", async () => {
    const folder = freshFolder();
    const statePath = join(folder, "browser-tabs.json");
    const { browser } = make(folder);
    mkdirSync(statePath);
    const tab = await browser.open("https://one.test/", null, "bot-1").catch(() => null);
    const id = tab?.id ?? browser.listTabs()[0]?.id ?? "";
    await browser.activate(id).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(statePath, { recursive: true });
    await browser.activate(id);
    expect(JSON.parse(readFileSync(statePath, "utf8")).tabs).toHaveLength(1);
  });

  it("the tabs 0.42 saved are all still there, open or under Recently closed (F13)", async () => {
    const folder = freshFolder();
    const state = old["sahkarmi-browser-state-v1.json"];
    writeFileSync(join(folder, "browser-tabs.json"), JSON.stringify(state));
    const { browser } = make(folder);
    await browser.restore();
    const closed = await Promise.all(
      ["chief", "asha-accounts", null].map(async (id) => (await browser.recentlyClosed(id)).tabs),
    );
    const urls = [...browser.listTabs(), ...closed.flat()].map((tab) => tab.url);
    expect(urls.sort()).toEqual(state.tabs.map((tab) => tab.url).sort());
    expect(browser.listTabs().filter((tab) => tab.ownerBotId === "chief")).toHaveLength(3);
  });

  it("restores the first tab as shown when the saved shown tab is gone, and nothing from no file", async () => {
    const folder = freshFolder();
    const statePath = join(folder, "browser-tabs.json");
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        activeTabId: "missing",
        tabs: [{ id: "only", url: "https://one.test/", ownerThreadId: null, ownerBotId: null }],
      }),
    );
    const { browser } = make(folder);
    await browser.restore();
    expect(browser.activeTabId).toBe("only");

    const { browser: empty } = make();
    await empty.restore();
    expect(empty.listTabs()).toEqual([]);
    expect(empty.activeTabId).toBeNull();
  });

  it("shows the active page at the given bounds and hides it again", async () => {
    const { browser } = make();
    await browser.open("https://example.com/");
    const view = lastView();
    await browser.setVisible({
      visible: true,
      bounds: { x: 10.4, y: 20, width: 300, height: 200 },
    });
    expect(view.visible).toBe(true);
    expect(view.bounds).toEqual({ x: 10, y: 20, width: 301, height: 200 });
    await browser.setVisible({ visible: false });
    expect(view.visible).toBe(false);
    await expect(
      browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: Number.NaN, height: 1 } }),
    ).rejects.toThrow("Invalid browser bounds.");
  });

  it("saves the tabs and closes every page when destroyed", async () => {
    const { browser, statePath, win } = make();
    const tab = await browser.open("https://example.com/");
    const view = lastView();
    const listener = vi.fn();
    browser.onChanged(listener);
    await browser.destroy();
    expect(view.webContents.destroyed).toBe(true);
    expect(win.children).not.toContain(view);
    expect(browser.listTabs()).toEqual([]);
    expect(saved(statePath).tabs.map((saved: { id: string }) => saved.id)).toEqual([tab.id]);
  });
});

// ---------------------------------------------------------------------------------------------
// Owner helpers that live in the same file (kept as they were).

const {
  actStatusFrom,
  elementClip,
  elementLine,
  elementRectScript,
  fitInWindow,
  fitSnapshot,
  livePage,
  screenshotDataUrl,
  SNAPSHOT_BUDGET,
  workSize,
} = host;

describe("snapshots sent to a coworker", () => {
  const page = (text: string, names: string[]) => ({
    tabId: "tab",
    revision: 4,
    title: "Inbox",
    url: "https://www.instagram.com/direct/inbox/",
    text,
    elements: names.map((name, index) => ({
      ref: `4:${index}`,
      tag: "div",
      role: "button",
      name,
      disabled: false,
    })),
  });

  it("leaves a small page as it is, one line per element", () => {
    const small = page("Hello", ["Send"]);
    expect(fitSnapshot(small, 0)).toEqual({ ...small, elements: ["4:0 div[button] Send"] });
  });

  it("marks disabled controls and skips a role that repeats the tag", () => {
    expect(
      elementLine(
        { ref: "1:2", tag: "button", role: "button", name: "Pay", disabled: true },
        "Pay",
      ),
    ).toBe("1:2 button (disabled) Pay");
  });

  it("keeps every element and reads long text on in parts", () => {
    const text = "x".repeat(150_000);
    const big = page(
      text,
      Array.from({ length: 500 }, (_, index) => `Chat ${index} ${"y".repeat(400)}`),
    );
    const first = fitSnapshot(big, 0);
    expect(JSON.stringify(first).length).toBeLessThan(SNAPSHOT_BUDGET + 2_000);
    expect(first.elements).toHaveLength(500);
    expect(first.text.length).toBeGreaterThanOrEqual(8_000);
    expect(first).toMatchObject({ textOffset: 0, textLength: 150_000 });
    let read = first.text.length;
    let next = first.nextOffset;
    while (next !== undefined) {
      const part = fitSnapshot(big, next);
      read += part.text.length;
      next = part.nextOffset;
    }
    expect(read).toBe(text.length);
  });
});

describe("the status an action returns", () => {
  const tab = () => ({ id: "tab", revision: 4, labels: new Map([["4:0", "Send"]]) });

  it("keeps the refs while the page keeps its stamps, and makes them stale otherwise", () => {
    const current = tab();
    expect(
      actStatusFrom(
        current,
        { url: "https://a.test/inbox#x", title: "Inbox", loading: false, refs: 12, focus: "f" },
        "https://a.test/inbox",
        "https://a.test/inbox",
        undefined,
      ),
    ).toMatchObject({ revision: 4, refs: "valid", navigated: false, focus: "f" });
    const status = actStatusFrom(
      current,
      { url: "https://a.test/sent", title: "Sent", loading: true, refs: 0, focus: null },
      "https://a.test/inbox",
      "https://a.test/inbox",
      "Opened 1 tab.",
    );
    expect(status).toMatchObject({
      revision: 5,
      refs: "stale",
      navigated: true,
      notice: "Opened 1 tab.",
    });
    expect(current.labels.size).toBe(0);
  });
});

describe("element screenshots and window fitting", () => {
  it("clips to the element inside the viewport", () => {
    expect(elementClip({ x: -5.5, y: 10.2, width: 100.4, height: 20 })).toEqual({
      x: 0,
      y: 10,
      width: 95,
      height: 21,
    });
    expect(() => elementClip(null)).toThrow("no longer on the page");
    expect(() => elementRectScript("../x")).toThrow("ref must look like");
  });

  it("keeps the page inside the window", () => {
    expect(fitInWindow({ x: 856, y: 73, width: 381, height: 691 }, [1236, 763])).toEqual({
      x: 856,
      y: 73,
      width: 380,
      height: 690,
    });
  });

  it("never reads a page that ended by itself", () => {
    const page = (destroyed: boolean) => ({ isDestroyed: () => destroyed, getTitle: () => "YT" });
    expect(livePage({ webContents: page(true) })).toBeNull();
    expect(livePage(null)).toBeNull();
    expect(livePage({ webContents: page(false) })?.getTitle()).toBe("YT");
  });
});

describe("empty pages sleep soon (A13 point 9)", () => {
  it("puts an unused empty page to sleep after a minute, other pages after the usual time", () => {
    expect(isEmptyPage("about:blank")).toBe(true);
    expect(isEmptyPage("")).toBe(true);
    expect(isEmptyPage("https://example.com/")).toBe(false);
    expect(idleSleepAfter("about:blank", 15 * 60_000)).toBe(60_000);
    expect(idleSleepAfter("https://example.com/", 15 * 60_000)).toBe(15 * 60_000);
    expect(idleSleepAfter("https://example.com/", 15 * 60_000, true)).toBe(5 * 60_000);
  });
});
