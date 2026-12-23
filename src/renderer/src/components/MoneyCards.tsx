import { createMemo, createResource, createSignal, For, Show } from "solid-js";
import {
  type BusinessCard,
  type CardAnswer,
  type CardReport,
  SENSITIVITY,
  type Sensitivity,
} from "../../../shared/cards";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { factText, whoText, whyText } from "./card-text";
import { cardTitle, cardWord } from "./card-words";
import { amountText, dayText, placeText } from "./money-format";
import { moneyWord } from "./money-words";

export interface CoworkerChoice {
  id: string;
  name: string;
}

const inDays = (days: number) => {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
};
const LATER = [
  ["day", 1],
  ["week", 7],
  ["month", 30],
] as const;

/** The chances (F4) or the warnings (F12) of one workspace. */
export function MoneyCards(props: {
  workspaceId: string;
  group: BusinessCard["group"];
  coworkers: CoworkerChoice[];
  onAsk: (text: string, botId?: string) => Promise<boolean>;
}) {
  const api = () => window.sahkarmi?.business?.records;
  const where = { workspaceId: props.workspaceId };
  const [problem, setProblem] = createSignal<string | null>(null);
  const [shown, setShown] = createSignal(50);
  const act = async (work: () => Promise<unknown> | undefined) => {
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(errorText(error));
    }
  };
  const [report, { mutate, refetch }] = createResource(async (): Promise<CardReport | null> => {
    try {
      return (await api()?.cards(where)) ?? null;
    } catch (error) {
      setProblem(errorText(error));
      return null;
    }
  });
  const [level, { mutate: setLevel }] = createResource(
    () =>
      api()
        ?.cardSettings(where)
        .catch(() => null) ?? null,
  );
  const [never, { mutate: setNever, refetch: readNever }] = createResource(
    () =>
      api()
        ?.cardNever(where)
        .catch(() => []) ?? [],
  );
  const list = createMemo(() =>
    (report()?.cards ?? [])
      .filter((card) => card.group === props.group)
      .sort(
        (left, right) =>
          Number(left.later !== null) - Number(right.later !== null) ||
          // Only for the order on the screen.
          Number(right.value ?? 0) - Number(left.value ?? 0),
      ),
  );
  const answer = (card: BusinessCard, say: CardAnswer) =>
    act(async () => {
      const next = await api()?.answerCard({ ...where, id: card.id, answer: say });
      if (next) mutate(next);
      if (say.say === "never" || say.say === "not-useful") await readNever();
    });
  const ask = (card: BusinessCard, job: string, botId: string) =>
    act(() =>
      props.onAsk(
        cardWord(job, { title: cardTitle(card.kind), who: whoText(card), why: whyText(card) }),
        botId || undefined,
      ),
    );

  return (
    <div class="money-page">
      <Show when={problem()}>{(text) => <p role="alert">{text()}</p>}</Show>
      <p class="settings-meta">{cardWord("source")}</p>
      <Show when={props.group === "warning" && (report()?.record.all ?? 0) > 0}>
        <p>{cardWord("record", { ...report()?.record })}</p>
      </Show>
      <Show when={report() && list().length === 0}>
        <p>{cardWord("nothing")}</p>
      </Show>
      <ul class="money-list">
        <For each={list().slice(0, shown())}>
          {(card) => (
            <li class="settings-card" classList={{ "money-later": card.later !== null }}>
              <details>
                <summary>
                  <span class="money-what">
                    <strong>{cardTitle(card.kind)}</strong>
                    <span>{whoText(card)}</span>
                  </span>
                  <span class="money-sum">
                    <Show when={card.value}>
                      {(value) => (
                        <strong>
                          {props.group === "chance"
                            ? cardWord("worth", { amount: amountText(value(), card.currency) })
                            : amountText(value(), card.currency)}
                        </strong>
                      )}
                    </Show>
                    <span>
                      {card.later
                        ? `${cardWord("later")}: ${dayText(card.later)}`
                        : moneyWord(card.sure)}
                    </span>
                  </span>
                </summary>
                <CardDetails
                  card={card}
                  coworkers={props.coworkers}
                  onAsk={(job, botId) => void ask(card, job, botId)}
                  onAnswer={(say) => void answer(card, say)}
                  onOpen={(file) => void act(() => api()?.open({ ...where, file }))}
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
      <Show when={props.group === "chance" && (report()?.thin ?? 0) > 0}>
        <p class="settings-meta">{cardWord("thin", { n: report()?.thin ?? 0 })}</p>
      </Show>
      <Show when={level()}>
        {(now) => (
          <label>
            <span>{cardWord("amount")}</span>
            <select
              onChange={(event) => {
                const change = event.currentTarget.value as Sensitivity;
                void act(async () => {
                  setLevel((await api()?.cardSettings({ ...where, change })) ?? now());
                  await refetch();
                });
              }}
            >
              <For each={SENSITIVITY}>
                {(name) => (
                  <option value={name} selected={name === now()}>
                    {cardWord(name)}
                  </option>
                )}
              </For>
            </select>
          </label>
        )}
      </Show>
      <Show when={(never() ?? []).length > 0}>
        <details>
          <summary>{cardWord("left-out")}</summary>
          <ul class="money-places">
            <For each={never()}>
              {(party) => (
                <li>
                  {party.name}{" "}
                  <button
                    type="button"
                    class="link-button"
                    onClick={() =>
                      void act(async () => {
                        setNever((await api()?.cardNever({ ...where, bringBack: party.id })) ?? []);
                        await refetch();
                      })
                    }
                  >
                    {cardWord("again")}
                  </button>
                </li>
              )}
            </For>
          </ul>
        </details>
      </Show>
    </div>
  );
}

function CardDetails(props: {
  card: BusinessCard;
  coworkers: CoworkerChoice[];
  onAsk: (job: string, botId: string) => void;
  onAnswer: (answer: CardAnswer) => void;
  onOpen: (file: string) => void;
}) {
  const [botId, setBotId] = createSignal("");
  const extra = (name: string) => {
    const fact = props.card.facts.find((item) => item.name === name);
    return fact ? factText(fact, props.card.currency) : null;
  };
  return (
    <div class="money-details">
      <p>{whyText(props.card)}</p>
      <Show when={extra("owes")}>
        {(amount) => <p>{cardWord("owes", { amount: amount() })}</p>}
      </Show>
      <Show when={extra("contact")}>
        {(date) => <p>{cardWord("contact", { date: date() })}</p>}
      </Show>
      <Show when={props.card.until}>
        {(date) => <p>{cardWord("by", { date: dayText(date()) })}</p>}
      </Show>
      <Show when={props.card.sum}>
        {(sum) => (
          <p>
            {moneyWord("how")}: <bdi>{sum()}</bdi>
          </p>
        )}
      </Show>
      <Show when={props.card.places.length > 0}>
        <h3>{moneyWord("where")}</h3>
        <ul class="money-places">
          <For each={props.card.places}>
            {(place) => (
              <li>
                <button type="button" class="link-button" onClick={() => props.onOpen(place.file)}>
                  <bdi>{placeText(place)}</bdi>
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <div class="money-actions">
        <Show when={props.coworkers.length > 1}>
          <select
            aria-label={t("toolCoworker")}
            onChange={(event) => setBotId(event.currentTarget.value)}
          >
            <For each={props.coworkers}>
              {(coworker) => <option value={coworker.id}>{coworker.name}</option>}
            </For>
          </select>
        </Show>
        <button
          type="button"
          class="button-primary"
          onClick={() => props.onAsk("look-ask", botId())}
        >
          {cardWord("look")}
        </button>
        <Show when={props.card.group === "chance" && props.card.party}>
          <button type="button" onClick={() => props.onAsk("quotation-ask", botId())}>
            {cardWord("quotation")}
          </button>
        </Show>
        <Show when={props.card.party}>
          <button type="button" onClick={() => props.onAsk("mail-ask", botId())}>
            {cardWord("mail")}
          </button>
        </Show>
      </div>
      <div class="money-actions">
        <Show
          when={props.card.later === null}
          fallback={
            <button
              type="button"
              class="link-button"
              onClick={() => props.onAnswer({ say: "back" })}
            >
              {cardWord("again")}
            </button>
          }
        >
          <select
            aria-label={cardWord("later")}
            onChange={(event) =>
              props.onAnswer({ say: "later", until: inDays(Number(event.currentTarget.value)) })
            }
          >
            <option value="" selected disabled>
              {cardWord("later")}
            </option>
            <For each={LATER}>
              {([name, days]) => <option value={days}>{cardWord(name)}</option>}
            </For>
          </select>
        </Show>
        <button
          type="button"
          class="link-button"
          onClick={() => props.onAnswer({ say: "not-useful" })}
        >
          {cardWord("not-useful")}
        </button>
        <Show when={props.card.partyId}>
          <button
            type="button"
            class="link-button"
            onClick={() => props.onAnswer({ say: "never" })}
          >
            {cardWord("never")}
          </button>
        </Show>
      </div>
    </div>
  );
}
