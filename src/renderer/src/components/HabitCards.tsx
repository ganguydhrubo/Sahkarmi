import { createSignal, For, Show } from "solid-js";
import type { ScheduleCadence } from "../../../shared/ipc";
import { t } from "../i18n";
import {
  type BriefLine,
  type BriefPlace,
  type MorningBrief,
  morningBriefLines,
  morningBriefToday,
} from "../morning-brief";
import { type OfferRepeat, offerCadence, offerDefaultTime } from "../routine-offer";
import { describeCadence, localeTag } from "./ScheduleControls";
import "./habit-cards.css";

/**
 * "Want {name} to do this again by itself?" after a task that worked. Saving makes an ordinary
 * scheduled task, so it shows, runs and can be changed in Schedules like any other.
 */
export function RoutineOfferCard(props: {
  botName: string;
  /** A phone is connected, so the result can go there. */
  phoneReady: boolean;
  /**
   * Saves the schedule switched on and reads it back: the saved schedule's id and its next run,
   * or false when it could not be confirmed (nothing is shown as done before that).
   */
  onSave: (
    cadence: ScheduleCadence,
    sendResultToPhone: boolean,
  ) => Promise<{ id: string; nextRunAt: string } | false>;
  /** Switches the saved schedule off (it stays in Schedules). */
  onPause?: (scheduleId: string) => Promise<void>;
  /** Opens Schedules (where the saved schedule, or a failed one, can be checked). */
  onOpenSchedules?: () => void;
  onNotNow: () => void;
  onNever: () => void;
}) {
  const [repeat, setRepeat] = createSignal<OfferRepeat>("daily");
  const [time, setTime] = createSignal(offerDefaultTime());
  const [phone, setPhone] = createSignal(props.phoneReady);
  const [saving, setSaving] = createSignal(false);
  const [result, setResult] = createSignal<{
    ok: boolean;
    when: string;
    next?: string;
    id?: string;
  } | null>(null);
  const [paused, setPaused] = createSignal(false);
  const [pausing, setPausing] = createSignal(false);
  const [pauseFailed, setPauseFailed] = createSignal(false);
  /** This computer's time zone: the time chosen here is in it. */
  const zone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return "";
    }
  })();

  async function save() {
    if (saving() || result()?.ok) return;
    setSaving(true);
    const cadence = offerCadence(repeat(), time());
    try {
      const saved = await props.onSave(cadence, props.phoneReady && phone());
      if (!saved) {
        setResult({ ok: false, when: "" });
        return;
      }
      setResult({
        ok: true,
        id: saved.id,
        when: describeCadence(cadence),
        next: new Intl.DateTimeFormat(localeTag(), {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }).format(new Date(saved.nextRunAt)),
      });
    } catch {
      setResult({ ok: false, when: "" });
    } finally {
      setSaving(false);
    }
  }

  async function pause() {
    const id = result()?.id;
    if (!id || !props.onPause || paused() || pausing()) return;
    setPausing(true);
    setPauseFailed(false);
    try {
      await props.onPause(id);
      setPaused(true);
    } catch {
      // Still on: say so, and Schedules is one tap away.
      setPauseFailed(true);
    } finally {
      setPausing(false);
    }
  }

  const choices: Array<{ value: OfferRepeat; label: () => string }> = [
    { value: "daily", label: () => t("offerDaily") },
    { value: "weekdays", label: () => t("offerWeekdays") },
    { value: "weekly", label: () => t("offerWeekly") },
  ];

  return (
    <section class="habit-card routine-offer" aria-label={t("offerTitle", { name: props.botName })}>
      <Show
        when={result()?.ok}
        fallback={
          <>
            <p class="habit-card-title">{t("offerTitle", { name: props.botName })}</p>
            <div class="routine-offer-row">
              <div class="routine-offer-choices">
                <For each={choices}>
                  {(choice) => (
                    <button
                      type="button"
                      class="routine-offer-choice"
                      aria-pressed={repeat() === choice.value}
                      onClick={() => setRepeat(choice.value)}
                    >
                      {choice.label()}
                    </button>
                  )}
                </For>
              </div>
              <label class="routine-offer-time">
                <span>{t("offerTime")}</span>
                <input
                  type="time"
                  value={time()}
                  onInput={(event) =>
                    event.currentTarget.value && setTime(event.currentTarget.value)
                  }
                />
              </label>
            </div>
            <Show when={zone}>
              <p class="habit-card-hint">{t("offerZone", { zone })}</p>
            </Show>
            <Show
              when={props.phoneReady}
              fallback={<p class="habit-card-hint">{t("offerPhoneHint")}</p>}
            >
              <label class="routine-offer-phone">
                <input
                  type="checkbox"
                  checked={phone()}
                  onChange={(event) => setPhone(event.currentTarget.checked)}
                />
                {t("offerPhone")}
              </label>
            </Show>
            <Show when={result() && !result()?.ok}>
              <p class="habit-card-error" role="alert">
                {t("offerFailed")}
              </p>
              <Show when={props.onOpenSchedules}>
                <button type="button" class="link-button" onClick={() => props.onOpenSchedules?.()}>
                  {t("offerOpenSchedules")}
                </button>
              </Show>
            </Show>
            <div class="habit-card-actions">
              <button
                type="button"
                class="habit-card-primary"
                disabled={saving()}
                onClick={() => void save()}
              >
                {t("offerSave")}
              </button>
              <button type="button" onClick={() => props.onNotNow()}>
                {t("offerNotNow")}
              </button>
              <button type="button" class="habit-card-quiet" onClick={() => props.onNever()}>
                {t("offerNever")}
              </button>
            </div>
          </>
        }
      >
        <p class="habit-card-done" role="status">
          {paused()
            ? t("offerPaused")
            : t("offerDone", { name: props.botName, when: result()?.when ?? "" })}
        </p>
        <Show when={!paused() && result()?.next}>
          {(next) => <p class="habit-card-hint">{t("offerNextRun", { when: next() })}</p>}
        </Show>
        <div class="habit-card-actions">
          <Show when={pauseFailed()}>
            <p class="habit-card-error" role="alert">
              {t("offerFailed")}
            </p>
          </Show>
          <Show when={props.onPause && !paused()}>
            <button type="button" disabled={pausing()} onClick={() => void pause()}>
              {t("offerPause")}
            </button>
          </Show>
          <Show when={props.onOpenSchedules}>
            <button type="button" onClick={() => props.onOpenSchedules?.()}>
              {t("offerOpenSchedules")}
            </button>
          </Show>
          <button type="button" class="habit-card-quiet" onClick={() => props.onNotNow()}>
            {t("briefDismiss")}
          </button>
        </div>
      </Show>
    </section>
  );
}

/** Home: what ran since yesterday, what did not finish, what waits, and what comes next. */
export function MorningBriefCard(props: {
  brief: MorningBrief;
  now?: Date;
  onOpenApprovals: () => void;
  onOpenSchedules: () => void;
  /** A line opens its place (what ran: Activity; not finished or next: Schedules). */
  onOpen?: (place: BriefPlace) => void;
  onDismiss: () => void;
}) {
  const open = (place: BriefPlace | undefined) => {
    if (place === "approvals") props.onOpenApprovals();
    else if (place === "schedules") props.onOpenSchedules();
    else if (place) props.onOpen?.(place);
  };
  const lineBody = (line: BriefLine) => (
    <>
      <Show when={line.mark}>
        <span class="morning-brief-mark" aria-hidden="true">
          {line.mark}
        </span>
      </Show>
      {line.text}
      <Show when={line.detail}>
        <small>{line.detail}</small>
      </Show>
    </>
  );
  const now = () => props.now ?? new Date();
  const time = (value: string) =>
    new Intl.DateTimeFormat(localeTag(), {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  return (
    <section class="habit-card morning-brief" aria-labelledby="morning-brief-title">
      <p class="habit-card-title" id="morning-brief-title">
        {now().getHours() < 12 ? t("briefMorning") : t("briefDay")}
      </p>
      <ul class="morning-brief-lines">
        <For each={morningBriefLines(props.brief, time)}>
          {(line) => (
            <li
              classList={{
                "morning-brief-failed": line.tone === "failed",
                "morning-brief-waiting": line.tone === "waiting",
              }}
            >
              <Show when={line.open} fallback={lineBody(line)}>
                <button type="button" class="morning-brief-line" onClick={() => open(line.open)}>
                  {lineBody(line)}
                </button>
              </Show>
            </li>
          )}
        </For>
      </ul>
      <Show when={morningBriefToday(props.brief, time, now()).length > 0}>
        <p class="morning-brief-today">{t("briefToday")}</p>
        <ul class="morning-brief-lines">
          <For each={morningBriefToday(props.brief, time, now())}>
            {(line) => (
              <li>
                <button type="button" class="morning-brief-line" onClick={() => open(line.open)}>
                  {lineBody(line)}
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <div class="habit-card-actions">
        <Show when={props.brief.waiting > 0}>
          <button type="button" class="habit-card-primary" onClick={() => props.onOpenApprovals()}>
            {t("briefAnswer")}
          </button>
        </Show>
        <button type="button" onClick={() => props.onOpenSchedules()}>
          {t("briefSchedules")}
        </button>
        <button type="button" class="habit-card-quiet" onClick={() => props.onDismiss()}>
          {t("briefDismiss")}
        </button>
      </div>
    </section>
  );
}
