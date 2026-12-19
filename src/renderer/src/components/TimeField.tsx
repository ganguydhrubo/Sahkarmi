import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { t } from "../i18n";
import { language, speechLocale } from "../preferences";

const pad = (value: number) => String(value).padStart(2, "0");

/** "HH:MM" from a number of minutes after midnight. */
const clock = (total: number) => `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;

const QUARTERS = Array.from({ length: 96 }, (_, index) => clock(index * 15));

function formatter(locale: string): Intl.DateTimeFormat {
  // The same short style as the lists and the summary line ("9:30 AM", "09:30").
  return new Intl.DateTimeFormat(locale, { timeStyle: "short" });
}

/** "09:30" written the way the language writes times: "9:30 AM", "09:30", "午前9:30"... */
export function formatClock(value: string, locale: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  return formatter(locale).format(new Date(2000, 0, 1, hours, minutes));
}

/**
 * Reads a typed time back as "HH:MM", or null when it is not a time. Takes the language's own
 * written form (as the quick picks show it), 24-hour "18:44" / "18.44" / "18h44", and 12-hour
 * with AM/PM in English or in the language's own words ("6:44 pm", "午後6:44").
 */
export function parseClock(text: string, locale: string): string | null {
  const typed = text.trim();
  if (!typed) return null;
  for (let total = 0; total < 24 * 60; total += 1) {
    // Exact written form first: covers every language's own order and words.
    if (total % 15 === 0 && formatClock(clock(total), locale) === typed) return clock(total);
  }
  const lower = typed.toLowerCase();
  const period = (hour: number) =>
    formatter(locale)
      .formatToParts(new Date(2000, 0, 1, hour, 0))
      .find((part) => part.type === "dayPeriod")
      ?.value.toLowerCase();
  const am = [period(9), "am", "a.m.", "a"].filter(Boolean) as string[];
  const pm = [period(21), "pm", "p.m.", "p"].filter(Boolean) as string[];
  const stripped = lower.replace(/[^\d:.h]/g, " ");
  const isPm = pm.some((word) => word !== "p" && lower.includes(word)) || /\dp\b|\sp$/.test(lower);
  const isAm =
    !isPm && (am.some((word) => word !== "a" && lower.includes(word)) || /\da\b|\sa$/.test(lower));
  const match = /(\d{1,2})\s*(?:[:.h]\s*(\d{2}))?/.exec(stripped);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = match[2] === undefined ? 0 : Number(match[2]);
  if (minutes > 59) return null;
  if (isAm || isPm) {
    if (hours < 1 || hours > 12) return null;
    if (isPm && hours < 12) hours += 12;
    if (isAm && hours === 12) hours = 0;
  } else if (hours > 23) {
    return null;
  }
  return `${pad(hours)}:${pad(minutes)}`;
}

/**
 * A time of day, written exactly as the app writes times elsewhere (the summary line, the
 * lists): "9:30 AM" where 12-hour time is usual, "09:30" where 24-hour time is. The native time
 * box follows Windows' own locale instead, so a German app could show "09:30 AM" beside "9:30"
 * (reviewer, 19 Dec). Any time can be typed; every quarter hour is offered as a quick pick. A
 * time that cannot be read keeps the last good value and says so. The value stays "HH:MM".
 */
export function TimeField(props: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** The name for screen readers when the field has no visible label of its own. */
  label?: string;
  class?: string;
}) {
  const id = createUniqueId();
  const locale = () => speechLocale(language());
  const shown = createMemo(() =>
    /^\d{2}:\d{2}$/.test(props.value) ? formatClock(props.value, locale()) : "",
  );
  const picks = createMemo(() => QUARTERS.map((value) => formatClock(value, locale())));
  const [draft, setDraft] = createSignal<string | null>(null);
  const [wrong, setWrong] = createSignal(false);

  function commit(): void {
    const text = draft();
    if (text === null) return;
    const value = parseClock(text, locale());
    if (!value) {
      setWrong(true);
      return;
    }
    setWrong(false);
    setDraft(null);
    if (value !== props.value) props.onChange(value);
  }

  return (
    <span class={`time-field ${props.class ?? ""}`}>
      <input
        type="text"
        inputMode="text"
        autocomplete="off"
        spellcheck={false}
        list={`${id}-picks`}
        aria-label={props.label}
        aria-invalid={wrong() ? "true" : undefined}
        aria-describedby={wrong() ? `${id}-error` : undefined}
        value={draft() ?? shown()}
        disabled={props.disabled}
        onInput={(event) => {
          setDraft(event.currentTarget.value);
          // A quick pick lands as its whole written form: take it at once.
          if (picks().includes(event.currentTarget.value)) commit();
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          } else if (event.key === "Escape" && draft() !== null) {
            event.stopPropagation();
            setDraft(null);
            setWrong(false);
          }
        }}
      />
      <datalist id={`${id}-picks`}>
        <For each={picks()}>{(pick) => <option value={pick} />}</For>
      </datalist>
      <Show when={wrong()}>
        <span id={`${id}-error`} class="field-error" role="alert">
          {t("timeFieldWrong", { example: formatClock("18:45", locale()) })}
        </span>
      </Show>
    </span>
  );
}
