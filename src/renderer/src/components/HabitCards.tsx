import { createSignal, For, Show } from "solid-js";
import type { ScheduleCadence } from "../../../shared/ipc";
import { t } from "../i18n";
import type { MorningBrief } from "../morning-brief";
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
  onSave: (cadence: ScheduleCadence, sendResultToPhone: boolean) => Promise<boolean>;
  onNotNow: () => void;
  onNever: () => void;
}) {
  const [repeat, setRepeat] = createSignal<OfferRepeat>("daily");
  const [time, setTime] = createSignal(offerDefaultTime());
  const [phone, setPhone] = createSignal(props.phoneReady);
  const [saving, setSaving] = createSignal(false);
  const [result, setResult] = createSignal<{ ok: boolean; when: string } | null>(null);

  async function save() {
    if (saving()) return;
    setSaving(true);
    const cadence = offerCadence(repeat(), time());
    try {
      const ok = await props.onSave(cadence, props.phoneReady && phone());
      setResult({ ok, when: describeCadence(cadence) });
    } catch {
      setResult({ ok: false, when: "" });
    } finally {
      setSaving(false);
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
          {t("offerDone", { name: props.botName, when: result()?.when ?? "" })}
        </p>
        <div class="habit-card-actions">
          <button type="button" onClick={() => props.onNotNow()}>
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
  onDismiss: () => void;
}) {
  const now = () => props.now ?? new Date();
  const time = (value: string) =>
    new Intl.DateTimeFormat(localeTag(), {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  const names = (list: string[]) =>
    list
      .slice(0, 3)
      .map((name) => (name.length > 60 ? `${name.slice(0, 57)}…` : name))
      .join(" · ");
  return (
    <section class="habit-card morning-brief" aria-labelledby="morning-brief-title">
      <p class="habit-card-title" id="morning-brief-title">
        {now().getHours() < 12 ? t("briefMorning") : t("briefDay")}
      </p>
      <ul class="morning-brief-lines">
        <Show
          when={props.brief.ran.length + props.brief.failed.length > 0}
          fallback={<li>{t("briefNothing")}</li>}
        >
          <Show when={props.brief.ran.length > 0}>
            <li>
              <span class="morning-brief-mark" aria-hidden="true">
                ✓
              </span>
              {t("briefRan", { count: String(props.brief.ran.length) })}
              <small>{names(props.brief.ran)}</small>
            </li>
          </Show>
          <Show when={props.brief.failed.length > 0}>
            <li class="morning-brief-failed">
              <span class="morning-brief-mark" aria-hidden="true">
                !
              </span>
              {t("briefFailed", { count: String(props.brief.failed.length) })}
              <small>{names(props.brief.failed)}</small>
            </li>
          </Show>
        </Show>
        <Show when={props.brief.waiting > 0}>
          <li class="morning-brief-waiting">
            <span class="morning-brief-mark" aria-hidden="true">
              •
            </span>
            {t("briefWaiting", { count: String(props.brief.waiting) })}
          </li>
        </Show>
        <Show when={props.brief.next}>
          {(next) => (
            <li>
              <span class="morning-brief-mark" aria-hidden="true">
                →
              </span>
              {t("briefNext", { title: names([next().title]), time: time(next().at) })}
            </li>
          )}
        </Show>
      </ul>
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
