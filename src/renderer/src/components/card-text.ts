import type { BusinessCard, CardFact } from "../../../shared/cards";
import { cardTitle, cardWord, whyKey } from "./card-words";
import { amountText, dayText } from "./money-format";

export function factText(fact: CardFact, currency: string | null): string {
  if (fact.figure === "money") return amountText(fact.value, currency);
  if (fact.figure === "percent") return `${amountText(fact.value, null)} %`;
  if (fact.figure === "date") return dayText(fact.value);
  return fact.figure === "quantity" ? amountText(fact.value, null) : fact.value;
}

/** One sentence with the facts of the card in it. */
export const whyText = (card: BusinessCard): string =>
  cardWord(whyKey(card.kind), {
    item: card.item ?? "",
    ...Object.fromEntries(card.facts.map((fact) => [fact.name, factText(fact, card.currency)])),
  });

export const whoText = (card: BusinessCard): string =>
  [card.party, card.item].filter(Boolean).join(" · ");

/** "Gone quiet: Mara Foods", for Home and the morning report. */
export const cardLine = (card: BusinessCard): string =>
  [cardTitle(card.kind), whoText(card)].filter(Boolean).join(": ");
