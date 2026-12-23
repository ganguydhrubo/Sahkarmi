import type { Place } from "./business";
import type { TargetPeriod } from "./ipc";

/** F5: what Sahkarmi gave back, in numbers that hold. Five groups, never mixed. */
export const VALUE_GROUPS = ["time", "recovered", "profit", "avoided", "cost"] as const;
export type ValueGroup = (typeof VALUE_GROUPS)[number];
/** What the owner types in; the rest comes from the records. */
export type EntryKind = "profit" | "avoided" | "cost";

export interface ValueEntry {
  id: string;
  kind: EntryKind;
  day: string;
  label: string;
  amount: string;
  currency: string;
  /** The bill or the letter that shows it. */
  paper: string | null;
  /** A plan paid every month, until it is ended. */
  monthly: boolean;
  until: string | null;
  /** How much of it is for Sahkarmi, in percent. */
  share: string;
  /** The chance that became this order. */
  about: string | null;
}
export type NewValueEntry = Omit<ValueEntry, "id" | "currency" | "until">;

export interface ValueSettings {
  currency: string;
  /** What one hour of work costs; only the owner knows it. */
  hourCost: string | null;
  /** The AI programs' own estimates in dollars count as a cost only when the owner pays by use. */
  countAi: boolean;
  /** One dollar in the owner's currency, typed by the owner. */
  dollar: string | null;
  /** Minutes by hand and minutes of checking, for each kind of job. */
  jobs: Record<string, { byHand: number; review: number }>;
}

/** One finished turn, as the page needs it. */
export interface ValueRun {
  id: string;
  botId: string;
  category: string;
  title: string;
  day: string;
  checked: boolean;
  tokens: number | null;
  costUsd: string | null;
}

export type LineChange =
  | { say: "out" }
  | { say: "dispute" }
  | { say: "amount"; amount: string }
  | { say: "back" };

export interface ValueLine {
  id: string;
  group: ValueGroup;
  label: string;
  day: string;
  /** Money; null for time. */
  amount: string | null;
  currency: string | null;
  minutes: number | null;
  botId: string | null;
  /** The kind of job, or the check that found it. */
  about: string | null;
  estimate: boolean;
  /** False when the owner left it out or disputes it, or when it is in another currency. */
  counted: boolean;
  change: "out" | "dispute" | "amount" | null;
  sum: string | null;
  places: Place[];
}

export interface ValueSums {
  from: string;
  to: string;
  minutes: number;
  timeMoney: string | null;
  recovered: string;
  profit: string;
  avoided: string;
  gain: string;
  /** Null: not entered. Then `net` is the gain and there is no percentage. */
  cost: string | null;
  net: string;
  percent: string | null;
  checked: number;
}

export interface ValueShare {
  key: string;
  name: string;
  checked: number;
  minutes: number;
  tokens: number;
  costUsd: string | null;
}

export interface ValueReport extends ValueSums {
  settings: ValueSettings;
  lines: ValueLine[];
  /** The AI programs' own estimate of this period, in dollars. */
  estimateUsd: string | null;
  tokens: number;
  /** What one checked result cost: from the costs entered, else from the estimate. */
  perChecked: { amount: string; currency: string; estimate: boolean } | null;
  /** Jobs that ended with a proof, with the owner's own figures where there are any. */
  kinds: Array<{ key: string; name: string; count: number; byHand: number | null; review: number }>;
  /** Orders that came after a chance was shown; the owner says what was earned. */
  orders: Array<{
    about: string;
    party: string;
    document: string;
    day: string;
    total: string | null;
    currency: string | null;
  }>;
  entries: ValueEntry[];
  byBot: ValueShare[];
  byJob: ValueShare[];
  /** This period and the five before it, newest first. */
  periods: ValueSums[];
}

export type ValueChange =
  | { do: "settings"; settings: Partial<ValueSettings> }
  | { do: "add"; entry: NewValueEntry }
  | { do: "remove"; id: string }
  | { do: "line"; id: string; line: LineChange };

export interface ValueAsk {
  period: TargetPeriod;
  /** 0 is now, 1 the period before. */
  back: number;
}
