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
import { isSumWord, plainHeading, totalIsNet } from "./columns";
import { type Amount, coinDigits, money, sum, text } from "./money";
import { type Cell, columnLetter, type RawTable } from "./table-reader";
import {
  brokenDate,
  currencyMark,
  type DateOrder,
  type DecimalMark,
  dateOrder,
  datesMixed,
  decimalMark,
  markUnsure,
  readDate,
  readMoney,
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

const MONEY_FIELDS: Field[] = "price amount total paid tax freight cost rate".split(" ") as Field[];
const DAY_FIELDS: Field[] = ["date", "due", "from", "until"];

function columnTexts(rows: RawTable["rows"], map: ColumnMap, fields: readonly Field[]): string[] {
  return fields.flatMap((field) => {
    const column = map[field];
    if (column === undefined) return [];
    return rows.flatMap((row) => {
      const cell = row.cells.get(column);
      return cell && cell.number === undefined && !cell.date ? [cell.text] : [];
    });
  });
}

/** Nothing in the table settles how its numbers or its dates are written: the owner should look. */
export function writingUnsure(
  table: RawTable,
  headingAt: number,
  map: ColumnMap,
  region: Region,
): boolean {
  const body = table.rows.slice(headingAt + 1);
  return (
    (coinDigits(region.currency) !== 3 &&
      markUnsure(columnTexts(body, map, MONEY_FIELDS), region.decimalMark)) ||
    datesMixed(columnTexts(body, map, DAY_FIELDS), region.dateOrder)
  );
}

/** Rates of sales tax around the world; more than this is an amount. */
const HIGHEST_TAX_RATE = 30;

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
  // Money columns of one table are written alike, so they settle the mark together.
  const moneyTexts = columnTexts(body, map, MONEY_FIELDS);
  const mark = decimalMark(moneyTexts, region.decimalMark);
  // Money with three digits of coins is rare: "1,234" with nothing else to go by is a thousand.
  const moneyMark =
    coinDigits(region.currency) !== 3 && markUnsure(moneyTexts, region.decimalMark)
      ? mark === "."
        ? ","
        : "."
      : mark;
  const order = dateOrder(columnTexts(body, map, DAY_FIELDS), region.dateOrder);
  const headingText = [...headings.values()].map((cell) => cell.text).join(" ");
  const marks = new Set(moneyTexts.flatMap((value) => currencyMark(value, region.currency) ?? []));
  // One mark on some of the rows speaks for the others; two different ones speak for themselves.
  const tableCurrency =
    currencyMark(headingText, region.currency) ?? (marks.size === 1 ? [...marks][0] : null);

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
        if (!cell) return null;
        return (
          cell.number ??
          (MONEY_FIELDS.includes(field)
            ? readMoney(cell.text, moneyMark)
            : readNumber(cell.text, mark))
        );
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
  /** "?" where a currency is named that nothing settles: such a row is left out and counted. */
  /** What the row itself says about its currency; null when it says nothing. */
  const ownMoneyOf = (read: Reader, more: Field[] = []): string | null => {
    const named = read.words("currency");
    if (named) {
      return (
        currencyMark(named, region.currency) ??
        currencyMark(named.toUpperCase(), region.currency) ??
        "?"
      );
    }
    const inCell = ([...more, "total", "amount", "price"] as Field[])
      .map((field) => {
        const cell = read.at(field);
        return currencyMark(cell?.mark ?? cell?.text ?? "", region.currency);
      })
      .find(Boolean);
    return inCell || null;
  };
  const moneyOf = (read: Reader, more: Field[] = []): string =>
    ownMoneyOf(read, more) ?? tableCurrency ?? region.currency;
  /** Something stands in the cell that cannot be read as the amount or the day it must be. */
  const unreadable = (read: Reader) =>
    // Without a total the line's own figures make the sum.
    ((map.total === undefined ? ["price", "amount", "paid"] : ["total", "paid"]) as Field[]).some(
      (field) => /\p{Nd}/u.test(read.at(field)?.text ?? "") && read.number(field) === null,
    ) ||
    (["date", "due"] as Field[]).some((field) => {
      const cell = read.at(field);
      return Boolean(cell && !cell.date && brokenDate(cell.text, order));
    });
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
      if (
        !item ||
        isSumWord(item) ||
        (read.number("quantity") === null && read.number("cost") === null)
      ) {
        if (!isHeadingAgain(row)) taken.skipped += 1;
        continue;
      }
      taken.stock.push({
        ...base(),
        item,
        quantity: read.number("quantity"),
        unit: read.words("unit"),
        cost: read.number("cost") ?? read.number("price"),
        currency: moneyOf(read, ["cost"]),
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
      const currency = moneyOf(read);
      if ((rate === null && type !== "contract") || (!party && !item) || currency === "?") {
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
        unit: read.words("unit"),
        threshold: read.number("threshold"),
        from: read.date("from") ?? read.date("date"),
        until: read.date("until"),
        currency,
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
  const netTotal =
    !withLines && map.total !== undefined && totalIsNet(headings.get(map.total)?.text);
  const taxIsRate = taxColumnIsRate();
  /**
   * Payments and credit notes are written with a plus in one program and a minus in another. A row
   * with the other sign than most is one taken back: a cheque that bounced, a note cancelled.
   */
  const minusIsUsual = usualSign();
  /** In "Item, Quantity, Price, Total" the total is the line's: rows of one document differ. */
  const totalOfLine = totalIsOfLine();
  const lineTotals = new Map<BusinessDoc, Array<string | null>>();
  for (const row of body) {
    const read = reader(row);
    const number = read.words("number");
    const party = read.words("party");
    const item = read.words("item");
    // A sum under the table: its word stands where a name, a number or an item would.
    const plainItem = item && read.number("quantity") === null && read.number("price") === null;
    if (
      (isSumWord(item) && plainItem) ||
      (isSumWord(number) && !party && !item) ||
      (isSumWord(party) && !number && !item) ||
      unreadable(read)
    ) {
      if (!isHeadingAgain(row)) taken.skipped += 1;
      // The rows under a document that was left out are not the document's before it.
      if (number || party) last = null;
      continue;
    }
    const line = item ? readLine(read, item) : null;
    // Many programs write the head of a document only on its first row.
    if (line && !number && !party && !read.date("date") && last && map.number !== undefined) {
      last.lines.push(line);
      lineTotals.get(last)?.push(read.number("total"));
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
    // One number and party in two currencies are two documents (F12). A row that names no
    // currency belongs to the document it follows.
    const ownMoney = ownMoneyOf(read);
    const same = key
      ? open.get(ownMoney && ownMoney !== "?" ? `${key}|${ownMoney}` : key)
      : undefined;
    if (withLines && same && line && !repeats(same, line, last)) {
      same.lines.push(line);
      // The total stands on every row of the document or only on one.
      if (totalOfLine) lineTotals.get(same)?.push(total);
      else same.total ??= total;
      last = same;
      continue;
    }
    const currency = moneyOf(read);
    if (currency === "?") {
      taken.skipped += 1;
      last = null;
      continue;
    }
    const money0 = total === null || totalOfLine ? null : money(total);
    const tax = netTotal && money0 ? read.number("tax") : null;
    const withTax =
      money0 && tax !== null
        ? money0.plus(
            read.percent("tax") || taxIsRate ? money0.times(tax).dividedBy(100) : money(tax),
          )
        : money0;
    const doc: BusinessDoc = {
      ...base(),
      kind,
      side: choice.side,
      number: number ?? "",
      date: read.date("date"),
      due: read.date("due"),
      partyId: partyKeyed,
      currency,
      total: withTax ? text(minusIsUsual ? withTax.negated() : withTax) : null,
      ...(netTotal && tax === null ? { net: true } : {}),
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
    if (totalOfLine) lineTotals.set(doc, [total]);
    if (key) {
      open.set(key, doc);
      open.set(`${key}|${doc.currency}`, doc);
    }
    last = doc;
  }
  for (const doc of taken.docs) {
    if (doc.total === null && doc.lines.length > 0 && doc.kind !== "delivery") {
      const written = lineTotals.get(doc);
      if (written?.every((value) => value !== null)) {
        // These hold the tax of each line already.
        doc.total = text(sum([...written, doc.freight]));
        continue;
      }
      const lines = doc.lines.map((entry) => lineAmount(entry));
      if (lines.every((amount) => amount !== null)) {
        doc.total = text(sum([...lines, ...doc.lines.map((entry) => entry.tax), doc.freight]));
      }
    }
  }
  return taken;

  function usualSign(): boolean {
    if (kind !== "payment" && kind !== "credit") return false;
    let minus = 0;
    let plus = 0;
    for (const row of body) {
      const total = money(reader(row).number("total"));
      if (total.lt(0)) minus += 1;
      else if (total.gt(0)) plus += 1;
    }
    return minus > plus;
  }

  function totalIsOfLine(): boolean {
    if (!withLines || map.total === undefined || map.number === undefined) return false;
    const seen = new Map<string, string>();
    let current = "";
    for (const row of body) {
      const read = reader(row);
      if (!read.words("item") || isSumWord(read.words("item"))) continue;
      const number = read.words("number");
      if (number) current = `${number}|${read.words("party") ?? ""}`;
      const total = read.number("total");
      if (!current || total === null) continue;
      const before = seen.get(current);
      if (before !== undefined && before !== total) return true;
      seen.set(current, total);
    }
    return false;
  }

  /** "GST: 18" beside a line of 1,000 is a rate; the same words over "180" are an amount. */
  function taxColumnIsRate(): boolean {
    if (map.tax === undefined) return false;
    let rates = 0;
    let amounts = 0;
    for (const row of body) {
      const read = reader(row);
      const tax = read.number("tax");
      const [quantity, price] = [read.number("quantity"), read.number("price")];
      const net =
        read.number("amount") ??
        (netTotal ? read.number("total") : null) ??
        (quantity && price ? money(quantity).times(price) : null);
      if (tax === null || net === null || money(tax).lte(0) || money(net).lte(0)) continue;
      const share = money(tax).dividedBy(net).times(100);
      if (money(tax).gt(HIGHEST_TAX_RATE)) amounts += 1;
      // As coins it would be a tax no country has.
      else if (share.lt("2.5") || share.gt(HIGHEST_TAX_RATE)) rates += 1;
    }
    return rates > amounts;
  }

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
    const line: DocLine = {
      item,
      quantity,
      unit: read.words("unit"),
      price,
      discount,
      tax: read.number("tax"),
      amount: read.number("amount"),
      cost: read.number("cost"),
      place: read.place(map.price !== undefined ? "price" : "item"),
    };
    if (line.tax !== null && (read.percent("tax") || taxIsRate)) {
      const net = lineAmount(line);
      line.tax = net ? text(net.times(line.tax).dividedBy(100)) : null;
    }
    return line;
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
