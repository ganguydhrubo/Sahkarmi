import { createResource, For, Show } from "solid-js";
import type { CardReport } from "../../../shared/cards";
import { t } from "../i18n";
import { cardLine } from "./card-text";
import { cardWord } from "./card-words";
import type { MoneyTab } from "./MoneyView";
import { amountText, hoursText } from "./money-format";
import { valueWord } from "./value-words";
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

/** What came back this month has a line only on a calm day: Home stays short. */
export async function homeLinesOf(workspaceId: string) {
  const lines = homeLines(await readCards(workspaceId));
  if (lines.length > 2) return lines;
  const ask = { period: "monthly", back: 0 } as const;
  const value = await window.sahkarmi?.business?.records
    ?.value?.({ workspaceId, ask })
    .catch(() => null);
  if (!value || (value.gain === "0" && value.minutes === 0)) return lines;
  const text = valueWord("home", {
    amount: amountText(value.gain, value.settings.currency),
    hours: hoursText(value.minutes),
  });
  return [...lines, { tab: "value" as const, text }];
}

export const readLines = async (workspaceId: string) =>
  (await homeLinesOf(workspaceId)).map((line) => line.text);

/** Home, F4 and F12: a few quiet lines, and nothing at all when there is nothing new. */
export default function MoneyOnHome(props: {
  workspaceId: string;
  onOpen: (tab: MoneyTab) => void;
}) {
  const [lines] = createResource(() => props.workspaceId, homeLinesOf);
  return (
    <Show when={(lines() ?? []).length > 0}>
      <section class="money-home" aria-labelledby="money-home-title">
        <h2 id="money-home-title">{t("navMoney")}</h2>
        <ul>
          <For each={lines()}>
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
