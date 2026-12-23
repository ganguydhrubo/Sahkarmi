import type { BusinessDoc, DocLine, Place } from "../../shared/business";
import type { BusinessCard } from "../../shared/cards";
import type { BusinessTarget } from "../../shared/ipc";
import { type CardInput, type CardParts, makeCard, strictness } from "./chances";
import { CANCELLED } from "./importer";
import { type Amount, coins, money, sum, text } from "./money";
import { itemKey, numberKey } from "./parties";
import { paidOnPaper, sharePayments } from "./payments";
import {
  addDays,
  daysBetween,
  isOdd,
  median,
  middleAmount,
  pace,
  sellingDays,
  weekdaysOf,
} from "./rhythm";

export type WarningTarget = Pick<
  BusinessTarget,
  "id" | "title" | "unit" | "targetValue" | "currentValue" | "period" | "dueDate" | "updatedAt"
>;

/** The first and the last day of the period a target is counted in now. */
export function periodOf(target: WarningTarget, today: string): { from: string; to: string } {
  const [year = 0, month = 1] = today.split("-").map(Number);
  const day = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  let from: string;
  let to: string;
  if (target.period === "weekly") {
    from = addDays(today, -((new Date(today).getUTCDay() + 6) % 7));
    to = addDays(from, 6);
  } else if (target.period === "monthly") {
    [from, to] = [day(year, month - 1, 1), day(year, month, 0)];
  } else if (target.period === "quarterly") {
    const first = Math.floor((month - 1) / 3) * 3;
    [from, to] = [day(year, first, 1), day(year, first + 3, 0)];
  } else [from, to] = [`${year}-01-01`, `${year}-12-31`];
  // The owner's own last day, when it lies in this period.
  const due = target.dueDate?.slice(0, 10);
  return { from, to: due && due >= today && due < to ? due : to };
}

/** F12: plain sums over the records, never a guess by an AI. Nothing after `today` is read. */
export function findWarnings(input: CardInput & { targets: WarningTarget[] }): BusinessCard[] {
  const { today } = input;
  const strict = strictness(input.sensitivity);
  const card = makeCard(input.partyName);
  const docs = input.docs.filter(
    (doc) => !doc.sample && !CANCELLED.test(doc.status ?? "") && (!doc.date || doc.date <= today),
  );
  const cards: BusinessCard[] = [];
  const add = (parts: Omit<CardParts, "group">) => cards.push(card({ ...parts, group: "warning" }));
  const of = (kind: BusinessDoc["kind"], side: BusinessDoc["side"]) =>
    docs.filter((doc) => doc.kind === kind && doc.side === side);
  const sales = of("invoice", "sale");
  const bills = of("invoice", "purchase");
  const month = today.slice(0, 7);
  const byRef = new Map<string, BusinessDoc[]>();
  for (const doc of docs) {
    for (const ref of (doc.ref ?? "").split(/[,;]/).map(numberKey).filter(Boolean)) {
      const key = `${doc.kind}|${doc.side}|${ref}`;
      byRef.set(key, [...(byRef.get(key) ?? []), doc]);
    }
  }
  const answers = (kind: BusinessDoc["kind"], doc: BusinessDoc) =>
    doc.number ? (byRef.get(`${kind}|${doc.side}|${numberKey(doc.number)}`) ?? []) : [];
  const invoicesByNumber = new Map<string, BusinessDoc[]>();
  for (const doc of [...sales, ...bills]) {
    const key = `${doc.side}|${numberKey(doc.number)}`;
    if (doc.number) invoicesByNumber.set(key, [...(invoicesByNumber.get(key) ?? []), doc]);
  }
  const shares = sharePayments(
    docs.filter((doc) => doc.kind === "payment"),
    (payment) =>
      (payment.ref ?? "")
        .split(/[,;]/)
        .map(numberKey)
        .filter(Boolean)
        .flatMap((ref) => invoicesByNumber.get(`${payment.side}|${ref}`) ?? [])
        .filter((doc) => !doc.partyId || !payment.partyId || doc.partyId === payment.partyId),
  );
  const openOf = (doc: BusinessDoc): Amount => {
    const paid = sum((shares.get(doc.id) ?? []).map(({ amount }) => amount));
    const onPaper = paidOnPaper(doc);
    const credits = answers("credit", doc).filter((item) => item.currency === doc.currency);
    return money(doc.total)
      .minus(paid.gt(onPaper) ? paid : onPaper)
      .minus(sum(credits.map((item) => item.total)));
  };

  // A target that will be missed at this pace.
  const weekdays = weekdaysOf(sales.flatMap((doc) => doc.date ?? []));
  for (const target of input.targets) {
    if (target.currentValue === null || target.targetValue <= 0) continue;
    const { from, to } = periodOf(target, today);
    // Progress written down in an earlier period says nothing about this one.
    const reported = target.updatedAt.slice(0, 10);
    if (reported < from) continue;
    const upTo = reported < today ? reported : today;
    const gone = sellingDays(from, upTo, weekdays);
    const all = sellingDays(from, to, weekdays);
    if (gone < Math.max(3, all * 0.2) || gone >= all) continue;
    const [goal, done] = [money(target.targetValue), money(target.currentValue)];
    const now = pace(goal, done, gone, all);
    if (now.short.lte(goal.times(0.03 * strict)) || !now.needed) continue;
    const short = (value: Amount) => value.toDecimalPlaces(1);
    add({
      kind: "target",
      item: target.title,
      since: `${target.id}:${from}`,
      facts: [
        ["done", done, "quantity"],
        ["goal", goal, "quantity"],
        ["per-day", short(now.perDay), "quantity"],
        ["at-end", now.end.toDecimalPlaces(0), "quantity"],
        ["short", now.short.toDecimalPlaces(0), "quantity"],
        ["needed", short(now.needed), "quantity"],
      ],
      sum: `${text(done)} ÷ ${gone} × ${all} = ${text(now.end.toDecimalPlaces(0))}`,
      sure: gone >= all / 2 ? "likely" : "look",
      until: to,
      places: [],
    });
  }

  // Each payer's own habit against the bills that are not due yet.
  const late = new Map<string, number[]>();
  const coming = new Map<string, BusinessDoc[]>();
  for (const doc of sales) {
    if (!doc.partyId || !doc.due) continue;
    const last = answers("payment", doc)
      .flatMap((item) => item.date ?? [])
      .sort()
      .at(-1);
    if (last && openOf(doc).lte(0)) {
      late.set(doc.partyId, [...(late.get(doc.partyId) ?? []), daysBetween(doc.due, last)]);
    } else if (doc.due >= today && doc.due <= addDays(today, 30) && openOf(doc).gt(0)) {
      coming.set(doc.partyId, [...(coming.get(doc.partyId) ?? []), doc]);
    }
  }
  for (const [partyId, list] of coming) {
    const habit = late.get(partyId) ?? [];
    const usual = Math.round(median(habit));
    if (habit.length < 3 || usual < 7 * strict) continue;
    const currency = list[0]?.currency ?? null;
    const same = list.filter((doc) => doc.currency === currency);
    const due = same.map((doc) => doc.due ?? today).sort()[0] ?? today;
    add({
      kind: "pays-late",
      partyId,
      docs: same,
      since: due,
      facts: [
        ["late", String(usual), "quantity"],
        ["due", due, "date"],
        ["expected-on", addDays(due, usual), "date"],
      ],
      value: sum(same.map(openOf)),
      sure: habit.length >= 6 ? "likely" : "look",
      until: due,
    });
  }

  // Items: how fast they sell, against what is there.
  interface Sold {
    name: string;
    rows: Array<{ day: string; quantity: Amount; place: Place }>;
  }
  const sold = new Map<string, Sold>();
  for (const doc of sales) {
    for (const line of doc.lines) {
      if (!line.quantity || !doc.date) continue;
      const key = itemKey(line.item);
      const known = sold.get(key) ?? { name: line.item, rows: [] };
      known.rows.push({ day: doc.date, quantity: money(line.quantity), place: line.place });
      sold.set(key, known);
    }
  }
  const between = (item: Sold, from: string, to: string) =>
    sum(item.rows.filter((row) => row.day > from && row.day <= to).map((row) => row.quantity));
  const lead = new Map<string, number[]>();
  for (const order of of("order", "purchase")) {
    const came = answers("delivery", order)[0]?.date;
    if (!came || !order.date) continue;
    for (const line of order.lines) {
      const key = itemKey(line.item);
      lead.set(key, [...(lead.get(key) ?? []), daysBetween(order.date, came)]);
    }
  }
  const newest = new Map<string, (typeof input.stock)[number]>();
  for (const row of input.stock) {
    if (row.sample || row.quantity === null || (row.date && row.date > today)) continue;
    const known = newest.get(itemKey(row.item));
    if (!known || (row.date ?? "") >= (known.date ?? "")) newest.set(itemKey(row.item), row);
  }
  for (const [key, row] of newest) {
    const item = sold.get(key);
    const recent = item?.rows.filter((entry) => entry.day > addDays(today, -90)) ?? [];
    // What was sold after the stock was counted is gone already.
    const have = money(row.quantity).minus(item && row.date ? between(item, row.date, today) : 0);
    if (!item || recent.length < 5) continue;
    const perDay = sum(recent.map((entry) => entry.quantity)).dividedBy(90);
    const days = have.lte(0) ? 0 : have.dividedBy(perDay).floor().toNumber();
    const wait = Math.round(median(lead.get(key) ?? [14]));
    const shared = {
      item: row.item,
      since: month,
      places: [row.place],
      currency: null,
      sum: `${text(have)} ÷ ${text(perDay.toDecimalPlaces(2))} = ${days}`,
    };
    if (days <= wait * (1 / strict) + 3) {
      add({
        ...shared,
        kind: "stock-out",
        facts: [
          ["have", have.lt(0) ? money(0) : have, "quantity"],
          ["per-day", perDay.toDecimalPlaces(2), "quantity"],
          ["lasts", String(days), "quantity"],
          ["wait", String(wait), "quantity"],
        ],
        until: addDays(today, Math.max(0, days - wait)),
      });
    } else if (days > 180 * strict) {
      add({
        ...shared,
        kind: "stock-pile",
        facts: [
          ["have", have, "quantity"],
          ["lasts", String(days), "quantity"],
        ],
        value: row.cost ? have.minus(perDay.times(90)).times(row.cost) : null,
        sure: "look",
      });
    }
  }
  for (const item of sold.values()) {
    const first = item.rows.map((row) => row.day).sort()[0] ?? today;
    if (daysBetween(first, today) < 120 || item.rows.length < 12) continue;
    const now = between(item, addDays(today, -30), today);
    const before = between(item, addDays(today, -120), addDays(today, -30)).dividedBy(3);
    if (before.lte(0)) continue;
    const change = now.minus(before).dividedBy(before).times(100);
    if (change.abs().lt(40 * strict)) continue;
    // The same thing happened a year ago: that is the season.
    const lastYear = between(item, addDays(today, -395), addDays(today, -365));
    const yearBefore = between(item, addDays(today, -485), addDays(today, -395)).dividedBy(3);
    if (yearBefore.gt(0) && first <= addDays(today, -485)) {
      const then = lastYear.minus(yearBefore).dividedBy(yearBefore).times(100);
      if (then.minus(change).abs().lt(30)) continue;
    }
    add({
      kind: "demand",
      item: item.name,
      since: month,
      facts: [
        ["before", before.toDecimalPlaces(1), "quantity"],
        ["now", now, "quantity"],
        ["change", change.toDecimalPlaces(0), "percent"],
      ],
      sum: `(${text(now)} − ${text(before.toDecimalPlaces(1))}) ÷ ${text(before.toDecimalPlaces(1))} × 100 = ${text(change.toDecimalPlaces(0))}`,
      places: item.rows.slice(-5).map((row) => row.place),
      sure: "look",
    });
  }

  // The margin was worked out by the money checks; here it is only said in time.
  for (const finding of input.findings) {
    if (finding.check !== "margin" || finding.sample || finding.state === "not-a-fault") continue;
    add({
      kind: "margin",
      item: finding.item,
      since: finding.date,
      facts: [
        ["before", finding.expected ?? "0", "percent"],
        ["now", finding.found ?? "0", "percent"],
      ],
      currency: finding.currency,
      value: money(finding.open),
      sum: finding.sum[0]?.text ?? null,
      sure: "look",
      places: finding.places,
    });
  }

  // Discounts and sums that do not look like the others.
  const recentDay = addDays(today, -30);
  const given: Array<{ doc: BusinessDoc; line: DocLine }> = sales.flatMap((doc) =>
    doc.lines.filter((line) => line.price !== null).map((line) => ({ doc, line })),
  );
  const older = given
    .filter(({ doc }) => (doc.date ?? "") <= recentDay)
    .map(({ line }) => money(line.discount));
  for (const { doc, line } of given) {
    const discount = money(line.discount);
    if ((doc.date ?? "") <= recentDay || discount.lte(0) || older.length < 8) continue;
    const most = older.reduce((left, right) => (left.gt(right) ? left : right), money(0));
    if (!isOdd(discount, older, 1.5 * strict) || discount.lt(most.plus(2))) continue;
    const gross = money(line.price).times(line.quantity ?? 0);
    add({
      kind: "discount",
      partyId: doc.partyId,
      item: line.item,
      docs: [doc],
      since: numberKey(doc.number) || doc.date,
      facts: [
        ["usual", middleAmount(older), "percent"],
        ["now", discount, "percent"],
      ],
      value: gross.times(discount.minus(middleAmount(older))).dividedBy(100),
      places: [line.place],
    });
  }
  const totals = new Map<string, BusinessDoc[]>();
  for (const doc of [...sales, ...bills]) {
    if (!doc.partyId || !doc.total || !doc.date) continue;
    const key = `${doc.side}|${doc.partyId}|${doc.currency}`;
    totals.set(key, [...(totals.get(key) ?? []), doc]);
  }
  for (const list of totals.values()) {
    const before = list
      .filter((doc) => (doc.date ?? "") <= recentDay)
      .map((doc) => money(doc.total));
    for (const doc of list) {
      if ((doc.date ?? "") <= recentDay || !isOdd(money(doc.total), before, 3 * strict)) continue;
      add({
        kind: "odd",
        partyId: doc.partyId,
        docs: [doc],
        since: `${doc.side}:${numberKey(doc.number) || doc.date}`,
        facts: [
          ["usual", coins(middleAmount(before), doc.currency), "money"],
          ["now", money(doc.total), "money"],
        ],
        sure: "look",
      });
    }
  }

  // Suppliers: late, or dearer than before.
  const tracked = docs.some((doc) => doc.kind === "delivery" && doc.side === "purchase");
  for (const order of of("order", "purchase")) {
    if (!order.due || order.due >= today || !tracked || !order.number) continue;
    const days = daysBetween(order.due, today);
    if (days > 120 || answers("delivery", order).length || answers("invoice", order).length)
      continue;
    add({
      kind: "supplier-late",
      partyId: order.partyId,
      docs: [order],
      since: numberKey(order.number),
      facts: [
        ["due", order.due, "date"],
        ["days", String(days), "quantity"],
      ],
      value: order.total ? money(order.total) : null,
      sure: "sure",
    });
  }
  const bought = new Map<string, Array<{ doc: BusinessDoc; line: DocLine }>>();
  for (const doc of bills) {
    for (const line of doc.lines) {
      if (!line.price || !doc.date) continue;
      const key = `${itemKey(line.item)}|${itemKey(line.unit ?? "")}|${doc.currency}`;
      bought.set(key, [...(bought.get(key) ?? []), { doc, line }]);
    }
  }
  for (const list of bought.values()) {
    list.sort((left, right) => (left.doc.date ?? "").localeCompare(right.doc.date ?? ""));
    const last = list.at(-1);
    if (list.length < 4 || !last || (last.doc.date ?? "") <= recentDay) continue;
    const before = middleAmount(list.slice(-7, -1).map(({ line }) => money(line.price)));
    const now = money(last.line.price);
    if (before.lte(0)) continue;
    const change = now.minus(before).dividedBy(before).times(100);
    if (change.lt(10 * strict)) continue;
    add({
      kind: "cost-up",
      partyId: last.doc.partyId,
      item: last.line.item,
      docs: [last.doc],
      since: numberKey(last.doc.number) || last.doc.date,
      facts: [
        ["before", before, "money"],
        ["now", now, "money"],
        ["change", change.toDecimalPlaces(1), "percent"],
      ],
      sum: `(${text(now)} − ${text(before)}) ÷ ${text(before)} × 100 = ${text(change.toDecimalPlaces(1))}`,
      places: [last.line.place],
      sure: "sure",
    });
  }

  // Money that goes out in the next seven days, as one card for each currency.
  const soon = new Map<string | null, BusinessDoc[]>();
  for (const doc of bills) {
    if (!doc.due || doc.due < today || doc.due > addDays(today, 7) || openOf(doc).lte(0)) continue;
    soon.set(doc.currency, [...(soon.get(doc.currency) ?? []), doc]);
  }
  for (const [currency, list] of soon) {
    const first = list.map((doc) => doc.due ?? today).sort()[0] ?? today;
    add({
      kind: "to-pay",
      docs: list,
      currency,
      since: `${currency}:${first}`,
      facts: [
        ["bills", String(list.length), "quantity"],
        ["due", first, "date"],
      ],
      value: sum(list.map(openOf)),
      sum: `${list.map((doc) => text(openOf(doc))).join(" + ")} = ${text(sum(list.map(openOf)))}`,
      sure: "sure",
      until: first,
    });
  }
  for (const term of input.agreements) {
    if (term.sample || term.side !== "purchase" || !term.until) continue;
    const left = daysBetween(today, term.until);
    if (left < 0 || left > 30) continue;
    add({
      kind: "contract-ends",
      partyId: term.partyId,
      item: term.item,
      since: term.until,
      facts: [
        ["until", term.until, "date"],
        ["days", String(left), "quantity"],
      ],
      sure: "sure",
      until: term.until,
      places: [term.place],
    });
  }
  return cards;
}

/**
 * This month's sales as they will probably end, from the days that are gone; null too early in
 * the month. Kept apart so it can be tried on past months without looking ahead.
 */
export function monthForecast(docs: readonly BusinessDoc[], today: string): Amount | null {
  const sales = docs.filter(
    (doc) => doc.kind === "invoice" && doc.side === "sale" && doc.date && doc.date <= today,
  );
  const weekdays = weekdaysOf(sales.flatMap((doc) => doc.date ?? []));
  const { from, to } = periodOf({ period: "monthly", dueDate: null } as WarningTarget, today);
  const gone = sellingDays(from, today, weekdays);
  if (gone < 3) return null;
  const done = sum(sales.filter((doc) => (doc.date ?? "") >= from).map((doc) => doc.total));
  return pace(money(0), done, gone, sellingDays(from, to, weekdays)).end;
}
