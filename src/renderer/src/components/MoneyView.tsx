import { createSignal, For, Match, Show, Suspense, Switch } from "solid-js";
import { t } from "../i18n";
import { Loading } from "../load";
import { cardWord } from "./card-words";
import { type CoworkerChoice, MoneyCards } from "./MoneyCards";
import { MoneyFiles } from "./MoneyFiles";
import { MoneyLeaks } from "./MoneyLeaks";
import { MoneyValue } from "./MoneyValue";
import { moneyWord } from "./money-words";
import { valueWord } from "./value-words";
import "./money-view.css";

const TABS = ["leaks", "chances", "warnings", "value", "files"] as const;
export type MoneyTab = (typeof TABS)[number];

const title = (name: MoneyTab) =>
  name === "value"
    ? valueWord(name)
    : name === "chances" || name === "warnings"
      ? cardWord(name)
      : moneyWord(name);

/** Insights, Money: what the business records say (Part F). One workspace at a time. */
export default function MoneyView(props: {
  workspaceId: string;
  /** Hands a job to a coworker; it prepares a draft and sends nothing. */
  onAsk: (text: string, botId?: string) => Promise<boolean>;
  coworkers?: CoworkerChoice[];
  /** Where Home leads to. */
  tab?: MoneyTab;
  isFeatureEnabled?: (id: string) => boolean;
}) {
  const on = (name: MoneyTab) =>
    name === "chances"
      ? (props.isFeatureEnabled?.("sales-chances") ?? true)
      : name === "warnings"
        ? (props.isFeatureEnabled?.("business-warnings") ?? true)
        : name === "value"
          ? (props.isFeatureEnabled?.("value-page") ?? true)
          : true;
  const [tab, setTab] = createSignal<MoneyTab>(props.tab && on(props.tab) ? props.tab : "leaks");
  const group = (): "chance" | "warning" | undefined =>
    tab() === "chances" ? "chance" : tab() === "warnings" ? "warning" : undefined;
  return (
    <section class="center-view money-view" aria-labelledby="money-heading">
      <header class="center-view-header window-drag">
        <h1 id="money-heading">{t("navMoney")}</h1>
      </header>
      <div class="center-view-body">
        <div class="money-tabs" role="tablist" aria-label={t("navMoney")}>
          <For each={TABS.filter(on)}>
            {(name) => (
              <button
                type="button"
                role="tab"
                class="own-look"
                aria-selected={tab() === name}
                onClick={() => setTab(name)}
              >
                {title(name)}
              </button>
            )}
          </For>
        </div>
        {/* Another workspace is another page: nothing of the first one stays. */}
        <Show when={props.workspaceId} keyed>
          {(workspaceId) => (
            <Suspense fallback={<Loading />}>
              <Switch>
                <Match when={tab() === "leaks"}>
                  <MoneyLeaks
                    workspaceId={workspaceId}
                    onAsk={props.onAsk}
                    onAddFiles={() => setTab("files")}
                  />
                </Match>
                <Match when={tab() === "files"}>
                  <MoneyFiles workspaceId={workspaceId} />
                </Match>
                <Match when={tab() === "value"}>
                  <MoneyValue workspaceId={workspaceId} />
                </Match>
                <Match when={group()} keyed>
                  {(name) => (
                    <MoneyCards
                      workspaceId={workspaceId}
                      group={name}
                      coworkers={props.coworkers ?? []}
                      onAsk={props.onAsk}
                    />
                  )}
                </Match>
              </Switch>
            </Suspense>
          )}
        </Show>
      </div>
    </section>
  );
}
