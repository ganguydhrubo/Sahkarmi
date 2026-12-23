import type { Place } from "./business";
import type { FigureKind } from "./leaks";

/** F4: a chance to sell. F12: a warning before it is late. Both are plain sums over the records. */
export const CHANCES = [
  "stopped",
  "quiet",
  "smaller",
  "quote",
  "no-step",
  "offer-ends",
  "enquiry",
  "in-stock",
  "renewal",
  "reorder",
  "also-buys",
  "higher-grade",
  "promise",
] as const;
export const WARNINGS = [
  "target",
  "pays-late",
  "stock-out",
  "stock-pile",
  "demand",
  "margin",
  "discount",
  "odd",
  "supplier-late",
  "contract-ends",
  "to-pay",
  "cost-up",
] as const;
export type CardKind = (typeof CHANCES)[number] | (typeof WARNINGS)[number];

/** A figure behind a card; the screen has the words for `name`. */
export interface CardFact {
  name: string;
  value: string;
  figure: FigureKind;
}

export interface BusinessCard {
  id: string;
  group: "chance" | "warning";
  kind: CardKind;
  partyId: string | null;
  party: string;
  item: string | null;
  documents: string[];
  facts: CardFact[];
  currency: string | null;
  /** What it may be worth or cost, only where the records support one. Always an estimate. */
  value: string | null;
  sum: string | null;
  sure: "sure" | "likely" | "look";
  /** The last day on which doing something still helps. */
  until: string | null;
  places: Place[];
  /** Hidden by "Later" until this day. */
  later: string | null;
}

export interface CardReport {
  cards: BusinessCard[];
  /** The few to show on Home today, by id. */
  home: string[];
  /** Customers with too few orders to say anything about. */
  thin: number;
  /** New today and not small beside a usual bill: lost money for one line on Home. */
  leak: { currency: string | null; open: string; count: number } | null;
  /** Forecasts whose day has come, and how many came true. */
  record: { right: number; all: number };
}

export type CardAnswer =
  | { say: "later"; until: string }
  | { say: "not-useful" }
  | { say: "never" }
  | { say: "back" };

export const SENSITIVITY = ["few", "usual", "many"] as const;
export type Sensitivity = (typeof SENSITIVITY)[number];
