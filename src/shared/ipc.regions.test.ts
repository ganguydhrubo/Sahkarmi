import { describe, expect, expectTypeOf, it } from "vitest";
import {
  AGENT_MODELS,
  AGENT_PROVIDERS,
  AGENT_REASONING_EFFORTS,
  type AgentAuthState,
  type AgentDesktopApi,
  type AgentEvent,
  type AgentModelId,
  type AgentStatus,
  ALL_MESSAGE_REACTIONS,
  type AppInfo,
  type AppSetupState,
  type AttachmentImportEvent,
  type AttachmentSummary,
  BOT_AVATAR_COLORS,
  BOT_AVATAR_SHAPES,
  type BotSummary,
  type BrowserControlState,
  type BrowserDesktopApi,
  type BrowserTab,
  type ConversationMessage,
  type ConversationSnapshot,
  type DraftAttachment,
  type ExportResult,
  IPC_CHANNELS,
  isAgentModel,
  isAvatarColor,
  isAvatarShape,
  isClaudeModel,
  isMessageReaction,
  isReasoningEffort,
  type MacPermissionsState,
  type MaintenanceDesktopApi,
  MESSAGE_REACTIONS,
  MORE_MESSAGE_REACTIONS,
  type QueueDelivery,
  type QueuedMessageReceipt,
  type QueueSnapshot,
  type SahkarmiDesktopApi,
  type UpdateDesktopApi,
  type UpdateStatus,
} from "./ipc";

describe("IPC channel table", () => {
  const upstreamChannels: Record<string, string> = {
    getAppInfo: "app:get-info",
    getSetupState: "app:get-setup-state",
    saveSetup: "app:save-setup",
    getMacPermissions: "app:get-mac-permissions",
    requestMacPermission: "app:request-mac-permission",
    openExternal: "app:open-external",
    openUrl: "app:open-url",
    updateGetStatus: "update:get-status",
    updateCheck: "update:check",
    updateDownload: "update:download",
    updateInstall: "update:install",
    updateEvent: "update:event",
    maintenanceExportData: "maintenance:export-data",
    maintenanceExportDiagnostics: "maintenance:export-diagnostics",
    agentGetStatus: "agent:get-status",
    agentGetUsage: "agent:get-usage",
    agentListModels: "agent:list-models",
    agentListBots: "agent:list-bots",
    agentCreateBot: "agent:create-bot",
    agentUpdateBot: "agent:update-bot",
    agentDeleteBot: "agent:delete-bot",
    agentReadConversation: "agent:read-conversation",
    agentSendMessage: "agent:send-message",
    agentSetMessageReaction: "agent:set-message-reaction",
    agentChooseAttachments: "agent:choose-attachments",
    agentImportAttachments: "agent:import-attachments",
    agentDiscardDraftAttachment: "agent:discard-draft-attachment",
    agentOpenAttachment: "agent:open-attachment",
    agentListQueue: "agent:list-queue",
    agentCancelQueuedMessage: "agent:cancel-queued-message",
    agentSetQueuePaused: "agent:set-queue-paused",
    agentInterrupt: "agent:interrupt",
    agentRespondToPrompt: "agent:respond-to-prompt",
    agentEvent: "agent:event",
    browserOpen: "browser:open",
    browserActivate: "browser:activate",
    browserClose: "browser:close",
    browserListTabs: "browser:list-tabs",
    browserGetControlState: "browser:get-control-state",
    browserSetVisible: "browser:set-visible",
  };

  it("keeps every app, update, maintenance, agent and browser channel name", () => {
    const table = IPC_CHANNELS as Record<string, string>;
    for (const [key, value] of Object.entries(upstreamChannels)) {
      expect(table[key], key).toBe(value);
    }
    expect(Object.keys(upstreamChannels)).toHaveLength(40);
  });

  it("never gives two keys the same channel string", () => {
    const values = Object.values(IPC_CHANNELS);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe("model list and isAgentModel", () => {
  it("lists the built-in models in order", () => {
    expect([...AGENT_MODELS]).toEqual([
      "gpt-5.6-luna",
      "gpt-5.6-terra",
      "gpt-5.6-sol",
      "claude-fable-5",
      "claude-opus-5",
      "claude-sonnet-5",
      "opencode-free",
      "opencode-default",
      "antigravity-default",
    ]);
  });

  it("accepts every built-in model id", () => {
    for (const model of AGENT_MODELS) expect(isAgentModel(model), model).toBe(true);
  });

  it("accepts a provider-prefixed id for every provider", () => {
    for (const provider of AGENT_PROVIDERS) {
      expect(isAgentModel(`${provider}:some-model`), provider).toBe(true);
    }
  });

  it("allows dots, underscores, colons, slashes and dashes after the first character", () => {
    expect(isAgentModel("opencode:anthropic/claude-sonnet-4.5")).toBe(true);
    expect(isAgentModel("codex:gpt_5:mini")).toBe(true);
    expect(isAgentModel("kimi:K2")).toBe(true);
    expect(isAgentModel("cursor:0")).toBe(true);
  });

  it("caps the part after the provider at 180 characters", () => {
    expect(isAgentModel(`codex:${"a".repeat(180)}`)).toBe(true);
    expect(isAgentModel(`codex:${"a".repeat(181)}`)).toBe(false);
  });

  it("rejects malformed or unknown ids", () => {
    for (const value of [
      "",
      "gpt-5.6-sol ",
      "GPT-5.6-SOL",
      "gpt-4",
      "codex",
      "codex:",
      "codex:-model",
      "codex:.model",
      "codex:has space",
      "codex:emoji🙂",
      "Codex:model",
      "gemini:pro",
      "unknown:model",
      ":model",
    ]) {
      expect(isAgentModel(value), JSON.stringify(value)).toBe(false);
    }
  });

  it("rejects non-strings", () => {
    for (const value of [undefined, null, 5, true, {}, ["codex:x"], Symbol("x")]) {
      expect(isAgentModel(value)).toBe(false);
    }
  });
});

describe("isClaudeModel", () => {
  it("is true for the built-in Claude models and claude-prefixed ids", () => {
    expect(isClaudeModel("claude-fable-5")).toBe(true);
    expect(isClaudeModel("claude-opus-5")).toBe(true);
    expect(isClaudeModel("claude-sonnet-5")).toBe(true);
    expect(isClaudeModel("claude:my-model")).toBe(true);
  });

  it("is false for every other provider, even when the id mentions claude", () => {
    expect(isClaudeModel("gpt-5.6-sol")).toBe(false);
    expect(isClaudeModel("opencode-free")).toBe(false);
    expect(isClaudeModel("antigravity-default")).toBe(false);
    expect(isClaudeModel("opencode:anthropic/claude-sonnet")).toBe(false);
    expect(isClaudeModel("codex:claude-x" as AgentModelId)).toBe(false);
    expect(isClaudeModel("cursor:default")).toBe(false);
  });
});

describe("reasoning effort", () => {
  it("lists the efforts from lowest to highest", () => {
    expect([...AGENT_REASONING_EFFORTS]).toEqual([
      "none",
      "minimal",
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
      "ultra",
    ]);
  });

  it("accepts exactly the listed values", () => {
    for (const effort of AGENT_REASONING_EFFORTS) expect(isReasoningEffort(effort)).toBe(true);
    for (const value of ["", "High", " high", "extreme", "medium ", 3, null, undefined, {}]) {
      expect(isReasoningEffort(value), String(value)).toBe(false);
    }
  });
});

describe("avatar shapes and colours", () => {
  it("lists shapes and colours in order", () => {
    expect([...BOT_AVATAR_SHAPES]).toEqual([
      "blob",
      "pebble",
      "squircle",
      "tablet",
      "wedge",
      "hex",
      "cloud",
      "teardrop",
    ]);
    expect([...BOT_AVATAR_COLORS]).toEqual([
      "black",
      "brown",
      "red",
      "orange",
      "yellow",
      "green",
      "cyan",
      "blue",
      "violet",
      "magenta",
      "gray",
    ]);
  });

  it("isAvatarShape accepts only listed shapes", () => {
    for (const shape of BOT_AVATAR_SHAPES) expect(isAvatarShape(shape)).toBe(true);
    for (const value of ["circle", "Blob", "", "red", 1, null, undefined]) {
      expect(isAvatarShape(value), String(value)).toBe(false);
    }
  });

  it("isAvatarColor accepts only listed colours", () => {
    for (const color of BOT_AVATAR_COLORS) expect(isAvatarColor(color)).toBe(true);
    for (const value of ["grey", "Red", "", "blob", "#ff0000", 0, null, undefined]) {
      expect(isAvatarColor(value), String(value)).toBe(false);
    }
  });
});

describe("message reactions", () => {
  const codePoints = (text: string) =>
    [...text].map((char) => (char.codePointAt(0) ?? 0).toString(16).toUpperCase());

  it("has six quick reactions and eight more, with exact code points", () => {
    expect(MESSAGE_REACTIONS.map(codePoints)).toEqual([
      ["1F44D"],
      ["1F44E"],
      ["2764", "FE0F"],
      ["1F602"],
      ["1F389"],
      ["1F62E"],
    ]);
    expect(MORE_MESSAGE_REACTIONS.map(codePoints)).toEqual([
      ["1F525"],
      ["1F44F"],
      ["1F64F"],
      ["1F914"],
      ["1F440"],
      ["2705"],
      ["1F680"],
      ["1F4AF"],
    ]);
  });

  it("ALL_MESSAGE_REACTIONS is the quick list followed by the extra list", () => {
    expect([...ALL_MESSAGE_REACTIONS]).toEqual([...MESSAGE_REACTIONS, ...MORE_MESSAGE_REACTIONS]);
    expect(ALL_MESSAGE_REACTIONS).toHaveLength(14);
  });

  it("isMessageReaction accepts each reaction and nothing else", () => {
    for (const reaction of ALL_MESSAGE_REACTIONS) expect(isMessageReaction(reaction)).toBe(true);
    for (const value of ["\u2764", "👍 ", "👍👍", "😀", "", ":+1:", null, undefined, 128077]) {
      expect(isMessageReaction(value), String(value)).toBe(false);
    }
  });
});

// Compile-time checks: these fail `bun run typecheck` if a public shape drifts.
describe("public shapes", () => {
  it("app, update and maintenance types", () => {
    const info = { name: "Sahkarmi", version: "1.0.0", platform: "win32" } satisfies AppInfo;
    const setup = { completed: false, preferredProvider: null } satisfies AppSetupState;
    const mac = {
      screenRecording: "granted",
      accessibility: "not-determined",
    } satisfies MacPermissionsState;
    const status = {
      phase: "up-to-date",
      currentVersion: "1.0.0",
      availableVersion: null,
      progress: null,
      checkedAt: null,
      message: null,
    } satisfies UpdateStatus;
    const exported = { saved: true } satisfies ExportResult;
    expect([
      info.platform,
      setup.completed,
      mac.accessibility,
      status.phase,
      exported.saved,
    ]).toEqual(["win32", false, "not-determined", "up-to-date", true]);
  });

  it("agent status, auth and bots", () => {
    const auths: AgentAuthState[] = [
      { kind: "unknown" },
      { kind: "signed-out" },
      { kind: "unsupported", accountType: "team" },
      { kind: "chatgpt", email: null },
      { kind: "claude", email: "a@b.c" },
      { kind: "opencode", email: null },
      { kind: "antigravity", email: null, tier: null },
      { kind: "cursor", email: null },
    ];
    const status = {
      phase: "ready",
      cliVersion: null,
      auth: auths[0] as AgentAuthState,
      capabilities: { chat: "ready", browser: "setup-required", computerUse: "unavailable" },
      message: null,
      fullAccess: true,
    } satisfies AgentStatus;
    const bot = {
      id: "b1",
      workspaceId: "w1",
      name: "Ada",
      role: "Writer",
      description: "",
      notifications: true,
      model: "gpt-5.6-sol",
      reasoningEffort: "medium",
      threadId: null,
      workspacePath: "C:/work",
      preview: "",
      updatedAt: null,
      avatarShape: "blob",
      avatarColor: "blue",
    } satisfies BotSummary;
    expect(auths).toHaveLength(8);
    expect(status.fullAccess).toBe(true);
    expect(bot.avatarShape).toBe("blob");
  });

  it("messages, attachments and queue", () => {
    const attachment = {
      id: "a1",
      name: "x.png",
      size: 3,
      kind: "image",
      mimeType: "image/png",
      previewKind: "image",
      previewUrl: null,
    } satisfies AttachmentSummary;
    expectTypeOf<DraftAttachment>().toEqualTypeOf<AttachmentSummary>();
    const importEvents: AttachmentImportEvent[] = [
      { type: "started", requestId: "r" },
      { type: "completed", requestId: "r", attachments: [attachment] },
      { type: "error", requestId: "r", message: "no" },
    ];
    const delivery = {
      id: "d1",
      messageId: "m1",
      recipientBotId: "b1",
      sender: { kind: "bot", botId: "b2" },
      text: "hi",
      attachments: [],
      replyToMessageId: null,
      status: "queued",
      position: 1,
      turnId: null,
      error: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    } satisfies QueueDelivery;
    const queue = { botId: "b1", paused: false, deliveries: [delivery] } satisfies QueueSnapshot;
    const message = {
      id: "m1",
      author: "user",
      text: "hi",
      createdAt: "2026-01-01T00:00:00.000Z",
      status: "completed",
      delivery: { id: "d1", status: "queued", position: 1 },
      reaction: "👍",
    } satisfies ConversationMessage;
    const snapshot = {
      botId: "b1",
      threadId: null,
      activeTurnId: null,
      revision: 0,
      messages: [message],
    } satisfies ConversationSnapshot;
    const receipt = {
      messageId: "m1",
      deliveries: [{ id: "d1", recipientBotId: "b1", status: "queued", position: null }],
    } satisfies QueuedMessageReceipt;
    expect(importEvents.map((event) => event.type)).toEqual(["started", "completed", "error"]);
    expect(queue.deliveries[0]?.sender.kind).toBe("bot");
    expect(snapshot.messages[0]?.reaction).toBe("👍");
    expect(receipt.deliveries).toHaveLength(1);
  });

  it("the upstream agent events", () => {
    const tab = {
      id: "t1",
      title: "",
      url: "about:blank",
      loading: false,
      ownerThreadId: null,
      ownerBotId: null,
    } satisfies BrowserTab;
    const control = {
      sessions: [
        {
          id: "s",
          threadId: "th",
          turnId: "tu",
          callId: "c",
          tabId: null,
          action: "click",
          phase: "acting",
          startedAt: "now",
        },
      ],
    } satisfies BrowserControlState;
    const events: AgentEvent[] = [
      {
        type: "status",
        status: {
          phase: "starting",
          cliVersion: "1",
          auth: { kind: "signed-out" },
          capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
          message: null,
          fullAccess: true,
        },
      },
      { type: "usage-changed", usage: { limits: [] } },
      { type: "bots-changed", bots: [] },
      {
        type: "conversation",
        snapshot: { botId: "b", threadId: null, activeTurnId: null, revision: 1, messages: [] },
      },
      {
        type: "conversation-delta",
        botId: "b",
        threadId: "th",
        turnId: "tu",
        messageId: "m",
        delta: "x",
        createdAt: "now",
        revision: 2,
      },
      { type: "queue-changed", snapshot: { botId: "b", paused: true, deliveries: [] } },
      { type: "turn-started", botId: "b", threadId: "th", turnId: "tu" },
      { type: "turn-completed", botId: "b", threadId: "th", turnId: "tu", status: "completed" },
      {
        type: "prompt",
        requestId: 7,
        botId: "b",
        threadId: "th",
        turnId: "tu",
        questions: [
          { id: "q", header: "H", question: "Q?", isSecret: false, options: null },
          {
            id: "q2",
            header: "H",
            question: "Pick",
            isSecret: false,
            options: [{ label: "A", description: "" }],
          },
        ],
      },
      { type: "browser-changed", tabs: [tab], activeTabId: "t1" },
      { type: "browser-control-changed", state: control },
      { type: "error", code: "x", message: "y" },
    ];
    expect(events).toHaveLength(12);
  });

  it("desktop API members", () => {
    expectTypeOf<SahkarmiDesktopApi["getAppInfo"]>().toEqualTypeOf<() => Promise<AppInfo>>();
    expectTypeOf<SahkarmiDesktopApi["agent"]>().toEqualTypeOf<AgentDesktopApi>();
    expectTypeOf<SahkarmiDesktopApi["browser"]>().toEqualTypeOf<BrowserDesktopApi>();
    expectTypeOf<SahkarmiDesktopApi["update"]>().toEqualTypeOf<UpdateDesktopApi>();
    expectTypeOf<SahkarmiDesktopApi["maintenance"]>().toEqualTypeOf<MaintenanceDesktopApi>();
    expectTypeOf<MaintenanceDesktopApi["exportData"]>().toEqualTypeOf<
      () => Promise<ExportResult>
    >();
    expectTypeOf<UpdateDesktopApi["onEvent"]>().toEqualTypeOf<
      (listener: (status: UpdateStatus) => void) => () => void
    >();
    expectTypeOf<AgentDesktopApi["onEvent"]>().toEqualTypeOf<
      (listener: (event: AgentEvent) => void) => () => void
    >();
    expectTypeOf<AgentDesktopApi["listBots"]>().toEqualTypeOf<() => Promise<BotSummary[]>>();
    expectTypeOf<BrowserDesktopApi["listTabs"]>().toEqualTypeOf<() => Promise<BrowserTab[]>>();
    expect(true).toBe(true);
  });
});
