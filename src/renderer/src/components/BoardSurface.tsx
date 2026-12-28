import { createMemo, createSignal, For, type JSX, onCleanup, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { BOARD_COLUMNS, type BoardCard, type BoardColumnId } from "../../../shared/board";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { speechLocale } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";
import { TaskChanges } from "./TaskChanges";
import { loadTaskRatings, TaskThumbs } from "./TaskThumbs";
import { placeBeside } from "./ui/floating";
import "./board.css";

/**
 * A short, stable code for a card (as in the design's "SK-120"), worked out from its key so it
 * stays the same on every screen and every start. Shown on the card and in its side panel.
 */
export function boardCode(key: string): string {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `SK-${((hash >>> 0) % 1_679_616).toString(36).toUpperCase().padStart(4, "0")}`;
}

/** The small picture at the top of a card: what kind of work it is. */
const KIND_ICON: Record<BoardCard["kind"], string> = {
  card: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3",
  delivery: "M4 6h16v12H4zM4 7l8 6 8-6",
  task: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  approval: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
};

export const COLUMN_LABELS: Record<BoardColumnId, MessageKey> = {
  todo: "boardColTodo",
  doing: "boardColDoing",
  "needs-ok": "boardColNeedsOk",
  review: "boardColReview",
  done: "boardColDone",
};

const COLUMN_HINTS: Record<BoardColumnId, MessageKey> = {
  todo: "boardEmptyTodo",
  doing: "boardEmptyDoing",
  "needs-ok": "boardEmptyNeedsOk",
  review: "boardEmptyReview",
  done: "boardEmptyDone",
};

export const WAIT_LABELS: Record<NonNullable<BoardCard["waitReason"]>, MessageKey> = {
  approval: "boardWaitApproval",
  failed: "boardWaitFailed",
  stopped: "boardWaitStopped",
  "no-reviewer": "boardWaitNoReviewer",
  "review-unclear": "boardWaitReviewUnclear",
  "review-failed": "boardWaitReviewFailed",
  "fix-limit": "boardWaitFixLimit",
  disagree: "boardWaitDisagree",
};

/** "12 min", "3 hr", "2 days" in the app's language. */
export function formatSpan(fromIso: string, now: number): string {
  const from = Date.parse(fromIso);
  const minutes = Number.isFinite(from) ? Math.max(0, Math.floor((now - from) / 60_000)) : 0;
  const [value, unit] =
    minutes < 60
      ? [Math.max(1, minutes), "minute"]
      : minutes < 60 * 24
        ? [Math.floor(minutes / 60), "hour"]
        : [Math.floor(minutes / (60 * 24)), "day"];
  try {
    return new Intl.NumberFormat(speechLocale(), {
      style: "unit",
      unit,
      unitDisplay: "short",
    }).format(value);
  } catch {
    return `${value} ${unit}`;
  }
}

/** A column draws its newest cards first; the rest come with "Show all". */
const FIRST_CARDS = 50;

export interface BoardSurfaceProps {
  cards: BoardCard[];
  bots: BotProfile[];
  now: number;
  /** The small live preview in "What's new": no filters, no header buttons. */
  mini?: boolean;
  coworkerReview?: boolean;
  selectedKey?: string | null;
  /** One friendly line about the last thing that could not be done. */
  notice?: string | null;
  onMove: (card: BoardCard, column: BoardColumnId) => void;
  onReassign: (card: BoardCard, botId: string) => void;
  onOpenCard?: (card: BoardCard) => void;
  onToggleReview?: (enabled: boolean) => void;
  onNewTask?: () => void;
  onDismissNotice?: () => void;
  /** The side panel of the open card. */
  panel?: JSX.Element;
}

/**
 * The board itself: five columns of cards, the coworker strip, the filters. It only draws what
 * it is given and reports what the owner did, so the same component is the real page and the
 * live preview in "What's new".
 */
export function BoardSurface(props: BoardSurfaceProps) {
  loadTaskRatings();
  const [coworker, setCoworker] = createSignal("all");
  const [status, setStatus] = createSignal<BoardColumnId | "all">("all");
  const [onlyMine, setOnlyMine] = createSignal(false);
  const [dragging, setDragging] = createSignal<string | null>(null);
  const [over, setOver] = createSignal<string | null>(null);
  const [menuFor, setMenuFor] = createSignal<string | null>(null);

  const bot = (id: string) => props.bots.find((candidate) => candidate.id === id);
  const botName = (id: string) => bot(id)?.name ?? t("boardSomeone");
  const draggedCard = () => props.cards.find((card) => card.key === dragging());

  const visible = createMemo(() =>
    props.cards.filter(
      (card) =>
        (coworker() === "all" || card.botId === coworker()) &&
        (status() === "all" || card.column === status()) &&
        (!onlyMine() || card.waiting),
    ),
  );
  const columns = createMemo(() =>
    BOARD_COLUMNS.filter((column) => status() === "all" || column === status()),
  );
  const cardsIn = (column: BoardColumnId) => visible().filter((card) => card.column === column);
  const [whole, setWhole] = createSignal<readonly BoardColumnId[]>([]);
  const drawnIn = (column: BoardColumnId) =>
    whole().includes(column) ? cardsIn(column) : cardsIn(column).slice(0, FIRST_CARDS);
  const filtered = () => coworker() !== "all" || status() !== "all" || onlyMine();
  const waitingCount = () => props.cards.filter((card) => card.waiting).length;

  function clearFilters() {
    setCoworker("all");
    setStatus("all");
    setOnlyMine(false);
  }

  function endDrag() {
    setDragging(null);
    setOver(null);
  }

  function dropOnColumn(column: BoardColumnId) {
    const card = draggedCard();
    endDrag();
    if (card?.canMove && card.column !== column) props.onMove(card, column);
  }

  function dropOnBot(botId: string) {
    const card = draggedCard();
    endDrag();
    if (card?.canReassign && card.botId !== botId) props.onReassign(card, botId);
  }

  /* The "Move to…" menu: the keyboard way to do everything dragging does. */
  let closeMenuOnOutside: ((event: MouseEvent) => void) | null = null;
  function closeMenu(refocus = false) {
    const key = menuFor();
    setMenuFor(null);
    if (closeMenuOnOutside) document.removeEventListener("mousedown", closeMenuOnOutside);
    closeMenuOnOutside = null;
    if (refocus && key) {
      for (const button of document.querySelectorAll<HTMLElement>("[data-board-menu-button]")) {
        if (button.dataset.boardMenuButton === key) button.focus();
      }
    }
  }
  function openMenu(key: string) {
    closeMenu();
    setMenuFor(key);
    closeMenuOnOutside = (event) => {
      if (!(event.target as HTMLElement | null)?.closest(".board-menu, .board-card-more")) {
        closeMenu();
      }
    };
    document.addEventListener("mousedown", closeMenuOnOutside);
    queueMicrotask(() =>
      document.querySelector<HTMLElement>(".board-menu [role='menuitem']")?.focus(),
    );
  }
  onCleanup(() => closeMenu());

  function onMenuKey(event: KeyboardEvent) {
    const items = [
      ...((event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role='menuitem']") ??
        []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    } else if (event.key === "Tab") {
      closeMenu();
    }
  }

  /** Alt + Left/Right on a card moves it one column: quick for keyboard users. */
  function onCardKey(event: KeyboardEvent, card: BoardCard) {
    if (!event.altKey || !card.canMove) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const rtl = document.documentElement.dir === "rtl";
    const forward = (event.key === "ArrowRight") !== rtl;
    const next = BOARD_COLUMNS[BOARD_COLUMNS.indexOf(card.column) + (forward ? 1 : -1)];
    if (next) props.onMove(card, next);
  }

  const reviewId = `board-review-${Math.random().toString(36).slice(2, 8)}`;

  return (
    <div class="board" classList={{ "board-mini": props.mini === true }}>
      <Show when={!props.mini}>
        <div class="board-toolbar">
          <label class="board-filter">
            <span>{t("boardFilterCoworker")}</span>
            <select value={coworker()} onChange={(event) => setCoworker(event.currentTarget.value)}>
              <option value="all">{t("boardFilterEveryone")}</option>
              <For each={props.bots}>
                {(candidate) => <option value={candidate.id}>{candidate.name}</option>}
              </For>
            </select>
          </label>
          <label class="board-filter">
            <span>{t("boardFilterStatus")}</span>
            <select
              value={status()}
              onChange={(event) => setStatus(event.currentTarget.value as BoardColumnId | "all")}
            >
              <option value="all">{t("boardFilterAllStatus")}</option>
              <For each={BOARD_COLUMNS}>
                {(column) => <option value={column}>{t(COLUMN_LABELS[column])}</option>}
              </For>
            </select>
          </label>
          <button
            type="button"
            class="board-chip-toggle"
            aria-pressed={onlyMine()}
            onClick={() => setOnlyMine((current) => !current)}
          >
            <span class="board-dot" aria-hidden="true" />
            {t("boardFilterMine")}
            <Show when={waitingCount() > 0}>
              <span class="board-count">{waitingCount()}</span>
            </Show>
          </button>
          <span class="board-toolbar-gap" />
          <Show when={props.onToggleReview}>
            <label class="board-switch" for={reviewId} title={t("boardReviewHelp")}>
              <input
                id={reviewId}
                type="checkbox"
                role="switch"
                aria-checked={props.coworkerReview !== false}
                checked={props.coworkerReview !== false}
                onChange={(event) => props.onToggleReview?.(event.currentTarget.checked)}
              />
              <span class="board-switch-track" aria-hidden="true" />
              <span>{t("boardReviewSwitch")}</span>
            </label>
          </Show>
          <Show when={props.onNewTask}>
            <button type="button" class="board-primary" onClick={() => props.onNewTask?.()}>
              <span aria-hidden="true">+</span> {t("boardNewTask")}
            </button>
          </Show>
        </div>
      </Show>

      <Show when={props.notice}>
        <p class="board-notice" role="status">
          <span>{props.notice}</span>
          <Show when={props.onDismissNotice}>
            <button type="button" class="board-link" onClick={() => props.onDismissNotice?.()}>
              {t("boardOk")}
            </button>
          </Show>
        </p>
      </Show>

      {/* The coworker row is a drop target for giving a card to someone else: it shows while
          a card is dragged. Filtering by coworker is the Everyone menu (owner's design). */}
      <Show when={props.mini || dragging() !== null}>
        <ul class="board-team" aria-label={t("boardTeamLabel")}>
          <For each={props.bots}>
            {(candidate) => {
              const target = () => `bot:${candidate.id}`;
              const canDrop = () => {
                const card = draggedCard();
                return Boolean(card?.canReassign && card.botId !== candidate.id);
              };
              return (
                <li>
                  <button
                    type="button"
                    class="board-person"
                    classList={{
                      "board-person-on": coworker() === candidate.id,
                      "board-person-drop": canDrop(),
                      "board-person-over": over() === target() && canDrop(),
                    }}
                    aria-pressed={coworker() === candidate.id}
                    title={t("boardPersonHint", { name: candidate.name })}
                    onClick={() =>
                      setCoworker((current) => (current === candidate.id ? "all" : candidate.id))
                    }
                    onDragOver={(event) => {
                      if (!canDrop()) return;
                      event.preventDefault();
                      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
                      setOver(target());
                    }}
                    onDragLeave={() => over() === target() && setOver(null)}
                    onDrop={(event) => {
                      event.preventDefault();
                      dropOnBot(candidate.id);
                    }}
                  >
                    <AgentAvatar bot={candidate} />
                    <span>{candidate.name}</span>
                  </button>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>

      <div class="board-body">
        <div
          class="board-columns"
          data-scroll-x
          classList={{
            "board-columns-one": columns().length === 1,
            "board-columns-dragging": Boolean(draggedCard()),
          }}
        >
          <For each={columns()}>
            {(column) => {
              const headingId = `board-col-${column}-${reviewId}`;
              const canDrop = () => {
                const card = draggedCard();
                return Boolean(card?.canMove && card.column !== column);
              };
              return (
                <section
                  class={`board-column board-column-${column}`}
                  classList={{
                    "board-column-drop": canDrop(),
                    "board-column-over": over() === column && canDrop(),
                  }}
                  aria-labelledby={headingId}
                  data-column={column}
                  onDragOver={(event) => {
                    if (!canDrop()) return;
                    event.preventDefault();
                    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
                    setOver(column);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      if (over() === column) setOver(null);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    dropOnColumn(column);
                  }}
                >
                  <h2 id={headingId} class="board-column-title">
                    <span class="board-column-mark" aria-hidden="true" />
                    {t(COLUMN_LABELS[column])}
                    <span class="board-count">{cardsIn(column).length}</span>
                  </h2>
                  <ul class="board-cards">
                    <For each={drawnIn(column)}>
                      {(card) => (
                        <li
                          class={`board-card board-card-${card.kind}`}
                          classList={{
                            "board-card-selected": props.selectedKey === card.key,
                            "board-card-dragging": dragging() === card.key,
                            "board-card-running": card.running,
                            "board-card-waiting": card.waiting,
                          }}
                          data-card={card.key}
                          draggable={card.canMove || card.canReassign}
                          onDragStart={(event) => {
                            event.dataTransfer?.setData("text/plain", card.title);
                            if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
                            closeMenu();
                            setDragging(card.key);
                          }}
                          onDragEnd={endDrag}
                        >
                          <button
                            type="button"
                            class="board-card-open"
                            aria-keyshortcuts={
                              card.canMove ? "Alt+ArrowLeft Alt+ArrowRight" : undefined
                            }
                            onClick={() => props.onOpenCard?.(card)}
                            onKeyDown={(event) => onCardKey(event, card)}
                          >
                            <Show when={!props.mini}>
                              <span class="board-card-top">
                                <span
                                  class="board-card-kind"
                                  data-kind={card.kind}
                                  aria-hidden="true"
                                >
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d={KIND_ICON[card.kind]} />
                                  </svg>
                                </span>
                                <span class="board-card-code">{boardCode(card.key)}</span>
                              </span>
                            </Show>
                            <strong class="board-card-title">{card.title}</strong>
                            <span class="board-card-who">
                              <AgentAvatar bot={bot(card.botId)} />
                              <span class="board-card-name">{botName(card.botId)}</span>
                              <span class="board-card-time">
                                {card.running
                                  ? t("boardWorkingFor", {
                                      time: formatSpan(card.createdAt, props.now),
                                    })
                                  : t("boardAgo", { time: formatSpan(card.createdAt, props.now) })}
                              </span>
                            </span>
                            <Show when={card.blockedBy.length > 0}>
                              <span class="board-chip board-chip-blocked">
                                {t("boardBlockedBy", { name: card.blockedBy.join(", ") })}
                              </span>
                            </Show>
                            <Show when={card.waiting}>
                              <span class="board-chip board-chip-you">
                                <span class="board-dot" aria-hidden="true" />
                                {card.waitReason
                                  ? t(WAIT_LABELS[card.waitReason])
                                  : t("boardNeedsYou")}
                              </span>
                            </Show>
                            <Show when={card.column === "review" && card.reviewerBotId}>
                              <span class="board-chip">
                                {t("boardChecking", { name: botName(card.reviewerBotId ?? "") })}
                              </span>
                            </Show>
                            <Show when={card.review}>
                              {(review) => (
                                <span
                                  class="board-chip"
                                  classList={{
                                    "board-chip-pass": review().verdict === "pass",
                                    "board-chip-fix": review().verdict === "fix",
                                  }}
                                >
                                  <b>
                                    {review().verdict === "pass" ? t("boardPass") : t("boardFix")}
                                  </b>
                                  <Show when={review().reason}>
                                    <span class="board-chip-reason" title={review().reason}>
                                      {review().reason}
                                    </span>
                                  </Show>
                                </span>
                              )}
                            </Show>
                            <Show when={card.movedByOwner}>
                              <span class="board-card-moved">{t("boardMovedByYou")}</span>
                            </Show>
                            <span
                              class="board-progress"
                              aria-hidden="true"
                              style={{ "--board-progress": String(card.progress) }}
                            />
                          </button>
                          <Show when={!props.mini && card.column === "done" && card.turns.at(-1)}>
                            {(turn) => (
                              <>
                                <TaskThumbs title={card.title} turn={turn()} />
                                <TaskChanges turn={turn()} />
                              </>
                            )}
                          </Show>
                          <Show when={card.canMove || card.canReassign}>
                            <button
                              type="button"
                              class="board-card-more own-look"
                              aria-haspopup="menu"
                              aria-expanded={menuFor() === card.key}
                              aria-label={t("boardMoveCard", { title: card.title })}
                              title={t("boardMoveTo")}
                              data-board-menu-button={card.key}
                              onClick={() =>
                                menuFor() === card.key ? closeMenu() : openMenu(card.key)
                              }
                            >
                              <svg viewBox="0 0 20 20" aria-hidden="true">
                                <circle cx="4.5" cy="10" r="1.6" />
                                <circle cx="10" cy="10" r="1.6" />
                                <circle cx="15.5" cy="10" r="1.6" />
                              </svg>
                            </button>
                          </Show>
                          <Show when={menuFor() === card.key}>
                            <Portal>
                              <div
                                ref={(element) =>
                                  requestAnimationFrame(() => {
                                    const button = document.querySelector(
                                      `[data-board-menu-button="${card.key}"]`,
                                    );
                                    if (button) placeBeside(element, button);
                                  })
                                }
                                class="board-menu"
                                role="menu"
                                tabIndex={-1}
                                aria-label={t("boardMoveCard", { title: card.title })}
                                onKeyDown={onMenuKey}
                              >
                                <Show when={card.canMove}>
                                  <span class="board-menu-title">{t("boardMoveTo")}</span>
                                  <For each={BOARD_COLUMNS.filter((id) => id !== card.column)}>
                                    {(id) => (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        tabIndex={-1}
                                        onClick={() => {
                                          closeMenu(true);
                                          props.onMove(card, id);
                                        }}
                                      >
                                        {t(COLUMN_LABELS[id])}
                                      </button>
                                    )}
                                  </For>
                                </Show>
                                <Show when={card.canReassign && props.bots.length > 1}>
                                  <span class="board-menu-title">{t("boardGiveTo")}</span>
                                  <For
                                    each={props.bots.filter(
                                      (candidate) => candidate.id !== card.botId,
                                    )}
                                  >
                                    {(candidate) => (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        tabIndex={-1}
                                        onClick={() => {
                                          closeMenu(true);
                                          props.onReassign(card, candidate.id);
                                        }}
                                      >
                                        {candidate.name}
                                      </button>
                                    )}
                                  </For>
                                </Show>
                              </div>
                            </Portal>
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                  <Show when={drawnIn(column).length < cardsIn(column).length}>
                    <button
                      type="button"
                      class="board-link"
                      onClick={() => setWhole((current) => [...current, column])}
                    >
                      {t("boardShowAll")} ({cardsIn(column).length})
                    </button>
                  </Show>
                  <Show when={cardsIn(column).length === 0}>
                    <p class="board-column-empty">
                      {filtered() ? t("boardEmptyFiltered") : t(COLUMN_HINTS[column])}
                    </p>
                  </Show>
                </section>
              );
            }}
          </For>
        </div>
        {props.panel}
      </div>

      <Show when={!props.mini && filtered() && visible().length === 0 && props.cards.length > 0}>
        <p class="board-filter-empty">
          {t("boardNothingMatches")}{" "}
          <button type="button" class="board-link" onClick={clearFilters}>
            {t("boardShowAll")}
          </button>
        </p>
      </Show>
    </div>
  );
}
