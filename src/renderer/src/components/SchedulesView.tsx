import { createEffect, createMemo, createSignal, For, on, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import type { CreateScheduleInput, Routine, RoutineRun, ScheduledTask } from "../../../shared/ipc";
import {
  addDays,
  type CalendarEntry,
  type CalendarMode,
  calendarDays,
  calendarEntries,
  calendarRange,
  sameDay,
  shiftAnchor,
  startOfDay,
  upcomingRuns,
} from "../calendar";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { AgentAvatar } from "./AgentAvatar";
import { EmptyState } from "./EmptyState";
import { MorningBriefSettings } from "./MorningBriefSettings";
import { RunNoteLine } from "./RunNoteLine";
import {
  CadencePicker,
  cadenceFromDraft,
  defaultCadenceDraft,
  describeCadence,
  localeTag,
  ScheduleList,
} from "./ScheduleControls";
import { Tip } from "./Tip";
import "../routines.css";
import { Dialog } from "./ui/Dialog";
import "./hub.css";
import "./schedules.css";
import WhoFits from "./WhoFits";

/** Entries shown per day before collapsing into "+N more" (week and month views). */
const MAX_PER_DAY = 3;

const MODES: Array<{ mode: CalendarMode; label: MessageKey }> = [
  { mode: "day", label: "calendarDay" },
  { mode: "week", label: "calendarWeek" },
  { mode: "month", label: "calendarMonth" },
];

const STATE_LABELS: Record<Exclude<CalendarEntry["state"], "upcoming">, MessageKey> = {
  ran: "calendarRan",
  running: "routineStatusRunning",
  done: "routineStatusDone",
  failed: "routineStatusFailed",
};

/** The task's run of this day could not start: the day list says why, with "Run now" (A20). */
const failedOn = (task: ScheduledTask, day: Date) =>
  task.lastNote?.kind === "failed" &&
  task.lastRunAt !== null &&
  sameDay(new Date(task.lastRunAt), day);

/** Every scheduled task and routine on a calendar, plus the task list grouped by coworker. */
export function SchedulesView(props: {
  schedules: ScheduledTask[];
  routines?: Routine[];
  runs?: RoutineRun[];
  bots: BotProfile[];
  /** Injected for tests; defaults to the current time. */
  now?: Date;
  onToggle: (task: ScheduledTask) => void;
  onDelete: (task: ScheduledTask) => void;
  onRunNow: (task: ScheduledTask) => void;
  onTogglePhone?: (task: ScheduledTask) => void;
  onOpenCoworker: (botId: string) => void;
  /** Opens Automate › Routines. */
  onOpenRoutines?: () => void;
  /** Saves a new scheduled task (the same call the chat's clock makes). */
  onCreate?: (input: CreateScheduleInput) => Promise<void>;
}) {
  const [creating, setCreating] = createSignal(false);
  const groups = () =>
    props.bots
      .map((bot) => ({ bot, tasks: props.schedules.filter((task) => task.botId === bot.id) }))
      .filter((group) => group.tasks.length > 0);
  const now = () => props.now ?? new Date();
  const [selected, setSelected] = createSignal(startOfDay(props.now ?? new Date()));
  const upcoming = createMemo(() => upcomingRuns(props.schedules, props.routines ?? [], now()));
  const botFor = (botId: string | null) => props.bots.find((bot) => bot.id === botId);
  const time = (date: Date) =>
    new Intl.DateTimeFormat(localeTag(), { timeStyle: "short" }).format(date);
  const when = (date: Date) =>
    new Intl.DateTimeFormat(localeTag(), {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date);
  return (
    <section class="center-view schedules-view" aria-labelledby="schedules-heading">
      <header class="center-view-header window-drag">
        <h1 id="schedules-heading">{t("navSchedules")}</h1>
        <Show when={props.schedules.length > 0}>
          <span class="center-view-badge">
            {props.schedules.filter((task) => task.enabled).length}
          </span>
        </Show>
        <Show when={props.onCreate && props.bots.length > 0}>
          <button type="button" class="hub-new own-look" onClick={() => setCreating(true)}>
            <span aria-hidden="true">+</span> {t("scheduleNew")}
          </button>
        </Show>
      </header>
      <Show when={creating() && props.onCreate}>
        {(create) => (
          // Above the whole window (the rail included), inside the app's frame so the shared
          // select and checkbox looks still apply.
          <Portal mount={document.querySelector(".app-frame") ?? document.body}>
            <NewScheduleDialog
              bots={props.bots}
              onCreate={create()}
              onClose={() => setCreating(false)}
            />
          </Portal>
        )}
      </Show>
      <div class="center-view-body">
        <p class="center-view-intro">{t("schedulesIntro")}</p>
        <Tip id="tipSchedules" text="tipSchedules" />
        <ScheduleCalendar
          schedules={props.schedules}
          routines={props.routines ?? []}
          runs={props.runs ?? []}
          bots={props.bots}
          now={now()}
          selected={selected()}
          onSelect={setSelected}
        />
        <div class="schedules-split">
          {/* The day's list and the upcoming runs share the left column, so the cards on the
              right never push "Upcoming runs" down (reviewer, 19 Dec). */}
          <div class="schedules-main">
            <ScheduleDay
              day={selected()}
              schedules={props.schedules}
              routines={props.routines ?? []}
              runs={props.runs ?? []}
              bots={props.bots}
              now={now()}
              onToggle={props.onToggle}
              onRunNow={props.onRunNow}
              onOpenCoworker={props.onOpenCoworker}
            />
            <section class="upcoming-runs" aria-labelledby="upcoming-heading">
              <h2 id="upcoming-heading">{t("upcomingRuns")}</h2>
              <Show
                when={upcoming().length > 0}
                fallback={<p class="center-view-empty">{t("upcomingEmpty")}</p>}
              >
                <ul>
                  <For each={upcoming()}>
                    {(entry) => (
                      <li>
                        <AgentAvatar bot={botFor(entry.botId)} />
                        <span class="upcoming-title">
                          <strong>{entry.title}</strong>
                          <small>
                            {when(entry.at)} · {time(entry.at)}
                            <Show when={entry.kind === "routine"}> · {t("calendarRoutine")}</Show>
                          </small>
                        </span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </section>
          </div>
          <aside class="schedules-aside">
            <MorningBriefSettings />
            <Show when={props.onOpenRoutines}>
              <section class="schedules-routines-card">
                <span class="schedules-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 4h6v6H4zM14 14h6v6h-6zM7 10v4a3 3 0 0 0 3 3h4" />
                  </svg>
                </span>
                <h2>{t("navRoutines")}</h2>
                <p>{t("schedRoutinesBody")}</p>
                <button
                  type="button"
                  class="schedules-card-link own-look"
                  onClick={() => props.onOpenRoutines?.()}
                >
                  {t("open")} <span aria-hidden="true">→</span>
                </button>
              </section>
            </Show>
          </aside>
        </div>
        <h2 class="schedules-subheading">{t("calendarAllTasks")}</h2>
        <Show
          when={groups().length > 0}
          fallback={
            <EmptyState
              lead={t("emptySchedulesLead")}
              promise={t("emptySchedulesPromise")}
              body={t("schedulesEmptyAll")}
            />
          }
        >
          <For each={groups()}>
            {(group) => (
              <section class="schedules-group" aria-label={group.bot.name}>
                <button
                  type="button"
                  class="approval-coworker"
                  onClick={() => props.onOpenCoworker(group.bot.id)}
                >
                  <AgentAvatar bot={group.bot} />
                  <span>
                    <strong>{group.bot.name}</strong>
                    <small>{group.bot.role}</small>
                  </span>
                </button>
                <ScheduleList
                  schedules={group.tasks}
                  onToggle={props.onToggle}
                  onDelete={props.onDelete}
                  onRunNow={props.onRunNow}
                  onTogglePhone={props.onTogglePhone}
                  noteShown={(task) => failedOn(task, selected())}
                />
              </section>
            )}
          </For>
        </Show>
      </div>
    </section>
  );
}

/**
 * The chosen day's runs, as in the design: time, coworker, what and when next, a switch to
 * pause or resume a scheduled task, and a pencil that opens the coworker where it is changed.
 * Paused tasks are listed after the day's runs so they can be switched back on.
 */
function ScheduleDay(props: {
  day: Date;
  schedules: ScheduledTask[];
  routines: Routine[];
  runs: RoutineRun[];
  bots: BotProfile[];
  now: Date;
  onToggle: (task: ScheduledTask) => void;
  onRunNow: (task: ScheduledTask) => void;
  onOpenCoworker: (botId: string) => void;
}) {
  const entries = createMemo(() =>
    calendarEntries(
      props.schedules,
      props.routines,
      props.runs,
      props.day,
      addDays(props.day, 1),
      props.now,
    ).sort((a, b) => a.at.getTime() - b.at.getTime()),
  );
  const taskOf = (entry: CalendarEntry) =>
    entry.kind === "task"
      ? props.schedules.find((task) => entry.key.split(":")[1] === task.id)
      : undefined;
  // A paused task already shown for this day (it ran that day) is not listed twice.
  const paused = () => {
    const shown = new Set(entries().map((entry) => taskOf(entry)?.id));
    return props.schedules.filter((task) => !task.enabled && !shown.has(task.id));
  };
  const bot = (botId: string | null) => props.bots.find((candidate) => candidate.id === botId);
  const time = (date: Date) =>
    new Intl.DateTimeFormat(localeTag(), { timeStyle: "short" }).format(date);
  const dateText = () =>
    new Intl.DateTimeFormat(localeTag(), { day: "numeric", month: "short" }).format(props.day);
  const next = (task: ScheduledTask) =>
    task.nextRunAt
      ? new Intl.DateTimeFormat(localeTag(), { dateStyle: "medium", timeStyle: "short" }).format(
          new Date(task.nextRunAt),
        )
      : "—";
  const row = (entry: CalendarEntry | null, task: ScheduledTask | undefined) => {
    const who = () => bot(entry?.botId ?? task?.botId ?? null);
    const title = () => entry?.title ?? task?.text ?? "";
    const failed = () =>
      task && entry?.state === "failed" && failedOn(task, props.day) ? task : undefined;
    const done = () => (entry && entry.state !== "upcoming" && !failed() ? entry.state : null);
    return (
      <li classList={{ "schedules-day-off": task ? !task.enabled : false }}>
        <span class="schedules-day-time">{entry ? time(entry.at) : "—"}</span>
        <AgentAvatar bot={who()} />
        <span class="schedules-day-copy">
          <strong>{title()}</strong>
          <small>
            {who()?.name ?? ""}
            <Show when={task}>
              {(found) => (
                <>
                  {" · "}
                  {found().enabled ? `${t("nextRun")}: ${next(found())}` : t("paused")}
                </>
              )}
            </Show>
            <Show when={!task && entry?.kind === "routine"}> · {t("calendarRoutine")}</Show>
            <Show when={done()}>
              {(state) => (
                <span classList={{ "run-note-failed": state() === "failed" }}>
                  {" · "}
                  {t(STATE_LABELS[state() as keyof typeof STATE_LABELS])}
                </span>
              )}
            </Show>
          </small>
          <Show when={failed()}>
            {(found) => (
              <>
                <RunNoteLine note={found().lastNote} />
                <button
                  type="button"
                  class="link-button schedules-day-again"
                  onClick={() => props.onRunNow(found())}
                >
                  {t("runNow")}
                </button>
              </>
            )}
          </Show>
        </span>
        <Show when={task}>
          {(found) => (
            <label class="schedules-switch">
              <input
                type="checkbox"
                role="switch"
                aria-checked={found().enabled}
                checked={found().enabled}
                aria-label={t("schedSwitch", { title: found().text })}
                onChange={() => props.onToggle(found())}
              />
            </label>
          )}
        </Show>
        <Show when={who()}>
          {(owner) => (
            <button
              type="button"
              class="schedules-day-edit own-look"
              aria-label={t("schedChange", { name: owner().name })}
              title={t("schedChange", { name: owner().name })}
              onClick={() => props.onOpenCoworker(owner().id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />
              </svg>
            </button>
          )}
        </Show>
      </li>
    );
  };
  return (
    <section class="schedules-day" aria-labelledby="schedules-day-title">
      <h2 id="schedules-day-title">{t("schedDayTitle", { date: dateText() })}</h2>
      <Show
        when={entries().length > 0 || paused().length > 0}
        fallback={<p class="center-view-empty">{t("upcomingEmpty")}</p>}
      >
        <ul>
          <For each={entries()}>{(entry) => row(entry, taskOf(entry))}</For>
          <For each={paused()}>{(task) => row(null, task)}</For>
        </ul>
      </Show>
    </section>
  );
}

function ScheduleCalendar(props: {
  schedules: ScheduledTask[];
  routines: Routine[];
  runs: RoutineRun[];
  bots: BotProfile[];
  now: Date;
  /** The day whose runs are listed under the calendar; a tap on a week day picks it. */
  selected?: Date;
  onSelect?: (day: Date) => void;
}) {
  const [mode, setMode] = createSignal<CalendarMode>("week");
  const [anchor, setAnchor] = createSignal(new Date(props.now));
  const days = createMemo(() => calendarDays(mode(), anchor()));
  // The listed day follows the week on screen: today when it is in view, else the first day.
  createEffect(
    on(days, (shown) => {
      const picked = props.selected;
      if (!props.onSelect || !picked || shown.some((day) => sameDay(day, picked))) return;
      const today = shown.find((day) => sameDay(day, props.now));
      const first = today ?? shown[0];
      if (first) props.onSelect(startOfDay(first));
    }),
  );
  const entries = createMemo(() => {
    const { start, end } = calendarRange(mode(), anchor());
    return calendarEntries(props.schedules, props.routines, props.runs, start, end, props.now);
  });
  const entriesOn = (day: Date) => entries().filter((entry) => sameDay(entry.at, day));
  const title = () => {
    const { start, end } = calendarRange(mode(), anchor());
    if (mode() === "day") {
      return new Intl.DateTimeFormat(localeTag(), { dateStyle: "full" }).format(start);
    }
    if (mode() === "month") {
      return new Intl.DateTimeFormat(localeTag(), { month: "long", year: "numeric" }).format(
        anchor(),
      );
    }
    const format = new Intl.DateTimeFormat(localeTag(), { day: "numeric", month: "short" });
    return `${format.format(start)} – ${format.format(new Date(end.getTime() - 1))}`;
  };
  const time = (date: Date) =>
    new Intl.DateTimeFormat(localeTag(), { timeStyle: "short" }).format(date);
  const dayLabel = (day: Date) =>
    new Intl.DateTimeFormat(localeTag(), {
      weekday: mode() === "month" ? undefined : "short",
      day: "numeric",
    }).format(day);
  const outsideMonth = (day: Date) => mode() === "month" && day.getMonth() !== anchor().getMonth();

  return (
    <section class="schedule-calendar" aria-label={title()}>
      <div class="calendar-toolbar">
        <div class="calendar-nav">
          <button
            type="button"
            aria-label={t("calendarPrevious")}
            onClick={() => setAnchor(shiftAnchor(mode(), anchor(), -1))}
          >
            ‹
          </button>
          <button type="button" onClick={() => setAnchor(new Date(props.now))}>
            {t("calendarToday")}
          </button>
          <button
            type="button"
            aria-label={t("calendarNext")}
            onClick={() => setAnchor(shiftAnchor(mode(), anchor(), 1))}
          >
            ›
          </button>
          <strong class="calendar-title">{title()}</strong>
        </div>
        <fieldset class="calendar-modes">
          <legend class="sr-only">{t("navSchedules")}</legend>
          <For each={MODES}>
            {(option) => (
              <button
                type="button"
                class="own-look"
                aria-pressed={mode() === option.mode}
                classList={{ "calendar-mode-active": mode() === option.mode }}
                onClick={() => setMode(option.mode)}
              >
                {t(option.label)}
              </button>
            )}
          </For>
        </fieldset>
      </div>
      <div class={`calendar-grid calendar-${mode()}`}>
        <For each={days()}>
          {(day) => {
            const items = () => entriesOn(day);
            const shown = () => (mode() === "day" ? items() : items().slice(0, MAX_PER_DAY));
            const hidden = () => items().length - shown().length;
            const weekday = () =>
              new Intl.DateTimeFormat(localeTag(), { weekday: "short" }).format(day);
            const picked = () => (props.selected ? sameDay(day, props.selected) : false);
            const fullDate = () =>
              new Intl.DateTimeFormat(localeTag(), { dateStyle: "full" }).format(day);
            return (
              <Show
                when={mode() !== "week" || !props.onSelect}
                fallback={
                  <button
                    type="button"
                    class="calendar-day calendar-week-cell own-look"
                    classList={{
                      "calendar-day-today": sameDay(day, props.now),
                      "calendar-day-picked": picked(),
                    }}
                    aria-pressed={picked()}
                    aria-label={`${fullDate()}: ${items().length}`}
                    onClick={() => props.onSelect?.(startOfDay(day))}
                  >
                    <span class="calendar-week-name">{weekday()}</span>
                    <span class="calendar-week-number">{day.getDate()}</span>
                    <span class="calendar-week-dots" aria-hidden="true">
                      <For each={items().slice(0, MAX_PER_DAY)}>
                        {(entry) => <span class={`calendar-dot calendar-dot-${entry.state}`} />}
                      </For>
                    </span>
                  </button>
                }
              >
                <div
                  class="calendar-day"
                  classList={{
                    "calendar-day-today": sameDay(day, props.now),
                    "calendar-day-outside": outsideMonth(day),
                  }}
                >
                  <div class="calendar-day-label">{dayLabel(day)}</div>
                  <ul>
                    <For each={shown()}>
                      {(entry) => (
                        <li
                          class={`calendar-entry calendar-entry-${entry.state}`}
                          title={entry.title}
                        >
                          <span class="calendar-entry-time">{time(entry.at)}</span>
                          <span class="calendar-entry-title">{entry.title}</span>
                          <Show when={entry.state !== "upcoming"}>
                            <span class="calendar-entry-state">
                              {t(STATE_LABELS[entry.state as keyof typeof STATE_LABELS])}
                            </span>
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                  <Show when={hidden() > 0}>
                    <button
                      type="button"
                      class="calendar-more"
                      onClick={() => {
                        setAnchor(day);
                        setMode("day");
                      }}
                    >
                      {t("calendarMore", { count: String(hidden()) })}
                    </button>
                  </Show>
                </div>
              </Show>
            );
          }}
        </For>
      </div>
    </section>
  );
}

/**
 * New schedule (design: states/schedule.png): what to do, when it repeats, and who does it.
 * It saves through the same call as the chat's clock; Sahkarmi must be open at that time.
 */
function NewScheduleDialog(props: {
  bots: BotProfile[];
  onCreate: (input: CreateScheduleInput) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = createSignal("");
  const [draft, setDraft] = createSignal(defaultCadenceDraft());
  const [picked, setPicked] = createSignal(false);
  const [botId, setBotId] = createSignal(props.bots[0]?.id ?? "");
  const [busy, setBusy] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  let field: HTMLTextAreaElement | undefined;
  onMount(() => field?.focus());
  const ready = () => Boolean(text().trim() && botId()) && !busy();
  /** "Every day · 9:30 AM"; empty while a one-off date is not filled in yet. */
  const summary = () => {
    try {
      return describeCadence(cadenceFromDraft(draft()));
    } catch {
      return "";
    }
  };

  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!ready()) return;
    setBusy(true);
    setFailed(false);
    try {
      await props.onCreate({
        botId: botId(),
        text: text().trim(),
        cadence: cadenceFromDraft(draft()),
      });
      props.onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      class="schedule-dialog"
      backdropClass="schedule-dialog-backdrop"
      titleId="schedule-new-title"
      title={t("scheduleNew")}
      onClose={props.onClose}
      onSubmit={(event) => void submit(event)}
      foot={
        <>
          <button type="button" class="dlg-btn" onClick={props.onClose}>
            {t("cancel")}
          </button>
          <button type="submit" class="dlg-main" disabled={!ready()}>
            {t("save")}
          </button>
        </>
      }
    >
      <label class="schedule-field">
        <span>{t("scheduleNewTask")}</span>
        <textarea
          ref={field}
          rows={3}
          placeholder={t("scheduleNewTaskHint")}
          value={text()}
          onInput={(event) => setText(event.currentTarget.value)}
        />
      </label>
      <div class="schedule-field">
        <span>{t("scheduleNewWhen")}</span>
        <CadencePicker draft={draft()} onChange={setDraft} />
      </div>
      <label class="schedule-field">
        <span>{t("scheduleNewWho")}</span>
        <select
          value={botId()}
          onChange={(event) => {
            setPicked(true);
            setBotId(event.currentTarget.value);
          }}
        >
          <For each={props.bots}>
            {(candidate) => (
              <option value={candidate.id}>
                {candidate.role ? `${candidate.name} · ${candidate.role}` : candidate.name}
              </option>
            )}
          </For>
        </select>
      </label>
      <WhoFits
        text={text()}
        bots={props.bots}
        botId={botId()}
        chosen={picked()}
        onPick={setBotId}
      />
      <p class="schedule-dialog-note">
        <Show when={summary()}>{(line) => `${line()} · `}</Show>
        {t("scheduleNewOpenNote")}
      </p>
      <Show when={failed()}>
        <p class="schedule-dialog-error" role="alert">
          {t("scheduleNewFailed")}
        </p>
      </Show>
    </Dialog>
  );
}
