import type {
  AgentEvent,
  AgentProviderStatus,
  AgentStatus,
  ApprovalStatus,
  ConversationMessage,
  ConversationSnapshot,
  QueueSnapshot,
  RunNote,
  UpdateStatus,
} from "../../../shared/ipc";
import { TURN_ERROR_REASONS, type TurnErrorReason } from "../../../shared/turn-failure";

/**
 * Every moment when something did not work or the person must wait (A20 point 4), made on request
 * so that each one can be opened, looked at and checked. Only the preview has it: the desktop app
 * never loads this file. The same events go in as the real app sends, so the real screens answer.
 */
type Emit = (event: AgentEvent) => void;

/** What an AI's own program says; it belongs behind "Show details", never in the chat line. */
const RAW: Record<TurnErrorReason, string> = {
  "free-limit": "FreeUsageLimitError: free usage limit reached for today.",
  "usage-limit": "You've hit your usage limit. Resets at 18:00.",
  "sign-in": "HTTP 401 Unauthorized: token has expired.",
  network: "fetch failed: ECONNRESET api.example.com:443",
  "ai-silent": "The AI did not start answering within 60 seconds. Try again.",
  "ai-refused": "The AI refused this request.",
  "model-gone": "model_not_found: the model example-large does not exist.",
  "chat-too-long": "context_length_exceeded: maximum context length is 200000 tokens.",
  "plan-too-small": "Request too large for model on tokens per minute (TPM): Limit 8000.",
  "tool-server": 'MCP server "accounts" exited with code 1.',
  "ai-error": "Internal server error (500) at worker.js:120",
};

const AGO = { starting: 25_000, slow: 90_000, stuck: 6 * 60_000 } as const;

export function badMoments(
  emit: Emit,
  read: (botId: string) => ConversationSnapshot,
  update: (status: UpdateStatus) => void,
) {
  const said = (botId: string, more: Partial<ConversationMessage>): ConversationMessage => ({
    id: `bad-${Math.random().toString(36).slice(2)}`,
    author: "user",
    source: "user",
    text: "Make a list of this week's unpaid invoices",
    createdAt: new Date().toISOString(),
    status: "completed",
    turnId: `turn-${botId}`,
    ...more,
  });
  const show = (botId: string, add: ConversationMessage[], running = false) => {
    const now = read(botId);
    emit({
      type: "conversation",
      snapshot: {
        ...now,
        threadId: now.threadId ?? "bad",
        activeTurnId: running ? `turn-${botId}` : null,
        revision: now.revision + 1,
        messages: [...now.messages, ...add],
      },
    });
  };
  const start = (botId: string) =>
    emit({ type: "turn-started", botId, threadId: "bad", turnId: `turn-${botId}` });
  const end = (botId: string, status: string) =>
    emit({ type: "turn-completed", botId, threadId: "bad", turnId: `turn-${botId}`, status });
  const answer = (text: string, more: Partial<ConversationMessage> = {}) =>
    ({ author: "assistant", source: "assistant", text, ...more }) as Partial<ConversationMessage>;
  /** The clock of the page goes forward: a long wait is seen without waiting. */
  const later = (ms: number) => {
    const real = Date.now;
    Date.now = () => real() + ms;
  };
  const wait = (ms: number, first?: string) => (botId: string) => {
    start(botId);
    show(botId, [said(botId, {}), ...(first ? [said(botId, answer(first))] : [])], true);
    setTimeout(() => later(ms), 300);
  };
  const queue = (botId: string, waitsFor: QueueSnapshot["waitsFor"]) => {
    const message = said(botId, {});
    show(botId, [{ ...message, delivery: { id: "bad-delivery", status: "queued", position: 1 } }]);
    emit({
      type: "queue-changed",
      snapshot: {
        botId,
        paused: false,
        waitsFor,
        deliveries: [
          {
            id: "bad-delivery",
            messageId: message.id,
            recipientBotId: botId,
            sender: { kind: "user" },
            text: message.text,
            attachments: [],
            replyToMessageId: null,
            status: "queued",
            position: 1,
            turnId: null,
            error: null,
            createdAt: message.createdAt,
          },
        ],
      },
    });
  };
  const step = (name: string, input: string, output: string) =>
    ({
      ...answer(""),
      itemType: "tool",
      status: "failed",
      tool: { name, kind: name === "Read" ? "file" : "other", status: "failed", input, output },
    }) as Partial<ConversationMessage>;
  const carriedOn = (name: string, input: string, output: string, text: string) => (bot: string) =>
    show(bot, [said(bot, {}), said(bot, step(name, input, output)), said(bot, answer(text))]);

  /** Every AI on this PC in one state; the message box stays. */
  const status = (phase: AgentStatus["phase"], state: AgentProviderStatus["state"]) =>
    emit({
      type: "status",
      status: {
        phase,
        cliVersion: null,
        auth: { kind: "unknown" },
        providers: (["opencode", "codex", "claude", "antigravity"] as const).map((id) => ({
          id,
          state,
          version: null,
          message: null,
        })),
        capabilities: {
          chat: phase === "ready" ? "ready" : "unavailable",
          browser: "ready",
          computerUse: "ready",
        },
        message: phase === "ready" ? null : "OpenCode stopped. Retrying (1/3)…",
        fullAccess: true,
      },
    });

  const moments: Record<string, (botId: string) => void> = {
    ...Object.fromEntries(
      TURN_ERROR_REASONS.map((reason) => [
        reason,
        (botId: string) => {
          start(botId);
          show(botId, [said(botId, { status: "failed" })]);
          end(botId, "failed");
          emit({ type: "error", botId, code: "agent_error", message: RAW[reason], reason });
        },
      ]),
    ),
    "stopped-midway": (botId) => {
      start(botId);
      show(botId, [
        said(botId, { status: "interrupted" }),
        said(botId, answer("I found 12 invoices. Next I check", { status: "interrupted" })),
      ]);
      end(botId, "interrupted");
    },
    starting: wait(AGO.starting),
    slow: wait(AGO.slow, "I am reading the invoices now."),
    stuck: wait(AGO.stuck, "I am reading the invoices now."),
    offline: (botId) => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
      window.dispatchEvent(new Event("offline"));
      wait(AGO.slow, "I am reading the invoices now.")(botId);
    },
    retrying: (botId) => {
      start(botId);
      show(botId, [said(botId, {})], true);
      setTimeout(
        () => emit({ type: "turn-retrying", botId, attempt: 2, maxRetries: 5, delayMs: 4_000 }),
        400,
      );
    },
    "waits-memory": (botId) => {
      queue(botId, "memory");
      emit({
        type: "memory-crowded",
        crowd: {
          usedPercent: 91,
          programs: [
            { name: "Google Chrome", mb: 3_280 },
            { name: "Zoom", mb: 910 },
          ],
          couldStart: 3,
        },
      });
    },
    "waits-place": (botId) => queue(botId, "busy"),
    "waits-ai": (botId) => queue(botId, "ai"),
    "file-missing": carriedOn(
      "Read",
      "Invoices/October.xlsx",
      "ENOENT: no such file or directory, open 'Invoices/October.xlsx'",
      "I could not find October.xlsx in the Invoices folder. Is it saved under another name?",
    ),
    "tool-failed": carriedOn(
      "accounts.list_invoices",
      '{"month":"10"}',
      "Request timed out after 60000ms",
      "The accounts tool did not answer, so this list has only the invoices from your files.",
    ),
    "handover-failed": (botId) => {
      const other = "bad-colleague";
      show(botId, [
        said(botId, {
          source: "agent",
          text: "Please check these 12 invoices.",
          exchange: {
            direction: "outgoing",
            messageId: "bad-exchange",
            senderBotId: botId,
            recipientBotIds: [other],
            replyToMessageId: null,
            deliveries: [
              {
                id: "bad-hand",
                recipientBotId: other,
                status: "failed",
                position: null,
                error: "The coworker's AI did not start.",
              },
            ],
          },
        }),
      ]);
    },
    "no-ai": () => status("blocked", "not-installed"),
    "signed-out": () => status("ready", "sign-in-required"),
    "engine-restarting": () => status("restarting", "checking"),
    "engine-blocked": () => status("blocked", "error"),
    "rule-stopped": (botId) => {
      show(botId, [said(botId, {})]);
      emit({
        type: "notice",
        botId,
        code: "rule_stopped",
        message: 'Your rule "No mail on Sundays" stopped this step.',
        ruleStop: { id: "bad-rule", name: "No mail on Sundays", action: "send" },
      } as AgentEvent);
    },
    "work-limit": (botId) => {
      show(botId, [said(botId, {})]);
      emit({
        type: "notice",
        botId,
        code: "budget_limit",
        tokenLimit: { limit: 200_000, stopped: false },
        message: "Your limit of 200000 AI tokens is reached.",
      } as AgentEvent);
    },
  };
  // Faults that live on a screen of their own: the command that opens it, and what happens there.
  const now = () => new Date().toISOString();
  const before = (ms: number) => new Date(Date.now() - ms).toISOString();
  const decided = (status: ApprovalStatus) => async () => {
    const list = await window.sahkarmi.approvals.list();
    emit({
      type: "approvals-changed",
      approvals: list.map((one, at) => (at === 0 ? { ...one, status, decidedAt: now() } : one)),
    } as AgentEvent);
  };
  const lastRun = (note: RunNote) => async () => {
    const list = await window.sahkarmi.schedules.list();
    emit({
      type: "schedules-changed",
      schedules: list.map((one, at) => (at === 0 ? { ...one, lastNote: note } : one)),
    });
  };
  const flow = {
    ...{ id: "bad-flow", name: "Weekly payment reminders", enabled: true },
    nodes: [
      { id: "a", type: "coworker", x: 60, y: 60, botId: "asha-accounts", text: "List late bills" },
      { id: "b", type: "end", x: 360, y: 60, text: "The list is ready" },
    ],
    edges: [{ id: "e", from: "a", to: "b" }],
    start: { mode: "manual" },
    ...{ createdAt: now(), updatedAt: now(), lastRunAt: now(), nextRunAt: null },
  };
  const flowRun = {
    ...{ id: "bad-run", workflowId: flow.id, workflowName: flow.name, trigger: "manual" },
    ...{ status: "failed", startedAt: before(90_000), finishedAt: now() },
    steps: [
      {
        ...{ nodeId: "a", type: "coworker", label: "Asha Accounts", status: "failed" },
        ...{ startedAt: before(90_000), finishedAt: now() },
        result: "The AI did not start answering within 60 seconds. Try again.",
      },
    ],
  };
  const press = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
  const screens: Record<string, { at: string; play: () => unknown }> = {
    "approval-expired": { at: "go:approvals", play: decided("expired") },
    "approval-refused": { at: "go:approvals", play: decided("rejected") },
    "schedule-failed": {
      at: "go:schedules",
      play: lastRun({ kind: "failed", at: now(), detail: RAW["ai-silent"] }),
    },
    "schedule-late": {
      at: "go:schedules",
      play: lastRun({ kind: "late", at: now(), dueAt: before(3 * 3_600_000) }),
    },
    "workflow-failed": {
      at: "go:workflows",
      play: () =>
        emit({
          type: "workflow-graphs-changed",
          state: { workflows: [flow], runs: [flowRun] },
        } as unknown as AgentEvent),
    },
    "page-failed": {
      at: "go:coworker",
      play: async () => {
        press(".browser-toggle[aria-expanded=false]");
        const tabs = await window.sahkarmi.browser.listTabs();
        const failed = tabs.map((tab) => ({ ...tab, failed: true, ownerBotId: "asha-accounts" }));
        emit({ type: "browser-changed", tabs: failed, activeTabId: tabs[0]?.id ?? null });
      },
    },
    "no-microphone": {
      at: "go:coworker",
      play: () => {
        Object.defineProperty(navigator, "mediaDevices", {
          configurable: true,
          value: {
            getUserMedia: () => Promise.reject(new DOMException("none", "NotFoundError")),
          },
        });
        press(".composer .voice-input-button");
      },
    },
    // What the updater sends when Windows did not start the installer.
    "update-failed": {
      at: "settings:updates",
      play: () =>
        update({
          ...{ phase: "error", currentVersion: "0.42.0", availableVersion: "0.43.0" },
          ...{ progress: null, checkedAt: now() },
          message: "Could not start the installer: spawn EACCES.",
          failure: { where: "install", reason: "install-did-not-start" },
        }),
    },
    "mail-broken": { at: "settings:telegram", play: () => undefined },
    "skill-unreadable": { at: "settings:skills", play: () => undefined },
  };
  const prepare = (name: string) => {
    const api = window.sahkarmi as unknown as Record<string, Record<string, unknown>>;
    if (name === "mail-broken")
      api.email = {
        status: async () => ({
          ...{ configured: true, connected: false, address: "alex@example.com" },
          ...{ imapHost: "imap.example.com", smtpHost: "smtp.example.com" },
          ...{ coworkerId: null, lastMailAt: null },
          error: "Invalid credentials (Failure)",
        }),
      };
    if (name === "skill-unreadable")
      api.customSkills = {
        list: async () => [
          {
            ...{ id: "bad-skill", name: "price-check", description: "", source: "" },
            ...{ installedAt: "", sharedPath: "Skills/Custom/price-check/SKILL.md" },
            problem: "no-file",
          },
        ],
      };
  };
  return {
    names: [...Object.keys(moments), ...Object.keys(screens)],
    /** The screen where this moment is seen, or null for the open chat. */
    place: (name: string) => {
      prepare(name);
      return screens[name]?.at ?? null;
    },
    /** The fault is over: a good answer came. Nothing of it may stay as a call to act. */
    over: (botId: string) => {
      status("ready", "available");
      emit({ type: "memory-crowded", crowd: null });
      emit({ type: "queue-changed", snapshot: { botId, paused: false, deliveries: [] } });
      show(botId, [
        said(botId, { text: "And now?" }),
        said(botId, answer("Here is the list: 12 unpaid invoices.")),
      ]);
    },
    play: (name: string, botId: string) => {
      if (screens[name]) return void screens[name].play();
      const moment = moments[name];
      if (!moment) throw new Error(`No such moment: ${name}`);
      moment(botId);
    },
  };
}
