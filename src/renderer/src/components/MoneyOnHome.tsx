import { createResource, For, Show } from "solid-js";
import type { CardReport } from "../../../shared/cards";
import { t } from "../i18n";
import { cardLine } from "./card-text";
import { cardWord } from "./card-words";
import type { MoneyTab } from "./MoneyView";
import { amountText } from "./money-format";
import "./money-view.css";

export const readCards = (workspaceId: string): Promise<CardReport | null> =>
  window.sahkarmi?.business?.records?.cards?.({ workspaceId }).catch(() => null) ??
  Promise.resolve(null);

/** The lines of today: at most two warnings, three chances and one about lost money. */
export function homeLines(report: CardReport | null): Array<{ tab: MoneyTab; text: string }> {
  const cards = (report?.home ?? []).flatMap(
    (id) => report?.cards.find((card) => card.id === id) ?? [],
  );
  return [
    ...cards.map((card) => ({
      tab: card.group === "warning" ? ("warnings" as const) : ("chances" as const),
      text: cardLine(card),
    })),
    ...(report?.leak
      ? [
          {
            tab: "leaks" as const,
            text: cardWord("leak", { amount: amountText(report.leak.open, report.leak.currency) }),
          },
        ]
      : []),
  ];
}

export const readLines = async (workspaceId: string) =>
  homeLines(await readCards(workspaceId)).map((line) => line.text);

/** Home, F4 and F12: a few quiet lines, and nothing at all when there is nothing new. */
export default function MoneyOnHome(props: {
  workspaceId: string;
  onOpen: (tab: MoneyTab) => void;
}) {
  const [report] = createResource(() => props.workspaceId, readCards);
  return (
    <Show when={homeLines(report() ?? null).length > 0}>
      <section class="money-home" aria-labelledby="money-home-title">
        <h2 id="money-home-title">{t("navMoney")}</h2>
        <ul>
          <For each={homeLines(report() ?? null)}>
            {(line) => (
              <li>
                <button type="button" class="link-button" onClick={() => props.onOpen(line.tab)}>
                  {line.text}
                </button>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  );
}
