import { createSignal, For, Show } from "solid-js";
import { t } from "../i18n";
import { MoneyFiles } from "./MoneyFiles";
import { MoneyLeaks } from "./MoneyLeaks";
import { moneyWord } from "./money-words";
import "./money-view.css";

const TABS = ["leaks", "files"] as const;

/** Insights, Money: what the business records say (Part F). One workspace at a time. */
export default function MoneyView(props: {
  workspaceId: string;
  /** Hands a job to a coworker; it prepares a draft and sends nothing. */
  onAsk: (text: string) => Promise<boolean>;
}) {
  const [tab, setTab] = createSignal<(typeof TABS)[number]>("leaks");
  return (
    <section class="center-view money-view" aria-labelledby="money-heading">
      <header class="center-view-header window-drag">
        <h1 id="money-heading">{t("navMoney")}</h1>
      </header>
      <div class="center-view-body">
        <div class="money-tabs" role="tablist" aria-label={t("navMoney")}>
          <For each={TABS}>
            {(name) => (
              <button
                type="button"
                role="tab"
                class="own-look"
                aria-selected={tab() === name}
                onClick={() => setTab(name)}
              >
                {moneyWord(name)}
              </button>
            )}
          </For>
        </div>
        {/* Another workspace is another page: nothing of the first one stays. */}
        <Show when={props.workspaceId} keyed>
          {(workspaceId) => (
            <Show when={tab() === "leaks"} fallback={<MoneyFiles workspaceId={workspaceId} />}>
              <MoneyLeaks
                workspaceId={workspaceId}
                onAsk={props.onAsk}
                onAddFiles={() => setTab("files")}
              />
            </Show>
          )}
        </Show>
      </div>
    </section>
  );
}
