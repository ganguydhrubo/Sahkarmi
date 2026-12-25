import { createEffect, createSignal, onCleanup } from "solid-js";
import type { ApprovalRequest, LiveAppCall, LiveContext } from "../../shared/ipc";
import { openDiveOn } from "../../shared/open-dive";
import type { BotMessage, BotProfile } from "./data";

/**
 * The main window's side of the Open Dive pop-up (B0). The voice session runs in the pop-up;
 * here it is told what it must know (the team, the coworker for work on this PC and what that
 * coworker is doing, the request waiting), and here the app's own commands run for it. Nothing
 * is sent while the pop-up is closed.
 */
export interface OpenDiveHostDeps {
  bots: () => BotProfile[];
  activeBotId: () => string | null | undefined;
  messages: (botId: string) => readonly BotMessage[];
  activeTurn: (botId: string) => string | null | undefined;
  approvals: () => readonly ApprovalRequest[];
  waiting: () => number;
  secureWaiting: () => boolean;
  /** Shows a coworker's chat ("Open chat" in the pop-up). */
  openChat: (botId: string) => void;
  /** "Learn this process", asked in the pop-up (F8). */
  learn?: () => void;
}

const STEPS_SENT = 12;
/** The pop-up shows the beginning of a long answer; the chat holds all of it. */
const ANSWER_SHOWN = 1_200;

/** The app's own "[Continue]" note is queued like the person's words, but the person said nothing. */
const isAppNote = (text: string) => text.startsWith("[Continue] ");

/** The coworker's newest words after the person's last message; null before it says anything. */
export function answerSoFar(
  messages: readonly BotMessage[],
  activeTurnId: string | null | undefined,
): LiveContext["answer"] {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message) return null;
    if (message.author === "you") {
      if (isAppNote(message.body)) continue;
      return null;
    }
    if (message.author === "bot" && !message.tool && message.body.trim()) {
      const whole = !message.streaming && (!activeTurnId || index < messages.length - 1);
      return { id: message.id, body: message.body.slice(0, ANSWER_SHOWN), whole };
    }
  }
  return null;
}

/** The coworker's last finished reply: nothing while it works, nothing once the person wrote. */
export function finishedReply(
  messages: readonly BotMessage[],
  activeTurnId: string | null | undefined,
): { id: string; body: string } | null {
  if (activeTurnId) return null;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message) return null;
    if (message.author === "you") {
      if (isAppNote(message.body)) continue;
      return null;
    }
    if (message.author === "bot" && !message.streaming && !message.tool && message.body.trim()) {
      return { id: message.id, body: message.body };
    }
  }
  return null;
}

export function createOpenDiveHost(deps: OpenDiveHostDeps) {
  /** Which start this is, and the coworker the person chose; null while the pop-up is closed. */
  const [target, setTarget] = createSignal<{ nonce: number; botId: string | null } | null>(null);
  const [lastBotId, setLastBotId] = createSignal<string | null>(null);
  const [line, setLine] = createSignal<LiveContext["line"]>(null);
  const undos = new Map<string, () => unknown>();

  const live = () => window.sahkarmi.live;
  const workBot = () => {
    const team = deps.bots();
    const wanted = [target()?.botId, lastBotId(), deps.activeBotId()];
    for (const id of wanted) {
      const bot = id ? team.find((candidate) => candidate.id === id) : undefined;
      if (bot) return bot;
    }
    return team[0] ?? null;
  };

  const context = (): LiveContext | null => {
    const start = target();
    if (!start) return null;
    const bot = workBot();
    const turnId = bot ? (deps.activeTurn(bot.id) ?? null) : null;
    const messages = bot ? deps.messages(bot.id) : [];
    const approval = deps.approvals().find((entry) => entry.status === "pending") ?? null;
    return {
      nonce: start.nonce,
      bot,
      chosen: Boolean(start.botId && bot?.id === start.botId),
      team: deps.bots().map(({ id, name, role }) => ({ id, name, role })),
      busy: Boolean(turnId),
      turnId,
      steps: turnId
        ? messages
            .filter((message) => message.turnId === turnId)
            .slice(-STEPS_SENT)
            .map((message) => ({
              turnId: message.turnId,
              author: message.author,
              body: message.body.slice(0, 40),
              ...(message.tool ? { tool: { name: message.tool.name } } : {}),
            }))
        : [],
      latestReply: finishedReply(messages, turnId),
      answer: answerSoFar(messages, turnId),
      approval,
      approvalBot: deps.bots().find((candidate) => candidate.id === approval?.botId) ?? null,
      waiting: deps.waiting(),
      secureWaiting: deps.secureWaiting(),
      line: line(),
    };
  };

  // Every change goes over once; streaming text that changes nothing here sends nothing.
  let sent = "";
  createEffect(() => {
    const next = context();
    if (!next) {
      sent = "";
      return;
    }
    // A plain copy: the pop-up is another window, and stores cannot cross.
    const text = JSON.stringify(next);
    if (text === sent) return;
    sent = text;
    void live()
      ?.setContext?.(JSON.parse(text))
      .catch(() => undefined);
  });

  onCleanup(
    live()?.onCommand?.((command) => {
      if (command.type === "start") {
        setLine(null);
        setTarget((now) => ({ nonce: (now?.nonce ?? 0) + 1, botId: command.botId ?? null }));
      } else if (command.type === "open-chat") {
        const botId = command.botId || workBot()?.id;
        if (botId) deps.openChat(botId);
      } else if (command.type === "learn") deps.learn?.();
    }) ?? (() => undefined),
  );
  onCleanup(
    live()?.onHubState?.((state) => {
      if (state.phase !== "off" && state.botId) setLastBotId(state.botId);
    }) ?? (() => undefined),
  );
  // This window reloaded while a session ran in the pop-up: go on telling it what it must know.
  void live()
    ?.context?.()
    .then((held) => {
      if (held && !target()) {
        setTarget({ nonce: held.nonce, botId: held.chosen ? (held.bot?.id ?? null) : null });
      }
    })
    .catch(() => undefined);

  const keepUndo = (undo: (() => unknown) | undefined) => {
    if (!undo) return null;
    const token = crypto.randomUUID();
    undos.set(token, undo);
    // The pop-up shows Undo for 8 seconds; nothing is kept much longer.
    setTimeout(() => undos.delete(token), 30_000);
    return token;
  };

  async function runCall(call: LiveAppCall): Promise<{ result: unknown; show: boolean }> {
    const voice = await import("./app-voice");
    if (call.fn === "place") return { result: await voice.spokenPlace(call.said), show: false };
    if (call.fn === "find") return { result: await voice.findAppCommands(call.query), show: false };
    if (call.fn === "describe") return { result: voice.describeAppState(), show: false };
    if (call.fn === "undo") {
      const undo = undos.get(call.token);
      undos.delete(call.token);
      await undo?.();
      return { result: Boolean(undo), show: false };
    }
    const sessionId = call.sessionId;
    const outcome = await voice.runAppCommand(
      call.id,
      call.args ?? {},
      sessionId
        ? async (title, critical) =>
            (
              await live()
                ?.askCommand?.({
                  sessionId,
                  title,
                  details: `Asked by voice during a call: ${title}`,
                  critical,
                })
                .catch(() => null)
            )?.approved === true
        : undefined,
      (after) =>
        setLine((now) => ({
          id: (now?.id ?? 0) + 1,
          text: after.line,
          undo: keepUndo(after.undo),
        })),
    );
    const look = outcome.done && voice.riskOf(call.id) === 0;
    if (look) showWhere();
    return {
      result: { done: outcome.done, line: outcome.line, undo: keepUndo(outcome.undo) },
      show: look,
    };
  }
  onCleanup(
    live()?.onAppCall?.((id, call) => {
      void runCall(call)
        .catch(() => ({ result: null, show: false }))
        .then(({ result, show }) => live()?.appAnswer?.(id, result, show))
        .catch(() => undefined);
    }) ?? (() => undefined),
  );

  return {
    /** Opens the pop-up, already pointed at this coworker when one is given. */
    open: (botId?: string) =>
      void live()
        ?.command?.({ id: crypto.randomUUID(), type: "start", ...(botId ? { botId } : {}) })
        .catch(() => undefined),
  };
}

/** The host while Open Dive is part of the app; without it nothing listens and nothing opens. */
export function openDiveHost(deps: OpenDiveHostDeps): { open: (botId?: string) => void } {
  return openDiveOn() ? createOpenDiveHost(deps) : { open: () => undefined };
}

let whereTimer: ReturnType<typeof setTimeout> | undefined;
/** The place that opened by voice gets a short highlight, so the person sees where it went. */
function showWhere() {
  const root = document.documentElement;
  clearTimeout(whereTimer);
  root.dataset.voiceOpened = "true";
  whereTimer = setTimeout(() => delete root.dataset.voiceOpened, 1_600);
}
