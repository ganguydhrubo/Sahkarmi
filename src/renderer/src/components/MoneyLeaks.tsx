import { createMemo, createResource, createSignal, For, Show } from "solid-js";
import {
  CLOSED_STATES,
  FINDING_STATES,
  type Finding,
  type FindingState,
  type LeakReport,
} from "../../../shared/leaks";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";
import { amountText, dayText, partyText, placeText } from "./money-format";
import { moneyWord, trySampleWord } from "./money-words";

/** The one next step, by what kind of mistake it is and on which side. */
function nextStep(finding: Finding): string {
  const values = { party: partyText(finding.party) };
  if (finding.sure === "look") return moneyWord("next-look");
  if (finding.check === "not-billed") return moneyWord("next-bill", values);
  if (finding.check === "unpaid" || finding.check === "deduction") {
    return moneyWord("next-collect", values);
  }
  return moneyWord(finding.side === "purchase" ? "next-claim" : "next-price", values);
}

export function MoneyLeaks(props: {
  workspaceId: string;
  onAsk: (text: string) => Promise<boolean>;
  onAddFiles: () => void;
}) {
  const api = () => window.sahkarmi?.business?.records;
  const where = { workspaceId: props.workspaceId };
  const [check, setCheck] = createSignal("");
  const [finished, setFinished] = createSignal(false);
  const [shown, setShown] = createSignal(50);
  const [note, setNote] = createSignal<string | null>(null);
  const [problem, setProblem] = createSignal<string | null>(null);
  const act = async (work: () => Promise<unknown> | undefined) => {
    setProblem(null);
    setNote(null);
    try {
      await work();
    } catch (error) {
      setProblem(errorText(error));
    }
  };
  const [report, { mutate, refetch }] = createResource(async (): Promise<LeakReport | null> => {
    try {
      return (await api()?.leaks(where)) ?? null;
    } catch (error) {
      setProblem(errorText(error));
      return null;
    }
  });
  const [trying, setTrying] = createSignal(false);
  const [sources, { refetch: lookSources }] = createResource(
    () =>
      api()
        ?.sources(where)
        // Not read is not "no files" (A20).
        .catch((error) => {
          setProblem(errorText(error));
          return null;
        }) ?? [],
  );
  const [limits, { mutate: setLimits }] = createResource(
    () =>
      api()
        ?.leakSettings(where)
        .catch(() => null) ?? null,
  );
  const closed = (finding: Finding) => CLOSED_STATES.includes(finding.state);
  const list = createMemo(() =>
    (report()?.findings ?? [])
      .filter((finding) => finished() || !closed(finding))
      .filter((finding) => !check() || finding.check === check())
      // Only for the order on the screen; every sum was worked out before.
      .sort((left, right) => Number(right.open) - Number(left.open)),
  );
  const checks = createMemo(() => [
    ...new Set((report()?.findings ?? []).map((finding) => finding.check)),
  ]);
  const settle = (finding: Finding, state: FindingState, recovered?: string) =>
    act(async () => {
      const next = await api()?.settleFinding({
        ...where,
        id: finding.id,
        state,
        ...(recovered === undefined ? {} : { recovered }),
      });
      if (next) mutate(next);
    });
  const letter = (finding: Finding) =>
    act(async () => {
      const taken = await props.onAsk(
        moneyWord("letter-ask", {
          party: partyText(finding.party),
          documents: finding.documents.join(", ") || (finding.item ?? ""),
          check: moneyWord(`check:${finding.check}`),
          amount: amountText(finding.open, finding.currency),
          sum: finding.sum.map((step) => step.text).join("; "),
        }),
      );
      if (taken) await settle(finding, "claim-prepared");
    });
  const save = () =>
    act(async () => {
      const names = Object.fromEntries([
        ...checks().map((name) => [name, moneyWord(`check:${name}`)]),
        ...FINDING_STATES.map((state) => [state, moneyWord(`state:${state}`)]),
      ]);
      const headings = [
        moneyWord("leaks"),
        moneyWord("field:party"),
        moneyWord("field:item"),
        moneyWord("field:number"),
        moneyWord("expected"),
        moneyWord("found"),
        moneyWord("field:currency"),
        moneyWord("field:total"),
        moneyWord("kind:credit"),
        moneyWord("back"),
        moneyWord("open"),
        moneyWord("state"),
        moneyWord("how"),
        moneyWord("where"),
      ];
      const name = await api()?.export({ ...where, title: moneyWord("leaks"), headings, names });
      if (name) setNote(moneyWord("exported", { name }));
    });

  return (
    <div class="money-page">
      <Show when={problem()}>
        {(text) => (
          <div class="empty-action">
            <p role="alert">{text()}</p>
            <Show when={sources() === null || report() === null}>
              <button
                type="button"
                onClick={() => {
                  setProblem(null);
                  void Promise.all([lookSources(), refetch()]);
                }}
              >
                {t("voiceTryAgain")}
              </button>
            </Show>
          </div>
        )}
      </Show>
      <Show when={note()}>{(text) => <p role="status">{text()}</p>}</Show>
      <Show
        when={(sources() ?? []).length > 0}
        fallback={
          <Show when={!sources.loading && sources()}>
            <div class="settings-card money-empty">
              <p>{moneyWord("no-files")}</p>
              <button type="button" class="button-primary" onClick={() => props.onAddFiles()}>
                {moneyWord("add")}
              </button>
              <button
                type="button"
                class="link-button"
                disabled={trying()}
                onClick={() => {
                  setTrying(true);
                  void Promise.resolve(api()?.sample?.({ ...where, word: moneyWord("sample") }))
                    .then(() => Promise.all([lookSources(), refetch()]))
                    .catch(pressFailed)
                    .finally(() => setTrying(false));
                }}
              >
                {trySampleWord()}
              </button>
            </div>
          </Show>
        }
      >
        <Show when={(report()?.totals ?? []).length > 0}>
          <dl class="money-totals">
            <For each={report()?.totals}>
              {(total) => (
                <>
                  <div>
                    <dt>{moneyWord("open")}</dt>
                    <dd>{amountText(total.open, total.currency)}</dd>
                  </div>
                  <div>
                    <dt>{moneyWord("back")}</dt>
                    <dd>{amountText(total.recovered, total.currency)}</dd>
                  </div>
                </>
              )}
            </For>
          </dl>
        </Show>
        <div class="money-bar">
          <select
            aria-label={moneyWord("leaks")}
            value={check()}
            onChange={(event) => setCheck(event.currentTarget.value)}
          >
            <option value="">{moneyWord("all")}</option>
            <For each={checks()}>
              {(name) => <option value={name}>{moneyWord(`check:${name}`)}</option>}
            </For>
          </select>
          <label>
            <input
              type="checkbox"
              checked={finished()}
              onChange={(event) => setFinished(event.currentTarget.checked)}
            />
            {moneyWord("finished")}
          </label>
          <Show when={(report()?.findings ?? []).length > 0}>
            <button type="button" class="link-button" onClick={() => void save()}>
              {moneyWord("export")}
            </button>
          </Show>
        </div>
        <Show when={report() && list().length === 0}>
          <p class="settings-meta">{moneyWord("none")}</p>
        </Show>
        <ul class="money-list">
          <For each={list().slice(0, shown())}>
            {(finding) => (
              <li class="settings-card">
                <details>
                  <summary>
                    <span class="money-what">
                      <strong>{moneyWord(`check:${finding.check}`)}</strong>
                      <span>
                        {[finding.party, finding.item, finding.documents.join(", ")]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span class="money-sum">
                      <strong>{amountText(finding.open, finding.currency)}</strong>
                      <span>
                        {[
                          finding.sample ? moneyWord("sample") : "",
                          moneyWord(`state:${finding.state}`),
                          moneyWord(finding.sure === "sure" ? "sure" : finding.sure),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </summary>
                  <FindingDetails
                    finding={finding}
                    onOpen={(file) => void act(() => api()?.open({ ...where, file }))}
                    onSettle={(state, recovered) => void settle(finding, state, recovered)}
                    onLetter={() => void letter(finding)}
                  />
                </details>
              </li>
            )}
          </For>
        </ul>
        <Show when={list().length > shown()}>
          <button type="button" class="link-button" onClick={() => setShown(shown() + 100)}>
            {t("marketShowMore")}
          </button>
        </Show>
        <Show when={(report()?.missing ?? []).length > 0}>
          <details class="money-missing">
            <summary>{moneyWord("missing")}</summary>
            <ul>
              <For each={report()?.missing}>
                {(item) => (
                  <li>
                    {moneyWord(`check:${item.check}`)}:{" "}
                    {item.needs
                      .map((need) => `${moneyWord(`kind:${need.kind}`)} (${moneyWord(need.side)})`)
                      .join(" / ")}
                  </li>
                )}
              </For>
            </ul>
          </details>
        </Show>
        <Show when={limits()}>
          {(now) => (
            <label class="money-limit">
              <span>{moneyWord("limit")}</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={now().pricePercent}
                onChange={(event) => {
                  const pricePercent = event.currentTarget.value || "0";
                  void act(async () => {
                    const change = { ...now(), pricePercent };
                    setLimits((await api()?.leakSettings({ ...where, change })) ?? now());
                    await refetch();
                  });
                }}
              />
            </label>
          )}
        </Show>
      </Show>
    </div>
  );
}

function FindingDetails(props: {
  finding: Finding;
  onOpen: (file: string) => void;
  onSettle: (state: FindingState, recovered?: string) => void;
  onLetter: () => void;
}) {
  const figure = (value: string | null) => {
    if (value === null) return "–";
    switch (props.finding.figure) {
      case "money":
        return amountText(value, props.finding.currency);
      case "percent":
        return `${amountText(value, null)} %`;
      case "date":
        return dayText(value);
      default:
        return amountText(value, null);
    }
  };
  return (
    <div class="money-details">
      <dl>
        <div>
          <dt>{moneyWord("expected")}</dt>
          <dd>{figure(props.finding.expected)}</dd>
        </div>
        <div>
          <dt>{moneyWord("found")}</dt>
          <dd>{figure(props.finding.found)}</dd>
        </div>
      </dl>
      <Show when={props.finding.sum.length > 0}>
        <h3>{moneyWord("how")}</h3>
        <For each={props.finding.sum}>
          {(step) => (
            <p>
              <Show when={step.document}>
                {(number) => <span>{moneyWord("credit", { n: number() })}: </span>}
              </Show>
              <bdi>{step.text}</bdi>
            </p>
          )}
        </For>
      </Show>
      <Show when={props.finding.also.length > 0}>
        <p>
          {moneyWord("also", {
            what: props.finding.also.map((name) => moneyWord(`check:${name}`)).join(", "),
          })}
        </p>
      </Show>
      <h3>{moneyWord("where")}</h3>
      <ul class="money-places">
        <For each={props.finding.places}>
          {(place) => (
            <li>
              <button type="button" class="link-button" onClick={() => props.onOpen(place.file)}>
                <bdi>{placeText(place)}</bdi>
              </button>
            </li>
          )}
        </For>
      </ul>
      <p class="money-next">{nextStep(props.finding)}</p>
      <div class="money-actions">
        <label>
          <span>{moneyWord("state")}</span>
          <select onChange={(event) => props.onSettle(event.currentTarget.value as FindingState)}>
            <For each={FINDING_STATES}>
              {(state) => (
                <option value={state} selected={state === props.finding.state}>
                  {moneyWord(`state:${state}`)}
                </option>
              )}
            </For>
          </select>
        </label>
        <Show when={!CLOSED_STATES.includes(props.finding.state)}>
          <label>
            <span>{moneyWord("received")}</span>
            <input
              type="number"
              min="0"
              step="any"
              value={props.finding.recovered}
              onChange={(event) =>
                props.onSettle("part-recovered", event.currentTarget.value || "0")
              }
            />
          </label>
          <Show when={props.finding.open !== "0"}>
            <button type="button" class="button-primary" onClick={() => props.onLetter()}>
              {moneyWord("letter")}
            </button>
          </Show>
        </Show>
      </div>
    </div>
  );
}
