import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Finding } from "../../shared/leaks";
import type { NewValueEntry, ValueEntry, ValueRun, ValueSettings } from "../../shared/value";
import { BusinessService } from "./business-service";
import { regionOf } from "./region";
import { type ValueInput, valueReport } from "./value";

const TODAY = "2026-12-23";
const settings: ValueSettings = {
  currency: "PLN",
  hourCost: null,
  countAi: false,
  dollar: null,
  jobs: {},
};
let count = 0;
const run = (extra: Partial<ValueRun> = {}): ValueRun => ({
  id: `r${++count}`,
  botId: "ola",
  category: "writing",
  title: "Weekly report",
  day: "2026-12-10",
  checked: true,
  tokens: 1000,
  costUsd: "0.02",
  ...extra,
});
const entry = (kind: ValueEntry["kind"], amount: string, extra: Partial<ValueEntry> = {}) =>
  ({
    id: `e${++count}`,
    kind,
    day: "2026-12-05",
    label: kind,
    amount,
    currency: "PLN",
    paper: null,
    monthly: false,
    until: null,
    share: "100",
    about: null,
    ...extra,
  }) as ValueEntry;
const finding = (id: string, extra: Partial<Finding> = {}) =>
  ({
    id,
    check: "price-above",
    party: "Zakład Nowak",
    item: null,
    documents: ["FV/1"],
    currency: "PLN",
    sample: false,
    state: "recovered",
    sum: [],
    places: [],
    ...extra,
  }) as unknown as Finding;
const value = (extra: Partial<ValueInput>) =>
  valueReport({
    ask: { period: "monthly", back: 0 },
    today: TODAY,
    settings,
    runs: [],
    entries: [],
    findings: [],
    got: new Map(),
    notes: new Map(),
    botName: (id) => id,
    ...extra,
  });

describe("the value page's sums", () => {
  it("2,400 + 1,800 + 1,000 = 5,200; cost 1,200; net 4,000; return 333.33 %", () => {
    const day = "2026-12-08";
    const report = value({
      findings: [
        finding("a"),
        finding("b", { state: "part-recovered" }),
        // None of these may count: a sample, one that is open, another month, another currency.
        finding("sample", { sample: true }),
        finding("open", { state: "claim-prepared" }),
        finding("old"),
        finding("dollars", { currency: "USD" }),
      ],
      got: new Map([
        ["a", [{ day, amount: "2000" }]],
        [
          "b",
          [
            { day, amount: "300" },
            { day: "2026-12-09", amount: "100" },
          ],
        ],
        ["sample", [{ day, amount: "999" }]],
        ["open", [{ day, amount: "999" }]],
        ["old", [{ day: "2026-11-30", amount: "999" }]],
        ["dollars", [{ day, amount: "999" }]],
      ]),
      entries: [entry("profit", "1800"), entry("avoided", "1000"), entry("cost", "1200")],
    });
    expect(report).toMatchObject({
      recovered: "2400",
      profit: "1800",
      avoided: "1000",
      gain: "5200",
      cost: "1200",
      net: "4000",
      percent: "333.33",
    });
    expect(report.lines.find((line) => line.currency === "USD")?.counted).toBe(false);
    expect(report.periods.slice(0, 3).map((period) => period.gain)).toEqual(["5200", "999", "0"]);
  });

  it("without a cost there is no percentage, and nothing is lost in decimals", () => {
    const report = value({ entries: [entry("profit", "0.1"), entry("profit", "0.2")] });
    expect(report).toMatchObject({ gain: "0.3", cost: null, net: "0.3", percent: null });
  });

  it("time counts only with the owner's own figure, only for checked work, and stays apart", () => {
    const runs = [
      run(),
      run(),
      run({ title: "One letter" }),
      run({ checked: false }),
      run({ day: "2026-11-10" }),
    ];
    expect(value({ runs })).toMatchObject({ minutes: 0, timeMoney: null, checked: 3 });
    expect(value({ runs }).kinds.map((kind) => [kind.key, kind.count])).toEqual([
      ["same:Weekly report", 2],
      ["kind:writing", 1],
    ]);
    const jobs = {
      "same:Weekly report": { byHand: 50, review: 5 },
      "kind:writing": { byHand: 10, review: 30 },
    };
    const report = value({ runs, settings: { ...settings, jobs, hourCost: "60" } });
    // Checking that takes longer than the work gives nothing back, and never a minus.
    expect(report).toMatchObject({ minutes: 90, timeMoney: "90", gain: "0", net: "0" });
    expect(report.byBot).toMatchObject([{ key: "ola", checked: 3, minutes: 90, costUsd: "0.08" }]);
    expect(report.perChecked).toEqual({ amount: "0.0267", currency: "USD", estimate: true });
  });

  it("a monthly plan by days, with its share; an AI estimate only when the owner pays by use", () => {
    const plan = entry("cost", "310", { monthly: true, day: "2026-10-15", share: "50" });
    // December: 23 of 31 days of 155.
    expect(value({ entries: [plan] }).cost).toBe("115");
    expect(value({ entries: [plan], ask: { period: "monthly", back: 1 } }).cost).toBe("155");
    expect(value({ entries: [{ ...plan, until: "2026-12-10" }] }).cost).toBe("50");
    const runs = [run({ costUsd: "1.5" }), run({ costUsd: "0.5" })];
    expect(value({ runs }).cost).toBeNull();
    expect(value({ runs, settings: { ...settings, countAi: true } }).cost).toBeNull();
    const paid = value({ runs, settings: { ...settings, countAi: true, dollar: "3.6" } });
    expect(paid.cost).toBe("7.2");
    expect(paid.lines[0]).toMatchObject({ estimate: true, sum: "1.5 + 0.5 = 2 USD" });
  });

  it("a line that is left out, disputed or corrected", () => {
    const [one, two, three] = [entry("profit", "100"), entry("profit", "20"), entry("profit", "3")];
    const report = value({
      entries: [one, two, three],
      notes: new Map([
        [`entry|${one?.id}`, { change: "out" }],
        [`entry|${two?.id}`, { change: "dispute" }],
        [`entry|${three?.id}`, { change: "amount", amount: "4.5" }],
      ]),
    });
    expect(report.gain).toBe("4.5");
    expect(report.lines).toHaveLength(3);
  });
});

describe("what the owner enters and what comes back", () => {
  let folder: string;
  let service: BusinessService;
  const about = { runs: [], bots: [], currency: "PLN" };
  const month = { period: "monthly", back: 0 } as const;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "value-"));
    service = new BusinessService(folder);
  });
  afterEach(() => {
    service.close();
    rmSync(folder, { recursive: true, force: true });
  });
  const take = async (name: string, csv: string) => {
    const path = join(folder, name);
    writeFileSync(path, csv);
    const where = regionOf("en-PL", "PL");
    const { tables } = await service.look("w", path, where);
    await service.take("w", path, tables, where);
  };
  const fresh = (extra: Partial<NewValueEntry>): NewValueEntry => ({
    kind: "cost",
    day: "2026-12-01",
    label: "AI plan",
    amount: "80",
    paper: null,
    monthly: true,
    share: "100",
    about: null,
    ...extra,
  });

  it("counts money on the day it came back, each part once", async () => {
    await take(
      "Sales invoices.csv",
      "Invoice No,Date,Due date,Customer,Total\nI-1,2026-09-01,2026-09-30,Ana,900\n",
    );
    const id = service.leaks("w", TODAY).findings[0]?.id ?? "";
    service.settleFinding("w", id, { state: "part-recovered", recovered: "300" }, "2026-11-20");
    service.settleFinding("w", id, { state: "part-recovered", recovered: "500" }, TODAY);
    const now = service.value("w", TODAY, month, about);
    expect([now.recovered, now.periods[1]?.recovered]).toEqual(["200", "300"]);
    expect(service.value("w", TODAY, month, about).recovered).toBe("200");
    expect(now.lines[0]?.places).toHaveLength(1);
  });

  it("offers an order that came after a chance, once, and never its whole value by itself", async () => {
    await take(
      "Sales quotations.csv",
      "Quotation No,Date,Customer,Total\nQ-1,2026-12-01,Ana,900\n",
    );
    service.cards("w", "2026-12-12", { chances: true, warnings: false, targets: [] });
    await take("Sales orders.csv", "Order No,Date,Customer,Total\nO-1,2026-12-15,Ana,900\n");
    const { orders, gain } = service.value("w", TODAY, month, about);
    expect(gain).toBe("0");
    expect(orders).toMatchObject([{ document: "O-1", total: "900" }]);
    const order = orders[0]?.about ?? "";
    const earned = fresh({ kind: "profit", amount: "120", about: order, monthly: false });
    service.addValue("w", earned, "PLN");
    expect(() => service.addValue("w", earned, "PLN")).toThrow("already");
    expect(service.value("w", TODAY, month, about)).toMatchObject({ orders: [], profit: "120" });
  });

  it("refuses what cannot be right, and ends a monthly cost without losing the past", () => {
    for (const bad of [
      { amount: "0" },
      { share: "120" },
      { kind: "avoided" as const, paper: null },
      { day: "soon" },
    ]) {
      expect(() => service.addValue("w", fresh(bad), "PLN")).toThrow();
    }
    service.addValue("w", fresh({ day: "2026-11-01" }), "PLN");
    const [plan] = service.value("w", TODAY, month, about).entries;
    service.removeValue("w", plan?.id ?? "", TODAY);
    expect(service.value("w", TODAY, { ...month, back: 1 }, about).cost).toBe("80");
    expect(service.value("w", "2027-01-20", month, about).cost).toBeNull();
    expect(() => service.valueSettings("w", "PLN", { hourCost: "-1" })).toThrow();
    expect(service.valueSettings("w", "PLN", { hourCost: "40" }).hourCost).toBe("40");
  });
});
