import { randomUUID } from "node:crypto";
import type {
  Agreement,
  AgreementType,
  BusinessDoc,
  ColumnMap,
  DocKind,
  DocLine,
  Field,
  Place,
  Side,
  StockRow,
  TableKind,
} from "../../shared/business";
import { plainHeading } from "./columns";
import { type Amount, money, sum, text } from "./money";
import { type Cell, columnLetter, type RawTable } from "./table-reader";
import {
  currencyIn,
  type DateOrder,
  type DecimalMark,
  dateOrder,
  decimalMark,
  readDate,
  readNumber,
} from "./values";

/** What the PC's region says where a file does not settle it. */
export interface Region {
  language: string;
  dateOrder: DateOrder;
  decimalMark: DecimalMark;
  currency: string;
}

export interface TakenRows {
  docs: BusinessDoc[];
  agreements: Agreement[];
  stock: StockRow[];
  /** Rows with something in them that gave no record. */
  skipped: number;
}

export const CANCELLED =
  /cancel|void\b|storn|anulad|annul|annullat|キャンセル|取消|취소|geannuleerd|anulowan|отмен|iptal|作废|रद्द|বাতিল|ملغ|בוטל|مُلغى/i;

const AGREEMENTS: Array<[AgreementType, RegExp]> = [
  [
    "freight",
    /freight|transport|shipping|fracht|flete|fret|trasport|運賃|운임|vracht|frete|фрахт|доставк|nakliye|运费|भाड़ा|ভাড়া|شحن|הובלה/i,
  ],
  [
    "rebate",
    /rebate|bonificaci|ristourne|remboursement|リベート|리베이트|返利|rückvergütung|रिबेट|রিবেট/i,
  ],
  ["bonus", /volume|turnover bonus|bonus|umsatzbonus|बोनस|বোনাস|مكافأة|בונוס|бонус/i],
  [
    "incentive",
    /incentive|commission|dealer|provision|comisi|commissione|प्रोत्साहन|কমিশন|عمولة|עמלה|комисс|komisyon|佣金/i,
  ],
  ["scheme", /scheme|offer|promo|aktion|योजना|স্কিম|عرض|מבצע|акци|kampanya|促销/i],
  [
    "discount",
    /discount|rabatt|descuento|remise|sconto|値引|割引|할인|korting|rabat|desconto|скидк|indirim|iskonto|折扣|छूट|ছাড়|خصم|הנחה/i,
  ],
  [
    "recurring",
    /recurring|monthly|retainer|subscription|rent|monatlich|mensual|mensuel|mensile|月額|월정액|maandelijks|miesięczn|mensal|ежемесяч|aylık|每月|मासिक|মাসিক|شهري|חודשי/i,
  ],
  [
    "price",
    /price|rate contract|preis|precio|prix|prezzo|価格|가격|prijs|cena|preço|цен|fiyat|价格|मूल्य|দাম|سعر|מחיר/i,
  ],
];

interface Reader {
  at: (field: Field) => Cell | undefined;
  words: (field: Field) => string | null;
  number: (field: Field) => string | null;
  date: (field: Field) => string | null;
  place: (field?: Field) => Place;
  percent: (field: Field) => boolean;
}

export function takeTable(
  table: RawTable,
  headingAt: number,
  choice: { kind: TableKind; side: Side; map: ColumnMap },
  source: { id: string; file: string; sample: boolean },
  region: Region,
  partyId: (name: string) => string,
): TakenRows {
  const { map } = choice;
  const headings = table.rows[headingAt]?.cells ?? new Map<number, Cell>();
  const body = table.rows.slice(headingAt + 1);
  const columnTexts = (field: Field) => {
    const column = map[field];
    if (column === undefined) return [];
    return body.flatMap((row) => {
      const cell = row.cells.get(column);
      return cell && cell.number === undefined && !cell.date ? [cell.text] : [];
    });
  };
  // Money columns of one table are written alike, so they settle the mark together.
  const moneyTexts = (
    ["price", "amount", "total", "paid", "tax", "freight", "cost", "rate"] as Field[]
  ).flatMap(columnTexts);
  const mark = decimalMark(moneyTexts, region.decimalMark);
  const order = dateOrder(
    (["date", "due", "from", "until"] as Field[]).flatMap(columnTexts),
    region.dateOrder,
  );
  const headingText = [...headings.values()].map((cell) => cell.text).join(" ");
  const tableCurrency = currencyIn(headingText) ?? currencyIn(moneyTexts.slice(0, 50).join(" "));

  const reader = (row: RawTable["rows"][number]): Reader => {
    const at = (field: Field) => {
      const column = map[field];
      return column === undefined ? undefined : row.cells.get(column);
    };
    return {
      at,
      words: (field) => at(field)?.text.replace(/\s+/g, " ").trim() || null,
      number: (field) => {
        const cell = at(field);
        return cell ? (cell.number ?? readNumber(cell.text, mark)) : null;
      },
      date: (field) => {
        const cell = at(field);
        return cell ? (cell.date ?? readDate(cell.text, order)) : null;
      },
      place: (field) => ({
        file: source.file,
        sheet: table.sheet,
        row: row.row,
        column: field !== undefined && map[field] !== undefined ? columnLetter(map[field]) : null,
        page: row.page ?? null,
      }),
      percent: (field) =>
        at(field)?.text.includes("%") === true ||
        /%|percent|prozent|por ?ciento|pour ?cent/i.test(
          headings.get(map[field] ?? -1)?.text ?? "",
        ),
    };
  };
  const moneyOf = (read: Reader) => {
    const named = read.words("currency");
    const inCell = (["total", "amount", "price"] as Field[])
      .map((field) => currencyIn(read.at(field)?.text ?? ""))
      .find(Boolean);
    return (
      (named ? currencyIn(named.toUpperCase()) : null) ?? inCell ?? tableCurrency ?? region.currency
    );
  };
  const taken: TakenRows = { docs: [], agreements: [], stock: [], skipped: 0 };
  const base = () => ({ id: randomUUID(), sourceId: source.id, sample: source.sample });
  const isHeadingAgain = (row: RawTable["rows"][number]) =>
    [...headings].filter(
      ([column, cell]) =>
        plainHeading(row.cells.get(column)?.text ?? "") === plainHeading(cell.text),
    ).length >= Math.max(2, headings.size - 1);

  if (choice.kind === "stock") {
    for (const row of body) {
      const read = reader(row);
      const item = read.words("item");
      if (!item || (read.number("quantity") === null && read.number("cost") === null)) {
        if (!isHeadingAgain(row)) taken.skipped += 1;
        continue;
      }
      taken.stock.push({
        ...base(),
        item,
        quantity: read.number("quantity"),
        unit: read.words("unit"),
        cost: read.number("cost") ?? read.number("price"),
        date: read.date("date"),
        place: read.place("quantity"),
      });
    }
    return taken;
  }

  if (choice.kind === "price-list" || choice.kind === "agreement") {
    const tableType = AGREEMENTS.find(([, words]) =>
      words.test(`${table.sheet ?? ""} ${headingText} ${source.file.split(/[/\\]/).pop() ?? ""}`),
    )?.[0];
    for (const row of body) {
      const read = reader(row);
      const [party, item] = [read.words("party"), read.words("item")];
      const typed = read.words("type");
      const type =
        choice.kind === "price-list"
          ? "price"
          : ((typed ? AGREEMENTS.find(([, words]) => words.test(typed))?.[0] : undefined) ??
            tableType ??
            "contract");
      const rate =
        type === "price"
          ? (read.number("price") ?? read.number("rate"))
          : type === "discount"
            ? (read.number("discount") ?? read.number("rate"))
            : (read.number("rate") ??
              read.number("amount") ??
              read.number("total") ??
              read.number("price") ??
              read.number("discount"));
      if ((rate === null && type !== "contract") || (!party && !item)) {
        if (!isHeadingAgain(row)) taken.skipped += 1;
        continue;
      }
      taken.agreements.push({
        ...base(),
        type,
        side: choice.side,
        partyId: party ? partyId(party) : null,
        item,
        rate,
        threshold: read.number("threshold"),
        from: read.date("from") ?? read.date("date"),
        until: read.date("until"),
        currency: moneyOf(read),
        place: read.place(type === "price" ? "price" : "rate"),
      });
    }
    return taken;
  }

  const kind: DocKind = choice.kind;
  const withLines = map.item !== undefined;
  /** Documents of this table by number, so rows of one document come together. */
  const open = new Map<string, BusinessDoc>();
  let last: BusinessDoc | null = null;
  for (const row of body) {
    const read = reader(row);
    const number = read.words("number");
    const party = read.words("party");
    const item = read.words("item");
    const line = item ? readLine(read, item) : null;
    // Many programs write the head of a document only on its first row.
    if (line && !number && !party && !read.date("date") && last && map.number !== undefined) {
      last.lines.push(line);
      continue;
    }
    const total = read.number("total");
    if (!party && !number) {
      // A sum under the table, or an empty form row.
      if (!isHeadingAgain(row)) taken.skipped += 1;
      continue;
    }
    if (isHeadingAgain(row)) continue;
    if (total === null && !line && kind !== "enquiry" && kind !== "quotation") {
      taken.skipped += 1;
      continue;
    }
    const partyKeyed = party ? partyId(party) : null;
    const key = number ? `${number}|${partyKeyed ?? ""}` : null;
    const same = key ? open.get(key) : undefined;
    if (withLines && same && line && !repeats(same, line, last)) {
      same.lines.push(line);
      // The total stands on every row of the document or only on one.
      same.total ??= total;
      last = same;
      continue;
    }
    const money0 = total === null ? null : money(total);
    const doc: BusinessDoc = {
      ...base(),
      kind,
      side: choice.side,
      number: number ?? "",
      date: read.date("date"),
      due: read.date("due"),
      partyId: partyKeyed,
      currency: moneyOf(read),
      total: money0 ? text(kind === "payment" || kind === "credit" ? money0.abs() : money0) : null,
      paid: read.number("paid"),
      freight: read.number("freight"),
      ref: read.words("ref"),
      status: read.words("status"),
      approved: read.words("approved"),
      note: read.words("note"),
      lines: line ? [line] : [],
      place: read.place(map.total !== undefined ? "total" : "number"),
    };
    taken.docs.push(doc);
    if (key) open.set(key, doc);
    last = doc;
  }
  for (const doc of taken.docs) {
    if (doc.total === null && doc.lines.length > 0 && doc.kind !== "delivery") {
      const lines = doc.lines.map((entry) => lineAmount(entry));
      if (lines.every((amount) => amount !== null)) {
        doc.total = text(sum([...lines, ...doc.lines.map((entry) => entry.tax), doc.freight]));
      }
    }
  }
  return taken;

  function readLine(read: Reader, item: string): DocLine {
    const quantity = read.number("quantity");
    const price = read.number("price");
    const given = read.number("discount");
    let discount = given;
    if (given !== null && !read.percent("discount") && quantity && price) {
      const gross = money(quantity).times(price);
      const amount = read.number("amount");
      // "50" can be fifty percent or fifty coins: the line's own amount tells.
      const asPercent = gross.times(money(100).minus(given)).dividedBy(100);
      const asCoins = gross.minus(given);
      const coinsFit =
        amount !== null
          ? asCoins.minus(amount).abs().lt(asPercent.minus(amount).abs())
          : money(given).gt(100);
      if (coinsFit && !gross.isZero()) discount = text(money(given).dividedBy(gross).times(100));
    }
    return {
      item,
      quantity,
      unit: read.words("unit"),
      price,
      discount,
      tax: read.percent("tax") ? null : read.number("tax"),
      amount: read.number("amount"),
      cost: read.number("cost"),
      place: read.place(map.price !== undefined ? "price" : "item"),
    };
  }
}

/** The line's amount before tax: as written, or quantity × price less the discount. */
export function lineAmount(line: DocLine): Amount | null {
  if (line.amount !== null) return money(line.amount);
  if (line.quantity === null || line.price === null) return null;
  const gross = money(line.quantity).times(line.price);
  return line.discount === null
    ? gross
    : gross.times(money(100).minus(line.discount)).dividedBy(100);
}

/**
 * The same document a second time in one table: its first line comes again after other documents.
 * Then it is a second document (perhaps a double bill), not more lines of the first.
 */
function repeats(doc: BusinessDoc, line: DocLine, last: BusinessDoc | null): boolean {
  const first = doc.lines[0];
  return (
    last !== doc &&
    first !== undefined &&
    first.item === line.item &&
    first.quantity === line.quantity &&
    first.price === line.price &&
    first.amount === line.amount
  );
}
