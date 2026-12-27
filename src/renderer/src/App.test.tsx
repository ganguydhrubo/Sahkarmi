import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type {
  AgentEvent,
  AgentProviderStatus,
  AgentStatus,
  AttachmentImportEvent,
  AttachmentSummary,
  BotSummary,
  BrowserControlSession,
  BrowserTab,
  ConversationMessage,
  ConversationSnapshot,
  FeatureState,
  PermissionPolicyState,
  QueueDelivery,
  UpdateStatus,
  UsageOverview,
} from "../../shared/ipc";
import { App } from "./App";
import { REVEAL_MESSAGE_EVENT } from "./components/Conversation";
import { preloadSidebarDialogs } from "./components/Sidebar";
import { applyFeatures } from "./features";
import { HUBS, hubTabs } from "./hubs";
import { tEnglish } from "./i18n";
import { ONBOARDING_KEY, reloadOnboardingForTests } from "./onboarding";
import { setMenuStyle } from "./place-order";
import { applyStoredPreferences, speechLocale } from "./preferences";
import { rememberSettingsSection, SECTIONS } from "./settings-section";

/** Home's title: the first-job title, or Welcome back for an owner whose coworkers worked. */
const HOME_TITLE = /^(What do you want done today\?|Welcome back)$/;

// Records how many stored messages each chat conversion reads, so a one-message update can prove
// it did not rebuild the whole chat.
const conversions = vi.hoisted(() => ({ sizes: [] as number[] }));
vi.mock("./app/chat-lines", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./app/chat-lines")>();
  return {
    ...actual,
    toBotMessages: (messages: Parameters<typeof actual.toBotMessages>[0]) => {
      conversions.sizes.push(messages.length);
      return actual.toBotMessages(messages);
    },
  };
});

// Counts how often the chat view is created, so a start on Home can prove it never drew the chat.
const conversationMounts = vi.hoisted(() => ({ count: 0 }));
vi.mock("./components/Conversation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./components/Conversation")>();
  return {
    ...actual,
    Conversation: (props: Parameters<typeof actual.Conversation>[0]) => {
      conversationMounts.count += 1;
      return actual.Conversation(props);
    },
  };
});

// ---------------------------------------------------------------------------
// Listeners the app registers on the bridge; tests push events through them.
// ---------------------------------------------------------------------------

const listeners: {
  /** Every subscriber, as the real bridge keeps them: the app and its lazy parts. */
  agent: Set<(event: AgentEvent) => void>;
  paste?: (event: AttachmentImportEvent) => void;
  providerSetup?: (state: unknown) => void;
} = { agent: new Set() };

function agentEvent(event: AgentEvent): void {
  if (listeners.agent.size === 0) throw new Error("App never subscribed to agent events");
  for (const listener of listeners.agent) listener(event);
}

function pasteEvent(event: AttachmentImportEvent): void {
  if (!listeners.paste) throw new Error("Composer never subscribed to paste imports");
  listeners.paste(event);
}

function providerSetupEvent(state: unknown): void {
  listeners.providerSetup?.(state);
}

// ---------------------------------------------------------------------------
// Fixture data
// ---------------------------------------------------------------------------

const POLICY: PermissionPolicyState = {
  levels: {
    research: "auto",
    file_read: "auto",
    file_create: "workspace",
    file_modify: "workspace",
    file_delete: "ask",
    shell: "ask",
    browser_navigation: "auto",
    browser_interaction: "auto",
    desktop_control: "ask",
    downloads: "workspace",
    external_messages: "ask",
    publication: "ask",
    business_actions: "ask",
    payments: "ask",
    account_settings: "ask",
    official_forms: "ask",
    app_updates: "auto",
  },
  grants: [],
  autoMode: false,
};

const USAGE: UsageOverview = {
  generatedAt: "2026-10-20T10:00:00.000Z",
  providers: [
    {
      provider: "codex",
      connection: "available",
      plan: "plus",
      limits: [
        {
          id: "codex:primary",
          label: "5-hour window",
          usedPercent: 91,
          resetsAt: "2026-10-20T13:00:00.000Z",
          status: "warning",
          source: "Codex App Server account/rateLimits/read",
          observedAt: "2026-10-20T09:59:00.000Z",
          dataLabel: "verified",
        },
      ],
      limitsLabel: "verified",
      limitsNote: "Codex App Server · account/rateLimits/read",
      tokensToday: 1200,
      tokens7d: 5400,
      tokens30d: 9100,
      tokensLabel: "verified",
      costUsd30d: null,
      costLabel: "unavailable",
      context: null,
      lastActivityAt: "2026-10-20T09:00:00.000Z",
    },
    {
      provider: "antigravity",
      connection: "available",
      plan: null,
      limits: [],
      limitsLabel: "unavailable",
      limitsNote: "Google Antigravity quota",
      tokensToday: null,
      tokens7d: null,
      tokens30d: null,
      tokensLabel: "unavailable",
      costUsd30d: null,
      costLabel: "unavailable",
      context: null,
      lastActivityAt: null,
    },
  ],
  days: [],
  bots: [],
  alerts: [
    {
      id: "codex:codex:primary:warning",
      level: "warning",
      provider: "codex",
      message: "5-hour window is 91% used.",
    },
  ],
  ledgerSince: "2026-10-01",
};

/** The model every fixture coworker starts on. */
const LUNA_MEDIUM = { model: "gpt-5.6-luna", reasoningEffort: "medium" } as const;

/** A coworker as the backend lists it; only what differs per test is passed in. */
function coworker(id: string, name: string, extra: Partial<BotSummary> = {}): BotSummary {
  const where = { workspaceId: "my-business", workspacePath: `/tmp/Sahkarmi/Bots/${id}` };
  const look = { avatarShape: "blob", avatarColor: "orange" } as const;
  const fresh = { threadId: null, preview: "No messages yet", updatedAt: null };
  const job = { role: "", description: "", notifications: true };
  return { id, name, ...where, ...job, ...LUNA_MEDIUM, ...look, ...fresh, ...extra };
}

const TEAM: BotSummary[] = [
  coworker("chief", "Chief", { description: "Coordinates work", threadId: "thread-chief" }),
  coworker("sales-outbound", "Sales Outbound", { avatarShape: "cloud", avatarColor: "violet" }),
];

const MODEL_ROWS: Array<[string, string, string, string, string[]]> = [
  [
    "gpt-5.6-luna",
    "Luna",
    "Fast and efficient for everyday agent work.",
    "medium",
    ["low", "medium", "high"],
  ],
  [
    "gpt-5.6-terra",
    "Terra",
    "Balanced speed and capability for involved tasks.",
    "medium",
    ["medium", "high"],
  ],
  [
    "gpt-5.6-sol",
    "Sol",
    "Most capable for complex, long-running work.",
    "high",
    ["medium", "high", "xhigh"],
  ],
  [
    "claude-opus-5",
    "Claude Opus 5",
    "Most capable Claude model for complex work.",
    "high",
    ["low", "medium", "high"],
  ],
  [
    "claude-sonnet-5",
    "Claude Sonnet 5",
    "Balanced Claude model for general agent work.",
    "high",
    ["low", "medium", "high"],
  ],
];

const MODELS = MODEL_ROWS.map(([id, name, description, preferred, efforts]) => ({
  id,
  name,
  description,
  defaultReasoningEffort: preferred,
  supportedReasoningEfforts: efforts,
}));

function providerRow(
  id: AgentProviderStatus["id"],
  state: AgentProviderStatus["state"],
  version: string | null = null,
  extra: Partial<AgentProviderStatus> = {},
): AgentProviderStatus {
  return { id, state, version, message: null, ...extra };
}

/** The status every test starts from: Codex and Claude signed in, the rest missing. */
function agentStatus(extra: Partial<AgentStatus> = {}): AgentStatus {
  const everything = { chat: "ready", browser: "ready", computerUse: "ready" } as const;
  const rows = [
    providerRow("codex", "available", "0.144.1", { email: "alex@example.com" }),
    providerRow("claude", "available", "2.1.231", { email: "claude@example.com" }),
    providerRow("antigravity", "not-installed"),
    providerRow("opencode", "not-installed"),
  ];
  const signedIn = { kind: "chatgpt", email: "alex@example.com" } as const;
  const base: AgentStatus = {
    phase: "ready",
    cliVersion: "0.144.1",
    auth: signedIn,
    message: null,
    fullAccess: true,
    capabilities: everything,
    providers: rows,
  };
  return { ...base, ...extra };
}

/** Older backends sent no provider list at all. */
function withoutProviderList(status: AgentStatus): AgentStatus {
  const copy = { ...status };
  delete copy.providers;
  return copy;
}

/** Codex is fine but the Claude CLI is missing. */
const CLAUDE_MISSING = agentStatus({
  providers: [
    providerRow("codex", "available", "0.144.1"),
    providerRow("claude", "not-installed", null, { message: "Claude CLI was not found." }),
  ],
});

const UPDATE_CHECKED_AT = "2026-08-12T22:00:00.000Z";

function updateState(extra: Partial<UpdateStatus> = {}): UpdateStatus {
  return {
    phase: "idle",
    currentVersion: "0.1.0",
    availableVersion: null,
    progress: null,
    checkedAt: null,
    message: null,
    ...extra,
  };
}

function runtimeIdle() {
  return { ...updateState(), currentVersion: null, tools: [] };
}

const T0 = "2026-08-12T10:00:00.000Z";

function chatLine(
  id: string,
  author: ConversationMessage["author"],
  text: string,
  extra: Partial<ConversationMessage> = {},
): ConversationMessage {
  return { id, author, text, createdAt: T0, status: "completed", ...extra };
}

function chat(
  botId: string,
  revision: number,
  messages: ConversationMessage[],
  extra: Partial<ConversationSnapshot> = {},
): ConversationSnapshot {
  return {
    botId,
    threadId: botId === "chief" ? "thread-chief" : null,
    activeTurnId: null,
    revision,
    messages,
    ...extra,
  };
}

/** Pushes a whole chat for a coworker, as the backend does after every change. */
function pushChat(snapshot: ConversationSnapshot): void {
  agentEvent({ type: "conversation", snapshot });
}

type TurnEnd = Extract<AgentEvent, { type: "turn-completed" }>["status"];

function chiefTurnStarted(turnId: string): void {
  agentEvent({ type: "turn-started", botId: "chief", threadId: "thread-chief", turnId });
}

function chiefTurnFinished(turnId: string, status: TurnEnd = "completed"): void {
  agentEvent({ type: "turn-completed", botId: "chief", threadId: "thread-chief", turnId, status });
}

type Handoff = NonNullable<ConversationMessage["exchange"]>;

/** One coworker-to-coworker message as stored on a chat line, with a single delivery. */
function handoff(
  direction: Handoff["direction"],
  messageId: string,
  [from, to]: [string, string],
  answering: string | null,
  delivery: Pick<Handoff["deliveries"][number], "id" | "status" | "position">,
): Handoff {
  const route = { senderBotId: from, recipientBotIds: [to], replyToMessageId: answering };
  return {
    direction,
    messageId,
    ...route,
    deliveries: [{ ...delivery, recipientBotId: to, error: null }],
  };
}

function draftFile(id: string, name: string, kind: "image" | "pdf"): AttachmentSummary {
  const picture = kind === "image";
  return {
    id,
    name,
    size: 2048,
    kind: picture ? "image" : "file",
    mimeType: picture ? "image/png" : "application/pdf",
    previewKind: kind,
    previewUrl: `sahkarmi-attachment://file/${id}`,
  };
}

function queuedItem(id: string, text: string, position: number): QueueDelivery {
  return {
    id,
    messageId: "message-1",
    recipientBotId: "chief",
    sender: { kind: "user" },
    text,
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position,
    turnId: null,
    error: null,
    createdAt: new Date().toISOString(),
  };
}

function pausedChief(deliveries: QueueDelivery[]) {
  return { botId: "chief", paused: true, deliveries };
}

function chiefTab(id: string, title: string, url: string): BrowserTab {
  return { id, title, url, loading: false, ownerThreadId: "thread-chief", ownerBotId: "chief" };
}

function chiefSession(
  tabId: string | null,
  phase: BrowserControlSession["phase"],
): BrowserControlSession {
  return {
    id: "thread-chief:turn-1",
    threadId: "thread-chief",
    turnId: "turn-1",
    callId: "call-1",
    tabId,
    action: "type",
    phase,
    startedAt: T0,
  };
}

// ---------------------------------------------------------------------------
// The preload bridge (window.sahkarmi), rebuilt fresh for every test
// ---------------------------------------------------------------------------

const resolves = (value?: unknown) => vi.fn().mockResolvedValue(value);

/** A feature switch as the main process reports it. */
function feature(id: string, enabled: boolean): FeatureState {
  return {
    id,
    name: id,
    description: "",
    category: "core",
    origin: "built-in",
    availability: "available",
    reason: null,
    enabled,
    canDisable: true,
  };
}

/** The owner of these tests switched the simple Home off: the app opens on the chat. */
const FEATURES_OFF: FeatureState[] = [feature("simple-home", false), feature("auto-team", false)];

const FIRST_DELIVERY = { id: "delivery-1", recipientBotId: "chief", status: "queued", position: 1 };

const CODEX_LIMITS = {
  id: "codex",
  primary: { usedPercent: 28, windowDurationMins: 300, resetsAt: 1_786_563_600 },
  secondary: { usedPercent: 41, windowDurationMins: 10_080, resetsAt: 1_787_040_000 },
};

/** Subscribes a test listener and hands back the (no-op) unsubscribe. */
function capture<T>(store: (listener: T) => void) {
  return vi.fn((listener: T) => {
    store(listener);
    return () => undefined;
  });
}

function agentBridge() {
  return {
    refreshModels: resolves([]),
    getStatus: resolves(agentStatus()),
    getUsage: resolves({ limits: [CODEX_LIMITS] }),
    listModels: resolves(MODELS),
    listBots: resolves(TEAM),
    createBot: resolves({ ...TEAM[0], id: "bot-new", name: "New coworker" }),
    updateBot: vi.fn(async (input: { botId: string }) => {
      const before = TEAM.find((entry) => entry.id === input.botId);
      return { ...before, ...input };
    }),
    deleteBot: resolves(undefined),
    readConversation: vi.fn(async (botId: string) => chat(botId, 0, [], { threadId: null })),
    chooseAttachments: resolves([]),
    importData: vi.fn(async (data: { name: string }[]) =>
      data.map((file, index) => ({ id: `imported-${index}`, name: file.name, kind: "file" })),
    ),
    onAttachmentImport: capture<(event: AttachmentImportEvent) => void>((listener) => {
      listeners.paste = listener;
    }),
    discardDraftAttachment: resolves(undefined),
    openAttachment: resolves(undefined),
    sendMessage: resolves({ messageId: "message-1", deliveries: [FIRST_DELIVERY] }),
    setMessageReaction: resolves(undefined),
    listQueue: vi.fn(async (botId: string) => ({ botId, paused: false, deliveries: [] })),
    cancelQueuedMessage: resolves(undefined),
    sendQueuedNow: resolves(undefined),
    setQueuePaused: resolves(undefined),
    interrupt: resolves(undefined),
    respondToPrompt: resolves(undefined),
    onEvent: vi.fn((listener: (event: AgentEvent) => void) => {
      listeners.agent.add(listener);
      return () => listeners.agent.delete(listener);
    }),
  };
}

function browserBridge() {
  const released = { humanInControl: false, requests: [] };
  return {
    open: resolves(undefined),
    activate: resolves(undefined),
    close: resolves(undefined),
    listTabs: resolves([]),
    getControlState: resolves({ sessions: [] }),
    setVisible: resolves(undefined),
    getTakeover: resolves(released),
    takeOver: resolves({ humanInControl: true, requests: [] }),
    handBack: resolves(released),
    preview: resolves(null),
    listSecureInputs: resolves([]),
    submitSecureInput: resolves([]),
    dismissSecureInput: resolves([]),
    takeOverSecureInput: resolves([]),
  };
}

function updateBridge() {
  const checked = { checkedAt: UPDATE_CHECKED_AT };
  const nextVersion = { availableVersion: "0.2.0", progress: 0 };
  return {
    getStatus: resolves(updateState()),
    check: resolves(updateState({ phase: "up-to-date", ...checked })),
    download: resolves(updateState({ phase: "downloading", ...nextVersion, ...checked })),
    install: resolves(undefined),
    onEvent: vi.fn(() => () => undefined),
  };
}

function installBridge(): void {
  const saved = { saved: true };
  const bridge = {
    getAppInfo: resolves({ name: "Sahkarmi", version: "0.1.0", platform: "darwin" }),
    getSetupState: resolves({ completed: true, preferredProvider: "codex" }),
    saveSetup: vi.fn(async (input: { preferredProvider: string }) => ({
      completed: true,
      preferredProvider: input.preferredProvider,
    })),
    getMacPermissions: resolves({ screenRecording: "granted", accessibility: "granted" }),
    requestMacPermission: resolves({ screenRecording: "granted", accessibility: "granted" }),
    openExternal: resolves(undefined),
    openUrl: resolves(undefined),
    agent: agentBridge(),
    browser: browserBridge(),
    team: {
      listWorkspaces: resolves({
        workspaces: [{ id: "my-business", name: "My Business", createdAt: "2026-10-01" }],
        activeWorkspaceId: "my-business",
      }),
      createWorkspace: vi.fn(),
      renameWorkspace: vi.fn(),
      setActiveWorkspace: vi.fn(),
    },
    approvals: { list: resolves([]), decide: vi.fn() },
    permissions: {
      get: resolves(POLICY),
      setLevel: resolves(POLICY),
      addGrant: resolves(POLICY),
      revokeGrant: resolves(POLICY),
      audit: resolves([]),
      clearAudit: resolves(undefined),
      setAutoMode: resolves({ ...POLICY, autoMode: true }),
    },
    providerSetup: {
      list: resolves([]),
      connect: vi.fn(async (provider: string) => ({
        provider,
        phase: "waiting",
        message: "Sign in on the page that opened in your browser.",
        url: null,
        progress: null,
      })),
      submitCode: vi.fn(async (provider: string) => ({
        provider,
        phase: "waiting",
        message: "Checking the code…",
        url: null,
        progress: null,
      })),
      check: vi.fn(),
      onEvent: capture<(state: unknown) => void>((listener) => {
        listeners.providerSetup = listener;
      }),
    },
    usage: { overview: resolves(USAGE), refresh: resolves(USAGE), clear: resolves(USAGE) },
    features: {
      list: resolves(FEATURES_OFF),
      setEnabled: resolves([]),
      previewManifest: vi.fn(),
      applyManifest: resolves([]),
      resetCatalogue: resolves([]),
    },
    marketplace: {
      installedSkills: resolves([]),
      installSkill: vi.fn(async (id: string) => [id]),
      uninstallSkill: resolves([]),
      learnedSkills: resolves([]),
      removeLearnedSkill: resolves([]),
    },
    business: {
      integrations: resolves([]),
      listTargets: resolves([]),
      saveTarget: resolves([]),
      deleteTarget: resolves([]),
    },
    schedules: {
      list: resolves([]),
      create: vi.fn(),
      setEnabled: vi.fn(),
      delete: vi.fn(),
      runNow: vi.fn(),
    },
    files: {
      list: resolves({ root: "/tmp/Shared", directory: "", entries: [] }),
      add: vi.fn(),
      open: vi.fn(),
    },
    knowledge: {
      list: resolves([]),
      create: resolves([]),
      update: resolves([]),
      delete: resolves([]),
      addFiles: resolves([]),
      pathsForFiles: vi.fn().mockReturnValue([]),
      addFolder: resolves([]),
      removeFolder: resolves([]),
      removeSource: resolves([]),
      setSourceEnabled: resolves([]),
      sync: resolves([]),
      search: resolves({ hits: [], kbIds: [] }),
      openSource: resolves(undefined),
      semanticStatus: resolves(null),
      installSemantic: resolves(null),
      removeSemantic: resolves(null),
    },
    update: updateBridge(),
    aiRuntime: {
      getStatus: resolves(runtimeIdle()),
      check: resolves(runtimeIdle()),
      update: resolves(runtimeIdle()),
      onEvent: vi.fn(() => () => undefined),
    },
    maintenance: { exportData: resolves(saved), exportDiagnostics: resolves(saved) },
  };
  Object.defineProperty(window, "sahkarmi", { configurable: true, value: bridge });
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

const FOCUS_QUESTION = "What do you want me helping with most?";
const MODEL_DIALOG = "Choose a model";
const STARTER_MODEL = "Choose a model: Luna";
const EXCHANGE_WITH_SALES = "Open exchange with Sales Outbound";
// First run (feature/first-run): one screen, the title names both the dialog and its choices.
const SETUP_DIALOG = "Which AI should your coworkers use?";
const PROVIDER_GROUP = SETUP_DIALOG;

function mountApp() {
  return render(() => <App />);
}

/** Waits until Chief's chat (the first coworker) is on screen. */
function chiefOpen() {
  return screen.findByRole("heading", { name: "Chief" });
}

function firstRunPending(): void {
  const notYet = { completed: false, preferredProvider: null };
  vi.mocked(window.sahkarmi.getSetupState).mockResolvedValueOnce(notYet);
}

/** First run starts on the language screen when no language was chosen yet: go past it. */
async function pastLanguage(): Promise<void> {
  const next = await screen
    .findByRole("button", { name: "Continue" }, { timeout: 2000 })
    .catch(() => null);
  if (next && !screen.queryByRole("radiogroup", { name: PROVIDER_GROUP })) {
    await fireEvent.click(next);
  }
}

/** Confirms the suggested model on a new coworker's onboarding card. */
async function pickStarterModel(): Promise<void> {
  await fireEvent.click(await screen.findByRole("button", { name: STARTER_MODEL }));
  const dialog = screen.getByRole("dialog", { name: MODEL_DIALOG });
  await fireEvent.click(within(dialog).getByRole("option", { name: "Luna" }));
  await screen.findByRole("listbox", { name: FOCUS_QUESTION });
}

async function openPicker(trigger: HTMLElement): Promise<HTMLElement> {
  await fireEvent.click(trigger);
  return screen.getByRole("dialog", { name: MODEL_DIALOG });
}

async function pickModel(picker: HTMLElement, providerTab: RegExp, option: string): Promise<void> {
  await fireEvent.click(within(picker).getByRole("tab", { name: providerTab }));
  await fireEvent.click(within(picker).getByRole("option", { name: option }));
}

/** Types into a coworker's composer and presses Enter. */
async function typeAndSend(text: string, coworkerName = "Chief"): Promise<HTMLElement> {
  const box = await screen.findByRole("textbox", { name: `Message ${coworkerName}` });
  box.textContent = text;
  await fireEvent.input(box);
  await fireEvent.keyDown(box, { key: "Enter" });
  return box;
}

/** Clicks a button by its accessible name; "wait" first waits for it to appear. */
async function tap(name: string | RegExp, mode: "now" | "wait" = "now"): Promise<void> {
  const target =
    mode === "wait"
      ? await screen.findByRole("button", { name })
      : screen.getByRole("button", { name });
  await fireEvent.click(target);
}

function openSettingsPanel() {
  return fireEvent.click(screen.getByRole("button", { name: "Coworker settings" }));
}

function settingsPanel(): HTMLElement {
  return screen.getByRole("complementary", { name: "Coworker settings" });
}

/** A coworker's row in the team list (not its Chat / ⋯ buttons, which also carry the name). */
function rowFor(name: RegExp): HTMLElement {
  const rows = screen
    .getAllByRole("button", { name })
    .filter((button) => button.classList.contains("team-row"));
  if (rows.length !== 1) throw new Error(`expected one row for ${name}, found ${rows.length}`);
  return rows[0] as HTMLElement;
}

beforeEach(() => {
  listeners.agent.clear();
  listeners.paste = undefined;
  listeners.providerSetup = undefined;
  window.localStorage.clear();
  // A language was chosen before, so setup goes straight to its questions (no language wheel).
  window.localStorage.setItem("sahkarmi:language", "en");
  // The simple Home was off last time too, so the first frame is the chat, as the main process
  // will confirm.
  window.localStorage.setItem("sahkarmi:simple-home", "0");
  // The feature list is module state: start each test before the main process has answered.
  applyFeatures([]);
  reloadOnboardingForTests();
  installBridge();
});

// The click-only sidebar dialogs load lazily; load them first so they open at once in tests.
beforeAll(async () => {
  await preloadSidebarDialogs();
});

describe("Sahkarmi desktop shell", () => {
  it("connects a provider with one click and finishes Claude's sign-in with the pasted code", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await fireEvent.click(await screen.findByRole("tab", { name: "AI & models" }));
    const antigravity = (
      await screen.findByText("Gemini (Antigravity)", { selector: "strong" })
    ).closest("li");
    await fireEvent.click(
      within(antigravity as HTMLElement).getByRole("button", { name: "Connect" }),
    );
    expect(window.sahkarmi.providerSetup.connect).toHaveBeenCalledWith("antigravity");

    providerSetupEvent({
      provider: "claude",
      phase: "needs-code",
      message: "After signing in, copy the code shown on the page and paste it here.",
      url: "https://claude.com/cai/oauth/authorize",
      progress: null,
    });
    const field = await screen.findByPlaceholderText("Paste the code from the sign-in page");
    await fireEvent.input(field, { target: { value: "code-123" } });
    await fireEvent.click(screen.getByRole("button", { name: "Finish sign-in" }));
    expect(window.sahkarmi.providerSetup.submitCode).toHaveBeenCalledWith("claude", "code-123");
  });

  it("shows real usage limits as rings in the sidebar", async () => {
    const [codexUsage, antigravityUsage] = USAGE.providers;
    const [primary] = codexUsage?.limits ?? [];
    if (!codexUsage || !antigravityUsage || !primary) throw new Error("usage fixture");
    const resetsAt = new Date(Date.now() + 2 * 3_600_000).toISOString();
    vi.mocked(window.sahkarmi.usage.overview).mockResolvedValue({
      ...USAGE,
      providers: [
        { ...codexUsage, limits: [{ ...primary, resetsAt }] },
        {
          ...antigravityUsage,
          provider: "claude",
          limits: [
            // Claude warns from 75 %, so its ring turns amber before 80 %.
            { ...primary, id: "seven_day", label: "Weekly", usedPercent: 77, resetsAt },
          ],
        },
        antigravityUsage,
      ],
    });
    mountApp();
    await chiefOpen();
    // One ring for every connected AI: the one closest to its limit leads, named in words with
    // its percent, and "1 more" for the other (owner, 18 Dec: which AI is used how much).
    const ring = await screen.findByRole("button", { name: "ChatGPT 91%, Claude 77%" });
    const words = ring.parentElement?.querySelector(".usage-ring-label");
    expect(words).toHaveTextContent("ChatGPT 91%");
    expect(words).toHaveTextContent("1 more");
    expect(screen.queryByRole("button", { name: /Antigravity/ })).not.toBeInTheDocument();
    await fireEvent.focus(ring);
    // Pointing at it lists each AI with its own limits.
    expect(await screen.findByText("5-hour window")).toBeInTheDocument();
    expect(screen.getByText("Weekly")).toBeInTheDocument();
  });

  it("finds a settings place by typing a word", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const search = await screen.findByRole("searchbox", { name: "Search settings" });
    expect(screen.getByRole("tab", { name: "Voice" })).toBeInTheDocument();

    // Telegram now lives in Settings > Phone (with email and same Wi-Fi); the word still finds it.
    await fireEvent.input(search, { target: { value: "telegram" } });
    expect(screen.getByRole("tab", { name: "Phone" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Voice" })).toBeNull();
    await fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByRole("tab", { name: "Phone" })).toHaveAttribute("aria-selected", "true");

    await fireEvent.input(search, { target: { value: "zzzz" } });
    expect(screen.getByText("No setting matches. Try another word.")).toBeInTheDocument();
    await fireEvent.input(search, { target: { value: "" } });
    expect(screen.getByRole("tab", { name: "Voice" })).toBeInTheDocument();
  });

  it("still finds every settings place by its name, and the old Host place inside Phone", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const search = await screen.findByRole("searchbox", { name: "Search settings" });
    // The Pro row exists only while the website file switches the offer on.
    for (const item of SECTIONS.filter((entry) => entry.id !== "pro")) {
      await fireEvent.input(search, { target: { value: tEnglish(item.label) } });
      expect(screen.getByRole("tab", { name: tEnglish(item.label) })).toBeInTheDocument();
    }
    // "Phone & Host" is no longer its own place; its words lead to Phone.
    await fireEvent.input(search, { target: { value: tEnglish("setHost") } });
    expect(screen.getByRole("tab", { name: "Phone" })).toBeInTheDocument();
  });

  it(`opens Phone on its Same Wi-Fi tab when asked for the old "host" place`, async () => {
    rememberSettingsSection("host");
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("tab", { name: "Phone" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("button", { name: tEnglish("phoneWifi") })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("tucks the model, effort and schedule controls behind Choose AI in the + menu and remembers it", async () => {
    mountApp();
    await chiefOpen();
    expect(screen.getByRole("switch", { name: "Run on schedule" })).toBeInTheDocument();
    // The + menu (design D114): Choose AI is shown as on while the row is open.
    await fireEvent.click(screen.getByRole("button", { name: "More options" }));
    await fireEvent.click(screen.getByRole("menuitem", { name: /Choose AI/ }));
    expect(screen.queryByRole("switch", { name: "Run on schedule" })).toBeNull();
    expect(window.localStorage.getItem("sahkarmi:composer-more")).toBe("closed");
    // The message box itself never goes away.
    expect(screen.getByRole("button", { name: "Attach file" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "More options" }));
    await fireEvent.click(screen.getByRole("menuitem", { name: /Choose AI/ }));
    expect(screen.getByRole("switch", { name: "Run on schedule" })).toBeInTheDocument();
  });

  it("shows model usage with a label on every number and no invented values", async () => {
    // This test reads Indian number words (1.23Cr): give it an Indian computer.
    const language = vi.spyOn(window.navigator, "language", "get").mockReturnValue("en-IN");
    onTestFinished(() => language.mockRestore());
    const [codexUsage, antigravityUsage] = USAGE.providers;
    const [primary] = codexUsage?.limits ?? [];
    if (!codexUsage || !antigravityUsage || !primary) throw new Error("usage fixture");
    const current: UsageOverview = {
      ...USAGE,
      providers: [
        {
          ...codexUsage,
          limits: [
            { ...primary, resetsAt: new Date(Date.now() + 2 * 3_600_000).toISOString() },
            // A window past its reset time no longer describes now: no old percentage.
            { ...primary, id: "codex:secondary", label: "Weekly", usedPercent: 64 },
          ],
          tokens30d: 12_345_678,
        },
        antigravityUsage,
      ],
    };
    vi.mocked(window.sahkarmi.usage.refresh).mockResolvedValue(current);
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Model usage" }));

    expect(await screen.findByText("5-hour window is 91% used.")).toBeInTheDocument();
    const codex = await screen.findByRole("article", { name: "ChatGPT (Codex)" });
    expect(await within(codex).findByText("91%")).toBeInTheDocument();
    expect(within(codex).queryByText("64%")).not.toBeInTheDocument();
    expect(within(codex).getByText("No reading since the reset")).toBeInTheDocument();
    expect(within(codex).getAllByText("Verified").length).toBeGreaterThan(0);
    // Big counts stay short so they fit the card; the exact count is in the tooltip.
    expect(within(codex).getByTitle("1,23,45,678")).toHaveTextContent("1.23Cr");
    // A provider that reports nothing gets no card and no numbers, only its name.
    expect(screen.queryByRole("article", { name: "Google Antigravity" })).not.toBeInTheDocument();
    const others = screen.getByRole("region", { name: "Other AIs: nothing reported yet" });
    expect(within(others).getByText("Google Antigravity")).toBeInTheDocument();
    expect(within(others).queryByText(/\d/)).not.toBeInTheDocument();
    expect(window.sahkarmi.usage.refresh).toHaveBeenCalled();
  });

  it("never offers automatic approval for sensitive actions in Settings", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await fireEvent.click(await screen.findByRole("tab", { name: "Permissions" }));

    const payments = await screen.findByRole("combobox", { name: "Payments" });
    expect(
      within(payments)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Ask me each time", "Block"]);
    const shell = screen.getByRole("combobox", { name: "Run commands" });
    expect(within(shell).getAllByRole("option")).toHaveLength(4);
    await fireEvent.change(shell, { target: { value: "deny" } });
    expect(window.sahkarmi.permissions.setLevel).toHaveBeenCalledWith("shell", "deny");
  });

  it("lists blocked actions in the activity log", async () => {
    vi.mocked(window.sahkarmi.permissions.audit).mockResolvedValueOnce([
      {
        id: "a1",
        at: "2026-10-20T09:30:00.000Z",
        botId: "chief",
        provider: "codex",
        category: "payments",
        action: 'click "Pay now" on https://pay.example.in',
        level: "ask",
        effective: "ask",
        decision: "rejected",
        reason: "Needs your approval.",
      },
    ]);
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Activity" }));
    expect(
      await screen.findByText('click "Pay now" on https://pay.example.in'),
    ).toBeInTheDocument();
    // Activity rows (not a table any more): the kind of action is in the row's second line.
    expect(document.querySelector(".activity-row-copy small")?.textContent).toContain("Payments");
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("shows an empty team with a new-coworker action when a workspace has no coworkers", async () => {
    vi.mocked(window.sahkarmi.agent.listBots).mockResolvedValueOnce([]);
    mountApp();

    expect(await screen.findByText("No coworkers in this workspace yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New coworker" })).toBeInTheDocument();
  });

  it("has one light look, even after an old dark choice, and switches language from Settings", async () => {
    window.localStorage.setItem("sahkarmi:theme", "dark");
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    // What the app does at start with any saved choice: the one light look.
    applyStoredPreferences();
    expect(document.documentElement.dataset.theme).toBe("light");
    // Language is one select (17 choices), as in the design.
    const language = () => document.querySelector(".settings-language") as HTMLSelectElement;
    await waitFor(() => expect(language()).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Night (dark)" })).not.toBeInTheDocument();

    await fireEvent.change(language(), { target: { value: "hi" } });
    expect(document.documentElement.lang).toBe("hi");
    expect(await screen.findByRole("heading", { name: "सेटिंग्स" })).toBeInTheDocument();
    expect(screen.getByText("आपकी AI टीम.", { selector: ".rail-tagline" })).toBeInTheDocument();

    await fireEvent.change(language(), { target: { value: "bn" } });
    // Language packs load on demand, so the Bengali text arrives a moment after the click.
    expect(
      await screen.findByText("আপনার AI টিম.", { selector: ".rail-tagline" }),
    ).toBeInTheDocument();
    await fireEvent.change(language(), { target: { value: "en" } });
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("adds a ready-made coworker and installs a skill from the Marketplace", async () => {
    vi.mocked(window.sahkarmi.agent.updateBot).mockImplementation(async (input) => ({
      ...TEAM[0],
      ...input,
      id: input.botId,
    }));
    mountApp();
    await chiefOpen();
    await fireEvent.click(await screen.findByRole("button", { name: /Marketplace/ }));
    const card = (await screen.findByRole("heading", { name: "GST Accountant" })).closest("li");
    if (!card) throw new Error("GST Accountant card not found");
    await fireEvent.click(
      within(card as HTMLElement).getByRole("button", { name: "Add GST Accountant" }),
    );
    await waitFor(() => expect(window.sahkarmi.agent.createBot).toHaveBeenCalled());
    await waitFor(() =>
      expect(window.sahkarmi.agent.updateBot).toHaveBeenCalledWith(
        expect.objectContaining({
          botId: "bot-new",
          name: "GST Accountant",
          role: "GST and bookkeeping",
          description: expect.stringContaining("UNDERSTAND"),
          template: expect.objectContaining({ id: "gst-accountant", version: 2 }),
        }),
      ),
    );
    expect(
      await within(card as HTMLElement).findByRole("button", { name: "Open GST Accountant" }),
    ).toBeInTheDocument();

    await fireEvent.input(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "reconcile 2B" },
    });
    expect(await screen.findByText("1 found")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Details: GST Accountant" }));
    const dialog = await screen.findByRole("dialog", { name: "GST Accountant" });
    expect(within(dialog).getByText(/filing or submitting any return/)).toBeInTheDocument();
    await fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await fireEvent.input(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "On my team" }));
    expect(await screen.findByRole("heading", { name: "GST Accountant" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sales Follow-up" })).toBeNull();

    await fireEvent.click(screen.getByRole("tab", { name: "Skills" }));
    await fireEvent.click(await screen.findByRole("button", { name: "Install Project Plan" }));
    await waitFor(() =>
      expect(window.sahkarmi.marketplace.installSkill).toHaveBeenCalledWith("project-plan"),
    );
    expect(await screen.findByRole("button", { name: "Remove Project Plan" })).toBeInTheDocument();
    expect(screen.queryByText(/installs/i)).toBeNull();
  });

  it("shows skills coworkers learned and deletes one only after confirming", async () => {
    const skill = {
      id: "bank-reconciliation",
      name: "Bank reconciliation",
      whenToUse: "Matching bank entries with the ledger",
      version: 2,
      updatedAt: "2026-10-26T10:00:00.000Z",
      author: "Asha",
      sharedPath: "Skills/Learned/bank-reconciliation.md",
    };
    vi.mocked(window.sahkarmi.marketplace.learnedSkills).mockResolvedValue([skill]);
    vi.mocked(window.sahkarmi.marketplace.removeLearnedSkill).mockResolvedValue([]);
    mountApp();
    await chiefOpen();
    await fireEvent.click(await screen.findByRole("button", { name: /Marketplace/ }));
    await fireEvent.click(await screen.findByRole("tab", { name: "Skills" }));
    const card = (await screen.findByRole("heading", { name: "Bank reconciliation" })).closest(
      "li",
    ) as HTMLElement;
    expect(
      within(card).getByText(
        `Version 2 · by Asha · ${new Date("2026-10-26T10:00:00.000Z").toLocaleDateString(speechLocale())}`,
      ),
    ).toBeInTheDocument();
    await fireEvent.click(within(card).getByRole("button", { name: "Open Bank reconciliation" }));
    expect(window.sahkarmi.files.open).toHaveBeenCalledWith({
      path: "Skills/Learned/bank-reconciliation.md",
      action: "open",
    });
    await fireEvent.click(within(card).getByRole("button", { name: "Delete Bank reconciliation" }));
    expect(window.sahkarmi.marketplace.removeLearnedSkill).not.toHaveBeenCalled();
    expect(within(card).getByRole("alert")).toHaveTextContent("Coworkers will stop using it.");
    await fireEvent.click(
      within(within(card).getByRole("alert")).getByRole("button", { name: "Delete" }),
    );
    await waitFor(() =>
      expect(window.sahkarmi.marketplace.removeLearnedSkill).toHaveBeenCalledWith(
        "bank-reconciliation",
      ),
    );
    expect(await screen.findByText(/No learned skills yet/)).toBeInTheDocument();
  });

  it("lists pending approvals with a badge and sends the owner's decision", async () => {
    vi.mocked(window.sahkarmi.approvals.list).mockResolvedValue([
      {
        id: "ap1",
        botId: "chief",
        title: "Pay Sharma Traders INV-482",
        details: "UPI to sharma@okaxis",
        category: "payment",
        amount: "₹18,500",
        status: "pending",
        createdAt: "2026-10-19T10:00:00.000Z",
        decidedAt: null,
        note: null,
      },
    ]);
    vi.mocked(window.sahkarmi.approvals.decide).mockResolvedValue({} as never);
    mountApp();
    await chiefOpen();

    const approvalsButton = await screen.findByRole("button", { name: /Approvals/ });
    expect(within(approvalsButton).getByText("1")).toBeInTheDocument();
    await fireEvent.click(approvalsButton);
    expect(await screen.findByText("Pay Sharma Traders INV-482")).toBeInTheDocument();
    expect(screen.getByText("₹18,500")).toBeInTheDocument();
    expect(document.querySelector(".approval-coworker")).toHaveTextContent("Chief");

    await fireEvent.input(screen.getByPlaceholderText("Add a note (optional)"), {
      target: { value: "Pay after GST invoice" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Allow once" }));
    await waitFor(() =>
      expect(window.sahkarmi.approvals.decide).toHaveBeenCalledWith({
        approvalId: "ap1",
        decision: "approved",
        note: "Pay after GST invoice",
      }),
    );
  });

  it("shows a paused tool call in the coworker's chat and approves it there", async () => {
    vi.mocked(window.sahkarmi.approvals.list).mockResolvedValue([
      {
        id: "ap2",
        botId: "chief",
        title: "Allow: npm install",
        details: "Category: shell",
        category: "other",
        kind: "permission",
        permissionCategory: "shell",
        amount: null,
        status: "pending",
        createdAt: "2026-10-19T10:00:00.000Z",
        decidedAt: null,
        note: null,
      },
    ]);
    vi.mocked(window.sahkarmi.approvals.decide).mockResolvedValue({} as never);
    mountApp();
    await chiefOpen();
    const card = await screen.findByText("Allow: npm install");
    expect(card.closest(".inline-approvals")).not.toBeNull();
    // Docked above the message box, never inside the scrolling chat where streaming moves it.
    expect(card.closest(".approval-dock")).not.toBeNull();
    expect(card.closest(".composer-wrap")).not.toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Allow once" }));
    await waitFor(() =>
      expect(window.sahkarmi.approvals.decide).toHaveBeenCalledWith({
        approvalId: "ap2",
        decision: "approved",
        note: null,
      }),
    );
  });

  it("asks for a password in a secure chat card and sends it only to the page", async () => {
    const request = {
      id: "si1",
      botId: "chief",
      kind: "password" as const,
      label: "password",
      origin: "https://mail.example.com",
      tabId: "tab-1",
      createdAt: "2026-10-26T10:00:00.000Z",
    };
    vi.mocked(window.sahkarmi.browser.listSecureInputs).mockResolvedValue([request]);
    mountApp();
    await chiefOpen();
    const field = await screen.findByLabelText("Enter your password", { selector: "input" });
    expect(field).toHaveAttribute("type", "password");
    // The site is named by its host; the full address is on hover.
    expect(screen.getByText("mail.example.com", { selector: "b" })).toHaveAttribute(
      "title",
      "https://mail.example.com",
    );
    expect(screen.getByText("This value is not added to chat.")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeDisabled();

    await fireEvent.input(field, { target: { value: "hunter2" } });
    await fireEvent.click(submit);
    await waitFor(() =>
      expect(window.sahkarmi.browser.submitSecureInput).toHaveBeenCalledWith({
        id: "si1",
        value: "hunter2",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByLabelText("Enter your password", { selector: "input" })).toBeNull(),
    );
    expect(window.sahkarmi.agent.sendMessage).not.toHaveBeenCalled();
  });

  it("marks coworkers waiting for approval, working, or in error in the team list", async () => {
    vi.mocked(window.sahkarmi.approvals.list).mockResolvedValue([
      {
        id: "ap1",
        botId: "sales-outbound",
        title: "Send quote",
        details: "",
        category: "message",
        amount: null,
        status: "pending",
        createdAt: "2026-10-19T10:00:00.000Z",
        decidedAt: null,
        note: null,
      },
    ]);
    mountApp();
    expect(
      await screen.findByRole("button", {
        name: "Sales Outbound, New coworker, Needs you",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Chief, New coworker, Available" }),
    ).toBeInTheDocument();
  });

  it("downloads an available update from Settings", async () => {
    vi.mocked(window.sahkarmi.update.getStatus).mockResolvedValueOnce(
      updateState({ phase: "available", availableVersion: "0.2.0", checkedAt: UPDATE_CHECKED_AT }),
    );
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await fireEvent.click(await screen.findByRole("tab", { name: "Updates" }));
    await fireEvent.click(await screen.findByRole("button", { name: "Download update" }));
    await waitFor(() => expect(window.sahkarmi.update.download).toHaveBeenCalledOnce());
  });

  function mockUpdate(phase: "available" | "downloading" | "ready" | "error") {
    vi.mocked(window.sahkarmi.update.getStatus).mockResolvedValueOnce({
      phase,
      currentVersion: "0.1.0",
      availableVersion: "0.2.0",
      progress: 60,
      checkedAt: null,
      message: null,
    });
  }

  it("shows Update ready with Restart at the foot of the sidebar and installs on click", async () => {
    mockUpdate("ready");
    mountApp();
    const bar = await waitFor(() => {
      const element = document.querySelector(".sidebar-update-bar");
      if (!element) throw new Error("no update bar yet");
      return element as HTMLElement;
    });
    expect(bar).toHaveTextContent("Update ready");
    expect(bar).toHaveTextContent("v0.2.0");
    await fireEvent.click(within(bar).getByRole("button", { name: "Restart" }));
    await waitFor(() => expect(window.sahkarmi.update.install).toHaveBeenCalledOnce());
    expect(window.sahkarmi.update.check).not.toHaveBeenCalled();
  });

  it("shows provider model refreshes and offers a manual refresh", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "provider-models-refreshed",
      provider: "claude",
      checkedAt: new Date().toISOString(),
      addedModels: 2,
    });
    expect(await screen.findByText("+2 models")).toBeInTheDocument();
    await fireEvent.click(screen.getByText("AI updates"));
    await fireEvent.click(await screen.findByRole("button", { name: "Refresh AI models" }));
    await waitFor(() => expect(window.sahkarmi.agent.refreshModels).toHaveBeenCalledOnce());
  });

  it("shows download progress and an available update in the sidebar bar", async () => {
    mockUpdate("downloading");
    const { unmount } = mountApp();
    expect(await screen.findByText("Downloading update 60%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "60");
    unmount();

    mockUpdate("available");
    mountApp();
    await fireEvent.click(await screen.findByRole("button", { name: "Download" }));
    await waitFor(() => expect(window.sahkarmi.update.download).toHaveBeenCalledOnce());
  });

  it("keeps a failed update visible with a retry while chatting", async () => {
    mockUpdate("error");
    mountApp();
    await fireEvent.click(await screen.findByRole("button", { name: "Retry update" }));
    await waitFor(() => expect(window.sahkarmi.update.download).toHaveBeenCalledOnce());
  });

  describe("the rail status pill (Simple mode)", () => {
    async function simpleApp() {
      window.localStorage.setItem("sahkarmi:simple-home", "1");
      applyStoredPreferences();
      vi.mocked(window.sahkarmi.features.list).mockResolvedValue([
        feature("simple-home", true),
        feature("auto-team", true),
      ]);
      mountApp();
      await screen.findByRole("heading", { name: HOME_TITLE });
    }

    it("draws the menu inside the team column, and the slim rail when the list is hidden", async () => {
      await simpleApp();
      const column = document.getElementById("bot-sidebar") as HTMLElement;
      expect(within(column).getByRole("button", { name: "Home" })).toBeInTheDocument();
      expect(within(column).getByRole("button", { name: "Settings" })).toBeInTheDocument();
      expect(document.querySelector(".app-icon-rail")).toBeNull();
      // Each place once on screen.
      expect(screen.getAllByRole("button", { name: "Settings" })).toHaveLength(1);
      await fireEvent.click(screen.getByRole("button", { name: "Hide sidebar" }));
      await waitFor(() => expect(document.querySelector(".app-icon-rail")).not.toBeNull());
      const rail = document.querySelector(".app-icon-rail") as HTMLElement;
      expect(within(rail).getByRole("button", { name: "Home" })).toBeInTheDocument();
      expect(document.getElementById("bot-sidebar")).toBeNull();
    });

    it("replaces the update bars: Update ready opens Settings › Updates, which restarts", async () => {
      mockUpdate("ready");
      await simpleApp();
      const pill = await screen.findByRole("button", { name: "Update ready. Open Updates" });
      expect(document.querySelector(".sidebar-update-bar")).toBeNull();
      expect(document.querySelector(".update-notice")).toBeNull();
      await fireEvent.click(pill);
      expect(await screen.findByRole("tab", { name: "Updates" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await fireEvent.click(await screen.findByRole("button", { name: "Restart to update" }));
      await waitFor(() => expect(window.sahkarmi.update.install).toHaveBeenCalledOnce());
    });

    it("names new models, and Settings › Updates still offers the AI tools and a refresh", async () => {
      await simpleApp();
      agentEvent({
        type: "provider-models-refreshed",
        provider: "claude",
        checkedAt: new Date().toISOString(),
        addedModels: 2,
      });
      await fireEvent.click(
        await screen.findByRole("button", { name: "2 new AI models. Open Updates" }),
      );
      await fireEvent.click(await screen.findByText("AI updates"));
      await fireEvent.click(await screen.findByRole("button", { name: "Refresh AI models" }));
      await waitFor(() => expect(window.sahkarmi.agent.refreshModels).toHaveBeenCalled());
    });

    it("hides when there is nothing new", async () => {
      await simpleApp();
      expect(screen.queryByRole("button", { name: /Open Updates/ })).toBeNull();
    });
  });

  it("queues a task from the Tasks view to the chosen coworker and opens its chat", async () => {
    vi.mocked(window.sahkarmi.agent.listQueue).mockImplementation(async (botId) => ({
      botId,
      paused: false,
      deliveries:
        botId === "chief"
          ? [
              {
                id: "d-old",
                messageId: "m-old",
                recipientBotId: "chief",
                sender: { kind: "user" },
                text: "Reconcile October payables",
                attachments: [],
                replyToMessageId: null,
                status: "completed",
                position: null,
                turnId: "turn-old",
                error: null,
                createdAt: "2026-10-19T10:00:00.000Z",
              },
            ]
          : [],
    }));
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Tasks" }));

    const recent = await screen.findByRole("button", { name: /Reconcile October payables/ });
    expect(recent).toHaveTextContent("Done");

    await fireEvent.change(screen.getByRole("combobox", { name: "Coworker" }), {
      target: { value: "sales-outbound" },
    });
    await fireEvent.input(screen.getByRole("textbox", { name: "What do you want done?" }), {
      target: { value: "Draft a Diwali offer for repeat customers" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Send task" }));

    await waitFor(() =>
      expect(window.sahkarmi.agent.sendMessage).toHaveBeenCalledWith({
        botId: "sales-outbound",
        text: "Draft a Diwali offer for repeat customers",
        attachmentDraftIds: [],
      }),
    );
    expect(await screen.findByRole("heading", { name: "Sales Outbound" })).toBeInTheDocument();
  });

  it("changes the coworker's model and effort from under the message box", async () => {
    mountApp();
    await chiefOpen();
    // One place to choose: the old duplicate chip in the top bar is gone.
    expect(screen.queryByRole("button", { name: /^Model and reasoning:/ })).toBeNull();

    await fireEvent.change(await screen.findByRole("combobox", { name: "Effort" }), {
      target: { value: "high" },
    });
    await waitFor(() =>
      expect(window.sahkarmi.agent.updateBot).toHaveBeenCalledWith({
        botId: "chief",
        reasoningEffort: "high",
      }),
    );

    await fireEvent.click(screen.getByRole("button", { name: "Model: Luna" }));
    const picker = screen.getByRole("dialog", { name: "Choose a model" });
    await fireEvent.click(within(picker).getByRole("tab", { name: /^Claude:/ }));
    await fireEvent.click(within(picker).getByRole("option", { name: "Claude Opus 5, default" }));
    await waitFor(() =>
      expect(window.sahkarmi.agent.updateBot).toHaveBeenCalledWith(
        expect.objectContaining({ botId: "chief", model: "claude-opus-5" }),
      ),
    );
  });

  it("offers Connect instead of a silent disabled model picker before a provider connects", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "status",
      status: {
        phase: "blocked",
        cliVersion: null,
        auth: { kind: "unknown" },
        providers: [
          {
            id: "claude",
            state: "sign-in-required",
            version: "2.1.231",
            message: "Sign in to Claude.",
            email: null,
          },
        ],
        capabilities: { chat: "setup-required", browser: "ready", computerUse: "setup-required" },
        message: "No AI provider connected.",
        fullAccess: true,
      },
    });
    const connect = await screen.findByRole("button", { name: "Connect" });
    expect(connect).toHaveAttribute("title", "Connect an AI to choose a model.");
    await fireEvent.click(connect);
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(window.localStorage.getItem("sahkarmi:settings-section")).toBe("ai");
  });

  it("grows the tool row as more tool calls stream into a live turn", async () => {
    mountApp();
    await chiefOpen();
    const tool = (id: string, name: string, status: "running" | "completed") => ({
      id,
      turnId: "turn-live",
      author: "assistant" as const,
      text: "",
      createdAt: "2026-10-26T12:00:00.000Z",
      status: "completed" as const,
      itemType: "toolCall",
      tool: {
        name,
        kind: "command" as const,
        status,
        input: `{"command":"${name}"}`,
        output: null,
      },
    });
    const snapshot = (revision: number, messages: ReturnType<typeof tool>[]) => ({
      type: "conversation" as const,
      snapshot: {
        botId: "chief",
        threadId: "thread-chief",
        activeTurnId: "turn-live",
        revision,
        messages,
      },
    });
    agentEvent(snapshot(5, [tool("t1", "git status", "running")]));
    expect(await screen.findByText("git status")).toBeInTheDocument();
    agentEvent(
      snapshot(6, [tool("t1", "git status", "completed"), tool("t2", "bun test", "running")]),
    );
    const group = await waitFor(() => {
      const element = document.querySelector(".tool-group-card");
      if (!element) throw new Error("tool group not shown");
      return element as HTMLElement;
    });
    expect(group).toHaveTextContent("bun test");
    expect(document.querySelectorAll(".tool-group-card")).toHaveLength(1);
    // A running step never opens the list by itself; that moved the whole chat.
    expect(group.querySelector(".tool-group-drawer")).toBeNull();
  });

  it("opens a long chat with its latest messages and shows earlier ones on request", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockResolvedValueOnce({
      botId: "chief",
      threadId: "thread-chief",
      activeTurnId: null,
      revision: 1,
      messages: Array.from({ length: 200 }, (_, index) => ({
        id: `history-${index}`,
        author: index % 2 ? ("assistant" as const) : ("user" as const),
        text: `History message ${index}`,
        createdAt: "2026-10-26T09:00:00.000Z",
        status: "completed" as const,
      })),
    });
    mountApp();
    expect(await screen.findByText("History message 199")).toBeInTheDocument();
    expect(await screen.findByText("History message 160")).toBeInTheDocument();
    expect(screen.queryByText("History message 159")).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "Show 40 earlier messages" }));
    expect(await screen.findByText("History message 120")).toBeInTheDocument();
    expect(screen.queryByText("History message 119")).not.toBeInTheDocument();

    // Search jumps to a message above the window: it is brought in.
    window.dispatchEvent(new CustomEvent(REVEAL_MESSAGE_EVENT, { detail: "history-3" }));
    expect(await screen.findByText("History message 3")).toBeInTheDocument();
    expect(screen.queryByText("History message 0")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /earlier messages/ })).not.toBeInTheDocument();
  }, 15_000);

  it("opens a chat of 1,200 messages by drawing only the newest ones", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockResolvedValueOnce({
      botId: "chief",
      threadId: "thread-chief",
      activeTurnId: null,
      revision: 1,
      messages: Array.from({ length: 1200 }, (_, index) => ({
        id: `long-${index}`,
        author: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
        text: `Long chat message ${index}`,
        createdAt: "2026-08-12T09:00:00.000Z",
        status: "completed" as const,
      })),
    });
    mountApp();
    expect(await screen.findByText("Long chat message 1199")).toBeInTheDocument();
    // The page holds a screenful, not 1,200 bubbles: memory and typing stay light.
    expect(document.querySelectorAll(".message-entry").length).toBeLessThanOrEqual(60);
    expect(screen.queryByText("Long chat message 0")).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /earlier messages/ })).toBeInTheDocument();
  }, 20_000);

  it("switches coworkers from the team list and between workspaces", async () => {
    vi.mocked(window.sahkarmi.team.listWorkspaces).mockResolvedValue({
      workspaces: [
        { id: "my-business", name: "My Business", createdAt: "2026-10-01" },
        { id: "showroom", name: "Kolkata Showroom", createdAt: "2026-10-02" },
      ],
      activeWorkspaceId: "my-business",
    });
    vi.mocked(window.sahkarmi.team.setActiveWorkspace).mockResolvedValue({
      workspaces: [
        { id: "my-business", name: "My Business", createdAt: "2026-10-01" },
        { id: "showroom", name: "Kolkata Showroom", createdAt: "2026-10-02" },
      ],
      activeWorkspaceId: "showroom",
    });
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: /^Sales Outbound,/ }));
    expect(screen.queryByRole("heading", { name: "Sales Outbound" })).not.toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Workspace: My Business" }));
    await fireEvent.click(screen.getByRole("menuitemradio", { name: /Kolkata Showroom/ }));
    await waitFor(() =>
      expect(window.sahkarmi.team.setActiveWorkspace).toHaveBeenCalledWith("showroom"),
    );
    expect(await screen.findByText("No coworkers in this workspace yet")).toBeInTheDocument();
  });

  it("a big job handed to the team leaves the lead calm, never red 'Couldn't finish'", async () => {
    // The owner's laptop, 20 Dec: the team-took-the-job note was counted as a failure.
    vi.mocked(window.sahkarmi.features.list).mockResolvedValue([
      feature("simple-home", false),
      feature("auto-team", true),
    ]);
    vi.mocked(window.sahkarmi.team.listWorkspaces).mockResolvedValue({
      workspaces: [
        { id: "my-business", name: "My Business", createdAt: "2026-10-01", ceoBotId: "chief" },
      ],
      activeWorkspaceId: "my-business",
    } as never);
    const startRun = vi.fn(async () => ({ id: "run-1" }));
    // The run calls are stand-ins; every other orchestrator call works as before.
    const before = (window.sahkarmi.orchestrator ?? {}) as unknown as Record<string, unknown>;
    const runs = vi.fn(async () => []);
    const orchestrator = new Proxy(
      { startRun, getRuns: runs, listRuns: runs } as Record<string, unknown>,
      { get: (target, key) => (key in target ? target[key as string] : before[key as string]) },
    );
    Object.assign(window.sahkarmi, { orchestrator });
    mountApp();
    await chiefOpen();
    const composer = screen.getByRole("textbox", { name: "Message Chief" });
    composer.textContent =
      "1. Find our ten best customers 2. Write each a thank-you note 3. Make a price list 4. Plan a Diwali offer post";
    await fireEvent.input(composer);
    await fireEvent.keyDown(composer, { key: "Enter" });
    await waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    // The app shows Team project; the lead's row in the team list is what the owner saw.
    await new Promise((resolve) => setTimeout(resolve, 150));
    const row = screen.getByRole("button", { name: /^Chief,/ });
    expect(row.getAttribute("aria-label") ?? "").not.toMatch(/Couldn't finish|Needs attention/);
    expect(row.textContent ?? "").not.toMatch(/Couldn't finish/);
  });

  it("shows the specialty question immediately after creating a new coworker", async () => {
    mountApp();
    await chiefOpen();

    await fireEvent.click(screen.getByRole("button", { name: "New coworker" }));
    const dialog = await screen.findByRole("dialog", { name: "New coworker" });
    const create = within(dialog).getByRole("button", { name: "Create" });
    // A14 row 17: nobody is added before there is a name.
    expect(create).toBeDisabled();
    expect(window.sahkarmi.agent.createBot).not.toHaveBeenCalled();
    await fireEvent.input(within(dialog).getByLabelText("Name"), { target: { value: " Riya " } });
    await fireEvent.click(create);

    expect(await screen.findByRole("heading", { name: "New coworker" })).toBeInTheDocument();
    expect(window.sahkarmi.agent.createBot).toHaveBeenCalledWith("my-business", "Riya");
    expect(screen.queryByRole("complementary", { name: "Coworker settings" })).toBeNull();
    await screen.findByRole("listbox", { name: FOCUS_QUESTION });
    expect(screen.getByLabelText("Message New coworker")).toHaveAttribute(
      "contenteditable",
      "true",
    );
  });

  it("adds newly reported models to an open picker without changing the coworker", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Model: Luna" }));
    const picker = screen.getByRole("dialog", { name: "Choose a model" });
    agentEvent({
      type: "models-changed",
      models: [
        ...(await window.sahkarmi.agent.listModels()),
        {
          id: "codex:future-model",
          name: "Future model",
          description: "Provider reported",
          defaultReasoningEffort: "medium",
          supportedReasoningEfforts: ["medium"],
        },
      ],
    });
    expect(await within(picker).findByRole("option", { name: "Future model" })).toBeInTheDocument();
    expect(window.sahkarmi.agent.updateBot).not.toHaveBeenCalled();
    await fireEvent.click(within(picker).getByRole("option", { name: "Future model" }));
    await waitFor(() =>
      expect(window.sahkarmi.agent.updateBot).toHaveBeenCalledWith({
        botId: "chief",
        model: "codex:future-model",
        reasoningEffort: "medium",
      }),
    );
  });

  it("lets the owner pick a model during active work and marks it for the next turn", async () => {
    mountApp();
    await chiefOpen();
    const headerModel = screen.getByRole("button", { name: "Model: Luna" });

    chiefTurnStarted("turn-1");
    await screen.findByRole("button", { name: /^Stop .+ task$/ });
    expect(headerModel).toBeEnabled();

    await fireEvent.click(headerModel);
    await fireEvent.click(screen.getByRole("option", { name: "Sol, default" }));
    await waitFor(() =>
      expect(window.sahkarmi.agent.updateBot).toHaveBeenCalledWith(
        expect.objectContaining({ botId: "chief", model: "gpt-5.6-sol" }),
      ),
    );

    // The backend keeps the choice for the next turn and says so in the header.
    const sol = { model: "gpt-5.6-sol", reasoningEffort: "high" } as const;
    agentEvent({ type: "bots-changed", bots: [{ ...TEAM[0], pendingRuntime: sol }, TEAM[1]] });
    expect(await screen.findByText("After this reply")).toBeInTheDocument();

    chiefTurnFinished("turn-1");
    const switched = { ...TEAM[0], model: sol.model, pendingRuntime: null };
    agentEvent({ type: "bots-changed", bots: [switched, TEAM[1]] });
    await waitFor(() => expect(screen.queryByText("After this reply")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Model: Sol" })).toBeEnabled();
  });

  it("keeps Send next to Stop while working and stops on Esc in the box", async () => {
    mountApp();
    await pickStarterModel();
    chiefTurnStarted("turn-esc");
    expect(await screen.findByRole("button", { name: /^Stop .+ task$/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send message" })).not.toBeInTheDocument();
    const composer = screen.getByRole("textbox", { name: "Message Chief" });
    composer.textContent = "Next, check the invoices";
    await fireEvent.input(composer);
    expect(await screen.findByRole("button", { name: "Send message" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Stop .+ task$/ })).toBeInTheDocument();
    await fireEvent.keyDown(composer, { key: "Escape" });
    await waitFor(() =>
      expect(window.sahkarmi.agent.interrupt).toHaveBeenCalledWith({
        botId: "chief",
        turnId: "turn-esc",
      }),
    );
    expect(composer).toHaveTextContent("Next, check the invoices");
  });

  it("pins the coworker's live plan above the message box during its turn", async () => {
    mountApp();
    await chiefOpen();
    const plan = {
      turnId: "turn-plan",
      explanation: null,
      steps: [
        { text: "Open the ledger", status: "completed" as const },
        { text: "Match payments", status: "in_progress" as const },
        { text: "Send the report", status: "pending" as const },
      ],
    };
    agentEvent({
      type: "conversation",
      snapshot: {
        botId: "chief",
        threadId: "thread-chief",
        activeTurnId: "turn-plan",
        revision: 7,
        messages: [],
        plan,
      },
    });
    const card = await screen.findByRole("region", { name: "Plan" });
    expect(card).toHaveTextContent("1 of 3 done");
    expect(within(card).getByText("Match payments").closest("li")).toHaveClass(
      "plan-step-in_progress",
    );
    await fireEvent.click(within(card).getByRole("button", { expanded: true }));
    expect(card).toHaveTextContent("Match payments");
    expect(within(card).queryByRole("list")).not.toBeInTheDocument();

    chiefTurnFinished("turn-plan");
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Plan" })).not.toBeInTheDocument(),
    );
  });

  it("an empty browser says no page is open, with an empty address bar and Open browser", async () => {
    mountApp();
    await chiefOpen();

    await fireEvent.click(screen.getByRole("button", { name: "Show browser" }));
    expect(
      await screen.findByText("No page is open in this coworker's browser."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Search Google or type a web address" }),
    ).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Open coworker settings" })).toBeNull();
    expect(window.sahkarmi.browser.open).not.toHaveBeenCalled();

    await fireEvent.click(screen.getByRole("button", { name: "Open browser" }));
    await waitFor(() =>
      expect(window.sahkarmi.browser.open).toHaveBeenCalledWith(
        expect.objectContaining({ url: "https://www.google.com", ownerBotId: "chief" }),
      ),
    );
  });

  it("describes real tool, retry and cancel events in plain English, per coworker", async () => {
    mountApp();
    await chiefOpen();
    const createdAt = "2026-08-12T10:00:00.000Z";
    const userMessage = {
      id: "req",
      turnId: "turn-tool",
      author: "user" as const,
      text: "Tests chalao",
      createdAt,
      status: "completed" as const,
      delivery: { id: "req", status: "running" as const, position: null },
    };
    chiefTurnStarted("turn-tool");
    agentEvent({
      type: "conversation",
      snapshot: {
        botId: "chief",
        threadId: "thread-chief",
        activeTurnId: "turn-tool",
        revision: 2,
        messages: [
          userMessage,
          {
            id: "tool-1",
            turnId: "turn-tool",
            author: "assistant",
            text: "",
            createdAt,
            status: "streaming",
            itemType: "toolCall",
            tool: {
              name: "Run command",
              kind: "command",
              status: "running",
              input: "npm test",
              output: null,
            },
          },
        ],
      },
    });
    const indicator = await screen.findByRole("status", {
      name: "Chief: Checking tests and the build…",
    });
    expect(indicator).toHaveTextContent("npm test");

    // A provider-reported retry replaces the line; the next real progress clears it.
    agentEvent({
      type: "turn-retrying",
      botId: "chief",
      attempt: 2,
      maxRetries: 10,
      delayMs: 2000,
    });
    expect(await screen.findByRole("status", { name: "Chief: Trying again…" })).toHaveTextContent(
      "Attempt 2/10",
    );

    // Another coworker's activity never leaks into this one.
    agentEvent({
      type: "turn-started",
      botId: "sales-outbound",
      threadId: "thread-sales",
      turnId: "turn-sales",
    });
    expect(screen.getByRole("status", { name: /^Chief: / })).toBe(indicator);

    chiefTurnFinished("turn-tool", "interrupted");
    expect(await screen.findByRole("status", { name: "Chief: The task was cancelled." })).toBe(
      indicator,
    );
  });

  it("shows your message and clears the box at once while a slow send completes", async () => {
    let finish: (() => void) | undefined;
    vi.mocked(window.sahkarmi.agent.sendMessage).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              messageId: "m-slow",
              deliveries: [
                { id: "d-slow", recipientBotId: "chief", status: "queued", position: 1 },
              ],
            });
        }),
    );
    mountApp();
    await pickStarterModel();
    const composer = await screen.findByRole("textbox", { name: "Message Chief" });
    composer.textContent = "Cold provider message";
    await fireEvent.input(composer);
    await fireEvent.keyDown(composer, { key: "Enter" });
    expect(await screen.findByText("Cold provider message")).toBeInTheDocument();
    expect(screen.getByText("Sending…")).toBeInTheDocument();
    await waitFor(() => expect(composer).toHaveTextContent(""));
    expect(composer).not.toHaveAttribute("aria-disabled", "true");
    finish?.();
    await waitFor(() => expect(screen.queryByText("Sending…")).not.toBeInTheDocument());
  });

  describe("getting started", () => {
    /** A fresh install: example coworkers already have a job, and no chat yet. */
    const NEW_INSTALL = TEAM.map((bot) => ({ ...bot, role: "Accounts" }));

    afterEach(() => vi.restoreAllMocks());

    function useBots(bots: BotSummary[]) {
      vi.mocked(window.sahkarmi.agent.listBots).mockResolvedValue(bots);
    }

    /** jsdom lays nothing out; give the tour's controls a size so it can point at them. */
    function layOutTourTargets() {
      const original = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.dataset.tour) {
          return {
            top: 400,
            left: 80,
            width: 400,
            height: 60,
            right: 480,
            bottom: 460,
            x: 80,
            y: 400,
            toJSON: () => ({}),
          } as DOMRect;
        }
        return original.call(this);
      });
    }

    it("welcomes a new install once, inside the empty chat, and stays dismissed after a restart", async () => {
      useBots(NEW_INSTALL);
      const first = mountApp();
      const welcome = await screen.findByRole("region", { name: "Welcome to Sahkarmi" });
      // Not a dialog or overlay: the message box is there and usable.
      const composer = screen.getByRole("textbox", { name: "Message Chief" });
      expect(composer).toHaveAttribute("aria-disabled", "false");
      await fireEvent.click(within(welcome).getByRole("button", { name: "Not now" }));
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
      expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").welcome).toBe(
        "dismissed",
      );

      first.unmount();
      reloadOnboardingForTests();
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
    });

    it("gives a first result on a sample file in one tap, then offers the owner's own file", async () => {
      useBots(NEW_INSTALL);
      mountApp();
      const welcome = await screen.findByRole("region", { name: "Welcome to Sahkarmi" });
      await fireEvent.click(
        within(welcome).getByRole("button", { name: "Try it on a sample file" }),
      );
      await waitFor(() => expect(window.sahkarmi.agent.sendMessage).toHaveBeenCalled());
      expect(vi.mocked(window.sahkarmi.agent.importData).mock.calls[0]?.[0][0]?.name).toBe(
        "sample-sales.csv",
      );
      expect(vi.mocked(window.sahkarmi.agent.sendMessage)).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "Look at this sales sheet and tell me in three short lines what stands out.",
          attachmentDraftIds: ["imported-0"],
        }),
      );
      chiefTurnStarted("turn-sample");
      chiefTurnFinished("turn-sample");
      const next = await screen.findByText(
        "That is your first result. Now try it with your own file.",
      );
      // A cancelled picker keeps the invitation where it was.
      vi.mocked(window.sahkarmi.agent.chooseAttachments).mockResolvedValueOnce([]);
      await fireEvent.click(screen.getByRole("button", { name: "Choose a file" }));
      await waitFor(() => expect(window.sahkarmi.agent.chooseAttachments).toHaveBeenCalledTimes(1));
      expect(next).toBeInTheDocument();
      // A chosen file closes it.
      vi.mocked(window.sahkarmi.agent.chooseAttachments).mockResolvedValueOnce([
        { id: "own-1", name: "my-sales.csv", mimeType: "text/csv", size: 120 } as never,
      ]);
      await fireEvent.click(screen.getByRole("button", { name: "Choose a file" }));
      await waitFor(() => expect(next).not.toBeInTheDocument());
    });

    it("sends nothing when the sample file cannot be prepared, and keeps the welcome to retry", async () => {
      useBots(NEW_INSTALL);
      mountApp();
      const welcome = await screen.findByRole("region", { name: "Welcome to Sahkarmi" });
      vi.mocked(window.sahkarmi.agent.importData).mockRejectedValueOnce(new Error("disk full"));
      await fireEvent.click(
        within(welcome).getByRole("button", { name: "Try it on a sample file" }),
      );
      await waitFor(() => expect(window.sahkarmi.agent.importData).toHaveBeenCalledTimes(1));
      await screen.findAllByText("Could not open the sample file. Try again.");
      expect(window.sahkarmi.agent.sendMessage).not.toHaveBeenCalled();
      expect(screen.getByRole("region", { name: "Welcome to Sahkarmi" })).toBeInTheDocument();
    });

    it("waits for the AIs to finish starting instead of saying no provider is connected", async () => {
      useBots(NEW_INSTALL);
      const ready = await window.sahkarmi.agent.getStatus();
      vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValue({
        ...ready,
        phase: "starting",
        message: "Starting local agent CLI…",
      });
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
      agentEvent({ type: "status", status: ready });
      const welcome = await screen.findByRole("region", { name: "Welcome to Sahkarmi" });
      expect(within(welcome).getByRole("button", { name: "Start a task" })).toBeInTheDocument();
    });

    it("never shows a first-run welcome to someone who already has chats", async () => {
      useBots(NEW_INSTALL.map((bot) => ({ ...bot, preview: "Sent the GST summary" })));
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      await waitFor(() =>
        expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").welcome).toBe(
          "dismissed",
        ),
      );
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
    });

    it("Start a task puts the cursor in the message box", async () => {
      useBots(NEW_INSTALL);
      mountApp();
      const welcome = await screen.findByRole("region", { name: "Welcome to Sahkarmi" });
      await fireEvent.click(within(welcome).getByRole("button", { name: "Start a task" }));
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Message Chief" })),
      );
    });

    const tourCard = () => screen.findByRole("dialog", { name: "Show me around" });
    const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));

    it("the Help tile starts the tour, Escape leaves it, and focus comes back", async () => {
      useBots(NEW_INSTALL);
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      const helpButton = screen.getByRole("button", { name: "Help" });
      helpButton.focus();
      await fireEvent.click(helpButton);
      const first = await tourCard();
      // One guidance surface at a time.
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
      expect(within(first).getByRole("searchbox", { name: "Search the tour" })).toBeInTheDocument();
      await fireEvent.keyDown(window, { key: "Escape" });
      await waitFor(() => expect(document.querySelector(".tour-card")).toBeNull());
      expect(window.sahkarmi.agent.interrupt).not.toHaveBeenCalled();
      expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").tour).toBe("skipped");
      await waitFor(() => expect(document.activeElement).toBe(helpButton));
    });

    it("opens each stop's screen itself and comes back to the owner's screen, with the draft kept", async () => {
      useBots(NEW_INSTALL);
      layOutTourTargets();
      mountApp();
      const composer = await screen.findByRole("textbox", { name: "Message Chief" });
      composer.textContent = "half a thought";
      await fireEvent.input(composer);
      await fireEvent.click(screen.getByRole("button", { name: "Help" }));
      const first = await tourCard();
      await fireEvent.click(within(first).getByRole("button", { name: "Check what needs you" }));
      const stop = await screen.findByRole("dialog", { name: "Check what needs you" });
      expect(stop).toHaveTextContent(/Step \d+ of \d+ · Work/);
      await waitFor(() => expect(document.querySelector(".approvals-tabs")).not.toBeNull());
      await fireEvent.click(within(stop).getByRole("button", { name: "Skip" }));
      const back = await screen.findByRole("textbox", { name: "Message Chief" });
      expect(back).toHaveTextContent("half a thought");
      expect(document.querySelector(".approvals-tabs")).toBeNull();
    });

    it("steps aside when a coworker asks for something, and goes on when told to", async () => {
      useBots(NEW_INSTALL);
      layOutTourTargets();
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      await fireEvent.click(screen.getByRole("button", { name: "Help" }));
      await fireEvent.click(
        within(await tourCard()).getByRole("button", { name: "Start the tour" }),
      );
      await screen.findByRole("dialog", { name: "The menu" });
      next();
      expect(document.querySelector(".tour-veil")).not.toBeNull();
      agentEvent({
        type: "secure-inputs-changed",
        requests: [
          {
            id: "si1",
            botId: "chief",
            kind: "password",
            label: "password",
            origin: "https://mail.example.com",
            tabId: "tab-1",
            createdAt: "2026-10-26T10:00:00.000Z",
          },
        ],
      });
      const goOn = await screen.findByRole("button", { name: "Continue the tour" });
      expect(document.querySelector(".tour-veil")).toBeNull();
      expect(document.querySelector(".tour-card")).toBeNull();
      await fireEvent.click(goOn);
      await waitFor(() => expect(document.querySelector(".tour-veil")).not.toBeNull());
      expect(document.querySelector(".tour-step")).toHaveTextContent(/^Step 2 of/);
    });

    it("Show the welcome again lives in Settings, and asks first", async () => {
      useBots(NEW_INSTALL.map((bot) => ({ ...bot, preview: "Done" })));
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
      await fireEvent.click(await screen.findByRole("button", { name: "Reset guidance" }));
      expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").welcome).toBe(
        "dismissed",
      );
      await fireEvent.click(screen.getByRole("button", { name: "Yes, reset" }));
      expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").welcome).toBe("show");
    });

    it("keeps the app working with no guidance when settings cannot be saved", async () => {
      useBots(NEW_INSTALL);
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("disk full");
      });
      reloadOnboardingForTests();
      mountApp();
      await screen.findByRole("textbox", { name: "Message Chief" });
      expect(screen.queryByRole("region", { name: "Welcome to Sahkarmi" })).not.toBeInTheDocument();
      // The tour still opens on request, and leaves again.
      await fireEvent.click(screen.getByRole("button", { name: "Help" }));
      await tourCard();
      await fireEvent.keyDown(window, { key: "Escape" });
      await waitFor(() => expect(document.querySelector(".tour-card")).toBeNull());
      await typeAndSend("Make the invoice list");
      await waitFor(() =>
        expect(window.sahkarmi.agent.sendMessage).toHaveBeenCalledWith(
          expect.objectContaining({ botId: "chief", text: "Make the invoice list" }),
        ),
      );
      vi.restoreAllMocks();
    });
  });
});

describe("first run: choosing an AI", () => {
  it("shows only the setup screen until an AI is picked, then opens the team", async () => {
    firstRunPending();
    mountApp();
    await pastLanguage();

    const dialog = await screen.findByRole("dialog", { name: SETUP_DIALOG });
    expect(dialog).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Chief" })).toBeNull();

    const group = screen.getByRole("radiogroup", { name: PROVIDER_GROUP });
    // A ready AI says so; no card says "not ready".
    const claudeChoice = within(group).getByRole("radio", { name: /Claude.*Ready/ });
    expect(group.textContent).not.toMatch(/Not ready/);
    await fireEvent.click(claudeChoice);
    await tap("Continue with Claude");

    expect(vi.mocked(window.sahkarmi.saveSetup)).toHaveBeenCalledWith({
      preferredProvider: "claude",
    });
    await chiefOpen();
  });

  it("accepts a pick while every AI is still being checked and keeps it", async () => {
    firstRunPending();
    const checking = (id: AgentProviderStatus["id"]) =>
      providerRow(id, "checking", null, { email: null });
    vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValueOnce(
      agentStatus({
        phase: "starting",
        cliVersion: null,
        auth: { kind: "unknown" },
        providers: [checking("codex"), checking("claude")],
        capabilities: { chat: "unavailable", browser: "ready", computerUse: "unavailable" },
      }),
    );
    mountApp();
    await pastLanguage();

    const group = await screen.findByRole("radiogroup", { name: PROVIDER_GROUP });
    const claudeChoice = within(group).getByRole("radio", { name: /Claude/ });
    expect(within(group).getByRole("radio", { name: /ChatGPT/ })).toBeEnabled();
    expect(claudeChoice).toBeEnabled();

    await fireEvent.click(claudeChoice);
    expect(claudeChoice).toBeChecked();
    expect(screen.getByRole("button", { name: "Continue with Claude" })).toBeEnabled();

    // The checks finish with bad news for both; the owner's pick stands.
    agentEvent({
      type: "status",
      status: agentStatus({
        phase: "blocked",
        cliVersion: null,
        auth: { kind: "unknown" },
        providers: [
          providerRow("codex", "not-installed", null, {
            message: "Codex CLI is not installed.",
            email: null,
          }),
          providerRow("claude", "sign-in-required", "2.1.231", {
            message: "Sign in to Claude.",
            email: null,
          }),
        ],
        capabilities: { chat: "setup-required", browser: "ready", computerUse: "setup-required" },
        message: "Choose and configure a provider.",
      }),
    });
    expect(claudeChoice).toBeChecked();
    // Claude needs a sign-in: it is offered right in its card.
    expect(within(group).getAllByRole("button", { name: "Sign in" }).length).toBeGreaterThan(0);
    await tap("Continue with Claude");
    expect(vi.mocked(window.sahkarmi.saveSetup)).toHaveBeenCalledWith({
      preferredProvider: "claude",
    });
  });

  it("stays on setup and shows the reason when saving the choice fails", async () => {
    firstRunPending();
    vi.mocked(window.sahkarmi.saveSetup).mockRejectedValueOnce(new Error("Could not save setup."));
    mountApp();
    await pastLanguage();

    const group = await screen.findByRole("radiogroup", { name: PROVIDER_GROUP });
    await fireEvent.click(within(group).getByRole("radio", { name: /Claude.*Ready/ }));
    await tap("Continue with Claude");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not save setup.");
    expect(screen.queryByRole("heading", { name: "Chief" })).toBeNull();
  });

  it("never asks for Mac permissions in first run (they come in Settings when needed)", async () => {
    firstRunPending();
    vi.mocked(window.sahkarmi.getAppInfo).mockResolvedValueOnce({
      name: "Sahkarmi",
      version: "0.1.0",
      platform: "win32",
    });
    mountApp();
    await pastLanguage();

    await screen.findByRole("dialog", { name: SETUP_DIALOG });
    await waitFor(() => expect(screen.queryByText("Mac permissions")).toBeNull());
    expect(screen.queryByText("Screen Recording (see the screen)")).toBeNull();
  });

  it("opens the provider review from Settings and saves a new default", async () => {
    mountApp();
    await chiefOpen();
    await tap("Settings");
    await fireEvent.click(await screen.findByRole("tab", { name: "AI & models" }));
    await fireEvent.click(
      await screen.findByRole("button", { name: "Default AI for new coworkers" }),
    );

    const review = "AI and permissions";
    // The set-up screen loads on demand (it is not on the first screen).
    expect(await screen.findByRole("dialog", { name: review })).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Default AI" });
    expect(within(group).getByRole("radio", { name: /ChatGPT.*Ready/ })).toBeChecked();
    for (const email of ["alex@example.com", "claude@example.com"]) {
      expect(within(group).getByText(email)).toBeInTheDocument();
    }
    await fireEvent.click(within(group).getByRole("radio", { name: /Claude.*Ready/ }));
    await tap("Save changes");
    expect(vi.mocked(window.sahkarmi.saveSetup)).toHaveBeenLastCalledWith({
      preferredProvider: "claude",
    });
    expect(screen.queryByRole("dialog", { name: review })).toBeNull();
  });
});

describe("opening a coworker's chat", () => {
  it("lists the backend's coworkers and keeps the composer locked until a model is confirmed", async () => {
    mountApp();
    await chiefOpen();
    await screen.findByText("Choose a model to get started.");
    expect(screen.queryByRole("listbox", { name: FOCUS_QUESTION })).toBeNull();

    const composerState = () => ({
      editable: screen.getByLabelText("Message Chief").getAttribute("contenteditable"),
      attach: (screen.getByRole("button", { name: "Attach file" }) as HTMLButtonElement).disabled,
      send: (screen.getByRole("button", { name: "Send message" }) as HTMLButtonElement).disabled,
    });
    expect(composerState()).toEqual({ editable: "false", attach: true, send: true });

    await pickStarterModel();
    expect(screen.getByRole("listbox", { name: FOCUS_QUESTION })).toBeInTheDocument();
    expect(composerState()).toEqual({ editable: "true", attach: false, send: false });
    expect(screen.queryByText(/Salesforce account queue/i)).toBeNull();
  });

  it("sends a signed-out owner to the setup guide instead of the chat", async () => {
    vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValueOnce(
      withoutProviderList(
        agentStatus({
          phase: "blocked",
          auth: { kind: "signed-out" },
          capabilities: { chat: "unavailable", browser: "ready", computerUse: "unavailable" },
          message: "Run `codex login`, then restart Sahkarmi.",
        }),
      ),
    );
    mountApp();

    await screen.findByText("AI set-up needed");
    expect(screen.queryByRole("listbox", { name: /helping with most/i })).toBeNull();
    expect(screen.getByLabelText("Message Chief")).toHaveAttribute("contenteditable", "false");
    fireEvent.click(screen.getByRole("button", { name: "Setup guide" }));
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.openExternal)).toHaveBeenCalledWith("agent-setup"),
    );
  });

  it("reads the chat again when the AI finishes starting after the window opened", async () => {
    const starting = withoutProviderList(
      agentStatus({
        phase: "starting",
        auth: { kind: "unknown" },
        capabilities: { chat: "unavailable", browser: "ready", computerUse: "unavailable" },
        message: "Starting local Codex…",
      }),
    );
    vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValue(starting);
    vi.mocked(window.sahkarmi.agent.readConversation)
      .mockResolvedValueOnce(chat("chief", 0, []))
      .mockResolvedValueOnce(
        chat("chief", 1, [
          chatLine("restored-answer", "assistant", "Restored after Codex became ready"),
        ]),
      );
    mountApp();

    await screen.findByText("Connecting to your AI tools…");
    agentEvent({ type: "status", status: withoutProviderList(agentStatus()) });

    await screen.findByText("Restored after Codex became ready");
    expect(vi.mocked(window.sahkarmi.agent.readConversation)).toHaveBeenCalledTimes(2);
  });

  it("draws history that was already stored without an entrance animation", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockResolvedValueOnce(
      chat("chief", 1, [chatLine("stored-message", "assistant", "Already in history")]),
    );
    mountApp();

    const text = await screen.findByText("Already in history");
    expect(text.closest(".message-entry")?.classList.contains("message-entry-animated")).toBe(
      false,
    );
  });

  it("turns markdown and bare links into links that open in the system browser", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockResolvedValueOnce(
      chat("chief", 1, [
        chatLine(
          "linked-message",
          "assistant",
          "Read [Meta](https://about.fb.com/news/) or https://example.com/report.",
        ),
      ]),
    );
    mountApp();

    const named = await screen.findByRole("link", { name: "Meta" });
    expect(named.getAttribute("href")).toBe("https://about.fb.com/news/");
    expect(named.querySelector("img")?.getAttribute("src")).toBe(
      "https://about.fb.com/favicon.ico",
    );
    const bare = screen.getByRole("link", { name: "https://example.com/report" });
    expect(bare.getAttribute("href")).toBe("https://example.com/report");
    expect(screen.queryByText("https://about.fb.com/news/")).toBeNull();

    await fireEvent.click(named);
    expect(vi.mocked(window.sahkarmi.openUrl)).toHaveBeenCalledWith("https://about.fb.com/news/");
    expect(vi.mocked(window.sahkarmi.browser.open)).not.toHaveBeenCalled();
  });
});

describe("onboarding a coworker", () => {
  it("saves a ready-made focus before sending its first message", async () => {
    mountApp();
    await chiefOpen();
    await pickStarterModel();
    await fireEvent.click(screen.getByRole("option", { name: /Accounts/ }));

    const update = vi.mocked(window.sahkarmi.agent.updateBot);
    const send = vi.mocked(window.sahkarmi.agent.sendMessage);
    const remit =
      "Handles invoices, bookkeeping, taxes, payment follow-ups and reconciliations. Never makes a payment without approval.";
    const opener =
      "You're my accounts coworker. Start by asking what books, invoices and payment follow-ups I need help with.";
    const saved = { botId: "chief", role: "Accounts", description: remit, ...LUNA_MEDIUM };
    await waitFor(() => expect(update).toHaveBeenCalledWith(saved));
    const first = { botId: "chief", text: opener, attachmentDraftIds: [] };
    await waitFor(() => expect(send).toHaveBeenCalledWith(first));
    const savedAt = update.mock.invocationCallOrder[0];
    const sentAt = send.mock.invocationCallOrder[0] ?? Number.MAX_VALUE;
    expect(savedAt).toBeLessThan(sentAt);
  });

  it("turns a typed focus into the coworker's lasting role", async () => {
    mountApp();
    await chiefOpen();
    await pickStarterModel();
    await fireEvent.click(await screen.findByRole("option", { name: /Something else/ }));
    expect(vi.mocked(window.sahkarmi.agent.sendMessage)).not.toHaveBeenCalled();

    const own = screen.getByRole("textbox", { name: "Type your own answer" });
    expect(own).toHaveFocus();
    await fireEvent.input(own, { target: { value: "Plan product launches" } });
    await fireEvent.keyDown(own, { key: "Enter" });

    const focus = "Plan product launches";
    const role = { botId: "chief", role: focus, description: `Primary focus: ${focus}.` };
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenCalledWith({
        ...role,
        ...LUNA_MEDIUM,
      }),
    );
    const firstMessage = `My main focus for you is: ${focus}. Treat this as your ongoing specialty.`;
    const sent = vi.mocked(window.sahkarmi.agent.sendMessage).mock.calls.at(-1)?.[0];
    expect(sent).toEqual({ botId: "chief", text: firstMessage, attachmentDraftIds: [] });
  });

  it("shows which providers can be used in the onboarding model picker", async () => {
    vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValueOnce(CLAUDE_MISSING);
    mountApp();

    const picker = await openPicker(await screen.findByRole("button", { name: STARTER_MODEL }));
    expect(within(picker).getByRole("tab", { name: /^ChatGPT \(Codex\): 0.144.1/ })).toBeEnabled();
    const claudeTab = within(picker).getByRole("tab", {
      name: "Claude: Not installed · Claude CLI was not found.",
    });
    expect(claudeTab).toBeEnabled();

    await fireEvent.click(claudeTab);
    expect(
      within(picker).getByText("Not installed · Claude CLI was not found."),
    ).toBeInTheDocument();
    expect(within(picker).getByRole("option", { name: "Claude Opus 5, default" })).toBeDisabled();
  });
});

describe("model picker", () => {
  it("refreshes the AI models in one click from the picker", async () => {
    mountApp();
    await chiefOpen();
    const picker = await openPicker(screen.getByRole("button", { name: "Model: Luna" }));
    await fireEvent.click(within(picker).getByRole("button", { name: "Refresh AI models" }));
    await waitFor(() => expect(window.sahkarmi.agent.refreshModels).toHaveBeenCalledOnce());
  });

  it("moves Chief to a Claude model from the chat header", async () => {
    mountApp();
    await chiefOpen();

    const headerButton = screen.getByRole("button", { name: "Model: Luna" });
    expect(headerButton.querySelector(".provider-model-mark-codex")).not.toBeNull();
    const picker = await openPicker(headerButton);
    expect(within(picker).getByText("0.144.1 (Codex CLI)")).toBeInTheDocument();
    expect(within(picker).getByRole("option", { name: "Luna" }).getAttribute("aria-selected")).toBe(
      "true",
    );

    await fireEvent.click(within(picker).getByRole("tab", { name: /^Claude:/ }));
    // Switching tabs alone changes nothing.
    expect(vi.mocked(window.sahkarmi.agent.updateBot)).not.toHaveBeenCalled();
    expect(within(picker).getByText("2.1.231 (Claude Code)")).toBeInTheDocument();
    await fireEvent.click(within(picker).getByRole("option", { name: "Claude Opus 5, default" }));

    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenCalledWith({
        botId: "chief",
        model: "claude-opus-5",
        reasoningEffort: "medium",
      }),
    );
    expect(screen.queryByRole("dialog", { name: MODEL_DIALOG })).toBeNull();
    const after = await screen.findByRole("button", { name: "Model: Claude Opus 5" });
    expect(after).toBeEnabled();
    expect(after.querySelector(".provider-model-mark-claude")).not.toBeNull();
    expect(after.querySelector(".provider-model-mark-codex")).toBeNull();
  });

  it("lists a missing provider's models but does not let them be chosen", async () => {
    vi.mocked(window.sahkarmi.agent.getStatus).mockResolvedValueOnce(CLAUDE_MISSING);
    mountApp();
    await chiefOpen();

    const picker = await openPicker(screen.getByRole("button", { name: "Model: Luna" }));
    await fireEvent.click(
      within(picker).getByRole("tab", { name: /Claude: Not installed · Claude CLI was not found/ }),
    );
    expect(
      within(picker).getByText("Not installed · Claude CLI was not found."),
    ).toBeInTheDocument();
    expect(within(picker).getByRole("option", { name: "Claude Opus 5, default" })).toBeDisabled();
    expect(vi.mocked(window.sahkarmi.agent.updateBot)).not.toHaveBeenCalled();
  });

  it("puts the old model back and explains when the change is refused", async () => {
    vi.mocked(window.sahkarmi.agent.updateBot).mockRejectedValueOnce(new Error("Provider failed"));
    mountApp();
    await chiefOpen();
    await screen.findByRole("button", { name: STARTER_MODEL });

    await tap("Model: Luna");
    await fireEvent.click(screen.getByRole("option", { name: "Sol, default" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not change model. Try again.");
    expect(screen.getByRole("button", { name: "Model: Luna" })).toBeEnabled();
    expect(screen.queryByRole("listbox", { name: FOCUS_QUESTION })).toBeNull();
    expect(screen.getByLabelText("Message Chief").getAttribute("contenteditable")).toBe("false");
  });

  it("wraps provider tabs with the arrow keys and closes on Escape or an outside press", async () => {
    mountApp();
    await chiefOpen();
    const headerButton = screen.getByRole("button", { name: "Model: Luna" });

    let picker = await openPicker(headerButton);
    await fireEvent.keyDown(within(picker).getByRole("tab", { name: /^ChatGPT \(Codex\):/ }), {
      key: "ArrowUp",
    });
    const wrapped = within(picker).getByRole("tab", { name: /^Claude:/ });
    expect(wrapped).toHaveFocus();
    expect(wrapped.getAttribute("aria-selected")).toBe("true");

    await fireEvent.keyDown(picker, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: MODEL_DIALOG })).toBeNull();

    picker = await openPicker(headerButton);
    expect(picker).toBeInTheDocument();
    await fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog", { name: MODEL_DIALOG })).toBeNull();
  });

  it("saves model and thinking level from the coworker settings panel", async () => {
    mountApp();
    await chiefOpen();
    await openSettingsPanel();

    const panel = settingsPanel();
    const effort = within(panel).getByRole("combobox", { name: "Effort" });
    expect(effort).toHaveValue("medium");
    const lunaButton = within(panel).getByRole("button", { name: "AI: Luna" });
    expect(lunaButton).toBeEnabled();

    await pickModel(await openPicker(lunaButton), /^Claude:/, "Claude Opus 5, default");
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenCalledWith({
        botId: "chief",
        model: "claude-opus-5",
        reasoningEffort: "medium",
      }),
    );
    const opusButton = within(panel).getByRole("button", { name: "AI: Claude Opus 5" });
    expect(opusButton).toBeEnabled();

    await pickModel(await openPicker(opusButton), /^ChatGPT \(Codex\):/, "Sol, default");
    await fireEvent.change(effort, { target: { value: "xhigh" } });
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenLastCalledWith({
        botId: "chief",
        reasoningEffort: "xhigh",
      }),
    );
  });

  it("keeps each coworker's model choice to itself", async () => {
    mountApp();
    await chiefOpen();
    await openSettingsPanel();
    await pickModel(
      await openPicker(within(settingsPanel()).getByRole("button", { name: "AI: Luna" })),
      /^Claude:/,
      "Claude Opus 5, default",
    );

    await fireEvent.click(rowFor(/Sales Outbound/));
    await openSettingsPanel();
    const salesButton = within(settingsPanel()).getByRole("button", { name: "AI: Luna" });
    expect(salesButton).toBeEnabled();
    await pickModel(await openPicker(salesButton), /^Claude:/, "Claude Opus 5, default");

    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenCalledWith({
        botId: "sales-outbound",
        model: "claude-opus-5",
        reasoningEffort: "medium",
      }),
    );
  });
});

describe("layout and the coworker list", () => {
  it("resizes both side panels from the keyboard and remembers the widths", async () => {
    mountApp();
    await chiefOpen();

    const left = screen.getByRole("separator", { name: "Resize left sidebar" });
    await fireEvent.keyDown(left, { key: "ArrowRight" });
    // The design's column: 256 px by default (was 320), one 12 px step wider.
    expect(left.getAttribute("aria-valuenow")).toBe("268");
    expect(left.closest(".app-frame")).toHaveStyle("--left-panel-width: 268px");
    expect(window.localStorage.getItem("sahkarmi:coworker-panel-width")).toBe("268");

    await openSettingsPanel();
    // One width for every side tab (owner, 18 Dec): the Coworker tab resizes the shared width.
    const right = screen.getByRole("separator", { name: "Resize right panel" });
    const width = () => Number(right.getAttribute("aria-valuenow"));
    const start = width();
    await fireEvent.keyDown(right, { key: "ArrowLeft" });
    expect(width()).toBe(start + 12);
    expect(screen.getByRole("main", { name: "Conversation" })).toHaveStyle(
      `--settings-panel-width: ${start + 12}px`,
    );
    expect(screen.getByRole("main", { name: "Conversation" })).toHaveStyle(
      `--browser-panel-width: ${start + 12}px`,
    );
    expect(window.localStorage.getItem("sahkarmi:browser-panel-width")).toBe(String(start + 12));

    await fireEvent.dblClick(right);
    expect(width()).toBe(start);
    await fireEvent.keyDown(right, { key: "Home" });
    expect(width()).toBe(220);
    await fireEvent.keyDown(right, { key: "End" });
    expect(width()).toBe(Math.min(1600, window.innerWidth - 96));
  });

  it("hides the coworker list entirely and brings it back at the same width", async () => {
    mountApp();
    await chiefOpen();
    const frame = screen.getByRole("main", { name: "Conversation" }).closest(".app-frame");
    const list = () => screen.queryByRole("complementary", { name: "Your team" });
    const resizer = () => screen.queryByRole("separator", { name: "Resize left sidebar" });

    const hide = screen.getByRole("button", { name: "Hide sidebar" });
    expect(hide).toHaveClass("sidebar-icon-button");
    expect(hide.getAttribute("aria-expanded")).toBe("true");
    await fireEvent.click(hide);

    expect(list()).toBeNull();
    expect(resizer()).toBeNull();
    expect(frame).toHaveClass("app-frame-sidebar-collapsed");
    expect(frame).toHaveStyle("--left-panel-width: 0px");
    // The rail stays, so the other screens are still one click away.
    expect(screen.getByRole("navigation", { name: "Sahkarmi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tasks" })).toBeInTheDocument();
    expect(window.localStorage.getItem("sahkarmi:left-panel-collapsed")).toBe("true");

    const show = screen.getByRole("button", { name: "Show sidebar" });
    expect(show).toHaveClass("sidebar-icon-button");
    expect(show.getAttribute("aria-expanded")).toBe("false");
    await fireEvent.click(show);

    expect(list()).not.toBeNull();
    expect(resizer()?.getAttribute("aria-valuenow")).toBe("256");
    expect(frame).not.toHaveClass("app-frame-sidebar-collapsed");
    expect(window.localStorage.getItem("sahkarmi:left-panel-collapsed")).toBe("false");
    expect(screen.getByRole("button", { name: "Hide sidebar" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
  });

  it("keeps a half-typed settings edit when the coworker list refreshes", async () => {
    mountApp();
    await chiefOpen();
    await openSettingsPanel();
    await fireEvent.input(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Draft coordinator name" },
    });

    agentEvent({
      type: "bots-changed",
      bots: TEAM.map((entry) =>
        entry.id === "chief" ? { ...entry, preview: "A new backend preview" } : entry,
      ),
    });

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Draft coordinator name");
  });

  it("closes coworker settings on a switch but remembers each coworker's browser panel", async () => {
    mountApp();
    await chiefOpen();
    const settingsShown = () => screen.queryByRole("complementary", { name: "Coworker settings" });
    const browserShown = () => screen.queryByRole("complementary", { name: "Browser" });

    await openSettingsPanel();
    expect(settingsShown()).not.toBeNull();

    await fireEvent.click(rowFor(/Sales Outbound/));
    expect(settingsShown()).toBeNull();
    await tap("Show browser");
    expect(browserShown()).not.toBeNull();

    await fireEvent.click(rowFor(/Chief/));
    expect(settingsShown()).toBeNull();
    expect(browserShown()).toBeNull();

    await fireEvent.click(rowFor(/Sales Outbound/));
    expect(browserShown()).not.toBeNull();
  });

  it("edits a coworker picked from its right-click menu", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.contextMenu(rowFor(/Sales Outbound/), { clientX: 120, clientY: 90 });
    await fireEvent.click(screen.getByRole("menuitem", { name: "Edit coworker" }));

    await screen.findByRole("heading", { name: "Sales Outbound" });
    expect(settingsPanel()).toBeInTheDocument();
  });

  it("removes a coworker after confirmation and deletes it for real once Undo has passed", async () => {
    mountApp();
    await chiefOpen();
    const salesRow = rowFor(/Sales Outbound/);
    await fireEvent.contextMenu(salesRow, { clientX: 120, clientY: 90 });
    await fireEvent.click(screen.getByRole("menuitem", { name: "Delete coworker" }));
    expect(screen.getByRole("alertdialog", { name: "Delete Sales Outbound?" })).toBeInTheDocument();
    await tap("Delete");

    await waitFor(() => expect(salesRow.isConnected).toBe(false));
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    const remove = vi.mocked(window.sahkarmi.agent.deleteBot);
    expect(remove).not.toHaveBeenCalled();
    await waitFor(() => expect(remove).toHaveBeenCalledWith("sales-outbound"), {
      timeout: 9_500,
    });
  }, 15_000);

  it("brings a coworker back, and says why, when it cannot be deleted while it works (71)", async () => {
    mountApp();
    await chiefOpen();
    const remove = vi.mocked(window.sahkarmi.agent.deleteBot);
    remove.mockRejectedValueOnce(new Error("Stop this coworker first."));
    await fireEvent.contextMenu(rowFor(/Sales Outbound/), { clientX: 120, clientY: 90 });
    await fireEvent.click(screen.getByRole("menuitem", { name: "Delete coworker" }));
    await tap("Delete");
    await waitFor(() => expect(screen.queryAllByText("Sales Outbound")).toHaveLength(0));
    await waitFor(() => expect(rowFor(/Sales Outbound/)).toBeInTheDocument(), { timeout: 9_500 });
    expect(await screen.findByText(/Stop this coworker first\./)).toBeInTheDocument();
    await tap("Close");
    expect(screen.queryByText(/Stop this coworker first\./)).toBeNull();
  }, 15_000);
});

describe("a backup AI answered in a chat that is not open", () => {
  it("says so in a small window: to the chat, to the AI settings, or closed", async () => {
    mountApp();
    await chiefOpen();
    const tell = async () => {
      agentEvent({
        type: "error",
        botId: "sales-outbound",
        code: "fallback_model",
        message: "Another AI answered.",
      } as AgentEvent);
      return waitFor(() => {
        const note = document.querySelector<HTMLElement>(".backup-toast");
        if (!note) throw new Error("no small window");
        return within(note).getAllByRole("button");
      });
    };
    const gone = () => expect(document.querySelector(".backup-toast")).toBeNull();
    await fireEvent.click((await tell()).at(-1) as HTMLElement);
    gone();
    await screen.findByRole("heading", { name: "Chief" });
    await fireEvent.click((await tell())[1] as HTMLElement);
    gone();
    await screen.findByRole("heading", { name: "Sales Outbound" });
  });

  it("opens the AI settings from the small window", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "error",
      botId: "sales-outbound",
      code: "fallback_model",
      message: "Another AI answered.",
    } as AgentEvent);
    await waitFor(() => expect(document.querySelector(".backup-toast")).not.toBeNull());
    await fireEvent.click(document.querySelector(".backup-toast button") as HTMLElement);
    expect(document.querySelector(".backup-toast")).toBeNull();
    await waitFor(() => expect(document.querySelector(".settings-content")).not.toBeNull());
  });
});

describe("embedded browser", () => {
  it("marks the tab and panel a coworker is driving, without rebuilding the tab", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "browser-changed",
      tabs: [
        chiefTab("tab-1", "Local smoke page", "http://127.0.0.1:4321"),
        chiefTab("tab-2", "Second page", "https://example.com/second"),
        chiefTab("tab-3", "Third page", "https://example.com/third"),
      ],
      activeTabId: "tab-1",
    });
    agentEvent({
      type: "browser-control-changed",
      state: { sessions: [chiefSession(null, "acting")] },
    });

    const drivenName = "Local smoke page, controlled by Chief";
    const driven = await screen.findByRole("tab", { name: drivenName });
    const panel = () => screen.getByRole("complementary", { name: "Browser" });
    expect(driven.closest(".browser-tab-wrap")).toHaveClass("browser-tab-controlled");
    expect(panel()).toHaveClass("browser-panel-controlled");

    const strip = document.querySelector(".browser-tab-strip");
    expect(strip?.querySelectorAll(".browser-tab-wrap").length).toBe(3);
    const newTab = screen.getByRole("button", { name: "New browser tab" });
    expect(strip?.lastElementChild).toBe(newTab);
    expect(screen.queryByRole("button", { name: "Hide browser panel" })).toBeNull();
    await fireEvent.click(newTab);
    expect(vi.mocked(window.sahkarmi.browser.open)).toHaveBeenCalledWith({
      url: "https://www.google.com",
      ownerThreadId: "thread-chief",
      ownerBotId: "chief",
    });
    // The browser strip says what the coworker is doing there; the chat itself never says "Typing…".
    expect(screen.queryByText("Typing…", { ignore: ".browser-control-strip *" })).toBeNull();
    const indicator = screen.getByRole("button", { name: "Chief is controlling the browser" });
    expect(indicator.getAttribute("aria-expanded")).toBe("true");
    expect(indicator).toHaveClass("header-panel-toggle");

    agentEvent({
      type: "browser-control-changed",
      state: { sessions: [chiefSession("tab-1", "waiting")] },
    });
    expect(screen.getByRole("tab", { name: drivenName })).toBe(driven);

    agentEvent({ type: "browser-control-changed", state: { sessions: [] } });
    await waitFor(() => expect(screen.queryByRole("tab", { name: drivenName })).toBeNull());
    expect(screen.getByRole("tab", { name: "Local smoke page" })).toBe(driven);
    expect(driven.closest(".browser-tab-wrap")).not.toHaveClass("browser-tab-controlled");
    expect(panel()).not.toHaveClass("browser-panel-controlled");
  });

  it("sends new bounds for the native browser view when the window is resized", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "browser-changed",
      tabs: [chiefTab("tab-resize", "Resize test", "https://example.com")],
      activeTabId: "tab-resize",
    });
    await tap("Show browser");
    const area = document.querySelector(".browser-surface");
    if (!(area instanceof HTMLElement)) throw new Error("no .browser-surface on screen");
    const visibility = vi.mocked(window.sahkarmi.browser.setVisible);
    await waitFor(() =>
      expect(visibility).toHaveBeenCalledWith(expect.objectContaining({ visible: true })),
    );
    visibility.mockClear();
    const rect = { x: 640, y: 73, width: 380, height: 600 };
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue({
      ...rect,
      top: rect.y,
      left: rect.x,
      right: rect.x + rect.width,
      bottom: rect.y + rect.height,
      toJSON: () => ({}),
    });

    window.dispatchEvent(new Event("resize"));

    await waitFor(() =>
      expect(visibility).toHaveBeenLastCalledWith(
        expect.objectContaining({ visible: true, bounds: rect, botId: expect.any(String) }),
      ),
    );
  });
});

describe("the composer and the queue", () => {
  it("hands typed text to the coworker and empties the box once accepted", async () => {
    mountApp();
    await pickStarterModel();
    const box = await typeAndSend("Run this Monday");
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.sendMessage)).toHaveBeenCalledWith({
        botId: "chief",
        text: "Run this Monday",
        attachmentDraftIds: [],
        steer: true,
        mode: "quick",
        start: "typed",
      }),
    );
    await waitFor(() => expect(box.textContent).toBe(""));
  });

  it("shows the queued message from the backend and leaves onboarding behind", async () => {
    vi.mocked(window.sahkarmi.agent.sendMessage).mockImplementationOnce(async (input) => {
      const deliveryId = "delivery-visible";
      pushChat(
        chat(input.botId, 1, [
          chatLine(deliveryId, "user", input.text, {
            createdAt: "2026-08-14T12:00:00.000Z",
            delivery: { id: deliveryId, status: "queued", position: 1 },
          }),
        ]),
      );
      return {
        messageId: "message-visible",
        deliveries: [
          { id: deliveryId, recipientBotId: input.botId, status: "queued", position: 1 },
        ],
      };
    });
    mountApp();
    await pickStarterModel();
    await typeAndSend("Show this message");

    await screen.findByText("Show this message", { selector: ".message-copy .md-paragraph" });
    await waitFor(() => {
      expect(screen.queryByText("Choose a model to get started.")).toBeNull();
      expect(screen.queryByRole("listbox", { name: FOCUS_QUESTION })).toBeNull();
    });
  });

  it("sends a reply that points at the quoted message, then drops the quote", async () => {
    mountApp();
    await chiefOpen();
    pushChat(
      chat("chief", 1, [chatLine("assistant-1", "assistant", "Should I prepare the report?")]),
    );
    await screen.findByText("Should I prepare the report?");
    await tap("Reply");
    const quote = () => screen.queryByText(/^Replying to (?!your)/);
    expect(quote()).not.toBeNull();

    await typeAndSend("Yes, today please");
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.sendMessage)).toHaveBeenCalledWith({
        botId: "chief",
        text: "Yes, today please",
        attachmentDraftIds: [],
        replyToMessageId: "assistant-1",
        steer: true,
        mode: "quick",
        start: "typed",
      }),
    );
    await waitFor(() => expect(quote()).toBeNull());
  });

  it("reacts to and copies a coworker's message from its hover actions", async () => {
    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    mountApp();
    await chiefOpen();
    pushChat(chat("chief", 1, [chatLine("assistant-actions", "assistant", "Ready to ship.")]));
    await screen.findByText("Ready to ship.");

    await tap("Add reaction");
    await fireEvent.click(screen.getByRole("menuitemradio", { name: "React with ❤️" }));
    expect(vi.mocked(window.sahkarmi.agent.setMessageReaction)).toHaveBeenCalledWith({
      botId: "chief",
      messageId: "assistant-actions",
      emoji: "❤️",
    });

    await tap("More message actions");
    await fireEvent.click(screen.getByRole("menuitem", { name: "Copy" }));
    await waitFor(() => expect(clipboardWrite).toHaveBeenCalledWith("Ready to ship."));
  });

  it("keeps the typed text and shows the error when queuing fails", async () => {
    vi.mocked(window.sahkarmi.agent.sendMessage).mockRejectedValueOnce(
      new Error("Mailbox unavailable"),
    );
    mountApp();
    await pickStarterModel();
    const box = await typeAndSend("Retry me");
    await screen.findByText("Mailbox unavailable");
    await waitFor(() => expect(box.textContent).toBe("Retry me"));
  });

  it("sends a message made of a picked file and no text", async () => {
    vi.mocked(window.sahkarmi.agent.chooseAttachments).mockResolvedValueOnce([
      draftFile("draft-1", "brief.pdf", "pdf"),
    ]);
    mountApp();
    await chiefOpen();
    await pickStarterModel();
    await tap("Attach file");
    await screen.findByText("brief.pdf");
    await tap("Send message");

    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.sendMessage)).toHaveBeenCalledWith({
        botId: "chief",
        text: "",
        attachmentDraftIds: ["draft-1"],
        steer: true,
        mode: "quick",
        start: "typed",
      }),
    );
  });

  it("adds a pasted image that the preload imported without a file path", async () => {
    mountApp();
    await chiefOpen();
    pasteEvent({ type: "started", requestId: "paste-1" });
    pasteEvent({
      type: "completed",
      requestId: "paste-1",
      attachments: [draftFile("pasted-1", "pasted.png", "image")],
    });
    await screen.findByText("pasted.png");
  });

  it("files a slow paste under the coworker that was open when it started", async () => {
    mountApp();
    await chiefOpen();
    pasteEvent({ type: "started", requestId: "paste-switch" });
    await fireEvent.click(rowFor(/Sales Outbound/));
    pasteEvent({
      type: "completed",
      requestId: "paste-switch",
      attachments: [draftFile("pasted-switch", "for-chief.png", "image")],
    });

    expect(screen.queryByText("for-chief.png")).toBeNull();
    await fireEvent.click(rowFor(/Chief/));
    await screen.findByText("for-chief.png");
  });

  it("resumes a paused queue and cancels a waiting message", async () => {
    mountApp();
    await chiefOpen();
    const waiting = pausedChief([queuedItem("delivery-1", "Later", 1)]);
    const pausedQueue = () => agentEvent({ type: "queue-changed", snapshot: waiting });

    pausedQueue();
    await tap("Resume");
    pausedQueue();
    await tap("Cancel queued message 1");

    expect(vi.mocked(window.sahkarmi.agent.cancelQueuedMessage)).toHaveBeenCalled();
    expect(vi.mocked(window.sahkarmi.agent.setQueuePaused)).toHaveBeenCalledWith({
      botId: "chief",
      paused: false,
    });
  });

  it("answers a question from the AI in its own card", async () => {
    mountApp();
    await chiefOpen();
    await pickStarterModel();
    const where = { botId: "chief", threadId: "thread-1", turnId: "turn-1" };
    const ask = { id: "account", header: "Account", question: "Which account?" };
    const plain = { isSecret: false, options: null };
    agentEvent({
      type: "prompt",
      requestId: "prompt-1",
      ...where,
      questions: [{ ...ask, ...plain }],
    });

    await fireEvent.input(await screen.findByRole("textbox", { name: "Account" }), {
      target: { value: "Acme" },
    });
    await tap("Send answer");
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.respondToPrompt)).toHaveBeenCalledWith({
        requestId: "prompt-1",
        answers: { account: ["Acme"] },
      }),
    );
  });
});

describe("how a chat is drawn", () => {
  it("streams a live answer into the same bubble and keeps one activity line", async () => {
    mountApp();
    await chiefOpen();
    const ask = (status: "queued" | "running") =>
      chatLine("delivery-live", "user", "Do the work", {
        delivery: {
          id: "delivery-live",
          status,
          position: status === "queued" ? 1 : null,
        },
      });
    const answer = (text: string) =>
      chatLine("assistant-live", "assistant", text, {
        createdAt: "2026-08-12T10:00:01.000Z",
        status: "streaming",
      });
    const running = { activeTurnId: "turn-live" };

    pushChat(chat("chief", 1, [ask("queued")]));
    const askEntry = (await screen.findByText("Do the work")).closest(".message-entry");
    expect(askEntry).not.toHaveClass("message-entry-animated");

    chiefTurnStarted("turn-live");
    const activity = await screen.findByRole("status", { name: /^Chief: / });
    // A real turn started: the line describes the work, never the bare "Working" status word.
    expect(activity).toHaveAccessibleName(/^Chief: (Request received…|Working on your request…)$/);
    expect(activity).not.toHaveAccessibleName("Chief: Working");

    pushChat(chat("chief", 2, [ask("running")], running));
    expect(screen.getByText("Do the work").closest(".message-entry")).toBe(askEntry);
    expect(screen.getByText("Do the work").closest(".user-bubble")).not.toHaveTextContent(
      "Working",
    );

    pushChat(chat("chief", 3, [ask("running"), answer("I am on it")], running));
    const live = await screen.findByText("I am on it");
    const bubble = live.closest(".bot-bubble");
    expect(live.closest(".message-entry")).toHaveClass("message-entry-animated");
    expect(bubble).toHaveClass("bot-bubble-streaming");
    expect(screen.queryByText("Typing…")).toBeNull();
    expect(screen.getByRole("status", { name: /^Chief: / })).toBe(activity);

    agentEvent({
      type: "conversation-delta",
      botId: "chief",
      threadId: "thread-chief",
      turnId: "turn-live",
      messageId: "assistant-live",
      delta: " now",
      createdAt: "2026-08-12T10:00:01.000Z",
      revision: 4,
    });
    expect((await screen.findByText("I am on it now")).closest(".bot-bubble")).toBe(bubble);
    expect(screen.getByText("Do the work").closest(".message-entry")).toBe(askEntry);
    expect(screen.getByRole("status", { name: /^Chief: / })).toBe(activity);

    // Two snapshots in one frame: only the newer one is drawn.
    pushChat(
      chat("chief", 5, [ask("running"), answer("I am on it now, first buffered delta")], running),
    );
    pushChat(
      chat("chief", 6, [ask("running"), answer("I am on it now, final buffered delta")], running),
    );
    const latest = await screen.findByText("I am on it now, final buffered delta");
    expect(latest.closest(".bot-bubble")).toBe(bubble);
    expect(screen.queryByText("I am on it now, first buffered delta")).toBeNull();

    chiefTurnFinished("turn-live");
    // The outcome shows briefly, then the same line hides.
    expect(await screen.findByRole("status", { name: "Chief: Done!" })).toBe(activity);
    await waitFor(() => expect(activity.getAttribute("aria-hidden")).toBe("true"), {
      timeout: 5_000,
    });
    expect(document.querySelector(".agent-activity-entry")).toBe(activity);
  }, 15_000);

  it("folds commentary into one closed thinking section that survives a refresh", async () => {
    mountApp();
    await chiefOpen();
    const turn = { turnId: "turn-open" };
    const at = (second: number) => `2026-08-12T10:00:0${second}.000Z`;
    const question = chatLine("user-open", "user", "Open example.in", {
      ...turn,
      createdAt: at(0),
    });
    const finalAnswer = chatLine("answer-open", "assistant", "Opened example.in.", {
      ...turn,
      createdAt: at(3),
      itemType: "final_answer",
    });
    const thought = (id: string, text: string, second: number) =>
      chatLine(id, "assistant", text, { ...turn, createdAt: at(second), itemType: "commentary" });
    const firstThought = "I’ll open example.in in the Sahkarmi browser.";

    pushChat(
      chat("chief", 1, [
        question,
        thought("commentary-open", firstThought, 1),
        thought("commentary-check", "Checking that the page loaded.", 2),
        finalAnswer,
      ]),
    );

    const summary = await screen.findByText("Thinking");
    const section = summary.closest("details");
    expect(screen.getAllByText("Thinking")).toHaveLength(1);
    expect(screen.getByText(firstThought)).not.toBeVisible();
    expect(screen.getByText("Checking that the page loaded.")).not.toBeVisible();
    expect(screen.getByText("Opened example.in.")).toBeVisible();

    await fireEvent.click(summary);
    expect(section?.hasAttribute("open")).toBe(true);
    expect(screen.getByText(firstThought)).toBeVisible();

    // The backend drops the commentary from the refreshed chat; the section stays as it was.
    pushChat(chat("chief", 2, [question, finalAnswer]));
    await waitFor(() => expect(screen.getByText("Thinking").closest("details")).toBe(section));
    expect(screen.getByText(firstThought)).toBeVisible();
  });

  it("shows a message Chief sent to another coworker as a 'Messaged' marker", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockImplementation(async (botId) =>
      chat(
        botId,
        1,
        botId !== "chief"
          ? []
          : [
              chatLine("outbox-message-1", "system", "Prepare report", {
                source: "system",
                createdAt: new Date().toISOString(),
                exchange: handoff("outgoing", "message-1", ["chief", "sales-outbound"], null, {
                  id: "delivery-1",
                  status: "queued",
                  position: 1,
                }),
              }),
            ],
        { threadId: "thread-1" },
      ),
    );
    mountApp();
    await chiefOpen();
    await screen.findByText("Messaged");
    expect(screen.queryByRole("button", { name: EXCHANGE_WITH_SALES })).not.toBeNull();
  });

  it("shows a reply from another coworker as a marker, not as its raw text", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockImplementation(async (botId) =>
      chat(
        botId,
        1,
        botId !== "chief"
          ? []
          : [
              chatLine("delivery-reply-1", "agent", "RAW_COLLABORATOR_RESULT", {
                source: "agent",
                senderBotId: "sales-outbound",
                exchange: handoff("incoming", "reply-1", ["sales-outbound", "chief"], "request-1", {
                  id: "delivery-reply-1",
                  status: "completed",
                  position: null,
                }),
              }),
              chatLine(
                "assistant-summary-1",
                "assistant",
                "Sales Outbound reports that the pipeline is ready.",
                { createdAt: "2026-08-12T10:00:01.000Z" },
              ),
            ],
      ),
    );
    mountApp();

    await screen.findByRole("button", { name: EXCHANGE_WITH_SALES });
    expect(screen.queryByText("RAW_COLLABORATOR_RESULT")).toBeNull();
    expect(
      screen.getByText("Sales Outbound reports that the pipeline is ready."),
    ).toBeInTheDocument();
  });

  it("ignores a slow history read that is older than what was already streamed", async () => {
    let finishRead: ((snapshot: ConversationSnapshot) => void) | undefined;
    vi.mocked(window.sahkarmi.agent.readConversation).mockImplementation((botId) => {
      expect(botId).toBe("chief");
      return new Promise<ConversationSnapshot>((resolve) => {
        finishRead = resolve;
      });
    });
    mountApp();
    await chiefOpen();

    pushChat(
      chat(
        "chief",
        2,
        [
          chatLine("live-message", "assistant", "Newest streamed answer", {
            createdAt: "2026-08-12T10:00:01.000Z",
            status: "streaming",
          }),
        ],
        { activeTurnId: "turn-live" },
      ),
    );
    await screen.findByText("Newest streamed answer");

    finishRead?.(
      chat("chief", 1, [
        chatLine("old-message", "assistant", "Stale history answer", {
          createdAt: "2026-08-12T09:59:59.000Z",
        }),
      ]),
    );
    await waitFor(() => {
      expect(screen.queryByText("Newest streamed answer")).not.toBeNull();
      expect(screen.queryByText("Stale history answer")).toBeNull();
    });
  });

  it("saves a renamed coworker on blur and offers file actions on a sent attachment", async () => {
    mountApp();
    await tap("Coworker settings", "wait");
    await screen.findByRole("button", { name: STARTER_MODEL });
    const nameField = screen.getByRole("textbox", { name: "Name" });
    await fireEvent.input(nameField, { target: { value: "Coordinator" } });
    await fireEvent.blur(nameField);
    await waitFor(() =>
      expect(vi.mocked(window.sahkarmi.agent.updateBot)).toHaveBeenCalledWith({
        botId: "chief",
        name: "Coordinator",
      }),
    );
    await tap("Close");

    pushChat(
      chat(
        "chief",
        1,
        [
          chatLine("file-message", "user", "", {
            createdAt: new Date().toISOString(),
            attachments: [draftFile("file-1", "brief.pdf", "pdf")],
          }),
        ],
        { threadId: null },
      ),
    );
    await screen.findByRole("button", { name: "Preview brief.pdf" });
    const card = screen
      .getByRole("button", { name: "Preview brief.pdf" })
      .closest(".message-attachment") as HTMLElement;
    await fireEvent.click(within(card).getByRole("button", { name: "More actions" }));
    // This test's app runs on a Mac, so the reveal row names Finder.
    await fireEvent.click(screen.getByRole("menuitem", { name: "Show in Finder" }));
    expect(vi.mocked(window.sahkarmi.agent.openAttachment)).toHaveBeenCalledWith({
      attachmentId: "file-1",
      action: "reveal",
    });
  });
});

describe("app wiring around the chat", () => {
  const press = (key: string, extra: Partial<KeyboardEventInit> = {}) =>
    fireEvent.keyDown(document.body, { key, ctrlKey: true, ...extra });

  it("jumps to a coworker with Ctrl+number and starts a new one with Ctrl+N", async () => {
    mountApp();
    await chiefOpen();
    await press("2");
    await screen.findByRole("heading", { name: "Sales Outbound" });

    await press("n");
    await screen.findByRole("dialog", { name: "New coworker" });
    await press("Escape");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New coworker" })).toBeNull());
    expect(vi.mocked(window.sahkarmi.agent.createBot)).not.toHaveBeenCalled();
  });

  it("toggles search with Ctrl+K, closes it with Escape and opens Settings with Ctrl+comma", async () => {
    mountApp();
    await chiefOpen();
    const search = () => screen.queryByRole("dialog", { name: "Search and actions" });
    await press("k");
    await waitFor(() => expect(search()).not.toBeNull());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(search()).toBeNull());

    await press(",");
    await screen.findByRole("tab", { name: "AI & models" });
  });

  it("counts a reply that lands in a chat that is not open and clears it on opening", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "turn-completed",
      botId: "sales-outbound",
      threadId: "thread-sales",
      turnId: "turn-s",
      status: "completed",
    });
    const badge = () =>
      rowFor(/Sales Outbound/).querySelector(".team-row-unread, .team-row-unread-badge");
    await waitFor(() => expect(badge()?.textContent).toBe("1"));

    await fireEvent.click(rowFor(/Sales Outbound/));
    await waitFor(() => expect(badge()).toBeNull());
  });

  it("labels queued, cancelled, failed and stopped messages", async () => {
    mountApp();
    await chiefOpen();
    const sent = (id: string, text: string, extra: Partial<ConversationMessage>) =>
      chatLine(id, "user", text, extra);
    pushChat(
      chat("chief", 1, [
        sent("m1", "First ask", { delivery: { id: "m1", status: "queued", position: 2 } }),
        sent("m2", "Second ask", { delivery: { id: "m2", status: "cancelled", position: null } }),
        sent("m3", "Third ask", { status: "failed" }),
        sent("m4", "Fourth ask", { status: "interrupted" }),
      ]),
    );
    await screen.findByText("First ask");
    for (const label of ["Queued #2", "Cancelled", "Failed", "Stopped"]) {
      expect(screen.getAllByText(label, { exact: false }).length).toBeGreaterThan(0);
    }
  });

  it("cleans list previews: drops 'inbox at zero' and names a saved team plan", async () => {
    vi.mocked(window.sahkarmi.agent.listBots).mockResolvedValue([
      { ...TEAM[0], preview: "Inbox at zero: Invoices  sent" },
      { ...TEAM[1], preview: '{"tasks": [{"id": 1}]}' },
    ]);
    mountApp();
    await chiefOpen();
    const chiefRow = rowFor(/Chief/);
    expect(chiefRow.textContent).toContain("Invoices sent");
    expect(chiefRow.textContent).not.toMatch(/inbox at zero/i);
    expect(rowFor(/Sales Outbound/).textContent).toContain("Planned the team's steps");
  });

  it("stops the running turn of the open coworker", async () => {
    mountApp();
    await chiefOpen();
    chiefTurnStarted("turn-9");
    await tap(/^Stop .+ task$/, "wait");
    expect(vi.mocked(window.sahkarmi.agent.interrupt)).toHaveBeenCalledWith({
      botId: "chief",
      turnId: "turn-9",
    });
  });

  it("brings a deleted coworker back with Undo before anything is deleted", async () => {
    mountApp();
    await chiefOpen();
    await fireEvent.contextMenu(rowFor(/Sales Outbound/), { clientX: 10, clientY: 10 });
    await fireEvent.click(screen.getByRole("menuitem", { name: "Delete coworker" }));
    await tap("Delete");
    expect(await screen.findByText("Deleted Sales Outbound")).toBeInTheDocument();

    await tap("Undo");
    await screen.findByRole("heading", { name: "Sales Outbound" });
    expect(screen.queryByText("Deleted Sales Outbound")).toBeNull();
    expect(vi.mocked(window.sahkarmi.agent.deleteBot)).not.toHaveBeenCalled();
  });

  it("keeps a failed chat read as a note that shows once the chat arrives", async () => {
    vi.mocked(window.sahkarmi.agent.readConversation).mockRejectedValueOnce(new Error("disk gone"));
    mountApp();
    await chiefOpen();
    pushChat(chat("chief", 1, [chatLine("hello", "assistant", "Hello again")]));
    await screen.findByText("Hello again");
    await screen.findByText("disk gone");
  });

  it("work done with steps leaves a receipt and no red mark; a failure clears when seen (A19)", async () => {
    mountApp();
    await chiefOpen();
    chiefTurnStarted("turn-steps");
    const step = {
      ...chatLine("step-1", "assistant", ""),
      ...{ kind: "tool", turnId: "turn-steps" },
      tool: { name: "ls", kind: "command", status: "completed", input: "ls", output: "ok" },
    } as ConversationMessage;
    pushChat(chat("chief", 1, [step], { activeTurnId: "turn-steps" }));
    // The chat reaches the window in the next frame.
    await new Promise((resolve) => setTimeout(resolve, 150));
    chiefTurnFinished("turn-steps");
    pushChat(
      chat("chief", 2, [step, chatLine("end", "assistant", "All done", { turnId: "turn-steps" })]),
    );
    await screen.findByText("All done");
    await screen.findByText(/Worked for|1 step/);
    const label = (name: RegExp) => rowFor(name).getAttribute("aria-label") ?? "";
    expect(label(/Chief/)).not.toMatch(/Couldn't finish|Needs attention/);

    agentEvent({ type: "error", botId: "sales-outbound", code: "x", message: "It broke" });
    await waitFor(() => expect(rowFor(/Sales Outbound/).textContent).toMatch(/Couldn't finish/));
    await fireEvent.click(rowFor(/Sales Outbound/));
    await waitFor(() =>
      expect(rowFor(/Sales Outbound/).textContent).not.toMatch(/Couldn't finish/),
    );
  });

  it("says first where a job usually stops, and what fixed a failure last time (C0)", async () => {
    const page = "https://portal.example/login";
    const { stoppedAt } = await import("./moment-memory");
    for (const day of ["2026-01-01", "2026-01-02"]) stoppedAt("chief", "Get the report", page, day);
    mountApp();
    await chiefOpen();
    await typeAndSend("Get the report");
    await screen.findByText(/usually stops at portal\.example/);
    await tap("Open portal.example");
    expect(vi.mocked(window.sahkarmi.browser.open)).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://portal.example/", ownerBotId: "chief" }),
    );
    const failed = { type: "error", botId: "chief", code: "x", message: "slow" } as const;
    agentEvent({ ...failed, reason: "ai-silent" });
    await typeAndSend("Once more please");
    await waitFor(() => expect(window.sahkarmi.agent.sendMessage).toHaveBeenCalledTimes(2));
    chiefTurnStarted("turn-fix");
    chiefTurnFinished("turn-fix");
    agentEvent({ ...failed, reason: "ai-silent" });
    await screen.findByText(/This worked last time: sending it again/);
  });

  it("does not call a message that goes out again by itself a fault (A20)", async () => {
    mountApp();
    await chiefOpen();
    const message =
      "The AI service had a brief problem, so this message is being sent again in 8 s.";
    agentEvent({ type: "error", botId: "chief", code: "transient_retry", message });
    await screen.findByText(message);
    expect(screen.queryByText("Something went wrong")).toBeNull();
  });

  it("says calmly that a task runs far past its usual time, with the step it is at (C0c)", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      ...{ type: "notice", botId: "chief", code: "past_usual", message: "raw" },
      slow: { minutes: 25, usual: 8, step: "Checking the totals" },
    });
    await screen.findByText(/25 min so far, usually about 8.*Now: Checking the totals/);
  });

  it("says which rule stopped what, and allows it once by one press (A19)", async () => {
    const answerStop = vi.fn(async () => undefined);
    mountApp();
    Object.assign(window.sahkarmi, { rules: { ...window.sahkarmi.rules, answerStop } });
    await chiefOpen();
    agentEvent({
      ...{ type: "notice", botId: "chief", code: "rule_stopped", message: "stopped" },
      ruleStop: { id: "r1", name: "Never delete", action: "delete" },
    });
    await screen.findByText(/Never delete.*deleting a file/);
    expect(screen.getByRole("button", { name: "Turn this rule off" })).toBeInTheDocument();
    await tap("Allow once");
    await screen.findByText("Allowed once.");
    expect(answerStop).toHaveBeenCalledExactlyOnceWith("r1", "chief", "once");
    expect(screen.queryByRole("button", { name: "Allow once" })).toBeNull();
  });

  it("a new business rule can be taken or refused in the chat", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      ...{ type: "learned", botId: "chief", source: "rule", id: "m1", workspaceId: "w1" },
      text: "10% off for old customers",
    } as AgentEvent);
    const line = await screen.findByText(/10% off for old customers/);
    const buttons = line.closest("article")?.querySelectorAll(".message-status button");
    expect(buttons?.length).toBe(2);
  });

  it("pops a toast when a backup AI answers in a closed chat, and opens that chat from it", async () => {
    mountApp();
    await chiefOpen();
    agentEvent({
      type: "notice",
      botId: "sales-outbound",
      code: "ai_switched",
      message: "Claude answered because Codex hit its limit.",
    });
    const toast = await screen.findByText("Claude answered because Codex hit its limit.", {
      selector: ".backup-toast span",
    });
    expect(toast).toBeInTheDocument();
    await tap("Open chat");
    await screen.findByRole("heading", { name: "Sales Outbound" });
    expect(document.querySelector(".backup-toast")).toBeNull();
  });
});

describe("the first screen", () => {
  it("opens on Home at once, without drawing the chat first, when the simple Home is on", async () => {
    window.localStorage.setItem("sahkarmi:simple-home", "1");
    applyStoredPreferences();
    vi.mocked(window.sahkarmi.features.list).mockResolvedValue([
      feature("simple-home", true),
      feature("auto-team", true),
    ]);
    conversationMounts.count = 0;
    mountApp();
    expect(await screen.findByRole("heading", { name: HOME_TITLE })).toBeInTheDocument();
    // Give the feature list and any lazy chunk time to land: still no chat.
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(conversationMounts.count).toBe(0);
    expect(screen.queryByRole("heading", { name: "Chief" })).toBeNull();
  });

  it("guesses Home on a first run and moves to the chat once the main process says the simple Home is off", async () => {
    window.localStorage.removeItem("sahkarmi:simple-home");
    applyStoredPreferences();
    mountApp();
    await chiefOpen();
    // The answer is remembered, so the next start opens on the chat directly.
    expect(window.localStorage.getItem("sahkarmi:simple-home")).toBe("0");
  });

  it("stays on the chat the owner had open when the window page loads again after a crash", async () => {
    window.localStorage.setItem("sahkarmi:simple-home", "1");
    applyStoredPreferences();
    vi.mocked(window.sahkarmi.features.list).mockResolvedValue([
      feature("simple-home", true),
      feature("auto-team", true),
    ]);
    window.sessionStorage.setItem("sahkarmi.open-screen", JSON.stringify({ view: "coworker" }));
    mountApp();
    await chiefOpen();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(screen.queryByRole("heading", { name: HOME_TITLE })).toBeNull();
  });
});

describe("one-message chat updates on screen", () => {
  it("changes the one line a message-upsert names without converting the whole chat", async () => {
    mountApp();
    await chiefOpen();
    const createdAt = "2026-08-12T10:00:00.000Z";
    const stored = (id: string, text: string, status: ConversationMessage["status"]) =>
      ({ id, author: "assistant", text, createdAt, status }) as ConversationMessage;
    pushChat(
      chat("chief", 1, [
        { id: "ask", author: "user", text: "Do the work", createdAt, status: "completed" },
        stored("tool-1", "", "completed"),
        stored("reply", "Working on it", "streaming"),
      ]),
    );
    await screen.findByText("Working on it");
    conversions.sizes.length = 0;

    agentEvent({
      type: "message-upsert",
      botId: "chief",
      threadId: "thread-chief",
      activeTurnId: null,
      revision: 2,
      message: stored("reply", "All done: three invoices sent.", "completed"),
      afterId: "tool-1",
    });
    expect(await screen.findByText("All done: three invoices sent.")).toBeInTheDocument();
    expect(screen.queryByText("Working on it")).toBeNull();
    // The whole chat has three stored messages; only the changed one was converted.
    expect(conversions.sizes).toEqual([1]);
  });
});

describe("Simple rail hubs", () => {
  async function simpleApp() {
    window.localStorage.setItem("sahkarmi:simple-home", "1");
    applyStoredPreferences();
    vi.mocked(window.sahkarmi.features.list).mockResolvedValue([
      feature("simple-home", true),
      feature("auto-team", true),
    ]);
    mountApp();
    await screen.findByRole("heading", { name: HOME_TITLE });
  }
  const rail = () => screen.getByRole("navigation", { name: "Sahkarmi" });
  const press = (key: string) => fireEvent.keyDown(document.body, { key, ctrlKey: true });

  it("opens each hub with a tab bar, and every tab shows its own screen", async () => {
    // The full menu has every hub in the rail (the simple menu reaches the rest from All features).
    setMenuStyle("full");
    onTestFinished(() => setMenuStyle("simple"));
    await simpleApp();
    for (const hub of HUBS) {
      const tabs = hubTabs(hub.id);
      await fireEvent.click(within(rail()).getByRole("button", { name: tEnglish(hub.label) }));
      if (tabs.length < 2) continue;
      for (const tab of tabs) {
        const bar = await screen.findByRole("navigation", {
          name: `Places in ${tEnglish(hub.label)}`,
        });
        await fireEvent.click(within(bar).getByRole("button", { name: tEnglish(tab.label) }));
        await waitFor(() =>
          expect(
            within(
              screen.getByRole("navigation", { name: `Places in ${tEnglish(hub.label)}` }),
            ).getByRole("button", { name: tEnglish(tab.label) }),
          ).toHaveAttribute("aria-current", "page"),
        );
        // The screen itself rendered (not the loading shell) and the hub stays lit.
        await waitFor(() => expect(document.querySelector(".center-view[aria-busy]")).toBeNull());
        expect(within(rail()).getByRole("button", { name: tEnglish(hub.label) })).toHaveAttribute(
          "aria-current",
          "page",
        );
      }
    }
  });

  it("lands an old screen id on its hub tab, and reopens a hub on its last tab", async () => {
    await simpleApp();
    await press("k");
    await fireEvent.input(await screen.findByRole("searchbox", { name: "Search and actions" }), {
      target: { value: "workflows" },
    });
    await fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search and actions" }), {
      key: "Enter",
    });
    const work = within(rail()).getByRole("button", { name: "Work" });
    await waitFor(() => expect(work).toHaveAttribute("aria-current", "page"));
    expect(
      within(screen.getByRole("navigation", { name: "Places in Work" })).getByRole("button", {
        name: "Workflows",
      }),
    ).toHaveAttribute("aria-current", "page");
    await fireEvent.click(within(rail()).getByRole("button", { name: "Home" }));
    await fireEvent.click(work);
    expect(
      within(await screen.findByRole("navigation", { name: "Places in Work" })).getByRole(
        "button",
        { name: "Workflows" },
      ),
    ).toHaveAttribute("aria-current", "page");
  });

  it("keeps the tour's places, without a More list", async () => {
    await simpleApp();
    // The open column shows every place; All features is in the team's ⋯ menu (A14 row 2).
    expect(document.querySelector('[data-tour="orchestrator"]')).not.toBeNull();
    expect(within(rail()).queryByRole("button", { name: "All features" })).toBeNull();
    for (const name of [
      "Home",
      "Coworkers",
      "Work",
      "Approvals",
      "Automate",
      "Insights",
      "Connections",
      "Library",
    ]) {
      expect(within(rail()).getByRole("button", { name })).toBeInTheDocument();
    }
    setMenuStyle("full");
    onTestFinished(() => setMenuStyle("simple"));
    await waitFor(() => expect(document.querySelector('[data-tour="approvals"]')).not.toBeNull());
    // No More list: every place it repeated is a hub tab (owner, 10 Dec).
    expect(within(rail()).queryByRole("button", { name: "More" })).toBeNull();
  });
});

describe('"/" in the message box', () => {
  const palette = () => screen.queryByRole("dialog", { name: "Search and actions" });

  it("opens only the chat commands, and Escape closes them back into the box", async () => {
    mountApp();
    await chiefOpen();
    const box = await screen.findByRole("textbox", { name: "Message Chief" });
    box.focus();
    await fireEvent.keyDown(box, { key: "/" });
    await waitFor(() => expect(palette()).not.toBeNull());
    const dialog = palette();
    if (!dialog) return;
    const options = within(dialog)
      .getAllByRole("option")
      .map((option) => option.getAttribute("aria-label"));
    expect(options).toEqual(
      expect.arrayContaining([
        "Attach file",
        "Run on schedule",
        "Export this chat",
        "Show browser",
      ]),
    );
    // Chat commands only: no coworkers, no places.
    expect(within(dialog).queryByText("Coworkers")).toBeNull();
    expect(options).not.toContain("Board");
    await fireEvent.keyDown(within(dialog).getByRole("searchbox"), { key: "Escape" });
    await waitFor(() => expect(palette()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(box));
  });

  it("is a plain slash after other words, and never fires during an IME composition", async () => {
    mountApp();
    await chiefOpen();
    const box = await screen.findByRole("textbox", { name: "Message Chief" });
    box.textContent = "see";
    await fireEvent.input(box);
    await fireEvent.keyDown(box, { key: "/" });
    expect(palette()).toBeNull();
    box.textContent = "";
    await fireEvent.input(box);
    await fireEvent.keyDown(box, { key: "/", isComposing: true });
    expect(palette()).toBeNull();
  });

  it("runs a chat command: Run on schedule turns the schedule switch on", async () => {
    mountApp();
    await chiefOpen();
    const box = await screen.findByRole("textbox", { name: "Message Chief" });
    await fireEvent.keyDown(box, { key: "/" });
    await waitFor(() => expect(palette()).not.toBeNull());
    const dialog = palette();
    if (!dialog) throw new Error("palette did not open");
    await fireEvent.click(within(dialog).getByRole("option", { name: "Run on schedule" }));
    expect(await screen.findByRole("switch", { name: "Run on schedule" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

describe("changes show at once (P1-9)", () => {
  /** A save the test settles by hand. */
  function pendingSave<T>() {
    let settle: { resolve: (value: T) => void; reject: (error: Error) => void } = {
      resolve: () => undefined,
      reject: () => undefined,
    };
    const promise = new Promise<T>((resolve, reject) => {
      settle = { resolve, reject };
    });
    return { promise, ...settle };
  }

  it("flips a feature switch before the save finishes, and back when it fails", async () => {
    const save = pendingSave<FeatureState[]>();
    vi.mocked(window.sahkarmi.features.setEnabled).mockReturnValueOnce(save.promise);
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await fireEvent.click(await screen.findByRole("tab", { name: "Features" }));
    const toggle = await screen.findByRole("switch", { name: "auto-team" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await fireEvent.click(toggle);
    // No waiting on the main process: the switch is already on.
    expect(screen.getByRole("switch", { name: "auto-team" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    save.reject(new Error("could not write"));
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "auto-team" })).toHaveAttribute(
        "aria-checked",
        "false",
      ),
    );
    expect(
      await screen.findByText("That change could not be saved, so it was put back."),
    ).toBeInTheDocument();
  });

  it("turns a schedule off at once from the chat's Schedule tab, and back on if saving fails", async () => {
    const task = {
      id: "s-1",
      botId: "chief",
      text: "Send the daily sales summary",
      cadence: { kind: "daily" as const, time: "09:00" },
      enabled: true,
      createdAt: "2026-12-01T09:00:00.000Z",
      lastRunAt: null,
      nextRunAt: "2026-12-11T03:30:00.000Z",
    };
    vi.mocked(window.sahkarmi.schedules.list).mockResolvedValue([task]);
    const save = pendingSave<unknown>();
    vi.mocked(window.sahkarmi.schedules.setEnabled).mockReturnValueOnce(save.promise as never);
    mountApp();
    await chiefOpen();
    await fireEvent.click(screen.getByRole("button", { name: "Coworker settings" }));
    await fireEvent.click(
      within(screen.getByRole("tablist", { name: "Coworker panel" })).getByRole("tab", {
        name: "Schedule",
      }),
    );
    const panel = screen.getByRole("complementary", { name: "Coworker panel" });
    await fireEvent.click(await within(panel).findByRole("button", { name: "Disable" }));
    expect(within(panel).getByRole("button", { name: "Enable" })).toBeInTheDocument();
    save.reject(new Error("offline"));
    expect(await within(panel).findByRole("button", { name: "Disable" })).toBeInTheDocument();
  });
});

describe("reads ahead on intent (P1-10)", () => {
  it("reads a hovered coworker's chat once, and opening it uses that read", async () => {
    mountApp();
    await chiefOpen();
    const read = vi.mocked(window.sahkarmi.agent.readConversation);
    const row = rowFor(/^Sales Outbound,/);
    read.mockClear();
    await fireEvent.pointerEnter(row);
    await waitFor(() => expect(read).toHaveBeenCalledWith("sales-outbound", expect.anything()), {
      timeout: 1_000,
    });
    await fireEvent.click(row);
    await screen.findByRole("heading", { name: "Sales Outbound" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(read.mock.calls.filter(([botId]) => botId === "sales-outbound")).toHaveLength(1);
  });

  it("does not read ahead for a pointer that only passes over a row", async () => {
    mountApp();
    await chiefOpen();
    const read = vi.mocked(window.sahkarmi.agent.readConversation);
    const row = rowFor(/^Sales Outbound,/);
    read.mockClear();
    await fireEvent.pointerEnter(row);
    await fireEvent.pointerLeave(row);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(read).not.toHaveBeenCalled();
  });
});
