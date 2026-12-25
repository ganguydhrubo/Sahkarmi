import { createEffect, createSignal, onCleanup, onMount, Show } from "solid-js";
import type { LiveContext } from "../../../shared/ipc";
import { onPressFailed, pressFailed } from "../press-failed";
import "./handson-panel.css";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { ApprovalCard } from "./ApprovalCard";
import { type AppByVoice, HandsOnLive } from "./HandsOnLive";
import { lt } from "./live-text";

/**
 * The Open Dive pop-up (B0): its own small window on top of every app. The one voice session
 * runs here, so changing screen or coworker, or minimising Sahkarmi, never ends it. What it must
 * know comes from the main window (LiveContext), and the app's own commands run there.
 */
export default function HandsOnPanel() {
  const [context, setContext] = createSignal<LiveContext | null>(null);
  const live = () => window.sahkarmi.live;
  onMount(() => {
    document.title = "Open Dive";
    const stop = live()?.onContext?.(setContext);
    void live()
      ?.context?.()
      .then((held) => {
        if (held && !context()) setContext(held);
      })
      .catch(() => undefined);
    onCleanup(() => stop?.());
  });

  /** The app's commands, asked of the main window; no answer means "not understood". */
  const app: AppByVoice = {
    place: async (said) =>
      ((await live()?.app?.({ fn: "place", said })) as { id: string; place: string } | null) ??
      null,
    find: (query) => live()?.app?.({ fn: "find", query }) ?? Promise.resolve([]),
    describe: async () => String((await live()?.app?.({ fn: "describe" })) ?? ""),
    run: async (id, args, sessionId) => {
      const outcome = (await live()?.app?.({ fn: "run", id, args, sessionId })) as {
        done: boolean;
        line: string;
        undo: string | null;
      } | null;
      if (!outcome) return { done: false, line: lt("lvNotUnderstood") };
      return { done: outcome.done, line: outcome.line, undo: undoOf(outcome.undo) };
    },
  };
  const undoOf = (token: string | null) =>
    token ? () => live()?.app?.({ fn: "undo", token }) : undefined;

  const shownLine = () => {
    const line = context()?.line;
    return line ? { id: line.id, text: line.text, undo: undoOf(line.undo) } : null;
  };

  // This small window has no toast of the main one: a press that failed is said here.
  const [failed, setFailed] = createSignal("");
  onPressFailed((text) => {
    setFailed(text);
    setTimeout(() => setFailed(""), 6_000);
  });

  // The window is as tall as what it shows (setup, a question, a request), within its limits.
  let content: HTMLDivElement | undefined;
  onMount(() => {
    if (!content || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => {
      const height = content?.scrollHeight ?? 0;
      if (height) void live()?.fitPopup?.(height + 10);
    });
    watch.observe(content);
    onCleanup(() => watch.disconnect());
  });

  const approvalId = () => context()?.approval?.id ?? null;
  createEffect(() => {
    // A spoken "yes" can only mean the request that shows here (voice-approval.ts).
    void live()
      ?.approvalShown?.(approvalId())
      .catch(() => undefined);
  });

  return (
    <main class="handson-panel" aria-label={t("lvTitle")}>
      <div class="handson-panel-content" ref={content}>
        <Show when={failed()}>
          <p class="handson-panel-wait" role="alert">
            {failed()}
          </p>
        </Show>
        <Show
          when={context()}
          fallback={
            <p class="handson-panel-wait" role="status">
              {lt("lvPreparing")}
            </p>
          }
        >
          {(now) => (
            <Show
              when={now().bot}
              fallback={<p class="handson-panel-wait">{lt("lvNoCoworkerYet")}</p>}
            >
              {(bot) => (
                <HandsOnLive
                  onLearn={() =>
                    void live()
                      ?.command?.({ id: crypto.randomUUID(), type: "learn" })
                      .catch(() => undefined)
                  }
                  popup
                  chosen={now().chosen}
                  app={app}
                  appLine={shownLine()}
                  bot={bot() as BotProfile}
                  botId={bot().id}
                  botName={bot().name}
                  team={now().team}
                  busy={now().busy}
                  turnId={now().turnId}
                  messages={now().steps}
                  latestReply={now().latestReply}
                  answer={now().answer}
                  autostart={now().nonce}
                  approvalShowing={Boolean(now().approval)}
                  secureWaiting={now().secureWaiting}
                  onStopTask={() => {
                    const turnId = now().turnId;
                    if (turnId) {
                      void window.sahkarmi.agent
                        .interrupt({ botId: bot().id, turnId })
                        .catch(pressFailed);
                    }
                  }}
                  onSend={async (text, attachmentIds) => {
                    await window.sahkarmi.agent.sendMessage({
                      botId: bot().id,
                      text,
                      attachmentDraftIds: attachmentIds,
                      // Said while it works: it takes the words in and works on, never cut off.
                      steer: true,
                      start: "voice",
                    });
                    return true;
                  }}
                  onGiveWork={async (botId, text) => {
                    await window.sahkarmi.agent.sendMessage({ botId, text, start: "voice" });
                    return true;
                  }}
                  onStopCoworker={async (botId) => {
                    const chat = await window.sahkarmi.agent.readConversation(botId);
                    if (!chat.activeTurnId) return false;
                    await window.sahkarmi.agent.interrupt({ botId, turnId: chat.activeTurnId });
                    return true;
                  }}
                  onOpenChat={() =>
                    void live()
                      ?.command?.({
                        id: crypto.randomUUID(),
                        type: "open-chat",
                        botId: bot().id,
                      })
                      .catch(() => undefined)
                  }
                  onClose={() => void live()?.closePopup?.()}
                />
              )}
            </Show>
          )}
        </Show>
        <Show when={context()?.approval} keyed>
          {(approval) => (
            <ul class="approval-list inline-approvals" aria-label={t("approvals")}>
              <ApprovalCard
                approval={approval}
                bot={(context()?.approvalBot ?? undefined) as BotProfile | undefined}
                onDecide={async (id, decision, note) => {
                  await window.sahkarmi.approvals.decide({
                    approvalId: id,
                    decision,
                    note: note || null,
                  });
                }}
                onOpenCoworker={(botId) =>
                  void live()
                    ?.command?.({ id: crypto.randomUUID(), type: "open-chat", botId })
                    .catch(() => undefined)
                }
              />
            </ul>
          )}
        </Show>
      </div>
    </main>
  );
}
