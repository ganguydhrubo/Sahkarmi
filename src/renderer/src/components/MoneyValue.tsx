import { createResource, createSignal, For, type JSX, Show } from "solid-js";
import type { TargetPeriod } from "../../../shared/ipc";
import {
  type EntryKind,
  type LineChange,
  type NewValueEntry,
  VALUE_GROUPS,
  type ValueChange,
  type ValueGroup,
  type ValueLine,
  type ValueReport,
  type ValueSettings,
  type ValueSums,
} from "../../../shared/value";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { amountText, dayText, fileName, hoursText, placeText } from "./money-format";
import { moneyWord } from "./money-words";
import { valueWord } from "./value-words";

const PERIODS: TargetPeriod[] = ["weekly", "monthly", "quarterly", "yearly"];
const localToday = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
};

/** F5: what came back, what it cost, and the proof behind every number. */
export function MoneyValue(props: { workspaceId: string }) {
  const api = () => window.sahkarmi?.business?.records;
  const where = { workspaceId: props.workspaceId };
  const [ask, setAsk] = createSignal({ period: "monthly" as TargetPeriod, back: 0 });
  const [problem, setProblem] = createSignal<string | null>(null);
  const [note, setNote] = createSignal<string | null>(null);
  const act = async (work: () => Promise<unknown> | undefined): Promise<boolean> => {
    setProblem(null);
    setNote(null);
    try {
      await work();
      return true;
    } catch (error) {
      setProblem(errorText(error));
      return false;
    }
  };
  const [report, { mutate }] = createResource(ask, async (now): Promise<ValueReport | null> => {
    try {
      return (await api()?.value({ ...where, ask: now })) ?? null;
    } catch (error) {
      setProblem(errorText(error));
      return null;
    }
  });
  const change = (what: ValueChange) =>
    act(async () => {
      const next = await api()?.changeValue({ ...where, ask: ask(), change: what });
      if (next) mutate(next);
    });
  const save = (kind: "csv" | "pdf") =>
    act(async () => {
      const now = report();
      if (!now) return;
      const name = await api()?.exportValue({
        ...where,
        kind,
        title: valueWord("value"),
        rtl: document.documentElement.dir === "rtl",
        rows: rowsOf(now, kind === "pdf"),
      });
      if (name) setNote(moneyWord("exported", { name }));
    });

  return (
    <div class="money-page">
      <Show when={problem()}>{(text) => <p role="alert">{text()}</p>}</Show>
      <Show when={note()}>{(text) => <p role="status">{text()}</p>}</Show>
      <div class="money-bar">
        <select
          aria-label={valueWord("compare")}
          onChange={(event) =>
            setAsk({ period: event.currentTarget.value as TargetPeriod, back: 0 })
          }
        >
          <For each={PERIODS}>
            {(name) => (
              <option value={name} selected={name === ask().period}>
                {valueWord(name)}
              </option>
            )}
          </For>
        </select>
        <button
          type="button"
          class="link-button"
          disabled={ask().back >= 60}
          onClick={() => setAsk({ ...ask(), back: ask().back + 1 })}
        >
          {valueWord("earlier")}
        </button>
        <button
          type="button"
          class="link-button"
          disabled={ask().back === 0}
          onClick={() => setAsk({ ...ask(), back: ask().back - 1 })}
        >
          {valueWord("newer")}
        </button>
        <Show when={report()}>{(now) => <span>{spanText(now())}</span>}</Show>
        <button type="button" class="link-button" onClick={() => void save("pdf")}>
          PDF
        </button>
        <button type="button" class="link-button" onClick={() => void save("csv")}>
          CSV
        </button>
      </div>
      <Show when={report()}>
        {(now) => (
          <>
            <dl class="money-totals">
              <div>
                <dt>{valueWord("net")}</dt>
                <dd>{amountText(now().net, now().settings.currency)}</dd>
              </div>
              <div>
                <dt>{valueWord("return")}</dt>
                <dd>{percentText(now())}</dd>
              </div>
            </dl>
            <ul class="money-list">
              <For each={VALUE_GROUPS}>
                {(group) => (
                  <li class="settings-card">
                    <details>
                      <summary>
                        <strong>{valueWord(group)}</strong>
                        <span class="money-sum">
                          <strong>{totalText(now(), group)}</strong>
                          <Show when={group === "time" && now().timeMoney}>
                            {(money) => (
                              <span>
                                {valueWord("estimate")}:{" "}
                                {amountText(money(), now().settings.currency)}
                              </span>
                            )}
                          </Show>
                        </span>
                      </summary>
                      <div class="money-details">
                        <Show when={group === "time"}>
                          <Figures
                            report={now()}
                            onSettings={(settings) => void change({ do: "settings", settings })}
                          />
                        </Show>
                        <Show when={group === "cost"}>
                          <Costs report={now()} onChange={(what) => void change(what)} />
                        </Show>
                        <Show when={group === "profit" && now().orders.length > 0}>
                          <p>{valueWord("orders-note")}</p>
                          <For each={now().orders}>
                            {(order) => (
                              <EntryForm
                                kind="profit"
                                label={[order.party, order.document].filter(Boolean).join(" · ")}
                                about={order.about}
                                day={order.day}
                                beside={order.total ? amountText(order.total, order.currency) : ""}
                                onAdd={(entry) => change({ do: "add", entry })}
                              />
                            )}
                          </For>
                        </Show>
                        <Lines
                          lines={now().lines.filter((line) => line.group === group)}
                          onLine={(id, line) => void change({ do: "line", id, line })}
                          onOpen={(file) => void act(() => api()?.open({ ...where, file }))}
                        />
                        <Show when={group !== "time" && group !== "recovered"}>
                          <EntryForm
                            kind={group as EntryKind}
                            onAdd={(entry) => change({ do: "add", entry })}
                            onPaper={async () => (await api()?.pickPaper(where)) ?? null}
                          />
                        </Show>
                      </div>
                    </details>
                  </li>
                )}
              </For>
            </ul>
            <Tables report={now()} />
            <label>
              <span>{valueWord("currency")}</span>
              <input
                type="text"
                maxLength={3}
                size={4}
                value={now().settings.currency}
                onChange={(event) =>
                  void change({
                    do: "settings",
                    settings: { currency: event.currentTarget.value.trim().toUpperCase() },
                  })
                }
              />
            </label>
          </>
        )}
      </Show>
    </div>
  );
}

const spanText = (sums: ValueSums) => `${dayText(sums.from)} – ${dayText(sums.to)}`;
const percentText = (sums: ValueSums) =>
  sums.percent === null ? valueWord("no-cost") : `${amountText(sums.percent, null)} %`;

function totalText(report: ValueReport, group: ValueGroup): string {
  if (group === "time") return valueWord("hours", { n: hoursText(report.minutes) });
  const amount = report[group];
  return amount === null ? valueWord("no-cost") : amountText(amount, report.settings.currency);
}

const lineValue = (line: ValueLine) =>
  line.amount === null
    ? valueWord("hours", { n: hoursText(line.minutes ?? 0) })
    : amountText(line.amount, line.currency);
const lineNote = (line: ValueLine) =>
  [
    line.estimate ? valueWord("estimate") : "",
    line.change ? valueWord(`is-${line.change}`) : line.counted ? "" : valueWord("other-money"),
  ]
    .filter(Boolean)
    .join(" · ");
const lineName = (line: ValueLine) =>
  line.group === "recovered"
    ? [moneyWord(`check:${line.about}`), line.label].filter(Boolean).join(" · ")
    : line.label || valueWord(line.group === "time" ? (line.about ?? "general") : line.group);
const jobName = (key: string, name: string) => (key.startsWith("same:") ? name : valueWord(name));

function Lines(props: {
  lines: ValueLine[];
  onLine: (id: string, change: LineChange) => void;
  onOpen: (file: string) => void;
}) {
  const [shown, setShown] = createSignal(30);
  return (
    <>
      <Show when={props.lines.length === 0}>
        <p class="settings-meta">{valueWord("nothing")}</p>
      </Show>
      <ul class="money-places">
        <For each={props.lines.slice(0, shown())}>
          {(line) => (
            <li>
              <details>
                <summary classList={{ "money-later": !line.counted }}>
                  <span class="money-what">
                    <span>{lineName(line)}</span>
                    <span>{[dayText(line.day), lineNote(line)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span class="money-sum">{lineValue(line)}</span>
                </summary>
                <div class="money-details">
                  <Show when={line.sum}>
                    {(sum) => (
                      <p>
                        {moneyWord("how")}: <bdi>{sum()}</bdi>
                      </p>
                    )}
                  </Show>
                  <For each={line.places}>
                    {(place) => (
                      <button
                        type="button"
                        class="link-button"
                        onClick={() => props.onOpen(place.file)}
                      >
                        <bdi>{placeText(place)}</bdi>
                      </button>
                    )}
                  </For>
                  <div class="money-actions">
                    <Show
                      when={line.change === null}
                      fallback={
                        <button
                          type="button"
                          class="link-button"
                          onClick={() => props.onLine(line.id, { say: "back" })}
                        >
                          {valueWord("back")}
                        </button>
                      }
                    >
                      <button
                        type="button"
                        class="link-button"
                        onClick={() => props.onLine(line.id, { say: "out" })}
                      >
                        {valueWord("out")}
                      </button>
                      <button
                        type="button"
                        class="link-button"
                        onClick={() => props.onLine(line.id, { say: "dispute" })}
                      >
                        {valueWord("dispute")}
                      </button>
                    </Show>
                    <label>
                      <span>{valueWord("amount")}</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={line.amount ?? line.minutes ?? 0}
                        onChange={(event) =>
                          props.onLine(line.id, {
                            say: "amount",
                            amount: event.currentTarget.value || "0",
                          })
                        }
                      />
                    </label>
                  </div>
                </div>
              </details>
            </li>
          )}
        </For>
      </ul>
      <Show when={props.lines.length > shown()}>
        <button type="button" class="link-button" onClick={() => setShown(shown() + 100)}>
          {t("marketShowMore")}
        </button>
      </Show>
    </>
  );
}

/** The owner's own minutes for each kind of job. Nothing is proposed. */
function Figures(props: {
  report: ValueReport;
  onSettings: (settings: Partial<ValueSettings>) => void;
}) {
  const set = (key: string, change: Partial<{ byHand: number; review: number }>) => {
    const jobs = props.report.settings.jobs;
    const now = jobs[key] ?? { byHand: 0, review: 0 };
    props.onSettings({ jobs: { ...jobs, [key]: { ...now, ...change } } });
  };
  const box = (label: string, value: number | string, onInput: (value: string) => void) => (
    <input
      type="number"
      min="0"
      step="any"
      aria-label={label}
      value={value}
      onChange={(event) => onInput(event.currentTarget.value)}
    />
  );
  return (
    <>
      <p class="settings-meta">{valueWord("time-note")}</p>
      <Show when={props.report.kinds.length > 0}>
        <Table
          headings={["by-job", "checked", "by-hand", "review"].map((key) => valueWord(key))}
          rows={props.report.kinds.map((kind) => {
            const name = jobName(kind.key, kind.name);
            return [
              name,
              String(kind.count),
              box(`${name}: ${valueWord("by-hand")}`, kind.byHand ?? "", (value) =>
                set(kind.key, { byHand: Number(value) }),
              ),
              box(`${name}: ${valueWord("review")}`, kind.review, (value) =>
                set(kind.key, { review: Number(value) }),
              ),
            ];
          })}
        />
      </Show>
      <div class="money-actions">
        <span>
          {valueWord("hour-cost")} ({props.report.settings.currency})
        </span>
        {box(valueWord("hour-cost"), props.report.settings.hourCost ?? "", (value) =>
          props.onSettings({ hourCost: value || null }),
        )}
      </div>
    </>
  );
}

function Costs(props: { report: ValueReport; onChange: (change: ValueChange) => void }) {
  const settings = () => props.report.settings;
  const set = (change: Partial<ValueSettings>) =>
    props.onChange({ do: "settings", settings: change });
  return (
    <>
      <Show when={props.report.perChecked}>
        {(each) => (
          <p>
            {valueWord("per-checked", { amount: amountText(each().amount, each().currency) })}
            {each().estimate ? ` (${valueWord("estimate")})` : ""}
          </p>
        )}
      </Show>
      <Show when={props.report.estimateUsd}>
        {(amount) => <p>{valueWord("ai-estimate", { amount: amountText(amount(), "USD") })}</p>}
      </Show>
      <label>
        <input
          type="checkbox"
          checked={settings().countAi}
          onChange={(event) => set({ countAi: event.currentTarget.checked })}
        />
        {valueWord("count-ai")}
      </label>
      <Show when={settings().countAi && settings().currency !== "USD"}>
        <label>
          <span>{valueWord("dollar", { currency: settings().currency })}</span>
          <input
            type="number"
            min="0"
            step="any"
            value={settings().dollar ?? ""}
            onChange={(event) => set({ dollar: event.currentTarget.value || null })}
          />
        </label>
      </Show>
      <For each={props.report.entries.filter((entry) => entry.monthly && !entry.until)}>
        {(entry) => (
          <p>
            {entry.label} · {amountText(entry.amount, entry.currency)} · {valueWord("each-month")}{" "}
            <button
              type="button"
              class="link-button"
              onClick={() => props.onChange({ do: "remove", id: entry.id })}
            >
              {valueWord("end")}
            </button>
          </p>
        )}
      </For>
    </>
  );
}

function EntryForm(props: {
  kind: EntryKind;
  label?: string;
  about?: string;
  day?: string;
  beside?: string;
  onAdd: (entry: NewValueEntry) => Promise<boolean>;
  onPaper?: () => Promise<string | null>;
}) {
  const [paper, setPaper] = createSignal<string | null>(null);
  const submit: JSX.EventHandler<HTMLFormElement, SubmitEvent> = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void props
      .onAdd({
        kind: props.kind,
        label: props.label ?? String(data.get("label") ?? ""),
        amount: String(data.get("amount") ?? ""),
        day: props.day ?? String(data.get("day") ?? ""),
        paper: paper(),
        monthly: data.get("monthly") === "on",
        share: String(data.get("share") || "100"),
        about: props.about ?? null,
      })
      .then((added) => {
        if (!added) return;
        form.reset();
        setPaper(null);
      });
  };
  return (
    <form class="money-actions" onSubmit={submit}>
      <Show when={props.label === undefined} fallback={<span>{props.label}</span>}>
        <label>
          <span>{valueWord("what")}</span>
          <input name="label" type="text" maxLength={200} required />
        </label>
      </Show>
      <Show when={props.beside}>{(text) => <span class="settings-meta">{text()}</span>}</Show>
      <label>
        <span>{valueWord(props.kind === "profit" ? "earned" : "sum")}</span>
        <input name="amount" type="number" min="0" step="any" required />
      </label>
      <Show when={props.day === undefined}>
        <label>
          <span>{valueWord("day")}</span>
          <input name="day" type="date" value={localToday()} required />
        </label>
      </Show>
      <Show when={props.kind === "cost"}>
        <label>
          <input name="monthly" type="checkbox" />
          {valueWord("each-month")}
        </label>
        <label>
          <span>{valueWord("share")}</span>
          <input name="share" type="number" min="1" max="100" step="any" value="100" />
        </label>
      </Show>
      <Show when={props.onPaper}>
        {(pick) => (
          <button
            type="button"
            class="link-button"
            onClick={() => void pick()().then((path) => path && setPaper(path))}
          >
            <Show when={paper()} fallback={valueWord("paper")}>
              {(path) => <bdi>{fileName(path())}</bdi>}
            </Show>
          </button>
        )}
      </Show>
      <button type="submit">{valueWord("add")}</button>
    </form>
  );
}

function Table(props: { headings: string[]; rows: JSX.Element[][] }) {
  return (
    <div class="money-table">
      <table>
        <thead>
          <tr>
            <For each={props.headings}>{(heading) => <th scope="col">{heading}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={props.rows}>
            {(row) => (
              <tr>
                <For each={row}>{(cell) => <td>{cell}</td>}</For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

const shareRows = (list: ValueReport["byBot"], nameOf: (name: string) => string) =>
  list.map((share) => [
    nameOf(share.name),
    String(share.checked),
    hoursText(share.minutes),
    share.costUsd ? amountText(share.costUsd, "USD") : "–",
  ]);
const shareHeadings = (first: string) => [
  valueWord(first),
  valueWord("checked"),
  valueWord("time"),
  `${valueWord("cost")} (${valueWord("estimate")})`,
];
const periodHeadings = () =>
  ["compare", "gain", "cost", "net", "time", "checked"].map((key) => valueWord(key));
const periodRows = (report: ValueReport) => {
  const { currency } = report.settings;
  return report.periods.map((sums) => [
    spanText(sums),
    amountText(sums.gain, currency),
    sums.cost ? amountText(sums.cost, currency) : "–",
    amountText(sums.net, currency),
    hoursText(sums.minutes),
    String(sums.checked),
  ]);
};

function Tables(props: { report: ValueReport }) {
  return (
    <>
      <Table headings={periodHeadings()} rows={periodRows(props.report)} />
      <Show when={props.report.byBot.length > 0}>
        <Table
          headings={shareHeadings("by-coworker")}
          rows={shareRows(props.report.byBot, (name) => name)}
        />
        <Table headings={shareHeadings("by-job")} rows={shareRows(props.report.byJob, valueWord)} />
      </Show>
    </>
  );
}

/** The page as rows: for people in the PDF, with plain numbers in the CSV. */
/** Hours as a number a sheet can add up, with the word for its own column. */
const plainHours = (minutes: number) => String(Math.round((minutes / 60) * 100) / 100);
const hoursWord = () => valueWord("hours", { n: "" }).trim();

function rowsOf(report: ValueReport, forPeople: boolean): string[][] {
  const { currency } = report.settings;
  const sums: string[][] = [
    [spanText(report), currency],
    ...VALUE_GROUPS.map((group) => [
      valueWord(group),
      forPeople
        ? totalText(report, group)
        : group === "time"
          ? plainHours(report.minutes)
          : (report[group] ?? valueWord("no-cost")),
      ...(group === "time" && !forPeople ? [hoursWord()] : []),
    ]),
    [valueWord("net"), forPeople ? amountText(report.net, currency) : report.net],
    [
      valueWord("return"),
      forPeople ? percentText(report) : (report.percent ?? valueWord("no-cost")),
    ],
  ];
  const lines = report.lines.map((line) => [
    line.day,
    valueWord(line.group),
    lineName(line),
    forPeople ? lineValue(line) : (line.amount ?? plainHours(line.minutes ?? 0)),
    line.amount === null ? (forPeople ? "" : hoursWord()) : (line.currency ?? ""),
    lineNote(line),
    line.sum ?? "",
    line.places.map(placeText).join("; "),
  ]);
  return [
    ...sums,
    [],
    periodHeadings(),
    ...periodRows(report),
    [],
    shareHeadings("by-coworker"),
    ...shareRows(report.byBot, (name) => name),
    [],
    ...lines,
  ];
}
