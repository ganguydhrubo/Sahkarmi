// Sample business shown in the website preview. All firms and numbers are made up.
// The coworkers are the app's own starter team, with the names the app gives them per language.
import type { ApprovalRequest, BotSummary, ConversationMessage } from "../../../shared/ipc";
import { STARTER_NAMES } from "../starter-names";

const WORKSPACE = "my-business";
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

// Same order as the starter team: lead, accounts, sales, support, research, content, code, ops, security.
const INDIAN = ["Mitra", "Asha", "Vikram", "Meera", "Arjun", "Kavya", "Dev", "Tara", "Kabir"];
const language = new URLSearchParams(window.location.search).get("lang") ?? "en";
const NAMES = STARTER_NAMES[language as keyof typeof STARTER_NAMES] ?? INDIAN;
const [LEAD, ACCOUNTS, SALES, SUPPORT, RESEARCH, CONTENT, CODE, OPS, SECURITY] = NAMES;

function bot(
  id: string,
  name: string,
  role: string,
  description: string,
  avatarShape: BotSummary["avatarShape"],
  avatarColor: BotSummary["avatarColor"],
  avatarModel: BotSummary["avatarModel"],
  preview: string,
  minutes: number | null,
): BotSummary {
  return {
    id,
    workspaceId: WORKSPACE,
    name,
    role,
    description,
    notifications: true,
    model: "opencode-free",
    reasoningEffort: "medium",
    avatarShape,
    avatarColor,
    avatarModel,
    threadId: minutes === null ? null : `thread-${id}`,
    workspacePath: `C:\\Sahkarmi\\Coworkers\\${id}`,
    preview,
    updatedAt: minutes === null ? null : minutesAgo(minutes),
  };
}

const BOTS: BotSummary[] = [
  bot(
    "mitra-lead",
    LEAD,
    "Orchestrator",
    "Splits big jobs across the team and reports back in plain words.",
    "blob",
    "orange",
    "startup",
    "Three things need you today.",
    4,
  ),
  bot(
    "asha-accounts",
    ACCOUNTS,
    "Accounts",
    "Invoices, payables, reconciliation and sales tax paperwork.",
    "hex",
    "orange",
    null,
    "October working is ready. 3 bills do not match.",
    22,
  ),
  bot(
    "vikram-sales",
    SALES,
    "Sales",
    "Leads, follow-ups, quotes and price lists.",
    "wedge",
    "blue",
    "outreach",
    "7 quotations are waiting for a reply.",
    41,
  ),
  bot(
    "meera-support",
    SUPPORT,
    "Support",
    "Drafts replies to customer questions and complaints.",
    "pebble",
    "green",
    "whatsapp",
    "12 customer replies are drafted.",
    58,
  ),
  bot(
    "arjun-research",
    RESEARCH,
    "Research",
    "Suppliers, competitors, prices and rules, with sources.",
    "squircle",
    "violet",
    null,
    "Two suppliers changed their price list.",
    65,
  ),
  bot(
    "kavya-content",
    CONTENT,
    "Content",
    "Posts, product descriptions and catalogues.",
    "cloud",
    "yellow",
    "publisher",
    "Festival offer post is drafted.",
    90,
  ),
  bot(
    "dev-code",
    CODE,
    "Code",
    "Scripts, spreadsheets, small tools and fixes.",
    "tablet",
    "green",
    null,
    "No messages yet",
    null,
  ),
  bot(
    "tara-ops",
    OPS,
    "Ops",
    "Checklists, scheduling and day-to-day coordination.",
    "teardrop",
    "cyan",
    null,
    "No messages yet",
    null,
  ),
  bot(
    "kabir-security",
    SECURITY,
    "Security",
    "Reviews risky requests and keeps an eye on permissions.",
    "squircle",
    "blue",
    null,
    "No messages yet",
    null,
  ),
];

/** A finished work step, shaped as the app receives it. */
function step(
  id: string,
  kind: "file" | "command",
  name: string,
  input: string,
  minutes: number,
): ConversationMessage {
  return {
    ...message(id, "assistant", "", minutes),
    itemType: kind === "file" ? "fileRead" : "commandExecution",
    tool: { name, kind, status: "completed", input, output: null },
  };
}

function message(
  id: string,
  author: ConversationMessage["author"],
  text: string,
  minutes: number,
): ConversationMessage {
  return {
    id,
    author,
    source: author === "user" ? "user" : "assistant",
    text,
    createdAt: minutesAgo(minutes),
    status: "completed",
  };
}

const CONVERSATIONS: Record<string, ConversationMessage[]> = {
  "mitra-lead": [
    message("a1", "user", "Good morning. What needs me today?", 6),
    message(
      "a2",
      "assistant",
      "Three things need you today:\n\n" +
        `1. **Approve** ${ACCOUNTS}'s tax working for October. 3 purchase bills do not match the supplier statement.\n` +
        `2. **Read** ${RESEARCH}'s supplier note. Two price lists changed.\n` +
        `3. **Pick** the day for the festival offer post. ${CONTENT} has the draft ready.\n\n` +
        `${SALES} is following up on 7 quotations. Nothing is sent without your OK.`,
      4,
    ),
  ],
  "asha-accounts": [
    message(
      "g1",
      "user",
      "Match October purchase bills with the supplier statement and tell me what is off.",
      30,
    ),
    step("g1a", "file", "Read", "Purchases/October", 29),
    step("g1b", "file", "Read", "Supplier statement October.pdf", 28),
    step("g1c", "command", "Ran", "match bills by number and amount", 26),
    step("g1d", "file", "Wrote", "Tax-October-working.xlsx", 23),
    message(
      "g2",
      "assistant",
      "Done. I read 46 bills from the **Purchases/October** folder and the supplier statement.\n\n" +
        "| Result | Bills |\n|---|---|\n| Matched | 43 |\n| Amount differs | 2 |\n| Not in the statement | 1 |\n\n" +
        "The working is saved as `Tax-October-working.xlsx`. Please check the 3 bills before filing; " +
        "I have not filed anything.",
      22,
    ),
  ],
  "vikram-sales": [
    message("s1", "user", "Which quotations are still open?", 50),
    message(
      "s2",
      "assistant",
      "7 quotations are waiting for a reply, the oldest is 9 days old. " +
        "I drafted a short follow-up for each one. They are waiting in **Approvals**; I send only after you allow it.",
      41,
    ),
  ],
  "meera-support": [
    message("u1", "user", "Draft replies for today's customer questions.", 70),
    message(
      "u2",
      "assistant",
      "12 replies are drafted from your price list and terms. Two customers asked for a refund; I marked those for you to read first.",
      58,
    ),
  ],
  "arjun-research": [
    message("r1", "user", "Check our top five suppliers for new price lists.", 80),
    message(
      "r2",
      "assistant",
      "Two of the five changed their price list this week. I saved both PDFs and a one-page comparison in the shared files, with the web links I used.",
      65,
    ),
  ],
  "kavya-content": [
    message("t1", "user", "Draft a festival offer post for our shop page.", 100),
    message(
      "t2",
      "assistant",
      "Draft is ready with two picture options. I will publish only after you approve it.",
      90,
    ),
  ],
};

const APPROVALS: ApprovalRequest[] = [
  {
    id: "approval-1",
    botId: "vikram-sales",
    title: "Send 7 follow-up emails",
    details: "Short follow-up on open quotations, one email to each customer.",
    category: "message" as ApprovalRequest["category"],
    amount: null,
    status: "pending" as ApprovalRequest["status"],
    createdAt: minutesAgo(40),
    decidedAt: null,
    note: null,
    kind: "action",
    workspaceId: WORKSPACE,
  },
  {
    id: "approval-2",
    botId: "kavya-content",
    title: "Publish the festival offer post",
    details: "Post the approved draft on the shop page.",
    category: "publication" as ApprovalRequest["category"],
    amount: null,
    status: "pending" as ApprovalRequest["status"],
    createdAt: minutesAgo(88),
    decidedAt: null,
    note: null,
    kind: "action",
    workspaceId: WORKSPACE,
  },
];

const POLICY = {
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

const USAGE = {
  generatedAt: new Date().toISOString(),
  providers: [],
  days: [],
  bots: [],
  alerts: [],
  ledgerSince: new Date().toISOString().slice(0, 10),
};

const UPDATE = {
  phase: "up-to-date",
  currentVersion: "0.37.0",
  availableVersion: null,
  progress: null,
  checkedAt: new Date().toISOString(),
  message: null,
};

const RUNTIME = {
  phase: "idle",
  currentVersion: null,
  availableVersion: null,
  progress: null,
  checkedAt: null,
  message: null,
  tools: [],
};

const STATUS = {
  phase: "ready",
  cliVersion: null,
  auth: null,
  providers: [
    { id: "opencode", state: "available", version: "1.0.0", message: null },
    { id: "codex", state: "not-installed", version: null, message: null },
    { id: "claude", state: "not-installed", version: null, message: null },
    { id: "antigravity", state: "not-installed", version: null, message: null },
  ],
  capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
  message: null,
  fullAccess: false,
};

const MODELS = [
  {
    id: "opencode-free",
    name: "Free AI",
    description: "Built in. No account and no payment needed.",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["low", "medium", "high"],
  },
];

const always =
  <T>(value: T) =>
  async () =>
    structuredClone(value);

export const SEED = {
  bots: BOTS,
  conversations: CONVERSATIONS,
  approvals: APPROVALS,
  api: {
    getAppInfo: always({ name: "Sahkarmi", version: "0.37.0", platform: "win32" }),
    getSetupState: always({ completed: true, preferredProvider: "opencode" }),
    saveSetup: async (input: { preferredProvider?: string }) => ({
      completed: true,
      preferredProvider: input?.preferredProvider ?? "opencode",
    }),
    getMacPermissions: always({ screenRecording: "granted", accessibility: "granted" }),
    requestMacPermission: always({ screenRecording: "granted", accessibility: "granted" }),
    setTheme: always(undefined),
    agent: {
      refreshModels: always([]),
      getStatus: always(STATUS),
      getUsage: always({ limits: [] }),
      listModels: always(MODELS),
      chooseAttachments: always([]),
      onAttachmentImport: () => () => undefined,
      discardDraftAttachment: always(undefined),
      openAttachment: always(undefined),
      setMessageReaction: always(undefined),
      cancelQueuedMessage: always(undefined),
      sendQueuedNow: always(undefined),
      editQueuedMessage: always(undefined),
      moveQueuedMessage: always(undefined),
      setQueuePaused: always(undefined),
      interrupt: always(undefined),
      respondToPrompt: always(undefined),
    },
    team: {
      listWorkspaces: always({
        workspaces: [
          { id: WORKSPACE, name: "My Business", createdAt: "2026-10-01", ceoBotId: "mitra-lead" },
        ],
        activeWorkspaceId: WORKSPACE,
      }),
    },
    permissions: {
      get: always(POLICY),
      setLevel: always(POLICY),
      addGrant: always(POLICY),
      revokeGrant: always(POLICY),
      audit: always([]),
      clearAudit: always(undefined),
      setAutoMode: always(POLICY),
    },
    providerSetup: { list: always([]) },
    usage: { overview: always(USAGE), refresh: always(USAGE), clear: always(USAGE) },
    features: {
      list: always([
        {
          id: "approvals",
          name: "Approvals inbox",
          description: "Every request that needs your OK in one place.",
          category: "core",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: true,
          canDisable: false,
        },
        {
          id: "permissions",
          name: "Permission controls",
          description: "Choose what each coworker may do on this PC.",
          category: "core",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: true,
          canDisable: false,
        },
        {
          id: "queue",
          name: "Task queue",
          description: "Jobs wait their turn instead of being dropped.",
          category: "workspace",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: true,
          canDisable: false,
        },
        {
          id: "outside-check",
          name: "Check after reading outside content",
          description: "A second look before acting on a web page or a file from outside.",
          category: "core",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: true,
          canDisable: true,
        },
        {
          id: "shared-files",
          name: "Shared files",
          description: "One folder every coworker can read and write.",
          category: "workspace",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: true,
          canDisable: true,
        },
        {
          id: "auto-team",
          name: "Big jobs go to a team by themselves",
          description: "A lead splits a large job and shares it out.",
          category: "workspace",
          origin: "built-in",
          availability: "available",
          reason: null,
          enabled: false,
          canDisable: true,
        },
      ]),
      setEnabled: always([]),
    },
    update: { getStatus: always(UPDATE), check: always(UPDATE) },
    aiRuntime: { getStatus: always(RUNTIME), check: always(RUNTIME), update: always(RUNTIME) },
    maintenance: {
      exportData: always({ saved: false }),
      exportDiagnostics: always({ saved: false }),
    },
  } as Record<string, unknown>,
};

// Kept so the unused starter names still type-check as part of the team.
export const PREVIEW_TEAM = { CODE, OPS, SECURITY, SUPPORT };
