import { createMemo, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";
import type { BoardCard, BoardColumnId } from "../../../shared/board";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { BoardSurface } from "./BoardSurface";
import "./whats-new-039.css";

export const WHATS_NEW_039_KEY = "sahkarmi:whats-new-0.39";

/**
 * One live preview pane in "What's new". The Board's own pane is built in; the Office and the
 * Workflow panes are passed in through `previews` (see below).
 */
export interface WhatsNewPreview {
  id: string;
  /** The tab's name, e.g. "Office". */
  title: string;
  /** One or two plain sentences under the preview. */
  body: string;
  /** The live preview itself: a real component with sample data, never a picture. */
  render: () => JSX.Element;
  /** The button that opens the real page. */
  action?: { label: string; run: () => void };
}

const SAMPLE_BOTS = [
  { id: "sample-mitra", name: "Mitra", avatarShape: "hex", avatarColor: "orange" },
  { id: "sample-asha", name: "Asha", avatarShape: "blob", avatarColor: "green" },
  { id: "sample-vikram", name: "Vikram", avatarShape: "squircle", avatarColor: "blue" },
].map(
  (bot) =>
    ({
      ...bot,
      workspaceId: "",
      role: "",
      description: "",
      notifications: true,
      threadId: null,
      accent: "neutral",
      time: "",
      preview: "",
    }) as unknown as BotProfile,
);

const SAMPLE_TITLES: MessageKey[] = [
  "whatsNew039Sample1",
  "whatsNew039Sample2",
  "whatsNew039Sample3",
  "whatsNew039Sample4",
];

/** A card for the preview; the real page gets its cards from the app's own work. */
export function sampleBoardCard(
  key: string,
  title: string,
  botId: string,
  column: BoardColumnId,
  minutesAgo: number,
  now: number,
): BoardCard {
  return {
    key,
    kind: "card",
    title,
    text: title,
    botId,
    column,
    derivedColumn: column,
    movedByOwner: false,
    createdAt: new Date(now - minutesAgo * 60_000).toISOString(),
    finishedAt: null,
    running: column === "doing",
    blockedBy: [],
    waiting: column === "needs-ok",
    waitReason: column === "needs-ok" ? "approval" : null,
    approvalId: null,
    acceptanceCriteria: [],
    review: null,
    reviewerBotId: null,
    fixRounds: 0,
    doneBy: null,
    error: null,
    turns: [],
    deliverables: [],
    notes: [],
    runId: null,
    progress: { todo: 0.05, doing: 0.45, "needs-ok": 0.6, review: 0.8, done: 1 }[column],
    canMove: true,
    canReassign: true,
  };
}

/** The Board, small and live: sample cards the owner can drag, and that move on by themselves. */
export function BoardMiniPreview(props: { bots: BotProfile[] }) {
  const now = Date.now();
  const bots = () => (props.bots.length >= 2 ? props.bots.slice(0, 3) : SAMPLE_BOTS);
  const who = (index: number) => bots()[index % bots().length]?.id ?? "";
  const [cards, setCards] = createSignal<BoardCard[]>([
    sampleBoardCard("sample:1", t(SAMPLE_TITLES[0] as MessageKey), who(0), "todo", 4, now),
    sampleBoardCard("sample:2", t(SAMPLE_TITLES[1] as MessageKey), who(1), "doing", 12, now),
    sampleBoardCard("sample:3", t(SAMPLE_TITLES[2] as MessageKey), who(2), "needs-ok", 25, now),
    sampleBoardCard("sample:4", t(SAMPLE_TITLES[3] as MessageKey), who(1), "done", 90, now),
  ]);
  let touched = false;

  function place(key: string, column: BoardColumnId, botId?: string) {
    setCards((current) =>
      current.map((card) =>
        card.key === key
          ? {
              ...sampleBoardCard(
                card.key,
                card.title,
                botId ?? card.botId,
                column,
                Math.round((now - Date.parse(card.createdAt)) / 60_000),
                now,
              ),
              review:
                column === "done" && card.column === "review"
                  ? { verdict: "pass", reason: "", reviewerBotId: who(0), at: "" }
                  : card.review,
              reviewerBotId: column === "review" ? who(0) : null,
            }
          : card,
      ),
    );
  }

  onMount(() => {
    // The cards move on by themselves a few times, as on the real page while work happens.
    // Stops for good once the owner touches a card, and never runs with "Reduce motion".
    const still =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    const steps: [string, BoardColumnId][] = [
      ["sample:1", "doing"],
      ["sample:2", "review"],
      ["sample:2", "done"],
      ["sample:1", "review"],
      ["sample:1", "done"],
    ];
    let at = 0;
    const timer = setInterval(() => {
      const step = steps[at];
      at += 1;
      if (touched || !step) {
        clearInterval(timer);
        return;
      }
      place(step[0], step[1]);
    }, 2200);
    onCleanup(() => clearInterval(timer));
  });

  return (
    <BoardSurface
      mini
      cards={cards()}
      bots={bots()}
      now={now}
      onMove={(card, column) => {
        touched = true;
        place(card.key, column);
      }}
      onReassign={(card, botId) => {
        touched = true;
        place(card.key, card.column, botId);
      }}
    />
  );
}

/**
 * "What's new in 0.39": short, skippable, shown once after the update (the caller remembers
 * that in localStorage under WHATS_NEW_039_KEY; closing it here writes the key).
 *
 * ── SLOT FOR THE OFFICE AND WORKFLOW PREVIEWS ──────────────────────────────────────────────
 * Pass them in `previews`, in the order they should appear after the Board:
 *   <WhatsNew039 previews={[{ id: "office", title, body, render: () => <OfficeMini />, action }]} />
 * Each one gets its own tab and the same frame as the Board's pane. Nothing else changes here.
 * ───────────────────────────────────────────────────────────────────────────────────────────
 */
export function WhatsNew039(props: {
  bots: BotProfile[];
  onClose: () => void;
  onOpenBoard: () => void;
  previews?: WhatsNewPreview[];
}) {
  const panes = createMemo<WhatsNewPreview[]>(() => [
    {
      id: "board",
      title: t("navBoard"),
      body: t("whatsNew039BoardBody"),
      render: () => <BoardMiniPreview bots={props.bots} />,
      action: { label: t("whatsNew039OpenBoard"), run: () => finish(props.onOpenBoard) },
    },
    ...(props.previews ?? []),
  ]);
  const [tab, setTab] = createSignal("board");
  const pane = () => panes().find((candidate) => candidate.id === tab()) ?? panes()[0];
  let dialog: HTMLDivElement | undefined;

  function finish(next: () => void) {
    try {
      window.localStorage.setItem(WHATS_NEW_039_KEY, "seen");
    } catch {
      // Without storage it simply shows again next time.
    }
    next();
  }

  onMount(() => dialog?.focus());

  function onTabKey(event: KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const list = panes();
    const at = list.findIndex((candidate) => candidate.id === tab());
    const rtl = document.documentElement.dir === "rtl";
    const step = (event.key === "ArrowRight") !== rtl ? 1 : -1;
    const next = list[(at + step + list.length) % list.length];
    if (!next) return;
    setTab(next.id);
    queueMicrotask(() =>
      dialog?.querySelector<HTMLElement>(`[data-whats-new-tab="${next.id}"]`)?.focus(),
    );
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the backdrop closes the panel; the panel itself handles keys
    <div
      class="whats-new-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) finish(props.onClose);
      }}
    >
      <div
        class="whats-new"
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-039-title"
        tabIndex={-1}
        ref={dialog}
        onKeyDown={(event) => {
          if (event.key === "Escape") finish(props.onClose);
        }}
      >
        <header class="whats-new-head">
          <div>
            <h2 id="whats-new-039-title">{t("whatsNew039Title")}</h2>
            <p>{t("whatsNew039Lead")}</p>
          </div>
          <button type="button" class="whats-new-skip" onClick={() => finish(props.onClose)}>
            {t("whatsNew039Skip")}
          </button>
        </header>
        <Show when={panes().length > 1}>
          <div class="whats-new-tabs" role="tablist" aria-label={t("whatsNew039Title")}>
            <For each={panes()}>
              {(candidate) => (
                <button
                  type="button"
                  role="tab"
                  id={`whats-new-tab-${candidate.id}`}
                  data-whats-new-tab={candidate.id}
                  aria-selected={tab() === candidate.id}
                  tabIndex={tab() === candidate.id ? 0 : -1}
                  onClick={() => setTab(candidate.id)}
                  onKeyDown={onTabKey}
                >
                  {candidate.title}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={pane()} keyed>
          {(current) => (
            <section class="whats-new-pane" id="whats-new-039-pane" aria-label={current.title}>
              <div class="whats-new-live">{current.render()}</div>
              <div class="whats-new-foot">
                <p>
                  <strong>{current.title}</strong>
                  <span>{current.body}</span>
                  <Show when={current.id === "board"}>
                    <span class="whats-new-try">{t("whatsNew039Try")}</span>
                  </Show>
                </p>
                <Show when={current.action}>
                  {(action) => (
                    <button type="button" class="board-primary" onClick={() => action().run()}>
                      {action().label}
                    </button>
                  )}
                </Show>
              </div>
            </section>
          )}
        </Show>
      </div>
    </div>
  );
}
