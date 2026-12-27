import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import type { BoardCard, BoardColumnId, BoardState } from "../../../shared/board";
import { buildBoardCards, emptyBoardState, taskTitle } from "../../../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  OrchestratorRun,
  QueueSnapshot,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { friendlyTaskText } from "../message-display";
import { language } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";
import "./home-recent-work.css";

type Tab = "all" | "doing" | "done";

const STATUS: Record<BoardColumnId, { key: MessageKey; tone: string }> = {
  todo: { key: "homeToDo", tone: "todo" },
  doing: { key: "homeTabDoing", tone: "doing" },
  "needs-ok": { key: "homeNeedsOk", tone: "needs" },
  review: { key: "homeInReview", tone: "review" },
  done: { key: "homeTabDone", tone: "done" },
};

const KIND_ICON: Record<string, string> = {
  done: "M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z",
  doing: "M3 12a9 9 0 1 0 3-6.7M3 4v4h4",
  review: "M2 12q10-14 20 0-10 14-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  needs: "M12 2q4 3 9 4 0 13-9 16Q3 19 3 6q5-1 9-4Zm0 7v4m0 3h.01",
  todo: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
  failed: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8v5M12 16h.01",
};

/** Failed or stopped work has its own state; it never wears the approval pill (owner, 18 Dec). */
const FAILED_STATUS = { key: "homeCouldntFinish" as MessageKey, tone: "failed" };
/** The owner stopped it: that is no failure (73). */
const STOPPED_STATUS = { key: "taskStopped" as MessageKey, tone: "todo" };

/**
 * Home's "Recent work" (the design's return visit): the same cards as the Board, newest first,
 * with their stage as a word and a tab for all, in progress and completed. Loaded with Home on
 * its own, so the first screen stays small; its listeners stop when Home closes.
 */
export default function HomeRecentWork(props: {
  bots: BotProfile[];
  queues: Record<string, QueueSnapshot | undefined>;
  approvals: ApprovalRequest[];
  onOpenCoworker: (botId: string) => void;
  onOpenBoard?: () => void;
}) {
  const [state, setState] = createSignal<BoardState>(emptyBoardState());
  const [runs, setRuns] = createSignal<OrchestratorRun[]>([]);
  const [tab, setTab] = createSignal<Tab>("all");
  onMount(() => {
    void window.sahkarmi?.board
      ?.get()
      .then(setState)
      .catch(() => undefined);
    let runsTimer: ReturnType<typeof setTimeout> | undefined;
    const loadRuns = () =>
      void window.sahkarmi?.orchestrator
        ?.getRuns()
        .then((list) => setRuns(list ?? []))
        .catch(() => undefined);
    loadRuns();
    const stop = window.sahkarmi?.agent?.onEvent?.((event: AgentEvent) => {
      if (event.type === "board-changed") setState(event.state);
      else if (
        event.type === "orchestrator-run-updated" ||
        event.type === "orchestrator-task-updated"
      ) {
        // A goal moved on or was cancelled: read again once it settles, as the board does (62).
        clearTimeout(runsTimer);
        runsTimer = setTimeout(loadRuns, 200);
      }
    });
    onCleanup(() => {
      clearTimeout(runsTimer);
      if (typeof stop === "function") stop();
    });
  });
  const cards = createMemo(() =>
    buildBoardCards({
      botIds: props.bots.map((bot) => bot.id),
      queues: props.queues,
      runs: runs(),
      approvals: props.approvals,
      state: state(),
      now: Date.now(),
    })
      .map((card) =>
        card.kind === "delivery"
          ? { ...card, title: taskTitle(friendlyTaskText(card.text)) }
          : card,
      )
      .sort((a, b) => (b.finishedAt ?? b.createdAt).localeCompare(a.finishedAt ?? a.createdAt)),
  );
  const shown = createMemo(() =>
    cards()
      .filter((card) =>
        tab() === "all"
          ? true
          : tab() === "done"
            ? card.column === "done"
            : card.column === "doing" || card.column === "review" || card.column === "needs-ok",
      )
      .slice(0, 6),
  );
  const bot = (card: BoardCard) => props.bots.find((item) => item.id === card.botId);
  const time = (card: BoardCard) =>
    new Intl.DateTimeFormat(language(), { hour: "numeric", minute: "2-digit" }).format(
      new Date(card.finishedAt ?? card.createdAt),
    );
  const tabs: Array<{ id: Tab; key: MessageKey }> = [
    { id: "all", key: "homeTabAll" },
    { id: "doing", key: "homeTabDoing" },
    { id: "done", key: "homeTabDone" },
  ];
  return (
    <section class="home-work" aria-labelledby="home-work-title">
      <header class="home-work-head">
        <h2 id="home-work-title">{t("homeRecentWork")}</h2>
        <Show when={props.onOpenBoard}>
          <button
            type="button"
            class="home-work-board own-look"
            onClick={() => props.onOpenBoard?.()}
          >
            {t("homeViewBoard")}
            <span aria-hidden="true">→</span>
          </button>
        </Show>
      </header>
      <div class="home-work-tabs" role="tablist" aria-label={t("homeRecentWork")}>
        <For each={tabs}>
          {(item) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab() === item.id}
              classList={{ "home-work-tab-on": tab() === item.id }}
              onClick={() => setTab(item.id)}
            >
              {t(item.key)}
            </button>
          )}
        </For>
      </div>
      <Show when={shown().length > 0} fallback={<p class="home-work-empty">{t("homeNoWork")}</p>}>
        <ul class="home-work-list">
          <For each={shown()}>
            {(card) => {
              const status = () =>
                card.waitReason === "failed"
                  ? FAILED_STATUS
                  : card.waitReason === "stopped"
                    ? STOPPED_STATUS
                    : STATUS[card.column];
              return (
                <li>
                  <button
                    type="button"
                    class="home-work-row own-look"
                    onClick={() => props.onOpenCoworker(card.botId)}
                  >
                    <span class={`home-work-icon home-work-${status().tone}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={KIND_ICON[status().tone] ?? KIND_ICON.todo} />
                      </svg>
                    </span>
                    <span class="home-work-text">
                      <strong>{card.title}</strong>
                      <small>
                        <Show when={bot(card)}>
                          {(owner) => (
                            <>
                              <AgentAvatar bot={owner()} />
                              <span>{owner().name}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                        </Show>
                        <time datetime={card.finishedAt ?? card.createdAt}>{time(card)}</time>
                      </small>
                    </span>
                    <span class={`home-work-pill home-work-pill-${status().tone}`}>
                      {t(status().key)}
                    </span>
                    <span class="home-work-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
    </section>
  );
}
