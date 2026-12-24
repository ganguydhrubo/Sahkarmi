import type { Agreement, BusinessDoc, Place, StockRow } from "../../shared/business";
import type { BusinessCard, CardFact, CardKind, Sensitivity } from "../../shared/cards";
import type { Finding } from "../../shared/leaks";
import { CANCELLED, lineAmount } from "./importer";
import { type Amount, coins, money, sum, text } from "./money";
import { itemKey, numberKey } from "./parties";
import { addDays, average, daysBetween, middleAmount, usualGap } from "./rhythm";

export interface CardInput {
  docs: BusinessDoc[];
  agreements: Agreement[];
  stock: StockRow[];
  findings: Finding[];
  partyName: (id: string | null) => string;
  today: string;
  sensitivity: Sensitivity;
}

/** Above 1 asks for a clearer sign before a card is made. */
export const strictness = (level: Sensitivity) => ({ few: 1.4, usual: 1, many: 0.75 })[level];

/** Below this many orders nothing is said about a customer's habit. */
const ENOUGH = 5;

export interface CardParts {
  group: BusinessCard["group"];
  kind: CardKind;
  partyId?: string | null;
  item?: string | null;
  docs?: BusinessDoc[];
  /** What makes it another card when it happens again. */
  since?: string | null;
  facts: Array<[name: string, value: string | Amount, figure: CardFact["figure"]]>;
  currency?: string | null;
  value?: Amount | null;
  sum?: string | null;
  sure?: BusinessCard["sure"];
  until?: string | null;
  places?: Place[];
}

export const makeCard =
  (partyName: CardInput["partyName"]) =>
  (parts: CardParts): BusinessCard => {
    const currency = parts.currency ?? parts.docs?.[0]?.currency ?? null;
    return {
      id: [
        parts.group,
        parts.kind,
        parts.partyId ?? "",
        itemKey(parts.item ?? ""),
        parts.since ?? "",
      ].join("|"),
      group: parts.group,
      kind: parts.kind,
      partyId: parts.partyId ?? null,
      party: partyName(parts.partyId ?? null),
      item: parts.item ?? null,
      documents: [...new Set((parts.docs ?? []).map((doc) => doc.number).filter(Boolean))],
      facts: parts.facts.map(([name, value, figure]) => ({
        name,
        value: typeof value === "string" ? value : text(value),
        figure,
      })),
      currency,
      value: parts.value ? text(coins(parts.value, currency)) : null,
      sum: parts.sum ?? null,
      sure: parts.sure ?? "likely",
      until: parts.until ?? null,
      places: parts.places ?? (parts.docs ?? []).map((doc) => doc.place),
      later: null,
    };
  };

/** What a customer bought and when: orders where the files have them, else bills. */
export function buyingOf(docs: readonly BusinessDoc[]): Map<string, BusinessDoc[]> {
  const buys = new Map<string, BusinessDoc[]>();
  for (const kind of ["order", "invoice"] as const) {
    const seen = new Set(buys.keys());
    for (const doc of docs) {
      if (doc.kind !== kind || doc.side !== "sale" || !doc.partyId || !doc.date) continue;
      if (seen.has(doc.partyId)) continue;
      const list = buys.get(doc.partyId);
      if (list) list.push(doc);
      else buys.set(doc.partyId, [doc]);
    }
  }
  for (const list of buys.values()) {
    list.sort((left, right) => (left.date ?? "").localeCompare(right.date ?? ""));
  }
  return buys;
}

const CLOSED =
  /accept|won|lost|closed|reject|declin|expired|convert|angenommen|abgelehnt|aceptad|rechazad|accepté|refusé|accettat|rifiutat|aceit|recusad|受注|失注|수락|거절|geaccepteerd|afgewezen|przyjęt|odrzucon|принят|отклон|kabul|red\b|已接受|已拒绝|स्वीकार|अस्वीकार|গৃহীত|বাতিল|مقبول|مرفوض|התקבל|נדחה/i;

export function findChances(input: CardInput): { cards: BusinessCard[]; thin: number } {
  const { today } = input;
  const strict = strictness(input.sensitivity);
  const card = makeCard(input.partyName);
  const docs = input.docs.filter(
    (doc) => !doc.sample && !CANCELLED.test(doc.status ?? "") && (!doc.date || doc.date <= today),
  );
  const cards: BusinessCard[] = [];
  const add = (parts: Omit<CardParts, "group">) => cards.push(card({ ...parts, group: "chance" }));
  const buys = buyingOf(docs);
  const lately = new Map<string, string>();
  for (const doc of docs) {
    if (doc.side !== "sale" || !doc.partyId || !doc.date) continue;
    if (doc.kind !== "enquiry" && doc.kind !== "quotation" && doc.kind !== "payment") continue;
    if (doc.date > (lately.get(doc.partyId) ?? "")) lately.set(doc.partyId, doc.date);
  }
  const owes = new Map<string, Amount>();
  for (const finding of input.findings) {
    if (finding.check !== "unpaid" || finding.sample || !finding.partyId) continue;
    const key = `${finding.partyId}|${finding.currency}`;
    owes.set(key, (owes.get(key) ?? money(0)).plus(finding.open));
  }
  const waiting = new Set(
    docs
      .filter((doc) => doc.side === "sale" && (doc.kind === "quotation" || doc.kind === "enquiry"))
      .map((doc) => doc.partyId),
  );
  let thin = 0;

  for (const [partyId, list] of buys) {
    const days = [...new Set(list.map((doc) => doc.date ?? ""))];
    if (days.length < ENOUGH) {
      thin += 1;
      continue;
    }
    const last = list.at(-1) as BusinessDoc;
    const lastDay = days.at(-1) ?? today;
    const gap = Math.max(1, usualGap(days.slice(-13)));
    const silent = daysBetween(lastDay, today);
    const totals = list.flatMap((doc) =>
      doc.total && doc.currency === last.currency ? [money(doc.total)] : [],
    );
    const usual = totals.length ? middleAmount(totals.slice(-12)) : null;
    const open = owes.get(`${partyId}|${last.currency}`);
    const facts: CardParts["facts"] = [
      ["gap", String(Math.round(gap)), "quantity"],
      ["silent", String(silent), "quantity"],
      ["last", lastDay, "date"],
      ...(open ? [["owes", open, "money"] as CardParts["facts"][number]] : []),
    ];

    // The same weeks of last year were empty as well: a season, not a lost customer.
    const [from, to] = [addDays(lastDay, 7 - 365), addDays(today, -365)];
    const season =
      (days[0] ?? today) < addDays(from, -30) &&
      from < to &&
      !days.some((day) => day >= from && day <= to);
    const talked = lately.get(partyId);
    if (talked && talked > lastDay) facts.push(["contact", talked, "date"]);
    const shared = { partyId, docs: list.slice(-3), facts, since: lastDay };
    const inTouch = talked !== undefined && talked > lastDay && daysBetween(talked, today) <= 7;
    if (silent > gap * 1.5 * strict && silent >= gap + 3) {
      if (!season && !inTouch) {
        add({
          ...shared,
          kind: silent > gap * 3 ? "stopped" : "quiet",
          value: usual,
          sure: days.length >= 8 ? "likely" : "look",
        });
      }
    } else if (gap >= 7 && silent >= gap - 3 && !inTouch && !waiting.has(partyId)) {
      add({ ...shared, kind: "reorder", value: usual, until: addDays(lastDay, Math.round(gap)) });
    }
    if (totals.length >= 6) {
      const [before, now] = [average(totals.slice(-9, -3)), average(totals.slice(-3))];
      if (before.gt(0) && now.dividedBy(before).lt(0.65 / strict)) {
        add({
          ...shared,
          kind: "smaller",
          facts: [
            ["before", coins(before, last.currency), "money"],
            ["now", coins(now, last.currency), "money"],
          ],
          value: before.minus(now),
          sum: `${text(coins(before, last.currency))} − ${text(coins(now, last.currency))} = ${text(coins(before.minus(now), last.currency))}`,
        });
      }
    }
  }

  // Quotations and enquiries nobody went on with.
  const answered = new Map<string, Set<string>>();
  const latest = new Map<string, Map<string | null, BusinessDoc[]>>();
  for (const doc of docs) {
    if (doc.side !== "sale") continue;
    const refs = answered.get(doc.kind) ?? new Set();
    if (doc.ref) refs.add(numberKey(doc.ref));
    answered.set(doc.kind, refs);
    // The two newest of each customer: one of them may be the very document that is asked about.
    const parties = latest.get(doc.kind) ?? new Map<string | null, BusinessDoc[]>();
    const two = [...(parties.get(doc.partyId) ?? []), doc]
      .sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""))
      .slice(0, 2);
    parties.set(doc.partyId, two);
    latest.set(doc.kind, parties);
  }
  const after = (doc: BusinessDoc, kinds: readonly BusinessDoc["kind"][]) =>
    kinds.some(
      (kind) =>
        (doc.number !== "" && answered.get(kind)?.has(numberKey(doc.number))) ||
        latest
          .get(kind)
          ?.get(doc.partyId)
          ?.some((other) => other !== doc && (other.date ?? "") >= (doc.date ?? today)),
    );
  const inStock = new Map(
    input.stock.filter((row) => !row.sample).map((row) => [itemKey(row.item), row]),
  );
  for (const doc of docs) {
    if (doc.side !== "sale" || !doc.date || CLOSED.test(doc.status ?? "")) continue;
    const age = daysBetween(doc.date, today);
    const shared = {
      partyId: doc.partyId,
      docs: [doc],
      since: numberKey(doc.number) || doc.date,
      value: doc.total ? money(doc.total) : null,
      facts: [["days", String(age), "quantity"]] as CardParts["facts"],
    };
    if (doc.kind === "quotation" && age <= 180 && !after(doc, ["order", "invoice"])) {
      const left = doc.due ? daysBetween(today, doc.due) : null;
      if (left !== null && left >= 0 && left <= 7) {
        add({ ...shared, kind: "offer-ends", until: doc.due, sure: "sure" });
      } else if (left !== null && left < 0) continue;
      else if (age > 30) add({ ...shared, kind: "no-step", sure: "look" });
      else if (age >= 7) add({ ...shared, kind: "quote" });
    }
    if (doc.kind === "enquiry" && age <= 90 && !after(doc, ["quotation", "order", "invoice"])) {
      const fits = doc.lines.find((line) => {
        const row = inStock.get(itemKey(line.item));
        return row?.quantity && money(row.quantity).gte(line.quantity ?? 1);
      });
      const row = fits ? inStock.get(itemKey(fits.item)) : undefined;
      if (fits && row) {
        add({
          ...shared,
          kind: "in-stock",
          item: fits.item,
          facts: [
            ["asked", fits.quantity ?? "1", "quantity"],
            ["have", row.quantity ?? "0", "quantity"],
          ],
          places: [fits.place, row.place],
          sure: "sure",
        });
      } else if (age >= 2) add({ ...shared, kind: "enquiry" });
    }
    // The day the owner promised has passed and nothing went out.
    if (doc.kind === "order" && doc.due && doc.due < today && age <= 180) {
      const sent = docs.some(
        (other) =>
          (other.kind === "delivery" || other.kind === "invoice") &&
          other.side === "sale" &&
          doc.number !== "" &&
          numberKey(other.ref ?? "") === numberKey(doc.number),
      );
      const tracked = docs.some((other) => other.kind === "delivery" && other.side === "sale");
      if (!sent && tracked) {
        add({
          ...shared,
          kind: "promise",
          facts: [
            ["due", doc.due, "date"],
            ["days", String(daysBetween(doc.due, today)), "quantity"],
          ],
        });
      }
    }
  }

  for (const term of input.agreements) {
    if (term.sample || term.side !== "sale" || !term.partyId || !term.until) continue;
    const left = daysBetween(today, term.until);
    if (left < 0 || left > 45) continue;
    add({
      kind: "renewal",
      partyId: term.partyId,
      item: term.item,
      since: term.until,
      facts: [["until", term.until, "date"]],
      currency: term.currency,
      sure: "sure",
      until: term.until,
      places: [term.place],
    });
  }

  alsoBuys(buys, add);
  return { cards, thin };
}

/** What customers like this one buy too, and the better kind of what they buy now. */
function alsoBuys(
  buys: Map<string, BusinessDoc[]>,
  add: (parts: Omit<CardParts, "group">) => void,
): void {
  interface Bought {
    name: string;
    buyers: Set<string>;
    price: Amount[];
  }
  const items = new Map<string, Bought>();
  for (const [partyId, list] of buys) {
    for (const line of list.flatMap((doc) => doc.lines)) {
      const key = itemKey(line.item);
      const known = items.get(key) ?? { name: line.item, buyers: new Set(), price: [] };
      known.buyers.add(partyId);
      const amount = lineAmount(line);
      if (line.price) known.price.push(money(line.price));
      else if (amount && line.quantity && !money(line.quantity).isZero()) {
        known.price.push(amount.dividedBy(line.quantity));
      }
      items.set(key, known);
    }
  }
  const popular = [...items].filter(([, item]) => item.buyers.size >= 5).slice(0, 400);
  for (const [partyId, list] of buys) {
    if (list.length < ENOUGH) continue;
    const own = new Set(list.flatMap((doc) => doc.lines.map((line) => itemKey(line.item))));
    let best: { from: Bought; to: Bought; share: number; both: number } | null = null;
    let grade: { from: Bought; to: Bought } | null = null;
    for (const [key, from] of popular) {
      if (!own.has(key)) continue;
      for (const [other, to] of popular) {
        if (own.has(other)) continue;
        const both = [...from.buyers].filter((buyer) => to.buyers.has(buyer)).length;
        const share = both / (from.buyers.size - 1);
        const [cheap, dear] = [middleAmount(from.price), middleAmount(to.price)];
        const kin = key.split(" ")[0] === other.split(" ")[0];
        if (kin && cheap.gt(0) && dear.gt(cheap) && dear.lte(cheap.times(1.6))) {
          if (share >= 0.4 && !grade) grade = { from, to };
        } else if (!kin && both >= 4 && share >= 0.6 && share > (best?.share ?? 0)) {
          best = { from, to, share, both };
        }
      }
    }
    const facts = (from: Bought, to: Bought): CardParts["facts"] => [
      ["buys", from.name, "text"],
      [
        "others",
        String([...from.buyers].filter((buyer) => to.buyers.has(buyer)).length),
        "quantity",
      ],
    ];
    const where = { partyId, docs: list.slice(-1), sure: "look" as const };
    if (best)
      add({ ...where, kind: "also-buys", item: best.to.name, facts: facts(best.from, best.to) });
    if (grade) {
      add({
        ...where,
        kind: "higher-grade",
        item: grade.to.name,
        facts: facts(grade.from, grade.to),
      });
    }
  }
}

/** The sum of a customer's purchases in a stretch of days. */
export const boughtIn = (list: readonly BusinessDoc[], from: string, to: string): Amount =>
  sum(list.filter((doc) => doc.date && doc.date >= from && doc.date <= to).map((doc) => doc.total));
