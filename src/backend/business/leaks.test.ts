import { describe, expect, it } from "vitest";
import type { Agreement, BusinessDoc, DocLine, Place, StockRow } from "../../shared/business";
import type { Finding, LeakCheck } from "../../shared/leaks";
import { findLeaks, type LeakInput } from "./leaks";

/** Made-up records with answers worked out by hand. */
const place: Place = { file: "made-up.xlsx", sheet: "One", row: 2, column: "D", page: null };
let count = 0;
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
const doc = (
  kind: BusinessDoc["kind"],
  side: BusinessDoc["side"],
  number: string,
  extra: Partial<BusinessDoc> = {},
): BusinessDoc => ({
  id: `d${++count}`,
  sourceId: "s",
  kind,
  side,
  number,
  date: "2026-10-05",
  due: null,
  partyId: "p1",
  currency: "EUR",
  total: null,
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
const term = (
  type: Agreement["type"],
  side: Agreement["side"],
  extra: Partial<Agreement>,
): Agreement => ({
  id: `a${++count}`,
  sourceId: "s",
  type,
  side,
  partyId: "p1",
  item: null,
  rate: null,
  threshold: null,
  from: null,
  until: null,
  currency: "EUR",
  place,
  sample: false,
  ...extra,
});
const look = (input: Partial<LeakInput>) =>
  findLeaks({
    docs: [],
    agreements: [],
    stock: [],
    partyName: (id) => id ?? "",
    today: "2026-12-23",
    ...input,
  });
const brief = (findings: Finding[]) =>
  findings.map((finding) => [finding.check, finding.documents.join("+"), finding.open]);
const only = (input: Partial<LeakInput>, check: LeakCheck) =>
  look(input).findings.filter((finding) => finding.check === check);
const paid = (total: string) => ({ total, paid: total });

describe("money leaks", () => {
  it("an order at 18 billed at 20: 200 possible, and 150 after a credit note of 50", () => {
    const docs = [
      doc("order", "purchase", "PO-1", { lines: [line("Bolt", "100", "18")] }),
      doc("invoice", "purchase", "R-9", {
        ref: "PO-1",
        total: "2000",
        lines: [line("Bolt", "100", "20")],
      }),
    ];
    const [before] = look({ docs }).findings;
    expect(before).toMatchObject({
      check: "price-above",
      expected: "18",
      found: "20",
      open: "200",
      state: "possible",
    });
    expect(before?.sum[0]?.text).toBe("100 × (20 − 18) = 200");
    const credit = doc("credit", "purchase", "CN-1", { ref: "R-9", total: "50" });
    const after = look({ docs: [...docs, credit] }).findings;
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({
      id: before?.id,
      difference: "200",
      credited: "50",
      open: "150",
      state: "possible",
    });
    expect(after[0]?.sum[1]).toEqual({ document: "CN-1", text: "200 − 50 = 150" });
  });

  it("counts to the last coin where a JavaScript number would not", () => {
    const docs = [
      doc("order", "purchase", "PO", { lines: [line("Wire", "3", "0.1")] }),
      doc("invoice", "purchase", "I", { ref: "PO", lines: [line("Wire", "3", "0.3")] }),
    ];
    expect(look({ docs }).findings[0]?.open).toBe("0.6");
  });

  it("lets small differences go, and takes the owner's own limit", () => {
    const docs = [
      doc("order", "purchase", "PO", { lines: [line("Wire", "1000", "10")] }),
      doc("invoice", "purchase", "I", { ref: "PO", lines: [line("Wire", "1000", "10.05")] }),
    ];
    expect(look({ docs }).findings).toEqual([]);
    const settings = { pricePercent: "0.1", coins: "1" };
    expect(brief(look({ docs, settings }).findings)).toEqual([["price-above", "I+PO", "50"]]);
  });

  it("finds the same bill twice and the same bill paid twice, but not two part payments", () => {
    const docs = [
      doc("invoice", "purchase", "INV 007", { total: "480" }),
      doc("invoice", "purchase", "inv-7", { total: "480", date: "2026-10-09" }),
      doc("invoice", "purchase", "B1", { total: "300" }),
      doc("payment", "purchase", "T1", { ref: "B1", total: "300" }),
      doc("payment", "purchase", "T2", { ref: "B1", total: "300" }),
      doc("invoice", "purchase", "B2", { total: "400" }),
      doc("payment", "purchase", "T3", { ref: "B2", total: "200" }),
      doc("payment", "purchase", "T4", { ref: "B2", total: "200" }),
    ];
    expect(brief(look({ docs }).findings)).toEqual([
      ["double", "INV 007+inv-7", "480"],
      ["double", "B1+T1+T2", "300"],
    ]);
  });

  it("the same line twice on one bill is said, unless the order or the delivery explains it", () => {
    const boxes = line("Boxes", "50", "4");
    const bill = (ref: string | null) =>
      doc("invoice", "purchase", "R-2", { ref, total: "400", lines: [boxes, { ...boxes }] });
    const order = (quantity: string, price = "4") =>
      doc("order", "purchase", "PO-2", { lines: [line("Boxes", quantity, price)] });
    expect(look({ docs: [bill("PO-2"), order("50")] }).findings).toMatchObject([
      { check: "double", sure: "likely", item: "Boxes", open: "200" },
    ]);
    expect(look({ docs: [bill(null)] }).findings).toMatchObject([
      { check: "double", sure: "look", open: "200" },
    ]);
    expect(look({ docs: [bill("PO-2"), order("100")] }).findings).toEqual([]);
    // The second line is counted whole; its price is not counted once more.
    expect(brief(look({ docs: [bill("PO-2"), order("50", "3")] }).findings)).toEqual([
      ["double", "R-2", "200"],
      ["price-above", "R-2+PO-2", "50"],
    ]);
    const came = doc("delivery", "purchase", "D-2", {
      ref: "PO-2",
      lines: [line("Boxes", "50", "4")],
    });
    expect(brief(look({ docs: [bill("PO-2"), order("50"), came] }).findings)).toEqual([
      ["quantity", "R-2+D-2", "200"],
    ]);
    const credit = doc("credit", "purchase", "CN-2", { ref: "R-2", total: "200" });
    expect(brief(look({ docs: [bill("PO-2"), order("50"), credit] }).findings)).toEqual([
      ["double", "R-2", "0"],
    ]);
  });

  it("the same goods on one day under two numbers: a look, but not for two orders", () => {
    const bill = (number: string, ref: string | null) =>
      doc("invoice", "purchase", number, { ref, total: "40", lines: [line("Nail", "4", "10")] });
    const { findings } = look({ docs: [bill("X1", null), bill("X2", null)] });
    expect(findings).toMatchObject([{ check: "double", sure: "look", open: "40" }]);
    expect(look({ docs: [bill("X1", "PO-1"), bill("X2", "PO-2")] }).findings).toEqual([]);
  });

  it("bills with one number from two suppliers are two bills", () => {
    const docs = [
      doc("invoice", "purchase", "1", { total: "10" }),
      doc("invoice", "purchase", "1", { total: "10", partyId: "p2" }),
    ];
    expect(look({ docs }).findings).toEqual([]);
  });

  it("short goods and a high price on one line are two sums that add up, not one twice", () => {
    const docs = [
      doc("order", "purchase", "PO", { lines: [line("Pipe", "100", "10")] }),
      doc("delivery", "purchase", "D", { ref: "PO", lines: [line("Pipe", "90", "0")] }),
      doc("invoice", "purchase", "I", { ref: "PO", lines: [line("Pipe", "100", "12")] }),
    ];
    // Paid 1,200; owed 90 × 10 = 900; the difference is 300 = 10 × 12 + 90 × 2.
    expect(brief(look({ docs }).findings)).toEqual([
      ["quantity", "I+D", "120"],
      ["price-above", "I+PO", "180"],
    ]);
  });

  it("adds up part deliveries and part bills of one order", () => {
    const docs = [
      doc("order", "purchase", "PO", { lines: [line("Pipe", "100", "10")] }),
      doc("delivery", "purchase", "D1", { ref: "PO", lines: [line("Pipe", "60", "10")] }),
      doc("delivery", "purchase", "D2", { ref: "PO", lines: [line("Pipe", "40", "10")] }),
      doc("invoice", "purchase", "I1", { ref: "PO", lines: [line("Pipe", "50", "10")] }),
      doc("invoice", "purchase", "I2", { ref: "PO", lines: [line("Pipe", "50", "10")] }),
    ];
    expect(look({ docs }).findings).toEqual([]);
  });

  it("a sale under the list, over the allowed discount, and below cost", () => {
    const agreements = [
      term("price", "sale", { partyId: null, item: "Tea", rate: "50" }),
      term("discount", "sale", { rate: "5" }),
    ];
    const docs = [
      doc("invoice", "sale", "S1", { ...paid("450"), lines: [line("Tea", "10", "45")] }),
      doc("invoice", "sale", "S2", {
        ...paid("450"),
        lines: [line("Tea", "10", "50", { discount: "10" })],
      }),
      doc("invoice", "sale", "S3", { ...paid("40"), lines: [line("Mug", "10", "4")] }),
      doc("invoice", "sale", "S4", {
        ...paid("450"),
        approved: "R. Voss",
        lines: [line("Tea", "10", "50", { discount: "10" })],
      }),
    ];
    const stock = [
      { id: "k", sourceId: "s", item: "Mug", quantity: "9", unit: null, cost: "6" },
      { id: "l", sourceId: "s", item: "Tea", quantity: "9", unit: null, cost: "46" },
    ].map((row) => ({ ...row, currency: "EUR", date: null, place, sample: false })) as StockRow[];
    const { findings } = look({ docs, agreements, stock });
    expect(brief(findings)).toEqual([
      ["price-below", "S1", "50"],
      ["discount", "S2", "25"],
      ["below-cost", "S3", "20"],
      ["below-cost", "S4", "10"],
    ]);
    // The same money is not counted a second time.
    expect(findings[0]?.also).toEqual(["below-cost"]);
  });

  it("freight, goods sent back, and a cancelled order", () => {
    const docs = [
      doc("invoice", "purchase", "I1", {
        total: "1000",
        freight: "90",
        lines: [line("Sand", "10", "100")],
      }),
      doc("delivery", "purchase", "BACK", {
        ref: "I1",
        status: "returned",
        lines: [line("Sand", "2", "0")],
      }),
      doc("order", "purchase", "PO-X", { status: "Cancelled" }),
      doc("invoice", "purchase", "I2", { ref: "PO-X", total: "75.5" }),
    ];
    const agreements = [term("freight", "purchase", { rate: "60" })];
    const result = brief(look({ docs, agreements }).findings);
    expect(result).toContainEqual(["freight", "I1", "30"]);
    expect(result).toContainEqual(["credit-missing", "BACK+I1", "200"]);
    expect(result).toContainEqual(["cancelled", "I2+PO-X", "75.5"]);
  });

  it("a rebate and a bonus that were reached, less what was credited, only after the end", () => {
    const year = { from: "2026-01-01", until: "2026-11-30" };
    const agreements = [
      term("rebate", "purchase", { ...year, rate: "2", threshold: "10000" }),
      term("bonus", "purchase", { ...year, partyId: "p2", rate: "500", threshold: "3000" }),
      term("rebate", "purchase", { partyId: "p3", rate: "9", until: "2027-01-31" }),
    ];
    const docs = [
      doc("invoice", "purchase", "A", { total: "8000" }),
      doc("invoice", "purchase", "B", { total: "4000", date: "2026-11-02" }),
      doc("invoice", "purchase", "C", { total: "3000", partyId: "p2" }),
      doc("invoice", "purchase", "D", { total: "3000", partyId: "p3" }),
      doc("credit", "purchase", "CN", { total: "100", note: "Rebate part 1", date: "2026-12-02" }),
    ];
    const { findings } = look({ docs, agreements });
    expect(findings.map((item) => [item.check, item.partyId, item.open])).toEqual([
      ["rebate", "p1", "140"],
      ["bonus", "p2", "500"],
    ]);
  });

  it("an incentive worked out too high", () => {
    const agreements = [
      term("incentive", "sale", { rate: "3", from: "2026-10-01", until: "2026-10-31" }),
    ];
    const docs = [
      doc("invoice", "sale", "S", paid("10000")),
      doc("credit", "sale", "K", { total: "350", note: "Dealer incentive", date: "2026-11-03" }),
    ];
    expect(brief(look({ docs, agreements }).findings)).toEqual([["incentive", "K", "50"]]);
  });

  it("what customers owe: part paid, credited, not yet due, and a cut nobody explained", () => {
    const due = "2026-11-30";
    const docs = [
      doc("invoice", "sale", "S1", { total: "1000", due }),
      doc("payment", "sale", "P1", { ref: "S1", total: "400" }),
      doc("credit", "sale", "C1", { ref: "S1", total: "100" }),
      doc("invoice", "sale", "S2", { total: "700", due: "2027-01-10" }),
      doc("invoice", "sale", "S3", { total: "1000", due }),
      doc("payment", "sale", "P3", { ref: "S3", total: "960" }),
      doc("invoice", "sale", "S4", { total: "55.55", paid: "55.55", due }),
    ];
    const { findings } = look({ docs });
    expect(brief(findings)).toEqual([
      ["unpaid", "S1", "500"],
      ["deduction", "S3+P3", "40"],
    ]);
  });

  it("terms that ended, and a scheme used below its quantity", () => {
    const agreements = [
      term("price", "purchase", { item: "Oil", rate: "9", until: "2026-06-30" }),
      term("price", "purchase", { item: "Oil", rate: "7", from: "2026-07-01" }),
      term("scheme", "sale", { partyId: null, item: "Soap", rate: "10", threshold: "50" }),
    ];
    const docs = [
      doc("invoice", "purchase", "I", { lines: [line("Oil", "10", "9")] }),
      doc("invoice", "sale", "S", {
        ...paid("180"),
        lines: [line("Soap", "20", "10", { discount: "10" })],
      }),
      doc("invoice", "sale", "S9", {
        ...paid("540"),
        lines: [line("Soap", "60", "10", { discount: "10" })],
      }),
    ];
    expect(brief(look({ docs, agreements }).findings)).toEqual([
      ["ended-terms", "I", "20"],
      ["scheme", "S", "20"],
    ]);
  });

  it("a contract sum passed, a payment with no bill, and a month not billed", () => {
    const agreements = [
      term("contract", "purchase", { rate: "1000", from: "2026-01-01", until: "2026-12-31" }),
      term("recurring", "sale", { partyId: "c1", rate: "250", from: "2026-09-01" }),
    ];
    const sale = (number: string, date: string) =>
      doc("invoice", "sale", number, { ...paid("250"), partyId: "c1", date });
    const docs = [
      doc("invoice", "purchase", "I1", { total: "700" }),
      doc("invoice", "purchase", "I2", { total: "450" }),
      doc("payment", "purchase", "T", { total: "88", partyId: "p7", date: "2026-11-01" }),
      doc("payment", "purchase", "OLD", { total: "88", partyId: "p7", date: "2026-01-01" }),
      sale("S9", "2026-09-04"),
      sale("S11", "2026-11-04"),
    ];
    const { findings } = look({ docs, agreements });
    expect(brief(findings)).toEqual([
      ["contract", "I1+I2", "150"],
      ["no-invoice", "T", "88"],
      ["not-billed", "", "250"],
    ]);
    expect(findings[2]?.date).toBe("2026-10-01");
  });

  it("a margin that fell from 40 to 30 percent", () => {
    const sales = (month: string, price: string) =>
      ["01", "05", "10", "15", "20"].map((day) =>
        doc("invoice", "sale", `S${month}${day}`, {
          ...paid("1"),
          total: null,
          date: `2026-${month}-${day}`,
          lines: [line("Lamp", "10", price, { cost: "42" })],
        }),
      );
    const docs = [...sales("08", "70"), ...sales("11", "60")];
    // 50 pieces at 60 are 3,000 in sales; ten points of that are 300.
    expect(only({ docs }, "margin")[0]).toMatchObject({ expected: "40", found: "30", open: "300" });
  });

  it("names the file a check needs, and only for a side the business has", () => {
    const { missing } = look({ docs: [doc("invoice", "sale", "S", paid("5"))] });
    expect(missing.every((item) => item.needs.every((need) => need.side === "sale"))).toBe(true);
    expect(missing).toContainEqual({
      check: "price-below",
      needs: [{ kind: "price-list", side: "sale" }],
    });
    expect(look({}).missing).toEqual([]);
  });

  it("keeps sample data apart, and gives the same findings at every run", () => {
    const docs = [
      doc("invoice", "sale", "S", { total: "10", due: "2026-11-01" }),
      doc("invoice", "sale", "S", { total: "10", due: "2026-11-01", sample: true }),
    ];
    const first = look({ docs });
    expect(first.findings.map((item) => item.sample)).toEqual([false, true]);
    expect(look({ docs })).toEqual(first);
    expect(new Set(first.findings.map((item) => item.id)).size).toBe(2);
  });

  it("reads 10,000 invoices quickly", () => {
    const docs = Array.from({ length: 10_000 }, (_, index) => [
      doc("order", "purchase", `PO${index}`, { lines: [line("Bolt", "10", "2")] }),
      doc("invoice", "purchase", `I${index}`, {
        ref: `PO${index}`,
        total: "20",
        lines: [line("Bolt", "10", index % 100 === 0 ? "3" : "2")],
      }),
    ]).flat();
    const start = performance.now();
    expect(look({ docs }).findings).toHaveLength(100);
    expect(performance.now() - start).toBeLessThan(5_000);
  });
});
