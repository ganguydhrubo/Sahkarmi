import { createMemo, createSignal, For, Show } from "solid-js";
import type { QueueDelivery } from "../../../shared/ipc";
import { language } from "../preferences";
import "./task-history.css";
import { finishedState, isAppNote, taskTitle } from "./TaskQueueStrip";
import { HISTORY_TEXT, type HistoryText } from "./task-history-text";
import { Anchored, useDismiss } from "./ui/floating";

type Filter = "all" | "done" | "failed" | "stopped" | "notes";
/** About 30 rows at a time; more load as the list scrolls (the 4 GB rule). */
const PAGE = 30;

/**
 * FIX-QUEUE: finished tasks are never poured into the page. History is the shared popover:
 * grouped by day, searchable, filtered by how a task ended (each state in words), app notes
 * kept apart from the tasks a person gave. A click scrolls the chat to that task.
 */
export function TaskHistory(props: {
  anchor: () => HTMLElement | undefined;
  deliveries: QueueDelivery[];
  onClose: () => void;
  onOpenTask?: (messageId: string) => void;
}) {
  let surface: HTMLDivElement | undefined;
  useDismiss({ surface: () => surface, onClose: props.onClose, keep: props.anchor });
  const say = (): HistoryText => HISTORY_TEXT[language()] ?? (HISTORY_TEXT.en as HistoryText);
  const [query, setQuery] = createSignal("");
  const [filter, setFilter] = createSignal<Filter>("all");
  const [shown, setShown] = createSignal(PAGE);
  const rows = createMemo(() => {
    const words = query().trim().toLocaleLowerCase();
    return props.deliveries
      .filter((delivery) => finishedState(delivery.status) !== null)
      .filter((delivery) => {
        const note = isAppNote(delivery);
        if (filter() === "notes") return note;
        if (note) return false;
        return filter() === "all" || finishedState(delivery.status) === filter();
      })
      .filter((delivery) => !words || delivery.text.toLocaleLowerCase().includes(words))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  });
  const dayOf = (iso: string) => {
    const at = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today.getTime() - 86_400_000);
    const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
    if (same(at, today)) return say().today;
    if (same(at, yesterday)) return say().yesterday;
    return new Intl.DateTimeFormat(language(), { dateStyle: "medium" }).format(at);
  };
  const time = (iso: string) =>
    new Intl.DateTimeFormat(language(), { hour: "numeric", minute: "2-digit" }).format(
      new Date(iso),
    );
  const stateWord = (delivery: QueueDelivery) =>
    isAppNote(delivery) ? say().notes : say()[finishedState(delivery.status) ?? "stopped"];
  const filters: Filter[] = ["all", "done", "failed", "stopped", "notes"];
  return (
    <Anchored
      anchor={props.anchor}
      class="task-history-popover"
      role="dialog"
      aria-label={say().all}
      ref={(element: HTMLDivElement) => {
        surface = element;
      }}
    >
      <input
        type="search"
        class="task-history-search"
        placeholder={say().search}
        aria-label={say().search}
        value={query()}
        onInput={(event) => {
          setQuery(event.currentTarget.value);
          setShown(PAGE);
        }}
      />
      <fieldset class="task-history-filters" aria-label={say().all}>
        <For each={filters}>
          {(item) => (
            <button
              type="button"
              class="own-look"
              aria-pressed={filter() === item}
              onClick={() => {
                setFilter(item);
                setShown(PAGE);
              }}
            >
              {say()[item]}
            </button>
          )}
        </For>
      </fieldset>
      <div
        class="task-history-list"
        onScroll={(event) => {
          const box = event.currentTarget;
          if (box.scrollTop + box.clientHeight >= box.scrollHeight - 40) {
            setShown((count) => Math.min(rows().length, count + PAGE));
          }
        }}
      >
        <Show when={rows().length > 0} fallback={<p class="task-history-none">{say().none}</p>}>
          <ol>
            <For each={rows().slice(0, shown())}>
              {(delivery, index) => (
                <>
                  <Show
                    when={
                      index() === 0 ||
                      dayOf((rows()[index() - 1] as QueueDelivery).createdAt) !==
                        dayOf(delivery.createdAt)
                    }
                  >
                    <li class="task-history-day" aria-hidden="true">
                      {dayOf(delivery.createdAt)}
                    </li>
                  </Show>
                  <li
                    class={`task-history-row task-history-${isAppNote(delivery) ? "note" : (finishedState(delivery.status) ?? "stopped")}`}
                  >
                    <button
                      type="button"
                      class="own-look"
                      title={delivery.error ?? delivery.text.slice(0, 400)}
                      onClick={() => {
                        props.onOpenTask?.(delivery.messageId);
                        props.onClose();
                      }}
                    >
                      <span class="task-history-state">{stateWord(delivery)}</span>
                      <span class="task-history-title">{taskTitle(delivery, 200)}</span>
                      <time datetime={delivery.createdAt}>{time(delivery.createdAt)}</time>
                    </button>
                  </li>
                </>
              )}
            </For>
          </ol>
        </Show>
      </div>
    </Anchored>
  );
}

export default TaskHistory;
