import type {
  AgentEvent,
  AgentProviderStatus,
  AgentStatus,
  ConversationMessage,
  ConversationSnapshot,
  QueueSnapshot,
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
  "model-gone": "model_not_found: the model example-large does not exist.",
  "chat-too-long": "context_length_exceeded: maximum context length is 200000 tokens.",
  "plan-too-small": "Request too large for model on tokens per minute (TPM): Limit 8000.",
  "tool-server": 'MCP server "accounts" exited with code 1.',
  "ai-error": "Internal server error (500) at worker.js:120",
};

const AGO = { starting: 25_000, slow: 90_000, stuck: 6 * 60_000 } as const;

export function badMoments(emit: Emit, read: (botId: string) => ConversationSnapshot) {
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
  return {
    names: Object.keys(moments),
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
      const moment = moments[name];
      if (!moment) throw new Error(`No such moment: ${name}`);
      moment(botId);
    },
  };
}
