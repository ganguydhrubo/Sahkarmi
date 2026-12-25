/**
 * Part F: what the app keeps about a business, on this PC only. General things a shop, a clinic,
 * a workshop or an agency anywhere has: a party, a document with lines, a payment, an agreement,
 * an item, stock. Amounts are decimal text, never a JavaScript number.
 */
export type Side = "sale" | "purchase";
export type DocKind =
  | "quotation"
  | "order"
  | "delivery"
  | "invoice"
  | "payment"
  /** Lowers what is owed: a credit note given or received, a return. */
  | "credit"
  | "enquiry";
/** What one table (a sheet, a CSV file, a PDF) holds. */
export type TableKind = DocKind | "price-list" | "agreement" | "stock";

export const TABLE_KINDS: readonly TableKind[] = [
  "invoice",
  "order",
  "delivery",
  "payment",
  "credit",
  "quotation",
  "enquiry",
  "price-list",
  "agreement",
  "stock",
];

export const FIELDS = [
  "number",
  "date",
  "due",
  "party",
  "item",
  "quantity",
  "unit",
  "price",
  "discount",
  "tax",
  "amount",
  "total",
  "paid",
  "currency",
  "ref",
  "freight",
  "cost",
  "status",
  "type",
  "rate",
  "threshold",
  "from",
  "until",
  "approved",
  "note",
] as const;
export type Field = (typeof FIELDS)[number];
/** Column number (from 0) by what it means. */
export type ColumnMap = Partial<Record<Field, number>>;

/** Where a figure came from: opened with one click. */
export interface Place {
  file: string;
  sheet: string | null;
  /** The row as the program shows it, from 1. */
  row: number | null;
  /** The column's letter in a sheet. */
  column: string | null;
  page: number | null;
}

export interface Party {
  id: string;
  name: string;
  spellings: string[];
}

export interface DocLine {
  item: string;
  quantity: string | null;
  unit: string | null;
  price: string | null;
  /** Percent. */
  discount: string | null;
  tax: string | null;
  amount: string | null;
  cost: string | null;
  place: Place;
}

export interface BusinessDoc {
  id: string;
  sourceId: string;
  kind: DocKind;
  side: Side;
  number: string;
  date: string | null;
  due: string | null;
  partyId: string | null;
  currency: string | null;
  total: string | null;
  /** The total is the value before tax, and the file does not say the tax. */
  net?: boolean;
  paid: string | null;
  freight: string | null;
  /** The number of the document this one answers: an invoice's order, a payment's invoice. */
  ref: string | null;
  status: string | null;
  approved: string | null;
  note: string | null;
  lines: DocLine[];
  place: Place;
  sample: boolean;
}

export type AgreementType =
  | "price"
  | "discount"
  | "freight"
  | "rebate"
  | "bonus"
  | "incentive"
  | "scheme"
  | "contract"
  /** A bill that comes every month. */
  | "recurring";

export interface Agreement {
  id: string;
  sourceId: string;
  type: AgreementType;
  side: Side;
  partyId: string | null;
  item: string | null;
  /** A price, a percent (rebate, discount, incentive) or an amount (freight, bonus, recurring). */
  rate: string | null;
  /** What a price is for (piece, box, kilo), where the list says it. */
  unit?: string | null;
  /** From this quantity or value on. */
  threshold: string | null;
  from: string | null;
  until: string | null;
  currency: string | null;
  place: Place;
  sample: boolean;
}

export interface StockRow {
  id: string;
  sourceId: string;
  item: string;
  quantity: string | null;
  unit: string | null;
  cost: string | null;
  /** Of the cost; "?" or missing when it is not known. */
  currency?: string;
  date: string | null;
  place: Place;
  sample: boolean;
}

export interface BusinessSource {
  id: string;
  file: string;
  hash: string;
  addedAt: string;
  sample: boolean;
  /** Tables read from it, and how many rows each gave. */
  tables: Array<{ name: string; kind: TableKind; side: Side; rows: number }>;
  /** Rows that could not be used, with the reason in one word. */
  skipped: number;
}

/** One table as the owner sees it before it is taken in. */
export interface TableProposal {
  name: string;
  sheet: string | null;
  kind: TableKind;
  side: Side;
  /** False: the owner should look at it (the kind or a needed column is a guess). */
  sure: boolean;
  headings: string[];
  map: ColumnMap;
  /** The first rows as text. */
  sample: string[][];
  rows: number;
  /** The same shape of file was settled by the owner before. */
  remembered: boolean;
}

export interface FileProposal {
  file: string;
  hash: string;
  tables: TableProposal[];
  /** "scan": a PDF without text, which cannot be read without OCR. */
  problem: "scan" | "empty" | "locked" | "too-big" | "unknown" | null;
}

/** Two spellings that may be one party; never joined without the owner. */
export interface MaybeSame {
  left: Party;
  right: Party;
}

export interface TableChoice {
  sheet: string | null;
  kind: TableKind | "skip";
  side: Side;
  map: ColumnMap;
}
