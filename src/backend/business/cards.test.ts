import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Agreement, BusinessDoc, DocLine, Place, StockRow } from "../../shared/business";
import type { BusinessCard } from "../../shared/cards";
import { BusinessService, type CardsAbout } from "./business-service";
import { type CardInput, findChances } from "./chances";
import { money } from "./money";
import { regionOf } from "./region";
import { addDays, pace } from "./rhythm";
import { findWarnings, monthForecast, type WarningTarget } from "./warnings";

/** Made-up history with answers known beforehand. */
const TODAY = "2026-12-23";
const place: Place = { file: "made-up.csv", sheet: null, row: 2, column: "A", page: null };
let count = 0;
const doc = (
  kind: BusinessDoc["kind"],
  partyId: string,
  date: string,
  extra: Partial<BusinessDoc> = {},
): BusinessDoc => ({
  id: `d${++count}`,
  sourceId: "s",
  kind,
  side: "sale",
  number: `N${count}`,
  date,
  due: null,
  partyId,
  currency: "BRL",
  total: "100",
  paid: null,
  freight: null,
  ref: null,
  status: null,
  approved: null,
  note: null,
  lines: [],
  place,
  sample: false,
  ...extra,
});
const line = (item: string, quantity: string, price: string, extra: Partial<DocLine> = {}) =>
  ({
    item,
    quantity,
    price,
    unit: null,
    discount: null,
    tax: null,
    amount: null,
    cost: null,
    place,
    ...extra,
  }) as DocLine;
/** One order every `gap` days, the last one `silent` days ago. */
const every = (partyId: string, gap: number, silent: number, times = 10, total = "100") =>
  Array.from({ length: times }, (_, index) =>
    doc("order", partyId, addDays(TODAY, -silent - gap * (times - 1 - index)), { total }),
  );
const input = (extra: Partial<CardInput>): CardInput => ({
  docs: [],
  agreements: [],
  stock: [],
  findings: [],
  partyName: (id) => id ?? "",
  today: TODAY,
  sensitivity: "usual",
  ...extra,
});
const chances = (extra: Partial<CardInput>) => findChances(input(extra)).cards;
const warnings = (extra: Partial<CardInput>, targets: WarningTarget[] = []) =>
  findWarnings({ ...input(extra), targets });
const brief = (cards: BusinessCard[]) => cards.map((card) => [card.kind, card.party]);
const fact = (card: BusinessCard | undefined, name: string) =>
  card?.facts.find((item) => item.name === name)?.value;

describe("sales chances", () => {
  it("finds the dealer who buys every 21 days and is silent for 38, with what is owed", () => {
    const findings = [
      {
        check: "unpaid",
        partyId: "dealer",
        currency: "BRL",
        open: "400",
        sample: false,
        state: "possible",
      },
    ] as unknown as CardInput["findings"];
    const [card, ...more] = chances({ docs: every("dealer", 21, 38), findings });
    expect(more).toEqual([]);
    expect(card).toMatchObject({ kind: "quiet", party: "dealer", value: "100" });
    expect(["gap", "silent", "owes"].map((name) => fact(card, name))).toEqual(["21", "38", "400"]);
    expect(card?.places).toHaveLength(3);
  });

  it("is quiet about active customers, seasons, and one just spoken to", () => {
    expect(chances({ docs: every("active", 21, 5) })).toEqual([]);
    // Sells for the season only: the same weeks of last year were empty too.
    const season = [2025, 2026].flatMap((year) =>
      ["06-01", "06-15", "07-01", "07-15", "08-01", "08-15"].map((day) =>
        doc("order", "season", `${year}-${day}`),
      ),
    );
    expect(chances({ docs: season })).toEqual([]);
    const spoken = [...every("spoken", 21, 38), doc("payment", "spoken", addDays(TODAY, -2))];
    expect(chances({ docs: spoken })).toEqual([]);
    const weeksAgo = [...every("spoken", 21, 38), doc("payment", "spoken", addDays(TODAY, -15))];
    expect(fact(chances({ docs: weeksAgo })[0], "contact")).toBe("2026-12-08");
  });

  it("says when there is too little to know a habit", () => {
    const { cards, thin } = findChances(input({ docs: every("new", 21, 60, 4) }));
    expect([cards, thin]).toEqual([[], 1]);
  });

  it("orders that get smaller, and a usual reorder day that comes near", () => {
    const big = every("shrinks", 10, 31, 6, "1000");
    const small = every("shrinks", 10, 2, 3, "500");
    const [card] = chances({ docs: [...big, ...small] });
    expect(card).toMatchObject({ kind: "smaller", value: "500", sum: "1000 − 500 = 500" });
    expect(brief(chances({ docs: every("soon", 30, 28) }))).toEqual([["reorder", "soon"]]);
  });

  it("quotations and enquiries, open, answered, ending and closed", () => {
    const at = (days: number) => addDays(TODAY, -days);
    const docs = [
      doc("quotation", "a", at(10), { number: "Q1", total: "900" }),
      doc("quotation", "b", at(10), { number: "Q2" }),
      doc("order", "b", at(4), { ref: "Q2" }),
      doc("quotation", "c", at(3), { due: addDays(TODAY, 2) }),
      doc("quotation", "d", at(50)),
      doc("quotation", "e", at(10), { status: "Rejected" }),
      doc("enquiry", "f", at(5), { total: null }),
      doc("enquiry", "g", at(1), { total: null, lines: [line("Bolt M8", "50", "1")] }),
    ];
    const stock = [
      { item: "bolt m8", quantity: "80", cost: null, unit: null, date: null, place, sample: false },
    ] as unknown as StockRow[];
    const cards = chances({ docs, stock });
    expect(brief(cards)).toEqual([
      ["quote", "a"],
      ["offer-ends", "c"],
      ["no-step", "d"],
      ["enquiry", "f"],
      ["in-stock", "g"],
    ]);
    expect(cards[0]?.value).toBe("900");
    // No amount in the records, no value on the card.
    expect(cards[3]?.value).toBeNull();
  });

  it("a promised day that passed, and an agreement near its end", () => {
    const docs = [
      doc("order", "late", addDays(TODAY, -20), { number: "O1", due: addDays(TODAY, -5) }),
      doc("order", "sent", addDays(TODAY, -20), { number: "O2", due: addDays(TODAY, -5) }),
      doc("delivery", "sent", addDays(TODAY, -6), { ref: "O2" }),
    ];
    const agreements = [
      { type: "contract", side: "sale", partyId: "x", item: null, until: "2027-01-10", place },
      { type: "contract", side: "sale", partyId: "y", item: null, until: "2027-06-10", place },
    ].map((term) => ({ ...term, currency: "BRL", sample: false })) as unknown as Agreement[];
    expect(brief(chances({ docs, agreements }))).toEqual([
      ["promise", "late"],
      ["renewal", "x"],
    ]);
  });

  it("what others like him buy too, and the better kind", () => {
    const docs = ["a", "b", "c", "d", "e", "f"].flatMap((party) =>
      every(party, 10, 1, 5).map((order) => ({
        ...order,
        lines: [
          line("Cement OPC", "1", "10"),
          ...(party === "f" ? [] : [line("Sand", "1", "5"), line("Cement Premium", "1", "12")]),
        ],
      })),
    );
    const cards = chances({ docs });
    expect(cards.map((card) => [card.kind, card.party, card.item])).toEqual([
      ["also-buys", "f", "Sand"],
      ["higher-grade", "f", "Cement Premium"],
    ]);
  });
});

describe("warnings before it is late", () => {
  it("5,200 of 10,000 after 18 of 26 days: 288.9 a day, 7,511 at the end, 600 needed", () => {
    const now = pace(money(10_000), money(5_200), 18, 26);
    expect(now.perDay.toFixed(1)).toBe("288.9");
    expect(now.end.toFixed(0)).toBe("7511");
    expect(now.short.toFixed(0)).toBe("2489");
    expect(now.needed?.toFixed(0)).toBe("600");
  });

  const target = (extra: Partial<WarningTarget>): WarningTarget => ({
    id: "t1",
    title: "Sales",
    unit: "R$",
    targetValue: 10_000,
    currentValue: 5_200,
    period: "monthly",
    dueDate: null,
    updatedAt: `${TODAY}T10:00:00.000Z`,
    ...extra,
  });

  it("warns about a target, but not on track, nor from last month's figure", () => {
    const [card] = warnings({}, [target({})]);
    // Monday to Friday, as there are no sales to learn from: 17 of 23 days.
    expect(card).toMatchObject({ kind: "target", item: "Sales", sum: "5200 ÷ 17 × 23 = 7035" });
    expect(warnings({}, [target({ currentValue: 8_000 })])).toEqual([]);
    expect(warnings({}, [target({ updatedAt: "2026-11-20T00:00:00.000Z" })])).toEqual([]);
  });

  it("a payer's own habit, stock that runs out, a late supplier, bills to pay", () => {
    const paid = [1, 2, 3].flatMap((month) => [
      doc("invoice", "slow", `2026-0${month}-01`, {
        number: `S${month}`,
        due: `2026-0${month}-10`,
      }),
      doc("payment", "slow", `2026-0${month}-25`, { ref: `S${month}` }),
    ]);
    const buy = { side: "purchase" as const };
    const docs = [
      ...paid,
      doc("invoice", "slow", "2026-12-10", { number: "S9", due: "2026-12-30", total: "700" }),
      ...Array.from({ length: 9 }, (_, index) =>
        doc("invoice", "x", addDays(TODAY, -index * 9 - 1), {
          paid: "100",
          lines: [line("Milk", "20", "5")],
        }),
      ),
      doc("order", "maker", "2026-11-20", { ...buy, number: "P1", due: "2026-12-10" }),
      doc("delivery", "maker", "2026-11-01", { ...buy, ref: "P0" }),
      doc("invoice", "maker", "2026-12-01", { ...buy, due: "2026-12-26", total: "60" }),
      doc("invoice", "maker", "2026-12-02", { ...buy, due: "2026-12-28", total: "40.5" }),
    ];
    const stock = [
      { item: "Milk", quantity: "10", unit: null, cost: "3", date: TODAY, place, sample: false },
    ] as unknown as StockRow[];
    const cards = warnings({ docs, stock });
    expect(brief(cards)).toEqual([
      ["pays-late", "slow"],
      ["stock-out", ""],
      ["supplier-late", "maker"],
      ["to-pay", ""],
    ]);
    expect(cards[0]).toMatchObject({ value: "700", documents: ["S9"] });
    expect(fact(cards[0], "expected-on")).toBe("2027-01-14");
    expect(cards[1]?.sum).toBe("10 ÷ 2 = 5");
    expect(cards[3]).toMatchObject({ value: "100.5", sum: "60 + 40.5 = 100.5" });
  });

  it("a cost that rose, a discount and a sum out of the usual, demand that changed", () => {
    const buy = { side: "purchase" as const };
    const bill = (days: number, price: string) =>
      doc("invoice", "maker", addDays(TODAY, -days), {
        ...buy,
        lines: [line("Flour", "1", price)],
      });
    expect(
      warnings({ docs: [bill(90, "10"), bill(60, "10"), bill(40, "10"), bill(3, "12")] }),
    ).toMatchObject([{ kind: "cost-up", sum: "(12 − 10) ÷ 10 × 100 = 20" }]);
    const sale = (days: number, discount: string, total = "100") =>
      doc("invoice", "x", addDays(TODAY, -days), {
        total,
        lines: [line(`Item ${days}`, "10", "10", { discount })],
      });
    const usual = Array.from({ length: 10 }, (_, index) => sale(40 + index * 5, String(index % 3)));
    expect(brief(warnings({ docs: [...usual, sale(2, "15")] }))).toEqual([["discount", "x"]]);
    expect(brief(warnings({ docs: [...usual, sale(2, "1", "5000")] }))).toEqual([["odd", "x"]]);
    const milk = (days: number, quantity: string) =>
      doc("invoice", `p${days}`, addDays(TODAY, -days), { lines: [line("Milk", quantity, "1")] });
    const steady = Array.from({ length: 13 }, (_, index) => milk(31 + index * 9, "10"));
    const [card] = warnings({ docs: [...steady, milk(5, "60"), milk(9, "60")] });
    expect(card).toMatchObject({ kind: "demand", item: "Milk" });
  });

  it("on two made-up years, day by day and never looking ahead, beats last month's figure", () => {
    // A shop with growth, a season, weekends off, and chance; the same numbers at every run.
    let seed = 7;
    const chance = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    const docs: BusinessDoc[] = [];
    for (let day = "2024-12-01"; day <= "2026-11-30"; day = addDays(day, 1)) {
      const at = new Date(day);
      if (at.getUTCDay() === 0) continue;
      const season = 1 + 0.35 * Math.sin(((at.getUTCMonth() + 1) / 12) * 2 * Math.PI);
      const total = Math.round(400 * season * (1 + docs.length / 3000) * (0.6 + 0.8 * chance()));
      docs.push(doc("invoice", "x", day, { total: String(total) }));
    }
    const monthOf = (month: string) =>
      docs
        .filter((item) => item.date?.startsWith(month))
        .reduce((sum, item) => sum + Number(item.total), 0);
    let ours = 0;
    let plain = 0;
    let warned = 0;
    let falseWarnings = 0;
    let missed = 0;
    const months = Array.from({ length: 23 }, (_, index) =>
      new Date(Date.UTC(2025, index, 1)).toISOString().slice(0, 7),
    );
    months.forEach((month, index) => {
      const before = months[index - 1] ?? "2024-12";
      const actual = monthOf(month);
      const forecast = monthForecast(docs, `${month}-18`)?.toNumber() ?? 0;
      ours += Math.abs(forecast - actual) / actual;
      plain += Math.abs(monthOf(before) - actual) / actual;
      const goal = monthOf(before) * 1.02;
      const isWarned = forecast < goal * 0.97;
      const isMissed = actual < goal;
      if (isWarned) warned += 1;
      if (isWarned && !isMissed) falseWarnings += 1;
      if (isMissed) missed += 1;
    });
    const share = (value: number) => Math.round((value / months.length) * 1000) / 10;
    // In percent and in months; said in the report to the owner.
    expect({
      forecast: share(ours),
      lastMonth: share(plain),
      warned,
      falseWarnings,
      missed,
    }).toEqual({ forecast: 4.1, lastMonth: 13, warned: 11, falseWarnings: 0, missed: 12 });
    expect(ours).toBeLessThan(plain * 0.6);
    expect(falseWarnings).toBeLessThanOrEqual(2);
  });
});

describe("the life of a card", () => {
  let folder: string;
  let service: BusinessService;
  const about: CardsAbout = { chances: true, warnings: true, targets: [] };
  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), "cards-"));
    service = new BusinessService(folder);
    const rows = ["Ana", "Bia", "Caio", "Davi", "Eva"].map(
      (name, index) => `Q-${index},2026-12-1${index},${name} Ltda,${(index + 1) * 100}`,
    );
    const path = join(folder, "Sales quotations.csv");
    writeFileSync(path, `Quotation No,Date,Customer,Total\n${rows.join("\n")}\n`);
    const where = regionOf("pt-BR", "BR");
    const { tables } = await service.look("w", path, where);
    await service.take("w", path, tables, where);
  });
  afterEach(() => {
    service.close();
    rmSync(folder, { recursive: true, force: true });
  });
  const parties = (report: { cards: BusinessCard[] }, ids: string[]) =>
    report.cards.filter((card) => ids.includes(card.id)).map((card) => card.party);

  it("brings three to Home a day, no more when one is closed, and the rest the next day", () => {
    const first = service.cards("w", TODAY, about);
    expect(first.cards).toHaveLength(5);
    expect(parties(first, first.home)).toEqual(["Caio Ltda", "Davi Ltda", "Eva Ltda"]);
    expect(service.cards("w", TODAY, about).home).toEqual(first.home);
    const after = service.answerCard("w", first.home[0] ?? "", { say: "not-useful" }, TODAY, about);
    expect(after.home).toHaveLength(2);
    expect(service.cards("w", "2026-12-24", about).home).toHaveLength(2);
  });

  it("later hides until the day, never takes the customer out, and both can be undone", () => {
    const { cards } = service.cards("w", TODAY, about);
    const [one, two] = cards as [BusinessCard, BusinessCard];
    const later = service.answerCard(
      "w",
      one.id,
      { say: "later", until: "2026-12-26" },
      TODAY,
      about,
    );
    expect(later.cards.find((card) => card.id === one.id)?.later).toBe("2026-12-26");
    expect(later.home).not.toContain(one.id);
    expect(
      service.cards("w", "2026-12-26", about).cards.find((card) => card.id === one.id)?.later,
    ).toBeNull();
    expect(() =>
      service.answerCard("w", one.id, { say: "later", until: TODAY }, TODAY, about),
    ).toThrow();
    service.answerCard("w", two.id, { say: "never" }, TODAY, about);
    expect(service.cardNever("w").map((party) => party.name)).toEqual([two.party]);
    const ids = () => service.cards("w", TODAY, about).cards.map((card) => card.id);
    expect(ids()).not.toContain(two.id);
    service.cardNever("w", two.partyId ?? "");
    expect(service.cardNever("w")).toEqual([]);
    // Brought back means seen again (64).
    expect(ids()).toContain(two.id);
  });

  it("says a large new leak on the first day only", async () => {
    const path = join(folder, "Sales invoices.csv");
    const rows = [
      "I-1,2026-09-01,2026-09-30,Ana Ltda,900",
      "I-2,2026-12-20,2027-01-30,Bia Ltda,1000",
    ];
    writeFileSync(path, `Invoice No,Date,Due date,Customer,Total\n${rows.join("\n")}\n`);
    const where = regionOf("pt-BR", "BR");
    const { tables } = await service.look("w", path, where);
    await service.take("w", path, tables, where);
    expect(service.cards("w", TODAY, about).leak).toMatchObject({ open: "900", count: 1 });
    expect(service.cards("w", TODAY, about).leak).toMatchObject({ count: 1 });
    expect(service.cards("w", "2026-12-24", about).leak).toBeNull();
  });

  it("writes down a forecast and later says whether it came true", () => {
    const missed = (value: number, at: string) => ({
      ...about,
      targets: [
        {
          id: "t1",
          title: "Orders",
          unit: "",
          targetValue: 100,
          currentValue: value,
          period: "monthly" as const,
          dueDate: null,
          updatedAt: `${at}T09:00:00.000Z`,
          history: [{ at: `${at}T09:00:00.000Z`, value }],
        },
      ],
    });
    const now = service.cards("w", "2026-11-20", missed(40, "2026-11-20"));
    expect(now.cards.some((card) => card.kind === "target")).toBe(true);
    expect(now.record).toEqual({ right: 0, all: 0 });
    const end = service.cards("w", "2026-12-02", missed(61, "2026-11-30"));
    expect(end.record).toEqual({ right: 1, all: 1 });
  });
});
