import type { Place, Side, TableKind } from "./business";

/** F3: the twenty checks for money a business loses, overpays, or does not collect or claim. */
export const LEAK_CHECKS = [
  "double",
  "price-above",
  "price-below",
  "discount",
  "freight",
  "credit-missing",
  "rebate",
  "bonus",
  "incentive",
  "unpaid",
  "deduction",
  "contract",
  "quantity",
  "below-cost",
  "ended-terms",
  "cancelled",
  "no-invoice",
  "margin",
  "not-billed",
  "scheme",
] as const;
export type LeakCheck = (typeof LEAK_CHECKS)[number];

export const FINDING_STATES = [
  "possible",
  "confirmed",
  "looking",
  "claim-prepared",
  "claim-sent",
  "part-recovered",
  "recovered",
  "refused",
  "not-a-fault",
] as const;
export type FindingState = (typeof FINDING_STATES)[number];

/** States in which nothing more is expected. */
export const CLOSED_STATES: readonly FindingState[] = ["recovered", "refused", "not-a-fault"];

/** What `expected` and `found` are, so the screen writes them the right way. */
export type FigureKind = "money" | "quantity" | "percent" | "date" | "text";

export interface Finding {
  /** Made from the documents, so the same finding keeps its id at every run. */
  id: string;
  check: LeakCheck;
  /** Other checks the same money fails; it is counted once, here. */
  also: LeakCheck[];
  side: Side;
  partyId: string | null;
  party: string;
  item: string | null;
  documents: string[];
  figure: FigureKind;
  expected: string | null;
  found: string | null;
  currency: string | null;
  /** Before credit notes and before what came back. */
  difference: string;
  /** Lowered by credit notes. */
  credited: string;
  /** What the owner entered as received. */
  recovered: string;
  open: string;
  /** The sum written out; `document` names the paper a step rests on. */
  sum: Array<{ document: string | null; text: string }>;
  sure: "sure" | "likely" | "look";
  places: Place[];
  date: string | null;
  sample: boolean;
  state: FindingState;
}

/** A check that could not run, and one file that would let it. */
export interface MissingInput {
  check: LeakCheck;
  needs: Array<{ kind: TableKind; side: Side }>;
}

export interface LeakTotals {
  currency: string | null;
  open: string;
  recovered: string;
}

export interface LeakReport {
  findings: Finding[];
  missing: MissingInput[];
  /** Real findings only; sample data never enters a total. One line for each currency. */
  totals: LeakTotals[];
}

export interface LeakSettings {
  /** Price differences up to this percent are let go. */
  pricePercent: string;
  /** And differences up to this many of the smallest coin. */
  coins: string;
}
export const LEAK_DEFAULTS: LeakSettings = { pricePercent: "0.5", coins: "1" };
