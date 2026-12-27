import { createMemo, createSignal, For, lazy, onCleanup, Show, Suspense } from "solid-js";
import type { QueueDelivery, QueueSnapshot } from "../../../shared/ipc";
import { vocab } from "../activity-vocab";
import { t } from "../i18n";
import { friendlyTaskText } from "../message-display";

/** History loads only when it is opened (FIX-QUEUE). */
const TaskHistory = lazy(() => import("./TaskHistory"));
/** The tasks a person acts on show as rows under the line, at most this many. */
const ROWS = 3;
/** Rows use their whole width; the name is cut by the row itself, not at 48 letters. */
const ROW_TITLE = 200;
const FOLD_KEY = "sahkarmi.taskStripFolded";

/** The person's fold choice; with none, folded on a small window (960×760 and below). */
function initialFold(): boolean {
  try {
    const saved = localStorage.getItem(FOLD_KEY);
    if (saved === "1" || saved === "0") return saved === "1";
  } catch {
    // No storage (private window): fall back to the window size.
  }
  return typeof window !== "undefined" && window.innerWidth <= 1000;
}

interface TaskQueueStripProps {
  queue: QueueSnapshot | undefined;
  activeTurnId: string | null | undefined;
  onPause: () => void;
  onResume: () => void;
  onCancel: (deliveryId: string) => void;
  onStop: () => void;
  onSteer?: (deliveryId: string) => void;
  /** Changes a queued message's words; resolves true when saved. */
  onEdit?: (deliveryId: string, text: string) => Promise<boolean>;
  onMove?: (deliveryId: string, direction: "up" | "down") => void;
  /** Scrolls the chat to a task picked in History. */
  onOpenTask?: (messageId: string) => void;
}

/** Why the first waiting message has not started yet, or null when nothing waits. */
export function waitReason(
  queued: number,
  running: number,
  paused: boolean,
): "waitPaused" | "waitBusy" | "waitSlot" | null {
  if (queued === 0) return null;
  if (paused) return "waitPaused";
  if (running > 0) return "waitBusy";
  return "waitSlot";
}

/** Only the owner's own messages can be changed (not notes from coworkers or the app). */
function canEdit(delivery: QueueDelivery): boolean {
  return delivery.sender.kind === "user" && delivery.origin !== "system";
}

/**
 * A note the app itself put in the queue (an approval answered, the browser handed back, a
 * plan reminder). Not a task the person gave: never counted as one, kept under History › Notes.
 */
export function isAppNote(delivery: QueueDelivery): boolean {
  return delivery.origin === "system";
}

/**
 * How a finished task ended. Only "completed" counts as done: a failed, cancelled or
 * interrupted task is never reported as done (two failures are zero successes).
 */
export type FinishedState = "done" | "failed" | "stopped";
const FINISHED: Record<string, FinishedState> = {
  completed: "done",
  failed: "failed",
  cancelled: "stopped",
  interrupted: "stopped",
};
export function finishedState(status: string): FinishedState | null {
  return FINISHED[status] ?? null;
}
/** Counts per finished state, for the quiet history line. */
export function finishedCounts(deliveries: readonly { status: string }[]) {
  const counts = { done: 0, failed: 0, stopped: 0 };
  for (const delivery of deliveries) {
    const state = finishedState(delivery.status);
    if (state) counts[state] += 1;
  }
  return counts;
}

/** Queued / running / done tasks for the selected coworker, pinned above the thread. */
export function TaskQueueStrip(props: TaskQueueStripProps) {
  const [expanded, setExpanded] = createSignal(false);
  const [folded, setFolded] = createSignal(initialFold());
  const [showAll, setShowAll] = createSignal(false);
  /** The chat under the strip: below this height the rows fold by themselves (not saved). */
  // Once the person folds or opens the rows here, their choice wins over the auto-fold.
  let chose = false;
  const MIN_CHAT = 120;
  function watchChat(section: HTMLElement) {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      // clientHeight with padding: an 8 px sliver measures 0 in contentRect. A chat that is not
      // laid out (display: none) has no client rects and is left alone.
      const chat = entry?.target as HTMLElement | undefined;
      if (!chat || folded() || chose || chat.getClientRects().length === 0) return;
      if (chat.clientHeight < MIN_CHAT) setFolded(true);
    });
    onCleanup(() => observer.disconnect());
    queueMicrotask(() => {
      const chat = section.parentElement?.querySelector(".conversation-scroll");
      if (chat) observer.observe(chat);
    });
  }
  function toggleFold() {
    chose = true;
    const next = !folded();
    setFolded(next);
    try {
      localStorage.setItem(FOLD_KEY, next ? "1" : "0");
    } catch {
      // Remembered for this window only.
    }
  }
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [draft, setDraft] = createSignal("");
  const [saving, setSaving] = createSignal(false);
  // The message being changed may start meanwhile; then the editor closes by itself.
  const editing = () => {
    const id = editingId();
    return id ? queued().some((delivery) => delivery.id === id) : false;
  };
  function startEdit(delivery: QueueDelivery) {
    setDraft(delivery.text);
    setEditingId(delivery.id);
  }
  async function saveEdit() {
    const id = editingId();
    if (!id || !props.onEdit || saving()) return;
    setSaving(true);
    try {
      if (await props.onEdit(id, draft())) setEditingId(null);
    } finally {
      setSaving(false);
    }
  }
  const deliveries = () => props.queue?.deliveries ?? [];
  const queued = createMemo(() =>
    deliveries()
      .filter((delivery) => delivery.status === "queued")
      .sort((left, right) => (left.position ?? 0) - (right.position ?? 0)),
  );
  const running = createMemo(() =>
    deliveries().filter(
      (delivery) => delivery.status === "starting" || delivery.status === "running",
    ),
  );
  const finished = createMemo(() =>
    deliveries()
      .filter((delivery) => finishedState(delivery.status) !== null)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  );
  // A person's count is the tasks they (or a schedule) gave; the app's own notes are not tasks.
  const counts = createMemo(() =>
    finishedCounts(finished().filter((delivery) => !isAppNote(delivery))),
  );
  let historyButton: HTMLButtonElement | undefined;
  /** Running first, then waiting: the rows under the line, at most three. */
  const rowsShown = createMemo(() => {
    const all = [...running(), ...queued()];
    return showAll() ? all : all.slice(0, ROWS);
  });
  const hiddenCount = () =>
    running().length + queued().length - Math.min(ROWS, running().length + queued().length);
  const moreCount = () => running().length + queued().length - rowsShown().length;
  const paused = () => Boolean(props.queue?.paused);
  const active = () => queued().length + running().length > 0;
  // Nothing has run here and nothing waits: no strip at all (no "0 queued, 0 done" noise).
  const hidden = () => !active() && !paused() && finished().length === 0;
  /** "2 done · 1 failed": only the counts that are not zero. */
  const historyText = () =>
    [
      counts().done ? t("taskDoneCount", { count: String(counts().done) }) : "",
      counts().failed ? t("taskFailedCount", { count: String(counts().failed) }) : "",
      counts().stopped ? t("taskStoppedCount", { count: String(counts().stopped) }) : "",
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <Show when={!hidden()}>
      <section
        ref={watchChat}
        class="task-strip"
        aria-label={t("taskQueue")}
        classList={{ "task-strip-idle": !active() }}
      >
        <div class="task-strip-counts">
          {/* "1 running · 4 waiting" folds the rows to this one line and opens them again. */}
          <Show when={active()}>
            <button
              type="button"
              class="task-fold own-look"
              aria-expanded={!folded()}
              onClick={toggleFold}
            >
              <Show when={running().length > 0}>
                <span class="task-count task-count-running">
                  <b>{running().length}</b> {vocab().LABELS.queueRunning}
                </span>
              </Show>
              <Show when={queued().length > 0}>
                <span class="task-count task-count-queued">
                  <b>{queued().length}</b> {vocab().LABELS.queueQueued}
                </span>
              </Show>
              <svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6" />
              </svg>
            </button>
          </Show>
          <Show when={paused()}>
            <span class="task-paused-pill">{vocab().LABELS.queuePaused}</span>
          </Show>
          <Show when={finished().length > 0}>
            <button
              ref={historyButton}
              type="button"
              class="task-history-toggle own-look"
              aria-expanded={expanded()}
              aria-haspopup="dialog"
              onClick={() => setExpanded((value) => !value)}
            >
              <span>{t("taskHistory")}</span>
              <small>{historyText()}</small>
            </button>
          </Show>
          <span class="task-strip-spacer" />
          <Show
            when={paused()}
            fallback={
              <Show when={active()}>
                <button
                  type="button"
                  class="task-strip-button"
                  title={t("queuePauseHint")}
                  onClick={props.onPause}
                >
                  {t("pause")}
                </button>
              </Show>
            }
          >
            <button
              type="button"
              class="task-strip-button task-strip-button-primary"
              onClick={props.onResume}
            >
              {t("resume")}
            </button>
          </Show>
        </div>
        <Show when={!folded() && waitReason(queued().length, running().length, paused())}>
          {(reason) => (
            <p class="task-strip-hint task-wait-reason" data-testid="task-wait-reason">
              {t(reason())}
            </p>
          )}
        </Show>
        <Show when={editing()}>
          <form
            class="task-edit"
            onSubmit={(event) => {
              event.preventDefault();
              void saveEdit();
            }}
          >
            <label class="task-edit-label" for="task-edit-text">
              {t("queueEditTitle")}
            </label>
            <textarea
              id="task-edit-text"
              class="task-edit-text"
              rows={3}
              value={draft()}
              onInput={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setEditingId(null);
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void saveEdit();
                }
              }}
              ref={(element) => queueMicrotask(() => element.focus())}
            />
            <div class="task-edit-buttons">
              <button type="button" class="task-strip-button" onClick={() => setEditingId(null)}>
                {t("queueEditKeep")}
              </button>
              <button
                type="submit"
                class="task-strip-button task-strip-button-primary"
                disabled={saving() || !draft().trim()}
              >
                {t("queueEditSave")}
              </button>
            </div>
          </form>
        </Show>
        <ol class="task-chips" hidden={folded()}>
          <For each={rowsShown().filter((delivery) => delivery.status !== "queued")}>
            {(delivery) => (
              <TaskChip delivery={delivery} state="running">
                <Show when={props.activeTurnId}>
                  <button
                    type="button"
                    onClick={props.onStop}
                    title={t("queueStopHint")}
                    aria-label={`${t("stop")}: ${taskTitle(delivery)}`}
                  >
                    {t("stop")}
                  </button>
                </Show>
              </TaskChip>
            )}
          </For>
          <For each={rowsShown().filter((delivery) => delivery.status === "queued")}>
            {(delivery) => (
              <TaskChip delivery={delivery} state="queued">
                <Show when={props.onMove && queued().length > 1}>
                  <button
                    type="button"
                    class="task-chip-move"
                    disabled={queued()[0]?.id === delivery.id}
                    onClick={() => props.onMove?.(delivery.id, "up")}
                    aria-label={`${t("queueMoveUp")}: ${taskTitle(delivery)}`}
                    title={t("queueMoveUp")}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    class="task-chip-move"
                    disabled={queued().at(-1)?.id === delivery.id}
                    onClick={() => props.onMove?.(delivery.id, "down")}
                    aria-label={`${t("queueMoveDown")}: ${taskTitle(delivery)}`}
                    title={t("queueMoveDown")}
                  >
                    ↓
                  </button>
                </Show>
                <Show when={props.onEdit && canEdit(delivery)}>
                  <button
                    type="button"
                    onClick={() => startEdit(delivery)}
                    aria-label={`${t("queueEdit")}: ${taskTitle(delivery)}`}
                    title={t("queueEditHint")}
                  >
                    {t("queueEdit")}
                  </button>
                </Show>
                <Show when={props.activeTurnId && props.onSteer}>
                  <button
                    type="button"
                    class="task-chip-steer"
                    onClick={() => props.onSteer?.(delivery.id)}
                    aria-label={`${t("sendNow")}: ${taskTitle(delivery)}`}
                    title={t("sendNowHint")}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      width="12"
                      height="12"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <polyline points="10 6 14 10 10 14" />
                      <path d="M2 2v4a4 4 0 0 0 4 4h8" />
                    </svg>
                    <span>{t("sendNow")}</span>
                  </button>
                </Show>
                <button
                  type="button"
                  onClick={() => props.onCancel(delivery.id)}
                  aria-label={`${t("cancel")}: ${friendlyTaskText(delivery.text)}`}
                >
                  {t("cancel")}
                </button>
              </TaskChip>
            )}
          </For>
        </ol>
        {/* More than three: a quiet "2 more waiting" opens the full waiting list here. */}
        <Show when={!folded() && hiddenCount() > 0}>
          <button
            type="button"
            class="task-more own-look"
            aria-expanded={showAll()}
            onClick={() => setShowAll((value) => !value)}
          >
            {moreCount() > 0
              ? t("taskMoreWaiting", { count: String(moreCount()) })
              : t("taskFewerWaiting")}
          </button>
        </Show>
        <Show when={expanded()}>
          <Suspense>
            <TaskHistory
              anchor={() => historyButton}
              deliveries={deliveries()}
              onClose={() => setExpanded(false)}
              onOpenTask={props.onOpenTask}
            />
          </Suspense>
        </Show>
      </section>
    </Show>
  );
}

function TaskChip(props: {
  delivery: QueueDelivery;
  state: "queued" | "running" | FinishedState;
  children?: unknown;
}) {
  return (
    <li
      class={`task-chip task-chip-${props.state}`}
      title={props.delivery.error ?? props.delivery.text.slice(0, 400)}
    >
      <span class="task-chip-dot" aria-hidden="true" />
      <span class="task-chip-title" dir="auto">
        <Show when={props.state === "queued" && props.delivery.position}>
          <small>#{props.delivery.position} </small>
        </Show>
        {taskTitle(props.delivery, ROW_TITLE)}
      </span>
      {props.children as never}
    </li>
  );
}

/**
 * A short title for a task: the first meaningful line of what was asked, without markdown
 * markers, in sentence case when it was typed in capitals, cut at a word boundary.
 */
export function taskTitle(delivery: QueueDelivery, max = 48): string {
  const text = friendlyTaskText(delivery.text)
    .replace(/^\[[^\]]+\]\s*/, "")
    .trim();
  const line =
    text
      .split(/\r?\n/)
      .map((candidate) =>
        candidate
          .replace(/^[#>*\-\s\d.)]+/, "")
          .replace(/[*_`]/g, "")
          .trim(),
      )
      .find((candidate) => candidate.length > 0) ?? "";
  if (!line) {
    return delivery.attachments.map((attachment) => attachment.name).join(", ") || "Task";
  }
  const readable = /[a-z]/.test(line) ? line : line.charAt(0) + line.slice(1).toLowerCase();
  if (readable.length <= max) return readable;
  const cut = readable.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:—-]+$/, "")}…`;
}
