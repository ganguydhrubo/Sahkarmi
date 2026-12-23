import { createEffect, createSignal, For, on, Show, Suspense } from "solid-js";
import { addDays, localDay } from "../../../shared/agent-memory";
import { type AgentProviderId, PROVIDER_LABELS } from "../../../shared/ipc";
import {
  ENOUGH_TASKS,
  type PerformanceAdvice,
  type PerformanceLine,
  type PerformanceReport,
  type PerformanceTotal,
} from "../../../shared/performance";
import { t } from "../i18n";
import { createLoad, Loaded } from "../load";
import {
  PERFORMANCE_KEYS,
  type PerformanceKey,
  performanceWord as word,
} from "../performance-words";
import { language } from "../preferences";
import { YourYear } from "./YourYear";
import "./orch.css";

function duration(ms: number): string {
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))} s`;
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const localToday = () => localDay(new Date());
const number = (value: number) => value.toLocaleString(language());
const aiName = (id: string | null) => PROVIDER_LABELS[id as AgentProviderId] ?? id ?? "";
const kindName = (kind: string) =>
  word(PERFORMANCE_KEYS.includes(kind as PerformanceKey) ? (kind as PerformanceKey) : "general");

const TOTALS = ["given", "done", "checked", "firstTry", "failed", "outside"] as const;
const ALWAYS = ["given", "done", "checked", "firstTry", "failed"] as const;
/** Shown only when there is something to show. */
const SOMETIMES = ["unknown", "outside", "corrected", "helped", "retries", "tokens"] as const;

function adviceText(advice: PerformanceAdvice): string {
  const about = { name: advice.name, kind: kindName(advice.kind) };
  const percent = (share: number) => number(Math.round(share * 100));
  if (advice.say !== "other-ai") {
    return word(advice.say, { ...about, a: percent(advice.share) });
  }
  return word("other-ai", {
    ...about,
    from: aiName(advice.from),
    to: aiName(advice.to),
    a: percent(advice.fromRate),
    b: percent(advice.toRate),
  });
}

function Results(props: { lines: PerformanceLine[] }) {
  const columns = () => [
    ...ALWAYS,
    ...SOMETIMES.filter((key) => props.lines.some((line) => (line[key] ?? 0) > 0)),
  ];
  return (
    <div class="performance-scroll">
      <table class="performance-table">
        <thead>
          <tr>
            <th scope="col">{word("kind")}</th>
            <For each={columns()}>{(key) => <th scope="col">{word(key)}</th>}</For>
            <th scope="col">{word("time")}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.lines}>
            {(line) => (
              <tr>
                <th scope="row">
                  {line.name}
                  <small>{[kindName(line.kind), aiName(line.provider)].join(" · ")}</small>
                </th>
                <For each={columns()}>
                  {(key) => <td>{line[key] === null ? "" : number(line[key] ?? 0)}</td>}
                </For>
                <td>{line.done ? duration(line.medianMs) : ""}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

/** How well each coworker works, in results. The numbers come from local files only. */
export function PerformanceView(props: { page?: boolean; workspaceId: string }) {
  const today = localToday();
  const [days, setDays] = createSignal<number | null>(7);
  const [from, setFrom] = createSignal(addDays(today, -6));
  const [to, setTo] = createSignal(today);
  const [report, setReport] = createSignal<PerformanceReport | null>(null);
  let asked = 0;
  const reading = createLoad(async () => {
    asked += 1;
    const mine = asked;
    if (!props.workspaceId || !from() || !to() || from() > to()) return;
    const next = await window.sahkarmi.orchestrator.performanceReport({
      workspaceId: props.workspaceId,
      from: from(),
      to: to(),
    });
    if (mine === asked) setReport(next);
  });
  const load = () => reading.run();
  createEffect(
    on([() => props.workspaceId, from, to], () => {
      void load();
    }),
  );
  const last = (count: number) => {
    setDays(count);
    setTo(localToday());
    setFrom(addDays(localToday(), 1 - count));
  };
  const total = (key: keyof PerformanceTotal, of: "total" | "before") =>
    number(report()?.[of][key] ?? 0);

  return (
    <section class="performance-view" aria-label={t("performanceTitle")}>
      <div class="performance-head">
        <Show when={props.page} fallback={<h3>{t("performanceTitle")}</h3>}>
          <h1>{t("performanceTitle")}</h1>
        </Show>
        <button type="button" onClick={() => void load()}>
          {t("performanceRefresh")}
        </button>
      </div>
      <p class="settings-meta">{t("performanceIntro")}</p>
      <Show when={props.workspaceId} keyed>
        {(workspaceId) => (
          <Suspense>
            <YourYear workspaceId={workspaceId} />
          </Suspense>
        )}
      </Show>
      <div class="performance-period">
        <For each={[1, 7, 30]}>
          {(count) => (
            <button type="button" aria-pressed={days() === count} onClick={() => last(count)}>
              {word(count === 1 ? "today" : count === 7 ? "week" : "month")}
            </button>
          )}
        </For>
        <button type="button" aria-pressed={days() === null} onClick={() => setDays(null)}>
          {word("period")}
        </button>
        <Show when={days() === null}>
          <label>
            {word("from")}
            <input
              type="date"
              value={from()}
              max={to()}
              onChange={(event) => setFrom(event.currentTarget.value)}
            />
          </label>
          <label>
            {word("to")}
            <input
              type="date"
              value={to()}
              min={from()}
              max={today}
              onChange={(event) => setTo(event.currentTarget.value)}
            />
          </label>
        </Show>
      </div>
      <Show
        when={(report()?.total.given ?? 0) > 0}
        fallback={
          <Loaded load={reading}>
            <p class="settings-meta">{t("performanceEmpty")}</p>
          </Loaded>
        }
      >
        <dl class="performance-totals">
          <For each={TOTALS}>
            {(key) => (
              <div>
                <dt>{word(key)}</dt>
                <dd>
                  {total(key, "total")}
                  <small>{word("before", { n: total(key, "before") })}</small>
                </dd>
              </div>
            )}
          </For>
        </dl>
        <Results lines={report()?.lines ?? []} />
        <Show when={(report()?.total.outside ?? 0) > 0}>
          <p class="settings-meta">{word("notTheirs")}</p>
        </Show>
        <h4 class="orch-section-title">{word("advice")}</h4>
        <Show
          when={(report()?.advice.length ?? 0) > 0}
          fallback={
            <Show when={(report()?.lines ?? []).every((line) => line.given < ENOUGH_TASKS)}>
              <p class="settings-meta">{word("few")}</p>
            </Show>
          }
        >
          <ul class="performance-advice">
            <For each={report()?.advice ?? []}>
              {(advice) => (
                <li>
                  {adviceText(advice)}
                  <details>
                    <summary>{word("basis", { n: number(advice.tasks.length) })}</summary>
                    {advice.tasks
                      .map((at) =>
                        new Date(at).toLocaleString(language(), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }),
                      )
                      .join(" · ")}
                  </details>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
    </section>
  );
}
