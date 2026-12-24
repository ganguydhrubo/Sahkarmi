import { createResource, For, Show } from "solid-js";
import type { ScheduledTask } from "../../../shared/ipc";
import { morningWord as word } from "../morning-words";
import { language } from "../preferences";

const DAY_MS = 86_400_000;
const isMorning = (now: Date) => now.getHours() >= 4 && now.getHours() < 12;

/** Jobs that should have run in the last day and did not end well or are still to come. */
export function lateJobs(schedules: readonly ScheduledTask[], now: number): ScheduledTask[] {
  return schedules.filter(
    (task) =>
      task.enabled &&
      ((task.nextRunAt !== null && now - Date.parse(task.nextRunAt) > 10 * 60_000) ||
        ((task.lastNote?.kind === "failed" || task.lastNote?.kind === "paused") &&
          now - Date.parse(task.lastNote.at) < DAY_MS)),
  );
}

/** C0: in the morning at most three things, late first, then what waits, then the usual start. */
export function MorningThree(props: {
  workspaceId: string;
  botIds: readonly string[];
  waiting: number;
  onOpenCoworker: (botId: string) => void;
  onOpenApprovals: () => void;
  onStart: (botId: string, text: string) => void;
  now?: () => Date;
}) {
  const now = props.now ?? (() => new Date());
  const morning = isMorning(now());
  const [known] = createResource(
    () => (morning ? props.workspaceId : false),
    async (workspaceId) => ({
      late: lateJobs(
        (await window.sahkarmi?.schedules?.list?.().catch(() => [])) ?? [],
        now().getTime(),
      ),
      first:
        (await window.sahkarmi?.intelligence?.firstJob?.(workspaceId).catch(() => null)) ?? null,
    }),
  );
  const items = () => {
    const found = known();
    if (!found) return [];
    const short = (text: string) => (text.length > 70 ? `${text.slice(0, 69)}…` : text);
    const own = found.late.filter((task) => props.botIds.includes(task.botId));
    const usual = found.first;
    return [
      ...own.slice(0, props.waiting > 0 || usual ? 1 : 3).map((task) => ({
        line: word("late", { what: short(task.text) }),
        action: word("open"),
        run: () => props.onOpenCoworker(task.botId),
      })),
      ...(props.waiting > 0
        ? [
            {
              line: word("yes", { n: props.waiting.toLocaleString(language()) }),
              action: word("open"),
              run: props.onOpenApprovals,
            },
          ]
        : []),
      ...(usual
        ? [
            {
              line: word("usual", { what: short(usual.title) }),
              action: word("start"),
              run: () => props.onStart(usual.botId, usual.text),
            },
          ]
        : []),
    ].slice(0, 3);
  };
  return (
    <Show when={items().length > 0}>
      <section aria-label={word("title")}>
        <For each={items()}>
          {(item) => (
            <button type="button" class="today-card" onClick={() => item.run()}>
              <span class="today-card-dot" aria-hidden="true" />
              <span>{item.line}</span>
              <span class="today-card-action">{item.action}</span>
            </button>
          )}
        </For>
      </section>
    </Show>
  );
}
