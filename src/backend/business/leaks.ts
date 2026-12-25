import type { Agreement, BusinessDoc, DocLine, Place, Side, StockRow } from "../../shared/business";
import {
  type Finding,
  LEAK_CHECKS,
  LEAK_DEFAULTS,
  type LeakCheck,
  type LeakSettings,
  type MissingInput,
} from "../../shared/leaks";
import { CANCELLED, lineAmount } from "./importer";
import { type Amount, coins, money, smallestCoin, sum, text } from "./money";
import { itemKey, numberKey } from "./parties";
import { farApart, paidOnPaper, sharePayments, shareText } from "./payments";

/**
 * F3: twenty plain rules over the business records. No AI and no network; the same records give
 * the same findings with the same ids. The same money is counted once: a line that fails two
 * checks is one finding with the second check named in `also`.
 */
export interface LeakInput {
  docs: BusinessDoc[];
  agreements: Agreement[];
  stock: StockRow[];
  partyName: (id: string | null) => string;
  /** YYYY-MM-DD. */
  today: string;
  settings?: LeakSettings;
}

const REBATE =
  /rebate|bonificaci|ristourne|リベート|리베이트|返利|rückvergütung|bonus|volume|रिबेट|রিবেট/i;
const INCENTIVE =
  /incentive|commission|provision|comisi|commissione|प्रोत्साहन|কমিশন|عمولة|עמלה|комисс|komisyon|佣金/i;
const RETURNED =
  /return|retour|rücksend|devol|reso\b|返品|반품|zwrot|возврат|iade|退货|वापस|ফেরত|مرتجع|החזר/i;
const NOT_APPROVED = /^(no|n|nein|non|nie|нет|hayır|否|いいえ|아니오|नहीं|না|لا|לא|false|0|-)$/i;

const DAY = 86_400_000;
const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const inside = (date: string | null, from: string | null, until: string | null) =>
  !date || ((!from || date >= from) && (!until || date <= until));

export function findLeaks(input: LeakInput): { findings: Finding[]; missing: MissingInput[] } {
  const real = run(input, false);
  const sample = input.docs.some((doc) => doc.sample) ? run(input, true).findings : [];
  return { findings: [...real.findings, ...sample], missing: real.missing };
}

function run(input: LeakInput, sample: boolean) {
  const { today, partyName } = input;
  const settings = input.settings ?? LEAK_DEFAULTS;
  // A cancelled document is no document, only a cancelled order still says something.
  const all = input.docs.filter((doc) => doc.sample === sample);
  const isCancelled = (doc: BusinessDoc) => CANCELLED.test(doc.status ?? "");
  const docs = all.filter((doc) => !isCancelled(doc));
  const agreements = input.agreements.filter((item) => item.sample === sample);
  const stock = input.stock.filter((item) => item.sample === sample);
  const of = (kind: BusinessDoc["kind"], side: Side) =>
    docs.filter((doc) => doc.kind === kind && doc.side === side);
  const terms = (type: Agreement["type"], side: Side) =>
    agreements.filter((item) => item.type === type && item.side === side);

  const byNumber = new Map<string, BusinessDoc[]>();
  for (const doc of all) {
    if (!doc.number) continue;
    const key = `${doc.kind}|${doc.side}|${numberKey(doc.number)}`;
    byNumber.set(key, [...(byNumber.get(key) ?? []), doc]);
  }
  const refsOf = (doc: BusinessDoc) => (doc.ref ?? "").split(/[,;]/).map(numberKey).filter(Boolean);
  /** The documents a reference names; another party's paper with the same number is not it. */
  const named = (kind: BusinessDoc["kind"], doc: BusinessDoc) =>
    refsOf(doc).flatMap((ref) =>
      (byNumber.get(`${kind}|${doc.side}|${ref}`) ?? []).filter(
        (other) => !other.partyId || !doc.partyId || other.partyId === doc.partyId,
      ),
    );
  /** Documents of a kind that name this one. */
  const answers = new Map<string, BusinessDoc[]>();
  for (const doc of docs) {
    for (const ref of refsOf(doc)) {
      const key = `${doc.kind}|${doc.side}|${ref}`;
      answers.set(key, [...(answers.get(key) ?? []), doc]);
    }
  }
  const answersTo = (kind: BusinessDoc["kind"], doc: BusinessDoc) =>
    doc.number
      ? (answers.get(`${kind}|${doc.side}|${numberKey(doc.number)}`) ?? []).filter(
          (other) => !other.partyId || !doc.partyId || other.partyId === doc.partyId,
        )
      : [];

  const findings: Finding[] = [];
  const seen = new Map<string, number>();
  /** Credit notes still free to lower a finding; each coin of them is used once. */
  const credit = new Map<string, Amount>();
  for (const doc of docs) if (doc.kind === "credit") credit.set(doc.id, money(doc.total));
  const plainCredit = (doc: BusinessDoc) => {
    const words = `${doc.note ?? ""} ${doc.status ?? ""}`;
    return !REBATE.test(words) && !INCENTIVE.test(words);
  };

  interface Found {
    check: LeakCheck;
    side: Side;
    docs: BusinessDoc[];
    partyId?: string | null;
    item?: string | null;
    /** Tells apart two findings of the same check on the same documents. */
    part?: string;
    figure?: Finding["figure"];
    expected?: Amount | string | null;
    found?: Amount | string | null;
    currency?: string | null;
    amount: Amount;
    sum?: string;
    sure?: Finding["sure"];
    places?: Place[];
    /** Credit notes for these documents lower it. */
    credits?: BusinessDoc[];
    date?: string | null;
  }
  const add = (found: Found): Finding | null => {
    const currency = found.currency ?? found.docs[0]?.currency ?? null;
    const difference = coins(found.amount, currency);
    const partyId = found.partyId ?? found.docs.find((doc) => doc.partyId)?.partyId ?? null;
    const documents = [...new Set(found.docs.map((doc) => doc.number).filter(Boolean))];
    const base = [
      sample ? "sample" : "real",
      found.check,
      found.side,
      partyId ?? "",
      documents.map(numberKey).join("+") || (found.date ?? ""),
      itemKey(found.item ?? ""),
      found.part ?? "",
    ].join("|");
    // The same item twice on one invoice: two findings, always in the same order.
    const times = (seen.get(base) ?? 0) + 1;
    seen.set(base, times);
    let open = difference;
    const steps: Finding["sum"] = found.sum ? [{ document: null, text: found.sum }] : [];
    const places = found.places ?? found.docs.map((doc) => doc.place);
    for (const note of found.credits ?? []) {
      const left = credit.get(note.id) ?? money(0);
      if (left.lte(0) || open.lte(0) || note.currency !== currency) continue;
      const used = left.lt(open) ? left : open;
      credit.set(note.id, left.minus(used));
      steps.push({
        document: note.number || null,
        text: `${text(open)} − ${text(used)} = ${text(open.minus(used))}`,
      });
      open = open.minus(used);
      places.push(note.place);
    }
    const figure = (value: Found["expected"]) =>
      value === null || value === undefined
        ? null
        : typeof value === "string"
          ? value
          : text(value);
    const finding: Finding = {
      id: times > 1 ? `${base}|${times}` : base,
      check: found.check,
      also: [],
      side: found.side,
      partyId,
      party: partyName(partyId),
      item: found.item ?? null,
      documents,
      figure: found.figure ?? "money",
      expected: figure(found.expected),
      found: figure(found.found),
      currency,
      difference: text(difference),
      credited: text(difference.minus(open)),
      recovered: "0",
      open: text(open),
      sum: steps,
      sure: found.sure ?? "sure",
      places,
      date: found.date ?? found.docs[0]?.date ?? null,
      sample,
      state: difference.gt(0) && open.isZero() ? "recovered" : "possible",
    };
    findings.push(finding);
    return finding;
  };

  /** Within the difference the owner lets go. */
  const small = (difference: Amount, base: Amount, quantity: Amount, currency: string | null) =>
    difference.lte(base.times(settings.pricePercent).dividedBy(100)) ||
    difference.times(quantity).lte(smallestCoin(currency).times(settings.coins));
  const comparable = (left: DocLine, right: DocLine) =>
    itemKey(left.item) === itemKey(right.item) &&
    (!left.unit || !right.unit || itemKey(left.unit) === itemKey(right.unit));
  const netPrice = (line: DocLine): Amount | null => {
    if (line.price !== null) {
      return money(line.price)
        .times(money(100).minus(line.discount ?? 0))
        .dividedBy(100);
    }
    const amount = lineAmount(line);
    return amount && line.quantity && !money(line.quantity).isZero()
      ? amount.dividedBy(line.quantity)
      : null;
  };
  /** Terms by item, so a long price list is not walked through for every line of every bill. */
  const byItem = new Map<Agreement[], Map<string, Agreement[]>>();
  const forItem = (list: Agreement[], item: string): Agreement[] => {
    let groups = byItem.get(list);
    if (!groups) {
      groups = new Map();
      for (const term of list) {
        const key = term.item ? itemKey(term.item) : "";
        const group = groups.get(key);
        if (group) group.push(term);
        else groups.set(key, [term]);
      }
      byItem.set(list, groups);
    }
    const key = itemKey(item);
    const everything = groups.get("") ?? [];
    return key ? [...(groups.get(key) ?? []), ...everything] : everything;
  };
  const sameUnit = (left: string | null | undefined, right: string | null | undefined) =>
    !left || !right || itemKey(left) === itemKey(right);
  /** The term that counts: this party's before everybody's, then the highest step reached. */
  const termFor = (
    list: Agreement[],
    where: {
      partyId: string | null;
      item: string;
      unit?: string | null;
      date: string | null;
      quantity: Amount;
    },
    currency: string | null,
  ): Agreement | null =>
    forItem(list, where.item)
      .filter(
        (term) =>
          (!term.partyId || term.partyId === where.partyId) &&
          sameUnit(term.unit, where.unit) &&
          inside(where.date, term.from, term.until) &&
          (!term.currency || !currency || term.currency === currency) &&
          (!term.threshold || where.quantity.gte(term.threshold)),
      )
      .sort(
        (left, right) =>
          Number(Boolean(right.partyId)) - Number(Boolean(left.partyId)) ||
          Number(Boolean(right.item)) - Number(Boolean(left.item)) ||
          money(right.threshold).comparedTo(money(left.threshold)) ||
          (right.from ?? "").localeCompare(left.from ?? ""),
      )[0] ?? null;

  const have = {
    sale: of("invoice", "sale"),
    purchase: of("invoice", "purchase"),
  };
  /** Invoices another finding speaks for as a whole. */
  const settled = new Set<string>();
  /** Invoices that stand in the files a second time, which has a finding of its own. */
  const doubled = new Set<string>();

  // 1. The same invoice or payment twice.
  for (const side of ["purchase", "sale"] as const) {
    const first = new Map<string, BusinessDoc>();
    for (const doc of have[side]) {
      if (!doc.total || money(doc.total).lte(0)) continue;
      const lines = doc.lines
        .map((line) => `${itemKey(line.item)}:${line.quantity}:${line.price}`)
        .join();
      const keys = [
        ...(doc.number ? [`n|${numberKey(doc.number)}`] : []),
        // Another number, but the same day, sum, goods and order. A shop sells the same thing twice
        // a day, so only bills that come in are looked at like this.
        ...(side === "purchase" && lines && doc.date
          ? [`l|${doc.date}|${refsOf(doc).join()}|${lines}`]
          : []),
      ].map((key) => `${key}|${doc.partyId}|${doc.currency}|${text(money(doc.total))}`);
      const known = keys.map((key) => first.get(key)).find(Boolean);
      // A month later it is the next bill of an account, not the same one again.
      const next = known !== undefined && farApart(known, doc);
      for (const key of keys) if (next || !first.has(key)) first.set(key, doc);
      if (!known || next) continue;
      settled.add(doc.id);
      doubled.add(known.id);
      const sameNumber = numberKey(doc.number) === numberKey(known.number) && doc.number !== "";
      add({
        check: "double",
        side,
        docs: [known, doc],
        expected: money(known.total),
        found: money(known.total).plus(money(doc.total)),
        // A double bill to a customer is a mistake, but no money lost by the owner.
        amount: side === "purchase" ? money(doc.total) : money(0),
        sum: `2 × ${text(money(doc.total))} − ${text(money(doc.total))} = ${text(money(doc.total))}`,
        sure: sameNumber ? "likely" : "look",
        credits: side === "purchase" ? answersTo("credit", doc).filter(plainCredit) : [],
      });
    }
  }
  const payments = of("payment", "purchase");
  const paidOut = sharePayments(payments, (doc) => named("invoice", doc));
  const paidTwice = new Set<string>();
  for (const invoice of have.purchase) {
    if (settled.has(invoice.id) || doubled.has(invoice.id) || !invoice.total) continue;
    const shares = paidOut.get(invoice.id) ?? [];
    const paid = shares.map(({ doc }) => doc);
    const total = sum(shares.map(({ amount }) => amount));
    if (paid.length < 2 || total.minus(invoice.total).lte(smallestCoin(invoice.currency))) continue;
    // Known only before tax: what is above it may be the tax, but not one whole payment twice.
    const whole = invoice.net
      ? shares.find(
          ({ amount }, index) =>
            amount.gte(money(invoice.total)) &&
            shares.some((other, at) => at < index && other.amount.eq(amount)),
        )?.amount
      : undefined;
    if (invoice.net && !whole) continue;
    const over = whole ?? total.minus(invoice.total);
    for (const doc of paid) paidTwice.add(doc.id);
    add({
      check: "double",
      side: "purchase",
      part: "paid",
      docs: [invoice, ...paid],
      expected: money(invoice.total),
      found: total,
      amount: over,
      sum: `${shareText(shares)} − ${text(total.minus(over))} = ${text(over)}`,
      ...(whole ? { sure: "look" as const } : {}),
    });
  }

  // 16. A cancelled order that was billed all the same.
  for (const invoice of [...have.purchase, ...have.sale]) {
    if (settled.has(invoice.id)) continue;
    const orders = named("order", invoice);
    if (orders.length === 0 || !orders.every(isCancelled)) continue;
    settled.add(invoice.id);
    add({
      check: "cancelled",
      side: invoice.side,
      docs: [invoice, ...orders],
      expected: "0",
      found: money(invoice.total),
      amount: invoice.side === "purchase" ? money(invoice.total) : money(0),
      sum: `${text(money(invoice.total))} − 0 = ${text(money(invoice.total))}`,
      credits: answersTo("credit", invoice).filter(plainCredit),
    });
  }

  // 13. Billed and delivered quantities, for all invoices of one order together.
  const billedMore = new Map<DocLine, Amount>();
  for (const side of ["purchase", "sale"] as const) {
    const groups = new Map<string, { invoices: BusinessDoc[]; deliveries: Set<BusinessDoc> }>();
    for (const invoice of have[side]) {
      if (settled.has(invoice.id)) continue;
      const order = named("order", invoice)[0];
      const key = order?.id ?? invoice.id;
      const group = groups.get(key) ?? { invoices: [], deliveries: new Set() };
      group.invoices.push(invoice);
      for (const delivery of [
        ...answersTo("delivery", invoice),
        ...named("delivery", invoice).filter((doc) => !isCancelled(doc)),
        ...(order ? answersTo("delivery", order) : []),
      ]) {
        group.deliveries.add(delivery);
      }
      groups.set(key, group);
    }
    for (const { invoices, deliveries } of groups.values()) {
      if (deliveries.size === 0) continue;
      const arrived = [...deliveries]
        .filter((doc) => !RETURNED.test(`${doc.status ?? ""} ${doc.note ?? ""}`))
        .flatMap((doc) => doc.lines)
        .filter((line) => line.quantity !== null && money(line.quantity).gt(0));
      const items = new Map<string, Array<{ line: DocLine; invoice: BusinessDoc }>>();
      for (const invoice of invoices) {
        for (const line of invoice.lines) {
          if (line.quantity === null) continue;
          const key = itemKey(line.item);
          items.set(key, [...(items.get(key) ?? []), { line, invoice }]);
        }
      }
      for (const billed of items.values()) {
        const last = billed.at(-1);
        if (!last) continue;
        const same = arrived.filter((line) => itemKey(line.item) === itemKey(last.line.item));
        // Bags on one paper and kilos on the other cannot be compared.
        if (same.some((line) => billed.some((item) => !comparable(line, item.line)))) continue;
        const bill = sum(billed.map((item) => item.line.quantity));
        const got = sum(same.map((line) => line.quantity));
        const price = netPrice(last.line);
        const gap = side === "purchase" ? bill.minus(got) : got.minus(bill);
        if (gap.lte(0) || !price) continue;
        if (side === "purchase") billedMore.set(last.line, gap);
        add({
          check: "quantity",
          side,
          docs: [...new Set([...billed.map((item) => item.invoice), ...deliveries])],
          item: last.line.item,
          figure: "quantity",
          expected: got,
          found: bill,
          amount: gap.times(price),
          sum: `(${text(side === "purchase" ? bill : got)} − ${text(side === "purchase" ? got : bill)}) × ${text(price)} = ${text(gap.times(price))}`,
          // Nothing on the delivery papers: perhaps one is not in the files.
          sure: same.length > 0 ? "sure" : "look",
          places: [...billed.map((item) => item.line.place), ...same.map((line) => line.place)],
          credits:
            side === "purchase"
              ? billed.flatMap((item) => answersTo("credit", item.invoice)).filter(plainCredit)
              : [],
        });
      }
    }
  }

  // 1 again: a bill entered twice, one row under the other, reads as one bill with the same line
  // twice. An order for as much explains it; with delivery papers check 13 has spoken.
  for (const invoice of have.purchase) {
    if (settled.has(invoice.id) || invoice.lines.length < 2) continue;
    const orders = named("order", invoice);
    const papers = [invoice, ...orders];
    if (named("delivery", invoice).length > 0) continue;
    if (papers.some((doc) => answersTo("delivery", doc).length > 0)) continue;
    const known = new Set<string>();
    for (const line of invoice.lines) {
      const key = [
        itemKey(line.item),
        line.unit,
        line.quantity,
        line.price,
        line.amount,
        line.discount,
      ];
      const price = netPrice(line);
      if (!known.has(key.join("|"))) {
        known.add(key.join("|"));
        continue;
      }
      if (!price || price.lte(0) || !line.quantity || money(line.quantity).lte(0)) continue;
      const alike = (doc: BusinessDoc) =>
        doc.lines.filter((other) => itemKey(other.item) === itemKey(line.item));
      const ordered = orders.flatMap(alike);
      const billed = sum(alike(invoice).map((other) => other.quantity));
      if (ordered.some((other) => other.quantity === null || !comparable(other, line))) continue;
      if (ordered.length > 0 && sum(ordered.map((other) => other.quantity)).gte(billed)) continue;
      const once = price.times(line.quantity);
      billedMore.set(line, money(line.quantity));
      add({
        check: "double",
        side: "purchase",
        part: "line",
        docs: [invoice],
        item: line.item,
        expected: once,
        found: once.times(2),
        amount: once,
        sum: `2 × ${text(once)} − ${text(once)} = ${text(once)}`,
        sure: ordered.length > 0 ? "likely" : "look",
        places: [invoice.place, line.place],
        credits: answersTo("credit", invoice).filter(plainCredit),
      });
    }
  }

  const listed = { purchase: terms("price", "purchase"), sale: terms("price", "sale") };
  const contracts = {
    purchase: terms("contract", "purchase").filter((term) => term.rate !== null),
    sale: terms("contract", "sale").filter((term) => term.rate !== null),
  };
  const schemes = { purchase: terms("scheme", "purchase"), sale: terms("scheme", "sale") };
  const byItemContracts = {
    purchase: contracts.purchase.filter((term) => term.item),
    sale: contracts.sale.filter((term) => term.item),
  };
  const priced = {
    purchase: [...listed.purchase, ...contracts.purchase],
    sale: [...listed.sale, ...contracts.sale],
  };
  /** A price list that names no supplier may be the list of only one of them. */
  const manySuppliers = new Set(have.purchase.map((doc) => doc.partyId)).size > 1;
  const discounts = terms("discount", "sale");
  const lineFinding = new Map<DocLine, Finding>();
  const keep = (line: DocLine, finding: Finding | null) => {
    if (finding && !lineFinding.has(line)) lineFinding.set(line, finding);
  };

  // 2, 3, 12, 15: the price of each line against its order, its contract or the price list.
  for (const side of ["purchase", "sale"] as const) {
    for (const invoice of have[side]) {
      if (settled.has(invoice.id)) continue;
      const orders = named("order", invoice);
      const credits =
        side === "purchase" ? answersTo("credit", invoice).filter(plainCredit) : undefined;
      for (const line of invoice.lines) {
        // A selling price is compared before its discount, which has its own check.
        const price = side === "purchase" ? netPrice(line) : line.price ? money(line.price) : null;
        if (!price || !line.quantity) continue;
        const billed = money(line.quantity);
        const quantity = billed.minus(billedMore.get(line) ?? 0);
        if (quantity.lte(0)) continue;
        const where = { ...invoice, item: line.item, unit: line.unit, quantity: billed };
        const over = (expected: Amount) =>
          side === "purchase" ? price.minus(expected) : expected.minus(price);
        const isOff = (expected: Amount) => {
          const gap = over(expected);
          return gap.gt(0) && !small(gap, expected, quantity, invoice.currency);
        };
        const ordered = orders.flatMap((order) =>
          order.currency === invoice.currency
            ? order.lines.filter((item) => comparable(item, line)).map((item) => ({ order, item }))
            : [],
        );
        const agreed =
          ordered.find(({ item }) => item.quantity === line.quantity) ?? ordered[0] ?? null;
        const orderPrice = agreed
          ? side === "purchase"
            ? netPrice(agreed.item)
            : agreed.item.price
              ? money(agreed.item.price)
              : null
          : null;
        const contract = termFor(byItemContracts[side], where, invoice.currency);
        const list = termFor(listed[side], where, invoice.currency);
        const ended = forItem(priced[side], line.item).find(
          (term) =>
            term.until &&
            invoice.date &&
            term.until < invoice.date &&
            (!term.partyId || term.partyId === invoice.partyId) &&
            term.item &&
            sameUnit(term.unit, line.unit) &&
            term.rate !== null &&
            money(term.rate).eq(price),
        );
        const candidates: Array<{
          check: LeakCheck;
          expected: Amount;
          place: Place;
          order?: BusinessDoc;
          sure: Finding["sure"];
        }> = [];
        if (agreed && orderPrice) {
          candidates.push({
            check: side === "purchase" ? "price-above" : "price-below",
            expected: orderPrice,
            place: agreed.item.place,
            order: agreed.order,
            sure: "sure",
          });
        }
        if (contract?.rate) {
          candidates.push({
            check: "contract",
            expected: money(contract.rate),
            place: contract.place,
            sure: "sure",
          });
        }
        if (list?.rate) {
          candidates.push({
            check: ended ? "ended-terms" : side === "purchase" ? "price-above" : "price-below",
            expected: money(list.rate),
            place: ended?.place ?? list.place,
            // The owner may have agreed to the order's price on purpose.
            sure:
              agreed || (side === "purchase" && !list.partyId && manySuppliers) ? "look" : "likely",
          });
        }
        const off = candidates.filter((item) => isOff(item.expected));
        const [main] = off;
        if (main) {
          const gap = over(main.expected);
          const [high, low] = side === "purchase" ? [price, main.expected] : [main.expected, price];
          const finding = add({
            check: main.check,
            side,
            docs: main.order ? [invoice, main.order] : [invoice],
            item: line.item,
            expected: main.expected,
            found: price,
            amount: gap.times(quantity),
            sum: `${text(quantity)} × (${text(high)} − ${text(low)}) = ${text(gap.times(quantity))}`,
            sure: main.sure,
            places: [line.place, main.place],
            credits,
          });
          keep(line, finding);
          for (const item of off.slice(1)) {
            if (finding && item.check !== main.check) finding.also.push(item.check);
          }
        } else if (ended && !list && !contract && !agreed) {
          keep(
            line,
            add({
              check: "ended-terms",
              side,
              docs: [invoice],
              item: line.item,
              figure: "date",
              expected: ended.until,
              found: invoice.date,
              amount: money(0),
              sure: "look",
              places: [line.place, ended.place],
            }),
          );
        }
      }
    }
  }

  // 12. A contract for a sum: everything billed under it, against that sum.
  for (const term of contracts.purchase) {
    if (term.item || !term.partyId || !term.rate) continue;
    const under = have.purchase.filter(
      (doc) =>
        !settled.has(doc.id) &&
        doc.partyId === term.partyId &&
        doc.currency === term.currency &&
        inside(doc.date, term.from, term.until),
    );
    const billed = sum(under.map((doc) => doc.total));
    if (billed.minus(term.rate).lte(smallestCoin(term.currency))) continue;
    add({
      check: "contract",
      side: "purchase",
      part: `sum:${term.from ?? ""}`,
      docs: under,
      expected: money(term.rate),
      found: billed,
      currency: term.currency,
      amount: billed.minus(term.rate),
      sum: `${text(billed)} − ${text(money(term.rate))} = ${text(billed.minus(term.rate))}`,
      sure: "look",
      places: [term.place, ...under.map((doc) => doc.place)],
    });
  }

  // 4, 15, 20: discounts given, against what was allowed; and a scheme the supplier left out.
  const knowsApproval = docs.some((doc) => doc.side === "sale" && doc.approved !== null);
  for (const invoice of have.sale) {
    if (settled.has(invoice.id)) continue;
    const approved = invoice.approved?.trim() ?? "";
    const limit = /^\d+([.,]\d+)?\s*%?$/.test(approved)
      ? money(approved.replace("%", "").replace(",", ".").trim())
      : null;
    if (approved && !NOT_APPROVED.test(approved) && !limit) continue;
    for (const line of invoice.lines) {
      if (!line.discount || money(line.discount).lte(0) || !line.price || !line.quantity) continue;
      const given = money(line.discount);
      const where = { ...invoice, item: line.item, quantity: money(line.quantity) };
      const allowed = termFor(discounts, where, null);
      const scheme = termFor(schemes.sale, where, null);
      const most = [limit, allowed?.rate, scheme?.rate]
        .map((rate) => money(rate ?? 0))
        .reduce((left, right) => (left.gt(right) ? left : right));
      if (given.lte(most)) continue;
      const about = (term: Agreement) =>
        term.rate !== null &&
        given.lte(term.rate) &&
        (!term.partyId || term.partyId === invoice.partyId) &&
        (!term.item || itemKey(term.item) === itemKey(line.item));
      // The scheme exists, but not for this quantity or this day.
      const misused = schemes.sale.find(about);
      const old = discounts.find(
        (term) => about(term) && term.until && invoice.date && term.until < invoice.date,
      );
      if (!misused && !old && discounts.length === 0 && !knowsApproval) continue;
      const gross = money(line.quantity).times(line.price);
      const amount = gross.times(given.minus(most)).dividedBy(100);
      const check = misused ? "scheme" : old ? "ended-terms" : "discount";
      const paper = misused ?? old ?? allowed;
      keep(
        line,
        add({
          check,
          part: "discount",
          side: "sale",
          docs: [invoice],
          item: line.item,
          figure: "percent",
          expected: most,
          found: given,
          amount,
          sum: `${text(gross)} × (${text(given)} − ${text(most)}) ÷ 100 = ${text(amount)}`,
          places: paper ? [line.place, paper.place] : [line.place],
        }),
      );
    }
  }
  for (const invoice of have.purchase) {
    if (settled.has(invoice.id)) continue;
    for (const line of invoice.lines) {
      if (!line.price || !line.quantity || lineFinding.has(line)) continue;
      const quantity = money(line.quantity);
      const scheme = termFor(schemes.purchase, { ...invoice, item: line.item, quantity }, null);
      const given = money(line.discount ?? 0);
      if (!scheme?.rate || given.gte(scheme.rate)) continue;
      const gross = quantity.times(line.price);
      const amount = gross.times(money(scheme.rate).minus(given)).dividedBy(100);
      keep(
        line,
        add({
          check: "scheme",
          side: "purchase",
          docs: [invoice],
          item: line.item,
          figure: "percent",
          expected: money(scheme.rate),
          found: given,
          amount,
          sum: `${text(gross)} × (${text(money(scheme.rate))} − ${text(given)}) ÷ 100 = ${text(amount)}`,
          places: [line.place, scheme.place],
          credits: answersTo("credit", invoice).filter(plainCredit),
        }),
      );
    }
  }

  // 14. Sold below cost. When the price already has a finding, that one carries the money.
  const stockCost = new Map<string, StockRow>();
  for (const row of stock) {
    if (row.cost === null) continue;
    const known = stockCost.get(itemKey(row.item));
    if (!known || (row.date ?? "") >= (known.date ?? "")) stockCost.set(itemKey(row.item), row);
  }
  const costOf = (
    line: DocLine,
    currency: string | null,
  ): { cost: Amount; place: Place } | null => {
    if (line.cost !== null) return { cost: money(line.cost), place: line.place };
    const row = stockCost.get(itemKey(line.item));
    const sameUnit = !row?.unit || !line.unit || itemKey(row.unit) === itemKey(line.unit);
    // A cost in another money, or in one nobody named, says nothing about this price (F14).
    return row?.cost && sameUnit && row.currency === currency
      ? { cost: money(row.cost), place: row.place }
      : null;
  };
  for (const invoice of have.sale) {
    if (settled.has(invoice.id)) continue;
    for (const line of invoice.lines) {
      const [cost, price] = [costOf(line, invoice.currency), netPrice(line)];
      if (!cost || !price || !line.quantity || price.gte(cost.cost)) continue;
      const known = lineFinding.get(line);
      if (known) {
        known.also.push("below-cost");
        continue;
      }
      const amount = cost.cost.minus(price).times(line.quantity);
      if (amount.lte(smallestCoin(invoice.currency).times(settings.coins))) continue;
      keep(
        line,
        add({
          check: "below-cost",
          side: "sale",
          docs: [invoice],
          item: line.item,
          expected: cost.cost,
          found: price,
          amount,
          sum: `${text(money(line.quantity))} × (${text(cost.cost)} − ${text(price)}) = ${text(amount)}`,
          sure: line.cost !== null ? "sure" : "likely",
          places: [line.place, cost.place],
        }),
      );
    }
  }

  // 5. Freight above the agreement.
  const freight = terms("freight", "purchase");
  for (const invoice of have.purchase) {
    if (settled.has(invoice.id) || !invoice.freight) continue;
    const where = { ...invoice, item: "", quantity: money(invoice.total) };
    const term = termFor(
      freight.filter((item) => !item.item),
      where,
      invoice.currency,
    );
    if (!term?.rate) continue;
    const gap = money(invoice.freight).minus(term.rate);
    if (gap.lte(smallestCoin(invoice.currency).times(settings.coins))) continue;
    add({
      check: "freight",
      side: "purchase",
      docs: [invoice],
      expected: money(term.rate),
      found: money(invoice.freight),
      amount: gap,
      sum: `${text(money(invoice.freight))} − ${text(money(term.rate))} = ${text(gap)}`,
      places: [invoice.place, term.place],
      credits: answersTo("credit", invoice).filter(plainCredit),
    });
  }

  // 6. Goods sent back to a supplier without a credit note.
  for (const back of of("delivery", "purchase")) {
    const said = RETURNED.test(`${back.status ?? ""} ${back.note ?? ""}`);
    const direct = named("invoice", back);
    const viaOrder = named("order", back).flatMap((order) => answersTo("invoice", order));
    const invoices = direct.length > 0 ? direct : viaOrder;
    for (const line of back.lines) {
      if (!line.quantity || (!said && money(line.quantity).gte(0))) continue;
      const billed = invoices
        .flatMap((invoice) => invoice.lines.map((item) => ({ invoice, item })))
        .find(({ item }) => comparable(item, line));
      const price = billed ? netPrice(billed.item) : netPrice(line);
      if (!price) continue;
      const quantity = money(line.quantity).abs();
      add({
        check: "credit-missing",
        side: "purchase",
        docs: billed ? [back, billed.invoice] : [back],
        item: line.item,
        expected: quantity.times(price),
        found: "0",
        currency: billed?.invoice.currency ?? back.currency,
        amount: quantity.times(price),
        sum: `${text(quantity)} × ${text(price)} = ${text(quantity.times(price))}`,
        sure: billed ? "sure" : "look",
        places: billed ? [line.place, billed.item.place] : [line.place],
        credits: [
          ...answersTo("credit", back),
          ...(billed ? answersTo("credit", billed.invoice) : []),
        ].filter(plainCredit),
      });
    }
  }

  // 7, 8, 9: rebates, bonuses and incentives, worked out again from the invoices.
  const yearly = [
    ...terms("rebate", "purchase").map((term) => ({ term, check: "rebate" as const })),
    ...terms("bonus", "purchase").map((term) => ({ term, check: "bonus" as const })),
    ...terms("incentive", "sale").map((term) => ({ term, check: "incentive" as const })),
  ];
  /** Steps of one agreement: only the highest one reached counts. */
  const steps = new Map<string, { above: Amount; id: string }>();
  const stepsOf = ({ term, check }: (typeof yearly)[number]) =>
    [
      ...[check, term.partyId, itemKey(term.item ?? ""), term.from],
      ...[term.until, term.currency],
    ].join("|");
  const worked = yearly.flatMap((entry) => {
    const { term } = entry;
    // Before its end nothing is owed yet.
    if (!term.partyId || !term.rate || (term.until && term.until >= today)) return [];
    const under = have[term.side].filter(
      (doc) =>
        !settled.has(doc.id) &&
        doc.partyId === term.partyId &&
        doc.currency === term.currency &&
        doc.date !== null &&
        inside(doc.date, term.from, term.until),
    );
    const lines = under
      .flatMap((doc) => doc.lines)
      .filter((line) => !term.item || itemKey(line.item) === itemKey(term.item));
    const value = term.item
      ? sum(lines.map((line) => lineAmount(line)))
      : sum(under.map((doc) => doc.total));
    const reached = term.item ? sum(lines.map((line) => line.quantity)) : value;
    const step = money(term.threshold);
    const best = steps.get(stepsOf(entry));
    // With no step reached the lowest one stands for the agreement: nothing is due.
    const above = reached.gte(step) ? step : step.negated();
    if (!best || above.gt(best.above)) steps.set(stepsOf(entry), { above, id: term.id });
    return [{ ...entry, under, value, reached }];
  });
  /**
   * The one period a note is for: the newest that ended in the half year before it (a note comes
   * after the count), else the period it falls in, else the newest that ended.
   */
  const periodOf = (term: Agreement) => `${term.from ?? ""}..${term.until ?? ""}`;
  const noteFor = (note: BusinessDoc, check: string): string | null => {
    const mine = yearly
      .filter(
        (entry) =>
          entry.check === check &&
          entry.term.partyId === note.partyId &&
          (!note.date || !entry.term.from || entry.term.from <= note.date),
      )
      .map(({ term }) => term)
      .sort((left, right) => (right.until ?? "9999").localeCompare(left.until ?? "9999"));
    const { date } = note;
    const over = mine.filter((term) => term.until && (!date || term.until <= date));
    const fresh = over.find((term) => !date || addDays(term.until ?? date, 183) >= date);
    const now = mine.find((term) => !term.until || (date !== null && term.until > date));
    const term = fresh ?? now ?? over[0];
    return term ? periodOf(term) : null;
  };
  for (const { term, check, under, value, reached } of worked) {
    if (steps.get(stepsOf({ term, check } as (typeof yearly)[number]))?.id !== term.id) continue;
    if (term.threshold && reached.lt(term.threshold) && check !== "incentive") continue;
    const rate = money(term.rate);
    const due =
      term.threshold && reached.lt(term.threshold)
        ? money(0)
        : check === "bonus"
          ? rate
          : value.times(rate).dividedBy(100);
    const words = check === "incentive" ? INCENTIVE : REBATE;
    const notes = of("credit", term.side).filter(
      (doc) =>
        doc.partyId === term.partyId &&
        doc.currency === term.currency &&
        words.test(`${doc.note ?? ""} ${doc.status ?? ""}`) &&
        noteFor(doc, check) === periodOf(term),
    );
    const given = sum(notes.map((doc) => doc.total));
    const how =
      check === "bonus" ? text(due) : `${text(value)} × ${text(rate)} ÷ 100 = ${text(due)}`;
    const shared = {
      check,
      side: term.side,
      docs: notes,
      partyId: term.partyId,
      item: term.item,
      part: `${term.from ?? ""}..${term.until ?? ""}|${term.threshold ?? ""}`,
      expected: due,
      currency: term.currency,
      date: term.until ?? today,
      places: [term.place, ...under.slice(0, 20).map((doc) => doc.place)],
    };
    if (check === "incentive") {
      const gap = given.minus(due);
      if (notes.length === 0 || gap.abs().lte(smallestCoin(term.currency))) continue;
      add({
        ...shared,
        found: given,
        // Too little is a mistake the dealer will find; it is no loss.
        amount: gap.gt(0) ? gap : money(0),
        sum: `${how}; ${text(given)} − ${text(due)} = ${text(gap)}`,
      });
    } else if (due.gt(0)) {
      const id = findings.length;
      add({ ...shared, docs: [], found: given, amount: due, sum: how, credits: notes });
      // Fully credited from the start: there was never anything to claim.
      if (findings[id]?.open === "0") findings.length = id;
    }
  }

  // 10, 11: what customers still owe.
  const received = of("payment", "sale");
  const paidIn = sharePayments(received, (doc) => named("invoice", doc));
  const loose = new Set(
    received.filter((doc) => named("invoice", doc).length === 0).map((doc) => doc.partyId),
  );
  for (const invoice of have.sale) {
    if (settled.has(invoice.id) || !invoice.total) continue;
    const shares = paidIn.get(invoice.id) ?? [];
    const paidBy = shares.map(({ doc }) => doc);
    const inPayments = sum(shares.map(({ amount }) => amount));
    const onInvoice = paidOnPaper(invoice);
    // Two views of the same money, not two payments.
    const paid = inPayments.gt(onInvoice) ? inPayments : onInvoice;
    const credits = answersTo("credit", invoice).filter(
      (doc) => plainCredit(doc) && doc.currency === invoice.currency,
    );
    const credited = sum(credits.map((doc) => doc.total));
    const total = money(invoice.total);
    const owed = total.minus(paid);
    if (owed.minus(credited).lte(smallestCoin(invoice.currency).times(settings.coins))) continue;
    const due = invoice.due ?? (invoice.date ? addDays(invoice.date, 30) : null);
    // Nearly all of it came: the customer kept something back.
    const cut = paid.gte(total.times("0.8")) && paid.gt(0) && credits.length === 0;
    // Before that day a part payment is only a part payment.
    if (due ? due >= today : !cut) continue;
    add({
      check: cut ? "deduction" : "unpaid",
      side: "sale",
      docs: [invoice, ...(cut ? paidBy : [])],
      expected: total,
      found: paid,
      amount: owed,
      sum: `${text(total)} − ${text(paid)} = ${text(owed)}`,
      // A payment without an invoice number may belong here: the owner knows.
      sure:
        loose.has(invoice.partyId) || invoice.net || (!invoice.due && !cut)
          ? "look"
          : cut
            ? "likely"
            : "sure",
      places: [invoice.place, ...paidBy.map((doc) => doc.place)],
      credits,
      date: due,
    });
  }

  // 17. Money paid out with no invoice behind it.
  const firstBill = have.purchase.map((doc) => doc.date ?? "").sort()[0];
  if (have.purchase.length > 0) {
    for (const payment of payments) {
      if (paidTwice.has(payment.id) || named("invoice", payment).length > 0) continue;
      if (money(payment.total).lte(0)) continue;
      // Older than the oldest bill in the files: its bill is simply not here.
      if (payment.date && firstBill && payment.date < firstBill) continue;
      const fits = have.purchase.some(
        (doc) =>
          doc.partyId === payment.partyId &&
          doc.currency === payment.currency &&
          doc.total !== null &&
          money(doc.total).eq(payment.total ?? 0),
      );
      if (fits) continue;
      add({
        check: "no-invoice",
        side: "purchase",
        docs: [payment],
        expected: "0",
        found: money(payment.total),
        amount: money(payment.total),
        sum: `${text(money(payment.total))} − 0 = ${text(money(payment.total))}`,
        sure: "look",
        date: payment.date,
      });
    }
  }

  // 18. The margin of an item fell, and no other finding says why.
  const recent = addDays(today, -90);
  const earlier = addDays(today, -180);
  const items = new Map<string, Record<"now" | "before", Array<[DocLine, BusinessDoc, Amount]>>>();
  for (const invoice of have.sale) {
    if (settled.has(invoice.id) || !invoice.date || invoice.date < earlier) continue;
    if (invoice.date > today) continue;
    for (const line of invoice.lines) {
      if (lineFinding.has(line)) continue;
      const cost = line.cost !== null ? money(line.cost) : null;
      if (!cost || !line.quantity || !netPrice(line)?.gt(0)) continue;
      const key = `${itemKey(line.item)}|${invoice.currency}`;
      const group = items.get(key) ?? { now: [], before: [] };
      group[invoice.date >= recent ? "now" : "before"].push([line, invoice, cost]);
      items.set(key, group);
    }
  }
  for (const { now, before: past } of items.values()) {
    if (now.length < 5 || past.length < 5) continue;
    const margin = (rows: typeof now) => {
      const sales = sum(rows.map(([line]) => netPrice(line)?.times(line.quantity ?? 0)));
      const costs = sum(rows.map(([line, , cost]) => cost.times(line.quantity ?? 0)));
      return { sales, percent: sales.minus(costs).dividedBy(sales).times(100) };
    };
    const [before, after] = [margin(past), margin(now)];
    const drop = before.percent.minus(after.percent);
    const [line, invoice] = now[0] ?? [];
    if (drop.lt(5) || !line || !invoice) continue;
    const [from, to] = [before.percent, after.percent].map((value) => value.toDecimalPlaces(2));
    const amount = after.sales.times(from?.minus(to ?? 0) ?? 0).dividedBy(100);
    add({
      check: "margin",
      side: "sale",
      docs: [],
      partyId: null,
      item: line.item,
      figure: "percent",
      expected: from,
      found: to,
      currency: invoice.currency,
      amount,
      sum: `${text(after.sales)} × (${text(from ?? money(0))} − ${text(to ?? money(0))}) ÷ 100 = ${text(coins(amount, invoice.currency))}`,
      sure: "look",
      places: now.slice(0, 20).map(([item]) => item.place),
      date: `${today.slice(0, 7)}-01`,
    });
  }

  // 19. A regular bill that was not raised, for every whole month until now.
  const thisMonth = today.slice(0, 7);
  const nextMonth = (month: string) => {
    const [year = 0, number = 0] = month.split("-").map(Number);
    return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
  };
  const lastBill = have.sale
    .map((doc) => doc.date?.slice(0, 7) ?? "")
    .sort()
    .at(-1);
  for (const term of terms("recurring", "sale")) {
    if (!term.partyId || !term.rate || !term.from || !lastBill) continue;
    const months = new Set(
      have.sale
        .filter(
          (doc) =>
            doc.partyId === term.partyId &&
            doc.date &&
            (!term.item ||
              doc.lines.some((line) => itemKey(line.item) === itemKey(term.item ?? ""))),
        )
        .map((doc) => doc.date?.slice(0, 7)),
    );
    // Months the files do not reach say nothing.
    const end = [thisMonth, nextMonth(lastBill)].sort()[0] ?? thisMonth;
    for (let month = term.from.slice(0, 7); month < end; month = nextMonth(month)) {
      if (months.has(month) || (term.until && `${month}-01` > term.until)) continue;
      add({
        check: "not-billed",
        side: "sale",
        docs: [],
        partyId: term.partyId,
        item: term.item,
        part: month,
        expected: money(term.rate),
        found: "0",
        currency: term.currency,
        amount: money(term.rate),
        sum: `${text(money(term.rate))} − 0 = ${text(money(term.rate))}`,
        sure: "likely",
        places: [term.place],
        date: `${month}-01`,
      });
    }
  }

  // What each check would need. Only for a side the business has at all.
  type Need = MissingInput["needs"][number];
  const missing: MissingInput[] = [];
  const has = (kind: Need["kind"], side: Side) =>
    kind === "stock"
      ? stock.length > 0
      : kind === "price-list"
        ? listed[side].length > 0
        : docs.some((doc) => doc.kind === kind && doc.side === side);
  const lack = (check: LeakCheck, side: Side, ready: boolean, kinds: Need["kind"][]) => {
    if (!ready && have[side].length > 0) {
      missing.push({ check, needs: kinds.map((kind) => ({ kind, side })) });
    }
  };
  const agreed = (type: Agreement["type"], side: Side) => terms(type, side).length > 0;
  const withLines = (side: Side) => have[side].some((doc) => doc.lines.length > 0);
  const costs = have.sale.some((doc) =>
    doc.lines.some((line) => costOf(line, doc.currency) !== null),
  );
  lack(
    "price-above",
    "purchase",
    withLines("purchase") && (has("order", "purchase") || has("price-list", "purchase")),
    ["order", "price-list"],
  );
  lack(
    "price-below",
    "sale",
    withLines("sale") && (has("order", "sale") || has("price-list", "sale")),
    ["price-list"],
  );
  lack("discount", "sale", knowsApproval || agreed("discount", "sale"), ["agreement"]);
  lack("freight", "purchase", agreed("freight", "purchase"), ["agreement"]);
  lack("credit-missing", "purchase", has("delivery", "purchase"), ["delivery"]);
  lack("rebate", "purchase", agreed("rebate", "purchase"), ["agreement"]);
  lack("bonus", "purchase", agreed("bonus", "purchase"), ["agreement"]);
  lack("incentive", "sale", agreed("incentive", "sale"), ["agreement"]);
  lack("contract", "purchase", agreed("contract", "purchase"), ["agreement"]);
  lack("quantity", "purchase", has("delivery", "purchase"), ["delivery"]);
  lack("below-cost", "sale", costs, ["stock"]);
  lack(
    "ended-terms",
    "sale",
    agreements.some((term) => term.until),
    ["agreement"],
  );
  lack("cancelled", "purchase", has("order", "purchase"), ["order"]);
  lack("no-invoice", "purchase", payments.length > 0, ["payment"]);
  lack("margin", "sale", costs, ["stock"]);
  lack("not-billed", "sale", agreed("recurring", "sale"), ["agreement"]);
  lack("scheme", "sale", agreed("scheme", "sale"), ["agreement"]);
  missing.sort((left, right) => LEAK_CHECKS.indexOf(left.check) - LEAK_CHECKS.indexOf(right.check));
  return { findings, missing };
}
