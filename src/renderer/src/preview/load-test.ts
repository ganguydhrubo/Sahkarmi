import type {
  AgentEvent,
  BotSummary,
  ConversationMessage,
  ConversationSnapshot,
} from "../../../shared/ipc";

/**
 * A heavy day for the no-lag gate (A7): a long team, twelve of them writing at once and a chat of
 * 2,000 messages, sent as the real app sends it. Only the preview has it; made-up words only.
 */
const TEXT =
  "The supplier statement has three lines that do not match the bills. I am checking the dates, " +
  "the amounts and the names again, and I write down each difference with its page. ";

const said = (id: string, author: "user" | "assistant", text: string, at: number) =>
  ({
    ...{ id, author, text, status: "completed", turnId: `turn-${id}` },
    ...(author === "user" ? { source: "user" } : {}),
    createdAt: new Date(at).toISOString(),
  }) as ConversationMessage;

export function longChat(count: number): ConversationMessage[] {
  const start = Date.now() - count * 60_000;
  return Array.from({ length: count }, (_, index) =>
    index % 2 === 0
      ? said(`long-${index}`, "user", `Check part ${index / 2 + 1} of the list`, start + index)
      : said(
          `long-${index}`,
          "assistant",
          `${TEXT}\n\n| Bill | Amount |\n|---|---|\n| A-${index} | 1,200 |\n| B-${index} | 860 |\n\n- **First** the dates\n- Then the names\n\n\`\`\`ts\nconst part = ${index};\n\`\`\``,
          start + index,
        ),
  );
}

export function loadTest(
  emit: (event: AgentEvent) => void,
  bots: BotSummary[],
  setChat: (snapshot: ConversationSnapshot) => void,
) {
  let timers: ReturnType<typeof setInterval>[] = [];
  return {
    /** Makes the team `team` long and gives the first `busy` coworkers a task that never ends. */
    start({ team = 100, busy = 12, messages = 2000, everyMs = 33 } = {}) {
      const template = bots[1];
      for (let index = bots.length; template && index < team; index += 1) {
        const name = `Coworker ${index}`;
        bots.push({ ...structuredClone(template), id: `load-${index}`, name, threadId: null });
      }
      emit({ type: "bots-changed", bots: structuredClone(bots) });
      for (const [order, bot] of bots.slice(1, busy + 1).entries()) {
        const turnId = `turn-load-${bot.id}`;
        const answer = said(`answer-${bot.id}`, "assistant", "", Date.now());
        const chat: ConversationSnapshot = {
          ...{ botId: bot.id, threadId: "load", activeTurnId: turnId, revision: Date.now() },
          messages: [...longChat(order === 0 ? messages : 60), { ...answer, turnId, text: TEXT }],
        };
        setChat(chat);
        const newest = { ...chat, messages: chat.messages.slice(-60) };
        const earlierCount = chat.messages.length - newest.messages.length;
        emit({ type: "conversation", snapshot: structuredClone({ ...newest, earlierCount }) });
        emit({ type: "turn-started", botId: bot.id, threadId: "load", turnId });
        let revision = chat.revision;
        let beat = order * 7;
        timers.push(
          setInterval(() => {
            beat += 1;
            revision += 1;
            // Every two seconds a step with a tool, else a few words more.
            if (beat % 60 === 0) {
              emit({
                ...{ type: "message-upsert", botId: bot.id, threadId: "load" },
                ...{ activeTurnId: turnId, revision, afterId: answer.id },
                message: {
                  ...said(`tool-${bot.id}-${beat}`, "assistant", "", Date.now()),
                  turnId,
                  kind: "tool",
                  tool: { name: "Read file", status: "completed", detail: `part-${beat}.xlsx` },
                } as unknown as ConversationMessage,
              } as AgentEvent);
              return;
            }
            emit({
              ...{ type: "conversation-delta", botId: bot.id, threadId: "load", turnId },
              ...{ messageId: answer.id, createdAt: answer.createdAt, revision },
              delta: TEXT.slice((beat * 12) % 150, ((beat * 12) % 150) + 12),
            } as AgentEvent);
          }, everyMs),
        );
      }
    },
    stop() {
      for (const timer of timers) clearInterval(timer);
      timers = [];
    },
  };
}
