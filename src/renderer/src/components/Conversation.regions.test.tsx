import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createSignal, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AgentModelOption,
  AgentStatus,
  ApprovalRequest,
  AttachmentImportEvent,
  AttachmentSummary,
  BrowserTab,
  ClosedBrowserTabs,
} from "../../../shared/ipc";
import { searchCommands } from "../command-search";
import { runCommand } from "../commands";
import type { BotMessage, BotProfile } from "../data";
import { frameWord } from "../frame-words";
import { t } from "../i18n";
import { refreshSiteNotes } from "../site-notes-store";
import { Conversation, FIRST_LOOK } from "./Conversation";
import { Dialog } from "./ui/Dialog";

type ConversationArgs = Parameters<typeof Conversation>[0];

const readyStatus = {
  phase: "ready",
  cliVersion: "1.0.0",
  auth: { kind: "chatgpt", email: "owner@example.test" },
  providers: [
    { id: "codex", state: "available", version: "1.0.0", message: null, email: null },
    { id: "claude", state: "available", version: "2.0.0", message: null, email: null },
  ],
  capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
  message: null,
  fullAccess: true,
} as unknown as AgentStatus;

const models: AgentModelOption[] = [
  {
    id: "gpt-5.6-luna",
    name: "Luna",
    description: "Quick everyday work.",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["low", "medium", "high"],
  },
  {
    id: "gpt-5.6-sol",
    name: "Sol",
    description: "Slow, careful work.",
    defaultReasoningEffort: "high",
    supportedReasoningEfforts: ["medium", "high", "xhigh"],
  },
] as AgentModelOption[];

function teammate(id: string, name: string, extra: Partial<BotProfile> = {}): BotProfile {
  return {
    id,
    workspaceId: "ws-1",
    name,
    role: "Planner",
    description: "Keeps the plan",
    notifications: true,
    model: "gpt-5.6-luna",
    reasoningEffort: "medium",
    threadId: `thread-${id}`,
    accent: "orange",
    avatarShape: "blob",
    avatarColor: "orange",
    time: "",
    preview: "",
    ...extra,
  } as BotProfile;
}

const asha = teammate("b-asha", "Asha Ledger", { role: "Accountant" });
const kabir = teammate("b-kabir", "Kabir Notes");
const meera = teammate("b-meera", "Meera Field");
const team = [asha, kabir, meera];

function note(id: string, author: "you" | "bot", body: string, extra: Partial<BotMessage> = {}) {
  return { id, author, body, time: "10:05", kind: "text", ...extra } as BotMessage;
}

function file(id: string, name: string, extra: Partial<AttachmentSummary> = {}): AttachmentSummary {
  return {
    id,
    name,
    size: 2048,
    kind: "file",
    mimeType: "application/octet-stream",
    previewKind: "none",
    previewUrl: null,
    ...extra,
  } as AttachmentSummary;
}

function page(id: string, extra: Partial<BrowserTab> = {}): BrowserTab {
  return {
    id,
    title: `Page ${id}`,
    url: `https://site-${id}.example/`,
    loading: false,
    ownerThreadId: asha.threadId,
    ownerBotId: asha.id,
    ...extra,
  } as BrowserTab;
}

let importListener: ((event: AttachmentImportEvent) => void) | undefined;

function installBridge() {
  const bridge = {
    openUrl: vi.fn(async () => undefined),
    agent: {
      onAttachmentImport: vi.fn((listener: (event: AttachmentImportEvent) => void) => {
        importListener = listener;
        return () => undefined;
      }),
      chooseAttachments: vi.fn(async () => [] as AttachmentSummary[]),
      discardDraftAttachment: vi.fn(async () => undefined),
      openAttachment: vi.fn(async () => undefined),
      setMessageReaction: vi.fn(async () => undefined),
      readInstructions: vi.fn(async () => ({
        file: "AGENTS.md",
        folder: "C:/work/asha",
        text: "",
        hash: "h0",
      })),
      saveInstructions: vi.fn(),
      revealInstructions: vi.fn(async () => undefined),
      branchConversation: vi.fn(),
      importData: vi.fn(async () => []),
    },
    files: {
      list: vi.fn(async () => ({ root: "C:/Sahkarmi/Shared", directory: "", entries: [] })),
    },
    browser: {
      setVisible: vi.fn(async () => undefined),
      open: vi.fn(async (input: { url: string }) => page("opened", { url: input.url })),
      navigate: vi.fn(async () => undefined),
      preview: vi.fn(async () => null),
      answerShow: vi.fn(async () => undefined),
      tidiedSeen: vi.fn(async () => undefined),
      recentlyClosed: vi.fn(async (): Promise<ClosedBrowserTabs> => ({ tabs: [], tidied: 0 })),
    },
  };
  Object.defineProperty(window, "sahkarmi", { configurable: true, value: bridge });
  return bridge;
}

/** The first message of a coworker, and of the owner. */
const ofBot = () => document.querySelector(".message-entry-bot") as HTMLElement;
const ofYou = () =>
  document.querySelector(".message-entry-user, .message-entry-you") as HTMLElement;

function mount(overrides: Partial<ConversationArgs> = {}) {
  const calls = {
    onSelectAgent: vi.fn(),
    onUpdateBot: vi.fn(async () => undefined),
    onSendMessage: vi.fn(async () => true),
    onScheduleMessage: vi.fn(async () => true),
    onToggleSchedule: vi.fn(),
    onDeleteSchedule: vi.fn(),
    onRunSchedule: vi.fn(),
    onPauseQueue: vi.fn(),
    onTakeOverBrowser: vi.fn(),
    onHandBackBrowser: vi.fn(),
    onCompleteOnboarding: vi.fn(async () => true),
    onAnswerPrompt: vi.fn(async () => true),
    onCancelQueuedMessage: vi.fn(),
    onResumeQueue: vi.fn(),
    onActivateBrowserTab: vi.fn(),
    onCloseBrowserTab: vi.fn(),
    onToggleLeftSidebar: vi.fn(),
    onOpenAgentSetup: vi.fn(async () => undefined),
    onStop: vi.fn(),
  };
  const [state, setState] = createStore<ConversationArgs>({
    agentStatus: readyStatus,
    bot: asha,
    bots: team,
    status: "idle",
    schedules: [],
    takeover: { humanInControl: false, requests: [] },
    modelOptions: models,
    messages: [],
    loaded: true,
    activeTurnId: null,
    settingsRequest: null,
    onboardingRequest: null,
    queue: undefined,
    browserTabs: [],
    activeBrowserTabId: null,
    browserControlState: { sessions: [] },
    leftSidebarCollapsed: false,
    prompt: undefined,
    ...calls,
    ...overrides,
  } as ConversationArgs);
  render(() => <Conversation {...state} />);
  return { ...calls, ...overrides, setState };
}

const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

function openSettings() {
  fireEvent.click(screen.getByRole("button", { name: "Coworker settings" }));
  return screen.getByRole("complementary", { name: "Coworker settings" });
}

function openBrowser() {
  fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
  return screen.getByRole("complementary", { name: "Browser" });
}

let bridge: ReturnType<typeof installBridge>;

beforeEach(() => {
  localStorage.clear();
  importListener = undefined;
  bridge = installBridge();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("help on a page (3q)", () => {
  const asks = (more = {}) => ({
    takeover: {
      humanInControl: false,
      requests: [
        { id: "r1", botId: asha.id, reason: "Sign in", createdAt: "", kind: "sign_in", ...more },
      ],
    },
  });

  it("one button above the message box sends the ready line, and so does Tab", async () => {
    const onSendMessage = vi.fn(async () => true);
    mount({ ...asks(), onSendMessage });
    fireEvent.click(screen.getByRole("button", { name: t("helpDoneSignIn") }));
    await vi.waitFor(() => expect(onSendMessage).toHaveBeenCalledTimes(1));
    const box = screen.getByRole("textbox", { name: new RegExp(asha.name) });
    await vi.waitFor(() => expect(box).not.toHaveAttribute("aria-disabled", "true"));
    fireEvent.keyDown(box, { key: "Tab" });
    await vi.waitFor(() => expect(onSendMessage).toHaveBeenCalledTimes(2));
    expect(onSendMessage.mock.calls[0]?.[0 as never]).toBe(
      onSendMessage.mock.calls[1]?.[0 as never],
    );
  });

  it("an open password card has the same button, for a sign-in done on the page (fault 39)", async () => {
    const onSendMessage = vi.fn(async () => true);
    const card = { id: "s1", botId: asha.id, kind: "password", label: "Shop password" };
    const secureInputs = [{ ...card, origin: "https://shop.test", tabId: "tab-1", createdAt: "" }];
    mount({ secureInputs, onSendMessage } as unknown as Parameters<typeof mount>[0]);
    fireEvent.click(screen.getByRole("button", { name: t("helpDoneSignIn") }));
    await vi.waitFor(() => expect(onSendMessage).toHaveBeenCalledTimes(1));
  });

  it("says that the step was seen instead of the button, and shows nothing for others", () => {
    const { setState } = mount(asks({ seen: true }));
    expect(screen.queryByRole("button", { name: t("helpDoneSignIn") })).toBeNull();
    expect(document.querySelector(".help-done-row")).toHaveTextContent(
      t("helpSeen", { name: asha.name }),
    );
    expect(document.querySelector(".composer-suggestion")).toBeNull();
    setState("takeover", asks({ botId: "somebody-else" }).takeover);
    expect(document.querySelector(".help-done-row")).toBeNull();
  });
});

describe("Conversation frame", () => {
  it("is the main landmark and gives every side tab the same pane width (owner, 18 Dec)", () => {
    mount();
    const main = screen.getByRole("main", { name: "Conversation" });
    expect(main).toHaveClass("conversation-panel");
    const style = main.getAttribute("style") ?? "";
    const browser = style.match(/--browser-panel-width: (\d+)px/)?.[1];
    expect(browser).toBeTruthy();
    expect(style).toContain(`--settings-panel-width: ${browser}px`);
  });

  it("shows the drop overlay while files are dragged over it and hides it on drop", () => {
    mount();
    const main = screen.getByRole("main", { name: "Conversation" });
    fireEvent.dragEnter(main, { dataTransfer: { types: ["Files"] } });
    expect(screen.getByText("Drop files to attach")).toHaveClass("attachment-drop-overlay");
    expect(main).toHaveClass("conversation-drop-active");
    fireEvent.drop(main, { dataTransfer: { types: ["Files"] } });
    expect(screen.queryByText("Drop files to attach")).not.toBeInTheDocument();
  });

  it("ignores drags that carry no files", () => {
    mount();
    fireEvent.dragEnter(screen.getByRole("main", { name: "Conversation" }), {
      dataTransfer: { types: ["text/plain"] },
    });
    expect(screen.queryByText("Drop files to attach")).not.toBeInTheDocument();
  });
});

describe("Conversation header", () => {
  it("offers Show sidebar only while the left sidebar is collapsed", () => {
    const view = mount({ leftSidebarCollapsed: true });
    const restore = screen.getByRole("button", { name: "Show sidebar" });
    expect(restore).toHaveAttribute("aria-controls", "bot-sidebar");
    expect(restore).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(restore);
    expect(view.onToggleLeftSidebar).toHaveBeenCalledTimes(1);
    view.setState("leftSidebarCollapsed", false);
    expect(screen.queryByRole("button", { name: "Show sidebar" })).not.toBeInTheDocument();
  });

  it("names the coworker in the title and opens its settings from there", () => {
    mount();
    const title = screen.getByRole("button", { name: "Coworker settings" });
    expect(within(title).getByRole("heading", { level: 1 })).toHaveTextContent("Asha Ledger");
    expect(title).toHaveTextContent("Accountant");
    expect(openSettings()).toBeInTheDocument();
  });

  it("toggles the browser panel and tells the main process when it shows and hides", async () => {
    const intervals = vi.spyOn(window, "setInterval");
    mount();
    const toggle = screen.getByRole("button", { name: t("showBrowser") });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(screen.getByRole("complementary", { name: "Browser" })).toHaveAttribute(
      "id",
      "browser-side-panel",
    );
    const hide = screen.getByRole("button", { name: t("hideBrowser") });
    expect(hide).toHaveAttribute("aria-expanded", "true");
    await waitFor(() =>
      expect(bridge.browser.setVisible).toHaveBeenCalledWith(
        expect.objectContaining({ visible: true, botId: asha.id, threadId: asha.threadId }),
      ),
    );
    // The page follows the layout through ResizeObserver, never a polling timer.
    expect(intervals.mock.calls.filter(([, delay]) => delay === 500)).toEqual([]);
    intervals.mockRestore();
    fireEvent.click(hide);
    expect(screen.queryByRole("complementary", { name: "Browser" })).not.toBeInTheDocument();
    expect(bridge.browser.setVisible).toHaveBeenLastCalledWith({ visible: false });
  });

  it("hides the live page under a dialog, shows a still picture, and brings it back on close", async () => {
    (bridge.browser as { preview: unknown }).preview = vi.fn(
      async () => "data:image/jpeg;base64,c3RpbGw=",
    );
    mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
    const visibility = vi.mocked(bridge.browser.setVisible);
    await waitFor(() =>
      expect(visibility).toHaveBeenLastCalledWith(expect.objectContaining({ visible: true })),
    );

    const [open, setOpen] = createSignal(true);
    const [second, setSecond] = createSignal(false);
    render(() => (
      <Show when={open()}>
        <Dialog title="Team options" onClose={() => setOpen(false)}>
          <p>Body</p>
          <Show when={second()}>
            <Dialog title="Are you sure?" onClose={() => setSecond(false)}>
              <p>Confirm</p>
            </Dialog>
          </Show>
        </Dialog>
      </Show>
    ));
    await waitFor(() => expect(visibility).toHaveBeenLastCalledWith({ visible: false }));
    const still = await waitFor(() => {
      const image = document.querySelector<HTMLImageElement>(".browser-surface .browser-still");
      if (!image) throw new Error("no still picture");
      return image;
    });
    expect(still.getAttribute("src")).toBe("data:image/jpeg;base64,c3RpbGw=");
    // At the page's own size, not the small card picture (fault 34).
    expect(bridge.browser.preview).toHaveBeenCalledWith("t1", true);

    // A second dialog on top, then Esc on it: the page stays hidden under the first one.
    setSecond(true);
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Are you sure?" }), { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Are you sure?" })).not.toBeInTheDocument(),
    );
    expect(visibility).toHaveBeenLastCalledWith({ visible: false });

    visibility.mockClear();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Team options" }), { key: "Escape" });
    await waitFor(() =>
      expect(visibility).toHaveBeenLastCalledWith(expect.objectContaining({ visible: true })),
    );
    expect(document.querySelector(".browser-surface .browser-still")).toBeNull();
  });

  it("hides the live page under a sheet that is always there and only switched on (3o I)", async () => {
    mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    const sheet = document.createElement("div");
    sheet.setAttribute("role", "menu");
    sheet.className = "simple-more-menu";
    sheet.style.display = "none";
    const surfaceBox = { left: 600, right: 1000, top: 100, bottom: 700, width: 400, height: 600 };
    let sheetBox = { left: 300, right: 800, top: 200, bottom: 500, width: 500, height: 300 };
    const boxes = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const nothing = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
      const page = this.classList.contains("browser-surface") ? surfaceBox : nothing;
      const box = this === sheet ? sheetBox : page;
      return { ...box, x: box.left, y: box.top, toJSON: () => box } as DOMRect;
    });
    document.body.append(sheet);
    try {
      fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
      const visibility = vi.mocked(bridge.browser.setVisible);
      const shown = () =>
        waitFor(() =>
          expect(visibility).toHaveBeenLastCalledWith(expect.objectContaining({ visible: true })),
        );
      await shown();
      sheet.style.display = "";
      sheet.classList.add("simple-more-open");
      await waitFor(() => expect(visibility).toHaveBeenLastCalledWith({ visible: false }));
      // Still open, but it moved away from the page.
      sheetBox = { ...sheetBox, left: 0, right: 500 };
      sheet.setAttribute("style", "left: 0");
      await shown();
      // And back over it, then closed by its class alone.
      sheetBox = { ...sheetBox, left: 300, right: 800 };
      sheet.setAttribute("style", "left: 300px");
      await waitFor(() => expect(visibility).toHaveBeenLastCalledWith({ visible: false }));
      sheet.style.display = "none";
      await shown();
    } finally {
      sheet.remove();
      boxes.mockRestore();
    }
  });

  it("puts the browser over the whole window in full screen; Esc or the button restores it", () => {
    mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
    const main = screen.getByRole("main", { name: "Conversation" });
    const full = screen.getByRole("button", { name: t("browserExpand") });
    fireEvent.click(full);
    expect(main).toHaveClass("browser-panel-fullscreen");
    expect(full).toHaveAttribute("aria-pressed", "true");
    // Esc leaves full screen and keeps the browser open.
    fireEvent.keyDown(document, { key: "Escape" });
    expect(main).not.toHaveClass("browser-panel-fullscreen");
    expect(screen.getByRole("complementary", { name: "Browser" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: t("browserExpand") }));
    fireEvent.click(screen.getByRole("button", { name: t("browserRestore") }));
    expect(main).not.toHaveClass("browser-panel-fullscreen");
  });

  it("keeps Stop and a waiting approval in reach while the chat is hidden by full screen", () => {
    const view = mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
    const main = screen.getByRole("main", { name: "Conversation" });
    fireEvent.click(screen.getByRole("button", { name: t("browserExpand") }));
    const panel = screen.getByRole("complementary", { name: "Browser" });
    expect(within(panel).queryByRole("button", { name: t("stop") })).toBeNull();
    view.setState("activeTurnId", "turn-1");
    view.setState("waitingForApproval", true);
    fireEvent.click(within(panel).getByRole("button", { name: t("stop") }));
    expect(view.onStop).toHaveBeenCalledTimes(1);
    // The approval button leaves full screen so the card in the chat shows.
    fireEvent.click(within(panel).getByRole("button", { name: t("toolKindApprovalOne") }));
    expect(main).not.toHaveClass("browser-panel-fullscreen");
  });

  it("a waiting send has the button in full screen too, with the right number", () => {
    const waiting = (id: string) => ({
      id,
      botId: asha.id,
      kind: "action",
      title: "Send",
      detail: "",
    });
    const view = mount({ browserTabs: [page("1")], activeBrowserTabId: "1" });
    const browser = openBrowser();
    fireEvent.click(within(browser).getByRole("button", { name: t("browserExpand") }));
    view.setState("pendingApprovals", [waiting("p1")] as unknown as ApprovalRequest[]);
    expect(within(browser).getByRole("button", { name: "1 approval" })).toBeInTheDocument();
    view.setState("pendingApprovals", [
      waiting("p1"),
      waiting("p2"),
    ] as unknown as ApprovalRequest[]);
    fireEvent.click(within(browser).getByRole("button", { name: "2 approvals" }));
    expect(screen.getByRole("main")).not.toHaveClass("browser-panel-fullscreen");
  });

  it("opens the browser by itself and names the coworker while it controls a page", () => {
    mount({
      browserTabs: [page("t1")],
      activeBrowserTabId: "t1",
      browserControlState: {
        sessions: [
          {
            id: "s1",
            threadId: asha.threadId as string,
            turnId: "turn-1",
            callId: "call-1",
            tabId: "t1",
            action: "click",
            phase: "acting",
            startedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
    });
    expect(
      screen.getByRole("button", { name: "Asha Ledger is controlling the browser" }),
    ).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("complementary", { name: "Browser" });
    const tab = within(panel).getByRole("tab", { name: /Page t1, controlled by Asha Ledger/ });
    expect(tab.querySelector(".browser-tab-control-acting")).not.toBeNull();
  });

  it("keeps the strip above the page between two steps of a task, so the page never jumps", () => {
    const session = {
      id: "s1",
      threadId: asha.threadId as string,
      turnId: "turn-1",
      callId: "call-1",
      tabId: "t1",
      action: "click" as const,
      phase: "acting" as const,
      startedAt: "2026-01-01T00:00:00.000Z",
    };
    const view = mount({
      browserTabs: [page("t1")],
      activeBrowserTabId: "t1",
      activeTurnId: "turn-1",
      browserControlState: { sessions: [session] },
    });
    const panel = screen.getByRole("complementary", { name: "Browser" });
    const strip = () => panel.querySelector(".browser-control-strip");
    expect(strip()).not.toBeNull();
    // The step ended; the coworker is thinking about the next one.
    view.setState("browserControlState", { sessions: [] });
    expect(strip()).not.toBeNull();
    expect(panel).toHaveClass("browser-panel-controlled");
    expect(within(panel).getByRole("tab", { name: /controlled by Asha Ledger/ })).toBeTruthy();
    // A takeover request takes the same status row, so the page does not move.
    const slot = panel.querySelector(".browser-status-slot");
    view.setState("takeover", {
      humanInControl: false,
      requests: [
        {
          id: "r1",
          botId: asha.id,
          reason: "Please sign in",
          createdAt: "2026-01-01T00:00:01.000Z",
        },
      ],
    });
    expect(panel.querySelector(".browser-status-slot")).toBe(slot);
    expect(slot?.querySelector(".takeover-banner")).not.toBeNull();
    expect(strip()).toBeNull();
    view.setState("takeover", { humanInControl: false, requests: [] });
    expect(panel.querySelector(".browser-status-slot")).toBe(slot);
    expect(strip()).not.toBeNull();
    // The task ended.
    view.setState("activeTurnId", null);
    expect(strip()).toBeNull();
    expect(panel).not.toHaveClass("browser-panel-controlled");
  });

  it("shows and answers only what this coworker asks for in the browser (63)", async () => {
    const onHandBackBrowser = vi.fn();
    const onDeclineTakeover = vi.fn();
    const onSendMessage = vi.fn(async () => true);
    const ask = (botId: string) => ({ id: `r-${botId}`, botId, reason: "Sign in", createdAt: "" });
    const view = mount({
      browserTabs: [page("t1")],
      activeBrowserTabId: "t1",
      takeover: { humanInControl: false, requests: [ask("somebody-else")] },
      onHandBackBrowser,
      onDeclineTakeover,
      onSendMessage,
    });
    fireEvent.click(screen.getByRole("button", { name: t("showBrowser") }));
    const panel = screen.getByRole("complementary", { name: "Browser" });
    expect(panel.querySelector(".takeover-banner")).toBeNull();
    view.setState("takeover", {
      humanInControl: false,
      requests: [ask("somebody-else"), ask(asha.id)],
    });
    fireEvent.click(within(panel).getByRole("button", { name: t("takeoverDone") }));
    expect(onHandBackBrowser).toHaveBeenCalledWith(null, asha.id);
    fireEvent.click(within(panel).getByRole("button", { name: t("takeoverDecline") }));
    expect(onDeclineTakeover).toHaveBeenCalledWith(asha.id);
    // A note goes along with the button above the message box too.
    view.setState("takeover", "humanInControl", true);
    fireEvent.input(within(panel).getByLabelText(t("handBackNote")), {
      target: { value: "I used the shop account" },
    });
    fireEvent.click(document.querySelector(".help-done-button") as HTMLElement);
    await vi.waitFor(() =>
      expect(JSON.stringify(onSendMessage.mock.calls)).toContain("I used the shop account"),
    );
  });
});

describe("Requests waiting in the chat", () => {
  it("shows one request whole above the message box and counts the rest (owner's round, 20 Dec)", () => {
    // Twelve stacked cards ran over the message box; the next one comes up when this is answered.
    const ask = (n: number) =>
      ({
        id: `approval-${n}`,
        botId: asha.id,
        title: `Send follow-up ${n}`,
        status: "pending",
        kind: "permission",
        permissionCategory: "external_messages",
        riskLevel: "high",
        details: "Short follow-up on an open quotation.",
        technical: null,
        createdAt: "2026-12-20T08:00:00.000Z",
      }) as unknown as ApprovalRequest;
    mount({
      pendingApprovals: Array.from({ length: 12 }, (_, n) => ask(n)),
      onDecideApproval: vi.fn(async () => undefined),
    });
    expect(screen.getByText("Send follow-up 0")).toBeInTheDocument();
    expect(screen.queryByText("Send follow-up 1")).toBeNull();
    expect(screen.getByText(t("taskMoreWaiting", { count: "11" }))).toBeInTheDocument();
  });
});

describe("A long message of the owner's, and the Pro offer", () => {
  it("is folded, opens whole on a press and folds again", () => {
    mount({ messages: [note("m1", "you", "Count the kites. ".repeat(60))] });
    const text = () => ofYou().querySelector(".message-copy") as HTMLElement;
    expect(text()).toHaveClass("message-collapsed");
    fireEvent.click(screen.getByRole("button", { name: `▾ ${t("msgShowFull")}` }));
    expect(text()).not.toHaveClass("message-collapsed");
    fireEvent.click(screen.getByRole("button", { name: `▴ ${t("msgFold")}` }));
    expect(text()).toHaveClass("message-collapsed");
  });

  it("asks for the Pro page after a limit, only while the website has the offer on", async () => {
    const pro = vi.fn(async () => undefined);
    let offer: unknown = { on: true };
    Object.assign(bridge, {
      siteNotes: { pro, get: vi.fn(async () => ({ questions: [], pro: offer, notes: [] })) },
    });
    await refreshSiteNotes();
    const opened = vi.fn();
    window.addEventListener("sahkarmi:open-pro", opened);
    mount({
      messages: [
        note("m1", "you", "Write it"),
        note("m2", "bot", "The free limit is used up.", { status: "Error", fix: "free-limit" }),
      ],
      onFixFailure: vi.fn(),
    });
    const fixes = [...document.querySelectorAll<HTMLElement>(".message-fix")];
    fireEvent.click(fixes.at(-1) as HTMLElement);
    window.removeEventListener("sahkarmi:open-pro", opened);
    expect(pro).toHaveBeenCalledWith("interest", "limit");
    expect(opened).toHaveBeenCalledTimes(1);
    offer = null;
    await refreshSiteNotes();
    expect(document.querySelectorAll(".message-fix")).toHaveLength(fixes.length - 1);
  });
});

describe("Setup and onboarding", () => {
  it("explains a blocked AI provider and opens the setup guide", async () => {
    const view = mount({
      agentStatus: { ...readyStatus, phase: "blocked", message: "Codex is signed out." },
    });
    const card = screen.getByRole("status");
    expect(card).toHaveClass("agent-setup-card");
    expect(card).toHaveTextContent(t("agentSetupRequired"));
    expect(card).toHaveTextContent("Codex is signed out.");
    fireEvent.click(within(card).getByRole("button", { name: t("agentSetupGuide") }));
    expect(view.onOpenAgentSetup).toHaveBeenCalledTimes(1);
  });

  it("reports a failed setup guide in the composer", async () => {
    mount({
      agentStatus: { ...readyStatus, phase: "blocked", message: null },
      onOpenAgentSetup: vi.fn(async () => {
        throw new Error("Guide missing");
      }),
    });
    expect(screen.getByRole("status")).toHaveTextContent(t("agentSetupHint"));
    fireEvent.click(screen.getByRole("button", { name: t("agentSetupGuide") }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Guide missing");
  });

  it("says it is connecting while the AI starts, without a guide button", () => {
    mount({ agentStatus: { ...readyStatus, phase: "starting", message: null } });
    expect(screen.getByRole("status")).toHaveTextContent(t("agentConnecting"));
    expect(screen.queryByRole("button", { name: t("agentSetupGuide") })).not.toBeInTheDocument();
  });

  it("marks the time of the first message", () => {
    mount({ messages: [note("m1", "you", "Hello", { time: "09:41" })] });
    expect(document.querySelector(".time-marker")).toHaveTextContent("09:41");
  });

  it("asks a brand-new coworker for a model first, then for its specialty", async () => {
    const fresh = teammate("b-new", "Nova", { role: "" });
    const view = mount({ bot: fresh, bots: [...team, fresh] });
    expect(await screen.findByText("Choose a model to get started.")).toBeInTheDocument();
    expect(document.querySelector(".composer-editor-surface")).toHaveAttribute(
      "contenteditable",
      "false",
    );
    expect(screen.queryByText("What do you want me helping with most?")).not.toBeInTheDocument();
    view.setState("onboardingRequest", { botId: "b-new", nonce: 1 });
    const choices = await screen.findByRole("listbox", {
      name: "What do you want me helping with most?",
    });
    expect(
      within(choices)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["AAccounts", "BSales", "CSupport", "DSomething else"]);
    fireEvent.click(within(choices).getByRole("option", { name: /Sales/ }));
    await waitFor(() =>
      expect(view.onCompleteOnboarding).toHaveBeenCalledWith("Sales", "gpt-5.6-luna", "medium"),
    );
    await waitFor(() =>
      expect(screen.queryByText("Choose a model to get started.")).not.toBeInTheDocument(),
    );
  });

  it("does not start onboarding for a coworker that already has a role", () => {
    mount();
    expect(screen.queryByText("Choose a model to get started.")).not.toBeInTheDocument();
  });
});

describe("Message list", () => {
  it("draws owner and coworker messages as articles with their own bubbles", () => {
    mount({
      messages: [
        note("m1", "you", "Please file the GST return"),
        note("m2", "bot", "Working on it", { streaming: true }),
      ],
    });
    const mine = document.querySelector('[data-message-id="m1"]');
    const theirs = document.querySelector('[data-message-id="m2"]');
    expect(mine).toHaveClass("message-entry", "message-entry-user");
    expect(theirs).toHaveClass("message-entry", "message-entry-bot");
    expect(mine?.querySelector(".user-bubble")).toHaveTextContent("Please file the GST return");
    expect(theirs?.querySelector(".bot-bubble")).toHaveClass("bot-bubble-streaming");
  });

  it("animates a message entrance only once and only when asked to", () => {
    mount({
      messages: [note("m1", "bot", "Old"), note("m2", "bot", "New", { animate: true })],
    });
    expect(document.querySelector('[data-message-id="m1"]')).not.toHaveClass(
      "message-entry-animated",
    );
    expect(document.querySelector('[data-message-id="m2"]')).toHaveClass("message-entry-animated");
  });

  it("quotes the message a reply answers", () => {
    mount({
      messages: [
        note("m1", "you", "Which invoice?"),
        note("m2", "bot", "The March one", { replyToMessageId: "m1" }),
      ],
    });
    const context = document.querySelector('[data-message-id="m2"] .message-reply-context');
    expect(context).toHaveTextContent("You");
    expect(context).toHaveTextContent("Which invoice?");
  });

  it("shows a status line and sends a failed message again", () => {
    const view = mount({ messages: [note("m1", "you", "Send the report", { status: "Failed" })] });
    const status = document.querySelector(".message-status");
    expect(status).toHaveTextContent("Failed");
    fireEvent.click(screen.getByRole("button", { name: t("sendAgain") }));
    expect(view.onSendMessage).toHaveBeenCalledWith("Send the report", [], null, expect.anything());
  });

  it("says a task is stuck after 5 minutes with no new step, with Stop and Keep waiting", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      const view = mount({ activeTurnId: "turn-9", messages: [note("m1", "you", "Do it")] });
      vi.advanceTimersByTime(299_000);
      expect(screen.queryByText(t("stuckKeepWaiting"))).toBeNull();
      vi.advanceTimersByTime(2_000);
      fireEvent.click(screen.getByRole("button", { name: t("stuckStop") }));
      expect(view.onStop).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole("button", { name: t("stuckKeepWaiting") }));
      expect(screen.queryByText(t("stuckKeepWaiting"))).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("names the step that gives no answer after 2 minutes, in the same row (fault 41)", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const tool = { name: "view_file", kind: "tool", status: "running", input: null, output: null };
    const said = () => document.querySelectorAll(".composer-notice-waiting");
    const open = (more: object) =>
      mount({
        activeTurnId: "turn-9",
        messages: [
          note("m1", "you", "Do it"),
          note("m2", "bot", "", { turnId: "turn-9", tool: { ...tool, ...more } as never }),
        ],
      });
    try {
      open({});
      vi.advanceTimersByTime(119_000);
      expect(document.body).not.toHaveTextContent("view_file” has not answered");
      vi.advanceTimersByTime(2_000);
      expect(said()).toHaveLength(1);
      expect(said()[0]).toHaveTextContent("“view_file” has not answered for 2 minutes");
      vi.advanceTimersByTime(190_000);
      expect(said()).toHaveLength(1);
      expect(screen.queryByText(t("stuckKeepWaiting"))).toBeNull();
      cleanup();
      open({ kind: "command", name: "Run command" });
      vi.advanceTimersByTime(125_000);
      expect(document.body).not.toHaveTextContent("has not answered");
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers the one fix on a failure note: send again, or the right settings page", () => {
    const onFixFailure = vi.fn();
    const view = mount({
      onFixFailure,
      messages: [
        note("m1", "you", "Write the summary"),
        note("m2", "bot", "The connection dropped.", { status: "Error", fix: "network" }),
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: t("sendAgain") }));
    expect(view.onSendMessage).toHaveBeenCalledWith(
      "Write the summary",
      [],
      null,
      expect.anything(),
    );
    view.setState("messages", [
      note("m1", "you", "Write the summary"),
      note("m3", "bot", "The free limit is used up.", { status: "Error", fix: "free-limit" }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: t("fixOpenAi") }));
    expect(onFixFailure).toHaveBeenCalledWith("free-limit");
  });

  it("sends the attached file along when a message is sent again (C13)", () => {
    const file = { id: "f1", name: "sales.csv", size: 3, kind: "file", mimeType: "text/csv" };
    const attachments = [{ ...file, previewKind: "none", previewUrl: "" }] as never;
    const view = mount({
      onFixFailure: vi.fn(),
      messages: [
        note("m1", "you", "Sum this up", { attachments }),
        note("m2", "bot", "The connection dropped.", { status: "Error", fix: "network" }),
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: t("sendAgain") }));
    expect(view.onSendMessage).toHaveBeenCalledWith(
      "Sum this up",
      [],
      null,
      expect.objectContaining({ filesOf: "m1" }),
    );
  });

  it("shows one line, one Send again and no tip for an AI that did not start answering (A18)", () => {
    const raw = "Google Antigravity did not start answering within 60 seconds. Try again.";
    const view = mount({
      agentStatus: { ...readyStatus, providers: [] },
      onFixFailure: vi.fn(),
      messages: [
        note("m0", "bot", "Hello"),
        note("m1", "you", "Write the summary", { status: "Failed" }),
        note("m2", "bot", t("failWhyAiSilent"), {
          ...{ status: "Something went wrong", fix: "ai-silent", details: raw },
        }),
      ],
    });
    expect(screen.getAllByText(t("failWhyAiSilent"))).toHaveLength(1);
    // The AI's own words stand only behind "Show details".
    const details = [...document.querySelectorAll("details")].find((box) =>
      box.textContent?.includes(raw),
    );
    expect(details?.open).toBe(false);
    expect(document.body.textContent?.split(raw)).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: t("sendAgain") })).toHaveLength(1);
    expect(screen.queryByText(t("tipWriting"))).toBeNull();
    expect(screen.queryByText(t("tipChatFollowUp"))).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t("sendAgain") }));
    expect(view.onSendMessage).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: t("fixOtherModel") }));
    expect(document.querySelector(".agent-settings-panel")).toBeInTheDocument();
    // The message above does not say "Failed" too, and the note has no second title (A20).
    expect(screen.queryByText("Failed", { exact: false })).toBeNull();
    expect(screen.queryByText("Something went wrong", { exact: false })).toBeNull();
  });

  it("has one button under a fault: first the fix, then Send again (A20)", () => {
    const onFixFailure = vi.fn();
    const view = mount({
      onFixFailure,
      messages: [
        note("s1", "you", "Write the summary", { status: "Failed" }),
        note("s2", "bot", t("failWhySignIn"), { fix: "sign-in" }),
      ],
    });
    const buttons = () => [...document.querySelectorAll<HTMLElement>(".message-resend")];
    expect(buttons().map((one) => one.textContent)).toEqual([t("fixOpenAi")]);
    fireEvent.click(buttons()[0] as HTMLElement);
    expect(onFixFailure).toHaveBeenCalledExactlyOnceWith("sign-in");
    expect(view.onSendMessage).not.toHaveBeenCalled();
    expect(buttons().map((one) => one.textContent)).toEqual([t("sendAgain")]);
    fireEvent.click(buttons()[0] as HTMLElement);
    expect(view.onSendMessage).toHaveBeenCalledTimes(1);
  });

  it("after a restart says a broken-off answer failed once, with no tip under it (A20)", () => {
    mount({
      messages: [
        note("m0", "bot", "Hello"),
        note("m1", "you", "Write the summary", { status: "Failed" }),
        note("m2", "bot", "I read the bills. Next I", { status: "Failed" }),
      ],
    });
    expect(screen.getAllByText(t("taskFailed"))).toHaveLength(1);
    expect(screen.queryByText(t("tipWriting"))).toBeNull();
  });

  it("shows only the last fault when Sahkarmi tried again by itself (A20)", () => {
    const first = [
      note("m1", "you", "Write the summary", { status: "Failed" }),
      note("m2", "bot", t("failWhyNetwork"), { fix: "network" }),
    ];
    const again = note("m3", "bot", "Being sent again in 8 s", { goesOn: true });
    const view = mount({ onFixFailure: vi.fn(), messages: [...first, again] });
    const sendAgain = () => screen.queryAllByRole("button", { name: t("sendAgain") }).length;
    expect(screen.queryByText(t("failWhyNetwork"))).toBeNull();
    expect(sendAgain()).toBe(0);
    // The app's own "carry on" message is not the owner writing again.
    const carryOn = note("m4", "you", "[Continue] The AI broke off.", { status: "Failed" });
    const last = note("m5", "bot", t("failWhyNetwork"), { fix: "network" });
    view.setState("messages", [...first, again, carryOn, last]);
    expect(screen.getAllByText(t("failWhyNetwork"))).toHaveLength(1);
    expect(sendAgain()).toBe(1);
    // A fault of an earlier message of the owner stays as it was.
    view.setState("messages", [
      ...first,
      note("m6", "you", "And now?", { status: "Failed" }),
      last,
    ]);
    expect(screen.getAllByText(t("failWhyNetwork"))).toHaveLength(2);
  });

  it("offers no Send again on a message that Sahkarmi carried on by itself (79)", () => {
    const sendAgain = () => screen.queryAllByRole("button", { name: t("sendAgain") }).length;
    const broken = note("m1", "you", "Write the summary", { status: "Failed" });
    const carryOn = note("m2", "you", "[Continue] The AI service broke off.", {});
    const view = mount({ onFixFailure: vi.fn(), messages: [broken, carryOn] });
    expect(sendAgain()).toBe(0);
    expect(screen.queryByText(t("taskFailed"))).toBeNull();
    // The carrying on broke too and the owner wrote on: one fault, one button.
    view.setState("messages", [
      broken,
      { ...carryOn, status: "Failed" },
      note("m3", "you", "And now?"),
      note("m4", "bot", "Done."),
    ]);
    expect(sendAgain()).toBe(1);
  });

  it("has one Send again when the AI's program broke off the work (A20)", () => {
    mount({
      onFixFailure: vi.fn(),
      messages: [
        note("m1", "you", "Write the summary", { status: "Interrupted" }),
        note("m2", "bot", t("failWhyAiError"), { fix: "ai-error" }),
      ],
    });
    expect(screen.getAllByRole("button", { name: t("sendAgain") })).toHaveLength(1);
    expect(screen.queryByText(t("taskStopped"))).toBeNull();
  });

  it("says a fault or a stop once: no second card for it, and no buttons once it is over (A20)", () => {
    const failed = [
      note("m1", "you", "Write the summary", { status: "Failed" }),
      note("m2", "bot", t("failWhyNetwork"), { fix: "network" }),
    ];
    const card = () => document.querySelector(".agent-activity-entry-visible");
    const view = mount({
      onFixFailure: vi.fn(),
      messages: failed,
      turnOutcome: { status: "failed", at: Date.now() },
    });
    expect(card()).toBeNull();
    expect(screen.getAllByRole("button", { name: t("sendAgain") })).toHaveLength(1);
    // The owner wrote again and got an answer: the old button is of no use any more.
    view.setState("messages", [
      ...failed,
      note("m3", "you", "And now?"),
      note("m4", "bot", "Here is the summary."),
    ]);
    expect(screen.queryByRole("button", { name: t("sendAgain") })).toBeNull();
    expect(screen.getByText(t("failWhyNetwork"))).toBeInTheDocument();
    // Stopped by the owner: said at the message, not again at the half answer and in a card.
    view.setState("turnOutcome", { status: "interrupted", at: Date.now() });
    view.setState("messages", [
      note("m5", "you", "Write the summary", { status: "Interrupted" }),
      note("m6", "bot", "First I", { status: "Interrupted" }),
    ]);
    expect(card()).toBeNull();
    expect(document.body.textContent?.split(t("taskStopped"))).toHaveLength(2);
  });

  it("does not claim that a waiting message starts after the current task when it waits for memory (A20)", () => {
    const queued = {
      id: "d1",
      messageId: "m1",
      recipientBotId: asha.id,
      sender: { kind: "user" as const },
      text: "Write the summary",
      attachments: [],
      replyToMessageId: null,
      status: "queued" as const,
      position: 1,
      turnId: null,
      error: null,
      createdAt: new Date().toISOString(),
    };
    mount({
      messages: [note("m1", "you", "Write the summary")],
      queue: { botId: asha.id, paused: false, waitsFor: "memory", deliveries: [queued] },
    });
    const card = document.querySelector(".agent-activity-entry-visible");
    expect(card).toHaveTextContent("Waiting in the queue");
    expect(card?.querySelector(".activity-secondary")).toBeNull();
  });

  it("names another AI that is ready on this PC and moves there in one press (A20)", async () => {
    const onSwitchAi = vi.fn(async (_botId: string, _provider: string) => undefined);
    const view = mount({
      bot: { ...asha, model: "antigravity-default" },
      onSwitchAi,
      onFixFailure: vi.fn(),
      dock: <p>Save this as a routine?</p>,
      messages: [
        note("m1", "you", "Write the summary", { status: "Failed" }),
        note("m2", "bot", t("failWhyAiSilent"), { fix: "ai-silent" }),
      ],
    });
    expect(screen.queryByText(t("fixOtherModel"))).toBeNull();
    // No offer of more work under a failure.
    expect(screen.queryByText("Save this as a routine?")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: t("offerUseAi", { ai: "ChatGPT (Codex)" }) }),
    );
    await waitFor(() => expect(onSwitchAi).toHaveBeenCalledWith(asha.id, "codex"));
    await waitFor(() => expect(view.onSendMessage).toHaveBeenCalledTimes(1));
  });

  it("says once, calmly, that an AI is still starting, until its first sign of life (A20)", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      mount({ activeTurnId: "turn-9", messages: [note("m1", "you", "Do it")] });
      const starting = () => screen.queryAllByText(/still starting/);
      vi.advanceTimersByTime(18_000);
      expect(starting()).toHaveLength(0);
      vi.advanceTimersByTime(4_000);
      expect(starting()).toHaveLength(1);
      vi.advanceTimersByTime(60_000);
      expect(starting()).toHaveLength(1);
      expect(document.querySelectorAll(".composer-notice-waiting")).toHaveLength(1);
      cleanup();
      // It has begun: later silence is told in the usual words.
      mount({
        activeTurnId: "turn-9",
        messages: [note("m1", "you", "Do it"), note("m2", "bot", "I am", { turnId: "turn-9" })],
      });
      vi.advanceTimersByTime(65_000);
      expect(starting()).toHaveLength(0);
      expect(document.querySelectorAll(".composer-notice-waiting")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers an AI already signed in on this PC when the free AI is used up, and carries on (C0)", async () => {
    const onSwitchAi = vi.fn(async (_botId: string, _provider: string) => undefined);
    const view = mount({
      bot: { ...asha, model: "opencode-free" },
      onSwitchAi,
      onFixFailure: vi.fn(),
      messages: [
        note("m1", "you", "Write the GST summary"),
        note("m2", "bot", "The free AI has reached its limit.", {
          status: "Error",
          fix: "free-limit",
        }),
      ],
    });
    // readyStatus: ChatGPT (Codex) and Claude are both installed and signed in.
    fireEvent.click(screen.getByRole("button", { name: "Use ChatGPT (Codex) and continue" }));
    await waitFor(() => expect(onSwitchAi).toHaveBeenCalledWith(asha.id, "codex"));
    await waitFor(() =>
      expect(view.onSendMessage).toHaveBeenCalledWith(
        "Write the GST summary",
        [],
        null,
        expect.anything(),
      ),
    );
    expect(document.querySelectorAll(".message-fix")).toHaveLength(1);
  });

  it("hides check-in questions, and the answers that have nothing for the person (C3)", () => {
    mount({
      messages: [
        note("m1", "you", "[Check-in from Sahkarmi] Look at your open work."),
        note("m2", "bot", "NOTHING_TO_REPORT"),
        note("m3", "you", "[Check-in from Sahkarmi] Look at your open work."),
        note("m4", "bot", "The Mehta invoice is 5 days late. Send a reminder?"),
      ],
    });
    expect(screen.queryByText(/Check-in from Sahkarmi/)).toBeNull();
    expect(screen.queryByText("NOTHING_TO_REPORT")).toBeNull();
    expect(
      screen.getByText("The Mehta invoice is 5 days late. Send a reminder?"),
    ).toBeInTheDocument();
  });

  it("work that had begun goes on from there: Resume, never the same message again (3b)", async () => {
    const view = mount({
      onFixFailure: vi.fn(),
      messages: [
        note("m1", "you", "Schedule the list"),
        note("m2", "bot", "The work stopped.", { status: "Note", fix: "ai-error", resume: true }),
      ],
    });
    expect(document.querySelectorAll(".message-fix")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    await waitFor(() => expect(view.onSendMessage).toHaveBeenCalled());
    const sent = String(vi.mocked(view.onSendMessage).mock.calls[0]?.[0]);
    expect(sent).toContain("from where you stopped");
    expect(sent).not.toContain("Schedule the list");
  });

  it("every failure reason shows its plain line and one fix; a silent AI also another model", async () => {
    const { TURN_ERROR_REASONS } = await import("../../../shared/turn-failure");
    for (const reason of TURN_ERROR_REASONS) {
      mount({
        onFixFailure: vi.fn(),
        messages: [
          note("m1", "you", "Do it"),
          note("m2", "bot", `Plain reason for ${reason}.`, { status: "Error", fix: reason }),
        ],
      });
      expect(screen.getByText(`Plain reason for ${reason}.`)).toBeInTheDocument();
      expect(document.querySelectorAll(".message-fix")).toHaveLength(
        ["ai-silent", "ai-refused"].includes(reason) ? 2 : 1,
      );
      cleanup();
    }
  });

  it("turns web links into safe links with a site icon that open through the app", async () => {
    mount({
      messages: [
        note(
          "m1",
          "bot",
          "See https://docs.example.org/guide. Or [the form](https://forms.example.org/a)",
        ),
      ],
    });
    const bare = screen.getByRole("link", { name: "https://docs.example.org/guide" });
    expect(bare).toHaveClass("message-link");
    expect(bare).toHaveAttribute("href", "https://docs.example.org/guide");
    expect(bare.querySelector("img")).toHaveAttribute(
      "src",
      "https://docs.example.org/favicon.ico",
    );
    expect(bare.parentElement).toHaveTextContent("guide. Or");
    fireEvent.click(screen.getByRole("link", { name: "the form" }));
    expect(bridge.openUrl).toHaveBeenCalledWith("https://forms.example.org/a");
  });

  it("says so when a link cannot be opened", async () => {
    mount({ messages: [note("m1", "bot", "Go to https://example.org")] });
    bridge.openUrl.mockRejectedValueOnce(new Error("blocked"));
    fireEvent.click(screen.getByRole("link", { name: "https://example.org" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not open the link.");
  });

  it("turns @names of coworkers into buttons that open them", () => {
    const view = mount({ messages: [note("m1", "bot", "Ask @Kabir Notes, then @nobody.")] });
    fireEvent.click(screen.getByRole("button", { name: "Open Kabir Notes" }));
    expect(view.onSelectAgent).toHaveBeenCalledWith("b-kabir");
    expect(screen.getByText(/then @nobody\./)).toBeInTheDocument();
  });

  it("folds thinking into a disclosure with its steps", () => {
    mount({
      messages: [
        note("m1", "bot", "", { kind: "thinking", items: ["Read the ledger", "Found two gaps"] }),
      ],
    });
    const details = document.querySelector("details.thinking-disclosure");
    expect(details).not.toBeNull();
    expect(details?.querySelectorAll(".thinking-details p")).toHaveLength(2);
    expect(details?.querySelector(".thinking-live-dots")).toBeNull();
    expect(details?.querySelector("summary small")).not.toBeNull();
  });

  it("shows live dots while a thought is still streaming", () => {
    mount({
      messages: [note("m1", "bot", "", { kind: "thinking", items: ["Reading"], streaming: true })],
    });
    expect(document.querySelector(".thinking-live-dots")).not.toBeNull();
  });

  it("asks the prompt card question when the coworker waits for an answer", () => {
    mount({
      prompt: {
        type: "prompt",
        requestId: 1,
        botId: asha.id,
        threadId: "thread-b-asha",
        turnId: "turn-1",
        questions: [
          {
            id: "q1",
            header: "Quarter",
            question: "Which quarter should I close?",
            options: [{ label: "Q1", description: "" }],
            isOther: false,
            multiSelect: false,
          },
        ],
      } as unknown as ConversationArgs["prompt"],
    });
    expect(screen.getByRole("region", { name: "Question from your coworker" })).toHaveTextContent(
      "Which quarter should I close?",
    );
  });
});

describe("Coworker exchanges", () => {
  const exchangeNote = (
    direction: "incoming" | "outgoing",
    recipients: string[],
    extra: Partial<BotMessage> = {},
  ) =>
    note("x1", "bot", "raw words", {
      time: "11:00",
      exchange: {
        direction,
        messageId: "x1",
        senderBotId: "b-kabir",
        recipientBotIds: recipients,
        replyToMessageId: null,
        deliveries: [],
      },
      ...extra,
    });

  it("says when a hand-over did not reach the other coworker (A20)", () => {
    const sent = exchangeNote("outgoing", ["b-meera"]);
    const row = () => document.querySelector(".exchange-system-row");
    const view = mount({ messages: [sent] });
    expect(row()).not.toHaveTextContent(t("taskFailed"));
    const failed = { id: "d", recipientBotId: "b-meera", position: null, error: "no AI" };
    view.setState("messages", [
      {
        ...sent,
        exchange: sent.exchange && {
          ...sent.exchange,
          deliveries: [{ ...failed, status: "failed" as const }],
        },
      },
    ]);
    expect(row()).toHaveTextContent(t("taskFailed"));
  });

  it("opens the one coworker a message went to", () => {
    const view = mount({ messages: [exchangeNote("outgoing", ["b-meera"])] });
    const row = document.querySelector(".exchange-system-row") as HTMLElement;
    expect(row).toHaveTextContent(t("exchangeTo"));
    fireEvent.click(within(row).getByRole("button", { name: "Open exchange with Meera Field" }));
    expect(view.onSelectAgent).toHaveBeenCalledWith("b-meera");
  });

  it("lists several recipients in a menu", () => {
    const view = mount({ messages: [exchangeNote("outgoing", ["b-meera", "b-kabir"])] });
    const trigger = screen.getByRole("button", { name: "2 coworkers" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("menuitem", { name: "Kabir Notes" }));
    expect(view.onSelectAgent).toHaveBeenCalledWith("b-kabir");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("names the sender of an incoming message and keeps its raw words folded", () => {
    const view = mount({
      messages: [exchangeNote("incoming", [asha.id], { attachments: [file("f1", "notes.txt")] })],
    });
    expect(screen.queryByText("raw words")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: t("exchangeShow") }));
    expect(screen.getByText("raw words")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open exchange with Kabir Notes" }));
    expect(view.onSelectAgent).toHaveBeenCalledWith("b-kabir");
    expect(document.querySelector(".exchange-agent-attachments")).toHaveTextContent("notes.txt");
  });
});

describe("Message actions", () => {
  const twoMessages = () => [note("m1", "you", "Total?"), note("m2", "bot", "**42** rupees")];

  it("adds, swaps and removes a reaction through the bridge", async () => {
    mount({ messages: [note("m1", "bot", "Done", { reaction: "🎉" })] });
    const bar = within(ofBot()).getByRole("toolbar", { name: "Message actions" });
    fireEvent.click(within(bar).getByRole("button", { name: "Add reaction" }));
    const picker = screen.getByRole("menu", { name: "Choose a reaction" });
    expect(within(picker).getByRole("menuitemradio", { name: "React with 🎉" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.click(within(picker).getByRole("button", { name: "More emoji" }));
    fireEvent.click(within(picker).getByRole("menuitemradio", { name: "React with 🚀" }));
    await waitFor(() =>
      expect(bridge.agent.setMessageReaction).toHaveBeenCalledWith({
        botId: asha.id,
        messageId: "m1",
        emoji: "🚀",
      }),
    );
    expect(screen.queryByRole("menu", { name: "Choose a reaction" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove reaction 🎉" }));
    await waitFor(() =>
      expect(bridge.agent.setMessageReaction).toHaveBeenLastCalledWith({
        botId: asha.id,
        messageId: "m1",
        emoji: null,
      }),
    );
  });

  it("clears a reaction when the chosen emoji is picked again", async () => {
    mount({ messages: [note("m1", "bot", "Done", { reaction: "👍" })] });
    fireEvent.click(screen.getByRole("button", { name: "Add reaction" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "React with 👍" }));
    await waitFor(() =>
      expect(bridge.agent.setMessageReaction).toHaveBeenCalledWith(
        expect.objectContaining({ emoji: null }),
      ),
    );
  });

  it("shows a failed reaction in the composer", async () => {
    mount({ messages: [note("m1", "bot", "Done")] });
    bridge.agent.setMessageReaction.mockRejectedValueOnce(new Error("Store is busy"));
    fireEvent.click(screen.getByRole("button", { name: "Add reaction" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "React with 👍" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Store is busy");
  });

  it("copies a message and says Copied", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    mount({ messages: twoMessages() });
    const bar = within(ofBot()).getByRole("toolbar", { name: "Message actions" });
    fireEvent.click(within(bar).getByRole("button", { name: "Copy message" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("**42** rupees"));
    expect(await within(bar).findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("starts a reply from the toolbar and cancels it in the composer", () => {
    mount({ messages: twoMessages() });
    fireEvent.click(within(ofBot()).getByRole("button", { name: "Reply" }));
    const preview = document.querySelector(".composer-reply-preview") as HTMLElement;
    expect(preview).toHaveTextContent(`Replying to ${asha.name}`);
    expect(preview).toHaveTextContent("**42** rupees");
    fireEvent.click(within(preview).getByRole("button", { name: "Cancel reply" }));
    expect(document.querySelector(".composer-reply-preview")).toBeNull();
  });

  it("says 'your message' when replying to the owner's own words", () => {
    mount({ messages: twoMessages() });
    fireEvent.click(within(ofYou()).getByRole("button", { name: "Reply" }));
    expect(document.querySelector(".composer-reply-preview")).toHaveTextContent(
      "Replying to your message",
    );
  });

  it("opens the more menu, and a click elsewhere or Escape closes it", () => {
    mount({ messages: twoMessages() });
    const bar = within(ofBot()).getByRole("toolbar", { name: "Message actions" });
    const more = within(bar).getByRole("button", { name: "More message actions" });
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(bar).toHaveClass("message-actions-open");
    expect(screen.getByRole("menuitem", { name: "Copy" })).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(more);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  // The menu is drawn at the end of the page (so no scrolling box cuts it), not inside the bar.
  it("keeps the more menu open for clicks inside it", () => {
    mount({ messages: twoMessages() });
    const bar = within(ofBot()).getByRole("toolbar", { name: "Message actions" });
    fireEvent.click(within(bar).getByRole("button", { name: "More message actions" }));
    fireEvent.pointerDown(screen.getByRole("menu"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
});

describe("Attachments on messages", () => {
  const image = file("a1", "receipt.png", {
    kind: "image",
    previewKind: "image",
    previewUrl: "sahkarmi-attachment://a1",
    size: 512,
  });
  const sheet = file("a2", "ledger.xlsx", { size: 3 * 1024 * 1024 });

  it("lists each file with its size and type, and opens or reveals it from the card's menu", async () => {
    mount({ messages: [note("m1", "bot", "Files", { attachments: [image, sheet] })] });
    expect(screen.getByRole("button", { name: "Preview receipt.png" })).toHaveTextContent("512 B");
    const sheetButton = screen.getByRole("button", { name: "Preview ledger.xlsx" });
    expect(sheetButton).toHaveTextContent("XLSX");
    expect(sheetButton).toHaveTextContent("3.0 MB");
    const card = sheetButton.closest(".message-attachment") as HTMLElement;
    // No text actions that appear on hover and push the card wider (owner, 18 Dec): one ⋯.
    expect(within(card).queryByRole("button", { name: "Open" })).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: t("previewMore") }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    fireEvent.click(within(card).getByRole("button", { name: t("previewMore") }));
    // Windows and Linux say "Show in folder"; Finder is the Mac's name for it.
    fireEvent.click(screen.getByRole("menuitem", { name: "Show in folder" }));
    await waitFor(() =>
      expect(bridge.agent.openAttachment).toHaveBeenCalledWith({
        attachmentId: "a2",
        action: "reveal",
      }),
    );
    expect(bridge.agent.openAttachment).toHaveBeenCalledWith({
      attachmentId: "a2",
      action: "open",
    });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens a file in the Preview tab beside the chat with one click on its card", () => {
    mount({ messages: [note("m1", "bot", "Pic", { attachments: [image] })] });
    fireEvent.click(screen.getByRole("button", { name: "Preview receipt.png" }));
    expect(document.querySelector(".preview-panel")).not.toBeNull();
    // Not a pop-up over the chat.
    expect(screen.queryByRole("dialog", { name: "receipt.png" })).toBeNull();
  });
});

describe("Composer", () => {
  it("attaches chosen files, shows them as chips and removes one", async () => {
    bridge.agent.chooseAttachments.mockResolvedValueOnce([
      file("d1", "invoice.pdf", { previewKind: "pdf" }),
      file("d2", "photo.jpg", { kind: "image", previewKind: "image", previewUrl: "x://p" }),
    ]);
    mount();
    // The paperclip attaches straight away (owner, 18 Dec: one way to attach, no wide panel).
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    expect(await screen.findByText("invoice.pdf")).toBeInTheDocument();
    expect(document.querySelector(".composer-attachment .file-type-badge")).toHaveTextContent(
      "PDF",
    );
    expect(document.querySelector(".composer-attachment .attachment-thumb img")).toHaveAttribute(
      "src",
      "x://p",
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove invoice.pdf" }));
    expect(screen.queryByText("invoice.pdf")).not.toBeInTheDocument();
    expect(bridge.agent.discardDraftAttachment).toHaveBeenCalledWith("d1");
  });

  it("opens a small + menu with the design's choices; Esc closes it and focus goes back", async () => {
    bridge.agent.chooseAttachments.mockResolvedValueOnce([file("d1", "invoice.pdf")]);
    mount();
    const plus = screen.getByRole("button", { name: t("composerMore") });
    fireEvent.click(plus);
    const menu = screen.getByRole("menu");
    const names = within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent?.trim());
    expect(names).toEqual([
      t("plusAddFile"),
      t("plusSchedule"),
      t("plusChooseAi"),
      t("plusConnectApps"),
      t("navOrchestrator"),
    ]);
    expect(within(menu).getByText(t("plusHint"))).toBeInTheDocument();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(plus);
    fireEvent.click(plus);
    fireEvent.click(screen.getByRole("menuitem", { name: t("plusAddFile") }));
    expect(await screen.findByText("invoice.pdf")).toBeInTheDocument();
  });

  it("keeps at most ten files and discards the rest", async () => {
    const many = Array.from({ length: 11 }, (_, index) => file(`d${index}`, `f${index}.bin`));
    bridge.agent.chooseAttachments.mockResolvedValueOnce(many);
    mount();
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You can attach at most 10 files.");
    expect(document.querySelectorAll(".composer-attachment")).toHaveLength(10);
    expect(bridge.agent.discardDraftAttachment).toHaveBeenCalledWith("d10");
  });

  it("sends attachments alone and clears the box", async () => {
    bridge.agent.chooseAttachments.mockResolvedValueOnce([file("d1", "scan.pdf")]);
    const view = mount();
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    await screen.findByText("scan.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() =>
      expect(view.onSendMessage).toHaveBeenCalledWith("", ["d1"], null, expect.anything()),
    );
    expect(screen.queryByText("scan.pdf")).not.toBeInTheDocument();
  });

  it("brings the draft back when sending fails", async () => {
    bridge.agent.chooseAttachments.mockResolvedValueOnce([file("d1", "scan.pdf")]);
    const view = mount({ onSendMessage: vi.fn(async () => false) });
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    await screen.findByText("scan.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(view.onSendMessage).toHaveBeenCalled());
    expect(await screen.findByText("scan.pdf")).toBeInTheDocument();
  });

  it("sends the reply target with the message", async () => {
    bridge.agent.chooseAttachments.mockResolvedValueOnce([file("d1", "scan.pdf")]);
    const view = mount({ messages: [note("m9", "bot", "Need the scan")] });
    fireEvent.click(within(ofBot()).getByRole("button", { name: "Reply" }));
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    await screen.findByText("scan.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() =>
      expect(view.onSendMessage).toHaveBeenCalledWith("", ["d1"], "m9", expect.anything()),
    );
  });

  it("follows attachment imports reported by the bridge", async () => {
    mount();
    expect(importListener).toBeDefined();
    importListener?.({ type: "started", requestId: "r1" } as AttachmentImportEvent);
    fireEvent.click(screen.getByRole("button", { name: t("attachFile") }));
    importListener?.({
      type: "completed",
      requestId: "r1",
      attachments: [file("p1", "pasted.png")],
    } as AttachmentImportEvent);
    expect(await screen.findByText("pasted.png")).toBeInTheDocument();
    importListener?.({ type: "started", requestId: "r2" } as AttachmentImportEvent);
    importListener?.({
      type: "error",
      requestId: "r2",
      message: "That file is too large.",
    } as AttachmentImportEvent);
    expect(await screen.findByRole("alert")).toHaveTextContent("That file is too large.");
  });

  it("discards an import whose coworker no longer exists", async () => {
    const view = mount();
    importListener?.({ type: "started", requestId: "r1" } as AttachmentImportEvent);
    view.setState("bots", [kabir, meera]);
    importListener?.({
      type: "completed",
      requestId: "r1",
      attachments: [file("p1", "late.png")],
    } as AttachmentImportEvent);
    await waitFor(() => expect(bridge.agent.discardDraftAttachment).toHaveBeenCalledWith("p1"));
    expect(screen.queryByText("late.png")).not.toBeInTheDocument();
  });

  it("stops a working coworker from the stop button", () => {
    const view = mount({ activeTurnId: "turn-7" });
    fireEvent.click(screen.getByRole("button", { name: /^Stop .+ task$/ }));
    expect(view.onStop).toHaveBeenCalledTimes(1);
  });

  it("disables sending and says why until the AI provider is set up", () => {
    mount({ agentStatus: { ...readyStatus, phase: "blocked", message: null } });
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    expect(screen.getByText(t("welcomeNeedsProvider"))).toBeInTheDocument();
  });
});

describe("the state in the chat's header (A13 point 12)", () => {
  it("says the last task stopped, not that the coworker is just idle", () => {
    const delivery = { id: "d", recipientBotId: asha.id, sender: { kind: "user" }, text: "Report" };
    const queue = (status: string) =>
      ({
        botId: asha.id,
        paused: false,
        deliveries: [{ ...delivery, status, createdAt: "2026-12-23T01:00:00Z" }],
      }) as never;
    const view = mount({ queue: queue("interrupted") });
    const title = screen.getByRole("button", { name: "Coworker settings" });
    expect(title).toHaveTextContent("Stopped before it finished.");
    view.setState("queue", queue("completed"));
    expect(title).toHaveTextContent("Idle");
  });
});

describe("the tips bar under the chat (A13 point 17)", () => {
  it("has its own room below the messages, and the end stays in view when it appears", () => {
    const resized: Array<() => void> = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    mount();
    const scroll = document.querySelector(".conversation-scroll") as HTMLElement;
    let height = 600;
    let top = 0;
    Object.defineProperties(scroll, {
      scrollHeight: { get: () => 5_000 },
      clientHeight: { get: () => height },
      scrollTop: {
        get: () => top,
        set: (value: number) => {
          top = value;
        },
      },
    });
    for (const callback of resized) callback();
    expect(top).toBe(4_400);
    height = 540;
    for (const callback of resized) callback();
    expect(top).toBe(4_460);
    // The bar is outside the scrolling messages, in the message box's own area.
    const wrap = document.querySelector(".composer-wrap") as HTMLElement;
    expect(scroll.contains(wrap)).toBe(false);
  });
});

describe("Browser panel", () => {
  it("shows only this coworker's tabs and switches, closes and adds tabs", async () => {
    const view = mount({
      browserTabs: [
        page("t1"),
        page("t2", { title: "", url: "https://two.example/" }),
        page("t3", { ownerBotId: "b-kabir", ownerThreadId: "thread-b-kabir" }),
      ],
      activeBrowserTabId: "t1",
    });
    const panel = openBrowser();
    const strip = within(panel).getByRole("tablist", { name: "Browser tabs" });
    expect(
      within(strip)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Page t1", "https://two.example/"]);
    expect(within(strip).getByRole("tab", { name: "Page t1" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.click(within(strip).getByRole("tab", { name: "https://two.example/" }));
    expect(view.onActivateBrowserTab).toHaveBeenCalledWith("t2");
    fireEvent.click(within(strip).getByRole("button", { name: "Close Page t1" }));
    expect(view.onCloseBrowserTab).toHaveBeenCalledWith("t1");
    fireEvent.click(within(strip).getByRole("button", { name: "New browser tab" }));
    await waitFor(() =>
      expect(bridge.browser.open).toHaveBeenCalledWith({
        url: "https://www.google.com",
        ownerThreadId: asha.threadId,
        ownerBotId: asha.id,
      }),
    );
  });

  it("keeps 173 tabs out of the strip: awake and waiting ones only, the rest under More", async () => {
    bridge.browser.recentlyClosed.mockResolvedValue({
      tidied: 12,
      tabs: [
        {
          id: "gone",
          title: "Old invoice",
          url: "https://bills.example/7",
          ownerBotId: asha.id,
          ownerThreadId: null,
          closedAt: 1,
        },
      ],
    });
    const view = mount({
      browserTabs: Array.from({ length: 173 }, (_, index) =>
        page(`t${index}`, { asleep: index > 2, needsYou: index === 90 }),
      ),
      activeBrowserTabId: "t1",
    });
    const panel = openBrowser();
    const strip = within(panel).getByRole("tablist", { name: "Browser tabs" });
    expect(
      within(strip)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Needs you: Page t90", "Page t0", "Page t1", "Page t2"]);
    expect(await within(panel).findByText(/12 old tabs were tidied/)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Show" }));
    expect(bridge.browser.tidiedSeen).toHaveBeenCalled();
    expect(within(panel).getByRole("button", { name: "More (169)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    fireEvent.input(within(panel).getByRole("searchbox"), { target: { value: "invoice" } });
    fireEvent.click(await within(panel).findByRole("button", { name: /Old invoice/ }));
    expect(bridge.browser.open).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://bills.example/7", ownerBotId: asha.id }),
    );
    fireEvent.click(within(panel).getByRole("button", { name: "More (169)" }));
    fireEvent.input(within(panel).getByRole("searchbox"), { target: { value: "site-t150." } });
    fireEvent.click(within(panel).getByRole("button", { name: /Page t150/ }));
    expect(view.onActivateBrowserTab).toHaveBeenCalledWith("t150");
  });

  it("goes to the page the owner asked to see, and says it is shown (A13 point 37)", async () => {
    const view = mount({ browserTabs: [page("t1"), page("t2")], activeBrowserTabId: "t1" });
    view.setState("showRequest", { requestId: "r1", botId: asha.id, tabId: "t2" });
    expect(await screen.findByRole("complementary", { name: "Browser" })).toBeInTheDocument();
    expect(view.onActivateBrowserTab).toHaveBeenCalledWith("t2");
    await waitFor(() => expect(bridge.browser.answerShow).toHaveBeenCalledWith("r1", true));
  });

  it("opens a typed address in the tab on screen", async () => {
    mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    const panel = openBrowser();
    const address = within(panel).getByRole("textbox", {
      name: "Search Google or type a web address",
    });
    expect(address).toHaveValue("https://site-t1.example/");
    fireEvent.input(address, { target: { value: "example.com/pricing" } });
    fireEvent.submit(address.closest("form") as HTMLFormElement);
    await waitFor(() =>
      expect(bridge.browser.open).toHaveBeenCalledWith({
        url: "https://example.com/pricing",
        tabId: "t1",
        ownerThreadId: asha.threadId,
        ownerBotId: asha.id,
      }),
    );
  });

  it("goes back, forward and reloads only when the page allows it", async () => {
    mount({
      browserTabs: [page("t1", { canGoBack: true, canGoForward: false })],
      activeBrowserTabId: "t1",
    });
    const panel = openBrowser();
    expect(within(panel).getByRole("button", { name: "Go forward" })).toBeDisabled();
    fireEvent.click(within(panel).getByRole("button", { name: "Go back" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Reload page" }));
    await waitFor(() => expect(bridge.browser.navigate).toHaveBeenCalledWith("t1", "reload"));
    expect(bridge.browser.navigate).toHaveBeenCalledWith("t1", "back");
  });

  it("closes on Escape, but not while the owner types in a field", () => {
    mount({ browserTabs: [page("t1")], activeBrowserTabId: "t1" });
    const panel = openBrowser();
    const address = within(panel).getByRole("textbox", {
      name: "Search Google or type a web address",
    });
    fireEvent.keyDown(address, { key: "Escape" });
    expect(screen.getByRole("complementary", { name: "Browser" })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Browser" })).not.toBeInTheDocument();
  });

  it("has a resizer for the right panel", () => {
    mount();
    const panel = openBrowser();
    expect(within(panel).getByRole("separator", { name: "Resize right panel" })).toHaveAttribute(
      "aria-controls",
      "browser-side-panel",
    );
  });
});

describe("Settings panel", () => {
  it("saves name, title and description when a field loses focus", async () => {
    const view = mount();
    const panel = openSettings();
    const name = within(panel).getByRole("textbox", { name: "Name" });
    expect(name).toHaveValue("Asha Ledger");
    fireEvent.input(name, { target: { value: "   " } });
    fireEvent.blur(name);
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { name: "New coworker" });
    const title = within(panel).getByRole("textbox", { name: "Role" });
    fireEvent.input(title, { target: { value: " Tax lead " } });
    fireEvent.blur(title);
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { role: "Tax lead" });
    const about = within(panel).getByRole("textbox", { name: "Description" });
    fireEvent.input(about, { target: { value: "Files returns" } });
    fireEvent.blur(about);
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { description: "Files returns" });
  });

  it("shows why a save failed", async () => {
    mount({
      onUpdateBot: vi.fn(async () => {
        throw new Error("Disk is full");
      }),
    });
    const panel = openSettings();
    fireEvent.blur(within(panel).getByRole("textbox", { name: "Name" }));
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Disk is full");
  });

  it("switches notifications off", () => {
    const view = mount();
    const panel = openSettings();
    const toggle = within(panel).getByRole("switch", { name: "Notifications" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { notifications: false });
  });

  it("offers only the five new characters; the old shape and colour editor is hidden", () => {
    const view = mount();
    const panel = openSettings();
    const edit = within(panel).getByRole("button", { name: "Change the coworker's look" });
    fireEvent.click(edit);
    expect(edit).toHaveAttribute("aria-expanded", "true");
    const editor = within(panel).getByRole("region", { name: "3D robot" });
    expect(within(editor).queryByRole("group", { name: "Character shape" })).toBeNull();
    expect(within(editor).queryByRole("group", { name: "Character color" })).toBeNull();
    const robots = within(editor)
      .getAllByRole("button", { pressed: false })
      .filter((button) => button.classList.contains("avatar-crew-choice"))
      .concat(
        within(editor)
          .queryAllByRole("button", { pressed: true })
          .filter((button) => button.classList.contains("avatar-crew-choice")),
      );
    expect(robots).toHaveLength(5);
    fireEvent.click(robots[1]);
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { avatarModel: expect.any(String) });
  });

  it("offers the model's reasoning levels with readable names", () => {
    const view = mount({ bot: { ...asha, model: "gpt-5.6-sol", reasoningEffort: "high" } });
    const panel = openSettings();
    const select = within(panel).getByRole("combobox", { name: "Effort" });
    expect(
      Array.from((select as HTMLSelectElement).options).map((option) => option.textContent),
    ).toEqual(["Medium", "High", "Extra high"]);
    fireEvent.change(select, { target: { value: "xhigh" } });
    expect(view.onUpdateBot).toHaveBeenCalledWith(asha.id, { reasoningEffort: "xhigh" });
  });

  it("closes from both header buttons", () => {
    mount();
    fireEvent.click(within(openSettings()).getByRole("button", { name: "Back" }));
    expect(
      screen.queryByRole("complementary", { name: "Coworker settings" }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(openSettings()).getByRole("button", { name: "Close" }));
    expect(
      screen.queryByRole("complementary", { name: "Coworker settings" }),
    ).not.toBeInTheDocument();
  });

  it("opens on a settings request once per nonce and closes when the coworker changes", async () => {
    const view = mount();
    view.setState("settingsRequest", { botId: asha.id, nonce: 3 });
    const panel = await screen.findByRole("complementary", { name: "Coworker settings" });
    fireEvent.click(within(panel).getByRole("button", { name: "Close" }));
    view.setState("settingsRequest", { botId: asha.id, nonce: 3 });
    expect(
      screen.queryByRole("complementary", { name: "Coworker settings" }),
    ).not.toBeInTheDocument();
    view.setState("settingsRequest", { botId: asha.id, nonce: 4 });
    expect(
      await screen.findByRole("complementary", { name: "Coworker settings" }),
    ).toBeInTheDocument();
    view.setState("bot", kabir);
    await frame();
    expect(
      screen.queryByRole("complementary", { name: "Coworker settings" }),
    ).not.toBeInTheDocument();
    view.setState("bot", asha);
    expect(
      screen.queryByRole("complementary", { name: "Coworker settings" }),
    ).not.toBeInTheDocument();
  });

  it("refreshes its fields when the coworker profile changes", async () => {
    const view = mount();
    const panel = openSettings();
    view.setState("bot", { ...asha, name: "Asha Prime" });
    await waitFor(() =>
      expect(within(panel).getByRole("textbox", { name: "Name" })).toHaveValue("Asha Prime"),
    );
  });
});

describe("Inspector (right-hand panel)", () => {
  const tabs = () => screen.getByRole("tablist", { name: "Coworker panel" });
  const tab = (name: string) => within(tabs()).getByRole("tab", { name });
  const openSettings = () =>
    fireEvent.click(screen.getByRole("button", { name: "Coworker settings" }));

  it("puts Browser, Coworker, Files, Schedule and Preview tabs over the coworker settings", () => {
    mount();
    openSettings();
    expect(
      within(tabs())
        .getAllByRole("tab")
        .map((item) => item.getAttribute("aria-label")),
    ).toEqual(["Browser", "Coworker", "Files", "Schedule", "Preview"]);
    expect(tab("Coworker")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("complementary", { name: "Coworker settings" })).toBeInTheDocument();
  });

  it("shows the shared files and opens the coworker's own folder", async () => {
    mount();
    openSettings();
    fireEvent.click(tab("Files"));
    expect(tab("Files")).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("complementary", { name: "Coworker panel" });
    fireEvent.click(within(panel).getByRole("button", { name: `Open ${asha.name}'s folder` }));
    expect(bridge.agent.revealInstructions).toHaveBeenCalledWith(asha.id);
    await waitFor(() => expect(bridge.files.list).toHaveBeenCalled());
  });

  it("lists this coworker's schedules and starts a new one in the message box", () => {
    mount();
    openSettings();
    fireEvent.click(tab("Schedule"));
    const panel = screen.getByRole("complementary", { name: "Coworker panel" });
    expect(within(panel).getByText(t("noSchedules"))).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Set up a new schedule" }));
    expect(screen.getByRole("switch", { name: "Run on schedule" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("opens the browser from its tab, and Escape hides the panel", () => {
    mount();
    openSettings();
    fireEvent.click(tab("Schedule"));
    fireEvent.click(tab("Browser"));
    expect(screen.getByRole("complementary", { name: "Browser" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Browser" })).toBeNull();
    expect(screen.queryByRole("tablist", { name: "Coworker panel" })).toBeNull();
  });

  it("Escape closes a menu elsewhere and leaves the browser open behind it (fault 31)", () => {
    mount();
    openSettings();
    fireEvent.click(tab("Browser"));
    // A menu of the team list: it closes itself on Escape, before or after this chat hears it.
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    document.body.append(menu);
    const close = (event: KeyboardEvent) => event.key === "Escape" && menu.remove();
    document.addEventListener("keydown", close);
    fireEvent.keyDown(document.body, { key: "Escape" });
    document.removeEventListener("keydown", close);
    expect(menu.isConnected).toBe(false);
    expect(screen.getByRole("complementary", { name: "Browser" })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Browser" })).toBeNull();
  });

  it('opens the Schedule tab from Ctrl+K ("schedule this")', async () => {
    mount();
    const [command] = searchCommands("schedule this");
    expect(command?.id).toBe("chat:inspector-schedule");
    if (command) runCommand(command);
    await waitFor(() => expect(tab("Schedule")).toHaveAttribute("aria-selected", "true"));
  });
});

describe("Compress chat in the header (A11 G1, A14 row 7)", () => {
  it("compresses this chat with one press, and not while the coworker works", async () => {
    const mina = teammate("b-mina", "Mina");
    const compress = vi.fn(async () => true);
    const bridge = installBridge() as unknown as { chat?: { compress: typeof compress } };
    bridge.chat = { compress };
    mount({ bot: mina, messages: [note("m1", "you", "Hello")] });
    const button = document.querySelector<HTMLButtonElement>(".compress-toggle");
    expect(button?.title).toContain("Compress");
    if (button) fireEvent.click(button);
    expect(compress).toHaveBeenCalledWith("b-mina");
    cleanup();
    mount({ bot: mina, messages: [note("m1", "you", "Hello")], activeTurnId: "t1" });
    expect(document.querySelector<HTMLButtonElement>(".compress-toggle")?.disabled).toBe(true);
  });
});

describe("One thing at a time above the message box (A18)", () => {
  const request = (id: string, title: string) =>
    ({
      id,
      botId: asha.id,
      title,
      details: "It goes to the supplier.",
      category: "send_message",
      amount: null,
      status: "pending",
      createdAt: "2026-12-23T09:00:00.000Z",
      decidedAt: null,
      note: null,
    }) as unknown as NonNullable<ConversationArgs["pendingApprovals"]>[number];
  const signIn = {
    id: "s1",
    botId: asha.id,
    kind: "password",
    label: "Shop password",
    origin: "https://shop.example",
    tabId: "t1",
    createdAt: "2026-12-23T09:00:00.000Z",
  } as unknown as NonNullable<ConversationArgs["secureInputs"]>[number];
  const question = {
    type: "prompt",
    requestId: 1,
    botId: asha.id,
    threadId: "thread-b-asha",
    turnId: "turn-1",
    questions: [
      {
        id: "q1",
        header: "Quarter",
        question: "Which quarter should I close?",
        options: [{ label: "Q1", description: "" }],
        isOther: true,
        multiSelect: false,
      },
    ],
  } as unknown as ConversationArgs["prompt"];
  const dock = () => document.querySelector(".approval-dock") as HTMLElement;
  const cards = () =>
    dock().querySelectorAll(".approval-card, .secure-input-card, .prompt-card").length;

  it("shows the sign-in first, says how many wait, and goes through them", () => {
    mount({
      pendingApprovals: [request("a1", "Send the order")],
      secureInputs: [signIn],
      prompt: question,
      onDecideApproval: vi.fn(async () => undefined),
    });
    expect(cards()).toBe(1);
    expect(dock()).toHaveTextContent("Shop password");
    const more = () =>
      within(dock()).getByRole("button", { name: t("taskMoreWaiting", { count: "2" }) });
    fireEvent.click(more());
    expect(cards()).toBe(1);
    expect(dock()).toHaveTextContent("Send the order");
    fireEvent.click(more());
    expect(dock()).toHaveTextContent("Which quarter should I close?");
  });

  it("opens the page with all requests when more than one waits", () => {
    const onOpenView = vi.fn();
    mount({
      pendingApprovals: [request("a1", "Send the order"), request("a2", "Pay the bill")],
      onDecideApproval: vi.fn(async () => undefined),
      onOpenView,
    } as Partial<ConversationArgs>);
    fireEvent.click(within(dock()).getByRole("button", { name: t("showAll") }));
    expect(onOpenView).toHaveBeenCalledWith("approvals");
  });

  it("keeps the card the person is typing in when a more urgent one arrives", () => {
    const view = mount({
      pendingApprovals: [request("a1", "Send the order")],
      onDecideApproval: vi.fn(async () => undefined),
    });
    const field = dock().querySelector("textarea, input") as HTMLElement;
    field.focus();
    view.setState("secureInputs", [signIn]);
    expect(dock()).toHaveTextContent("Send the order");
    field.blur();
    view.setState("pendingApprovals", []);
    expect(dock()).toHaveTextContent("Shop password");
  });

  it("puts every line that only informs beside the message box, where one shows at a time", () => {
    mount({ memoryLine: (<div class="memory-line">Waiting for memory</div>) as never });
    const wrap = document.querySelector(".composer-wrap") as HTMLElement;
    expect(wrap.querySelector(":scope > .memory-line")).not.toBeNull();
    for (const line of wrap.querySelectorAll(".feature-tip, .suggestion-chip, .free-ai-waking")) {
      expect(line.parentElement).toBe(wrap);
    }
  });
});

describe("Opening a long chat (A7)", () => {
  it("draws the newest messages at once and the rest of the window over the next frames", async () => {
    const messages = Array.from(
      { length: 30 },
      (_, index) =>
        ({
          id: `m${index}`,
          author: "bot",
          body: `Line ${index}`,
          time: "10:00",
          kind: "text",
        }) as BotMessage,
    );
    mount({ messages });
    const rows = () => document.querySelectorAll(".message-entry").length;
    expect(rows()).toBe(FIRST_LOOK);
    expect(screen.getByText("Line 29")).toBeInTheDocument();
    // No "Show earlier" while the rest is only a few frames away.
    expect(document.querySelector(".load-earlier-button")).toBeNull();
    await waitFor(() => expect(rows()).toBe(30));
  });
});

describe("A web page that did not open (A20)", () => {
  it("says in the same place that a link to another program was not opened (34)", () => {
    const view = mount({
      browserTabs: [{ ...page("t1"), refused: true }],
      activeBrowserTabId: "t1",
    });
    fireEvent.click(screen.getByRole("button", { name: /^(Open|Show) browser|^Browser$/ }));
    const line = screen.getByText(/^This link opens another program/);
    expect(within(line.parentElement as HTMLElement).queryByRole("button")).toBeNull();
    view.setState("browserTabs", [page("t1")]);
    expect(screen.queryByText(/^This link opens another program/)).toBeNull();
  });

  it("says so once above the empty page, with one button that tries again", () => {
    const view = mount({
      browserTabs: [{ ...page("t1"), failed: true }],
      activeBrowserTabId: "t1",
    });
    fireEvent.click(screen.getByRole("button", { name: /^(Open|Show) browser|^Browser$/ }));
    const line = screen.getByText("This page did not open. Check the address and your internet.");
    const strip = line.closest(".browser-failed-strip") as HTMLElement;
    const navigate = vi.spyOn(window.sahkarmi.browser, "navigate");
    fireEvent.click(within(strip).getByRole("button"));
    expect(navigate).toHaveBeenCalledWith("t1", "reload");
    view.setState("browserTabs", [page("t1")]);
    expect(document.querySelector(".browser-failed-strip")).toBeNull();
  });
});

describe("Buttons that show only now and then", () => {
  const reply = (body: string, extra: Partial<BotMessage> = {}) => ({
    messages: [note("m1", "bot", body, extra)],
  });
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

  it("one tap on an offered answer sends it", () => {
    const view = mount(reply("Which day?\nCHOICES: Monday | Tuesday"));
    click("Tuesday");
    expect(view.onSendMessage).toHaveBeenCalledOnce();
    expect(JSON.stringify(vi.mocked(view.onSendMessage).mock.calls[0])).toContain("Tuesday");
  });

  it("a rule heard in a chat is kept or refused, and a learned thing is taken back", () => {
    const onUndoLearned = vi.fn();
    const learned = { source: "rule", undone: false } as unknown as BotMessage["learned"];
    const view = mount({ ...reply("Always write in blue", { learned }), onUndoLearned });
    const buttons = () => [...ofBot().querySelectorAll<HTMLElement>(".message-resend")];
    fireEvent.click(buttons()[0] as HTMLElement);
    expect(onUndoLearned).toHaveBeenLastCalledWith("m1", true);
    fireEvent.click(buttons()[1] as HTMLElement);
    expect(onUndoLearned.mock.lastCall).toEqual(["m1"]);
    view.setState("messages", [
      note("m2", "bot", "Likes blue", {
        status: "Learned",
        learned: { source: "chat", undone: false } as unknown as BotMessage["learned"],
      }),
    ]);
    click(t("learnedUndo"));
    expect(onUndoLearned.mock.lastCall).toEqual(["m2"]);
  });

  it("a source number opens the document it came from", () => {
    const openSource = vi.fn(async () => undefined);
    Object.assign(window.sahkarmi, { knowledge: { openSource } });
    const citations = [
      { id: "S1", kbId: "kb", documentId: "doc", fileName: "Kites.pdf", excerpt: "Red kites" },
    ] as unknown as BotMessage["citations"];
    mount(reply("Red sells best [S1].", { citations }));
    fireEvent.click(document.querySelector(".citation-pill") as HTMLElement);
    expect(openSource).toHaveBeenCalledWith("kb", "doc");
  });

  it("a branched chat opens the one it came from, and older messages are fetched", () => {
    const onLoadEarlier = vi.fn();
    const bot = teammate("b-new", "Asha copy", {
      branchedFrom: { botId: kabir.id, name: "Kabir Notes" } as BotProfile["branchedFrom"],
    });
    const view = mount({ ...reply("Hello"), bot, earlierCount: 40, onLoadEarlier });
    click(t("openSource"));
    expect(view.onSelectAgent).toHaveBeenCalledWith(kabir.id);
    click(t("loadEarlier", { count: "40" }));
    expect(onLoadEarlier).toHaveBeenCalled();
  });

  it("the effort is saved from the message box and from the settings", async () => {
    window.localStorage.setItem("sahkarmi:composer-more", "open");
    const view = mount();
    fireEvent.change(document.querySelector(".composer-effort select") as HTMLElement, {
      target: { value: "high" },
    });
    await waitFor(() => expect(view.onUpdateBot).toHaveBeenCalledOnce());
    expect(JSON.stringify(vi.mocked(view.onUpdateBot).mock.calls[0])).toContain(
      '"reasoningEffort":"high"',
    );
    openSettings();
    fireEvent.change(document.querySelector(".agent-settings-thinking-row select") as HTMLElement, {
      target: { value: "low" },
    });
    await waitFor(() => expect(view.onUpdateBot).toHaveBeenCalledTimes(2));
    expect(JSON.stringify(vi.mocked(view.onUpdateBot).mock.calls[1])).toContain(
      '"reasoningEffort":"low"',
    );
    window.localStorage.removeItem("sahkarmi:composer-more");
  });

  it("without an AI the message box has one button that opens the AI settings", () => {
    const onOpenAiSettings = vi.fn();
    mount({
      agentStatus: { ...readyStatus, phase: "blocked", providers: [] } as AgentStatus,
      onOpenAiSettings,
    });
    fireEvent.click(document.querySelector(".composer-connect-link") as HTMLElement);
    expect(onOpenAiSettings).toHaveBeenCalledOnce();
  });

  it("a picture the side pane cannot show opens over the chat, with Open and Show in folder", async () => {
    const scan = file("a9", "scan.tiff", {
      ...{ previewKind: "image", previewUrl: "sahkarmi-attachment://a9" },
    } as Partial<AttachmentSummary>);
    mount(reply("Look", { attachments: [scan] }));
    click("Preview scan.tiff");
    const box = await screen.findByRole("dialog");
    fireEvent.click(within(box).getByRole("button", { name: "Show in folder" }));
    fireEvent.click(within(box).getByRole("button", { name: "Open" }));
    await waitFor(() => expect(bridge.agent.openAttachment).toHaveBeenCalledTimes(2));
    expect(bridge.agent.openAttachment.mock.calls).toEqual([
      [{ attachmentId: "a9", action: "reveal" }],
      [{ attachmentId: "a9", action: "open" }],
    ]);
  });

  it("reads a reply aloud, and says so when this computer has no voice", async () => {
    const speak = vi.fn(async () => null);
    Object.assign(window.sahkarmi, {
      voice: { speak, onEvent: () => () => undefined, getState: async () => null },
    });
    mount(reply("Namaste"));
    fireEvent.click(within(ofBot()).getByRole("button", { name: frameWord("more-actions") }));
    fireEvent.click(screen.getByRole("menuitem", { name: t("voiceReadAloud") }));
    expect(await screen.findByText(t("voiceNoVoice"))).toBeInTheDocument();
  });
});

describe("connect what a coworker lacks (27 Dec)", () => {
  const slack = (kind: string) => ({ kind, id: "slack", name: "Slack" });
  const suggest = (kind: string) => {
    let play: (event: unknown) => void = () => undefined;
    Object.assign(bridge.agent, {
      onEvent: (listener: typeof play) => {
        play = listener;
        return () => undefined;
      },
    });
    return () => play({ type: "suggestion-asked", botId: asha.id, found: slack(kind) });
  };
  const chip = (name: string) => screen.findByRole("button", { name });

  it.each([
    ["Done, carry on", 1],
    ["Not now", 0],
  ])("after %s a sign-in that ends later sends nothing more", async (answer, sent) => {
    let signedIn: (done: boolean) => void = () => undefined;
    const ask = suggest("app");
    const onSendMessage = vi.fn(async () => true);
    const onActOnSuggestion = () => new Promise<boolean>((done) => (signedIn = done));
    mount({ onSendMessage, onActOnSuggestion } as Partial<ConversationArgs>);
    ask();
    fireEvent.click(await chip("Connect"));
    fireEvent.click(await chip(answer));
    signedIn(true);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(onSendMessage).toHaveBeenCalledTimes(sent);
  });

  it("is still there to carry on when adding it led out of the chat", async () => {
    const ask = suggest("mcp");
    const onSendMessage = vi.fn(async () => true);
    mount({ onSendMessage, onActOnSuggestion: async () => undefined } as Partial<ConversationArgs>);
    ask();
    fireEvent.click(await chip("Add"));
    cleanup();
    mount({ onSendMessage });
    fireEvent.click(await chip("Done, carry on"));
    await vi.waitFor(() => expect(onSendMessage).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: "Done, carry on" })).toBeNull();
  });
});
