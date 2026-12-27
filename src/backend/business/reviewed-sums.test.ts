import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BusinessDoc } from "../../shared/business";
import { BusinessService } from "./business-service";
import { paidOnPaper } from "./payments";
import { regionOf } from "./region";

/** Cases a second reader of the code found on 24 December: ordinary files that gave a wrong sum. */
let folder: string;
let service: BusinessService;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "reviewed-"));
  service = new BusinessService(folder);
});
afterEach(() => {
  service.close();
  rmSync(folder, { recursive: true, force: true });
});
const TODAY = "2026-12-23";
const region = regionOf("en-IN", "IN");
const look = async (name: string, rows: string[]) => {
  const path = join(folder, name);
  writeFileSync(path, `${rows.join("\n")}\n`);
  return { path, tables: (await service.look("w", path, region)).tables };
};
const add = async (name: string, ...rows: string[]) => {
  const { path, tables } = await look(name, rows);
  return service.take(
    "w",
    path,
    tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map })),
    region,
  );
};
const leaks = () => service.leaks("w", TODAY);
const found = () => leaks().findings.map((item) => [item.check, item.open, item.sure]);
const BILLS = "Invoice No,Invoice Date,Supplier,Total";
const SALES = "Invoice No,Invoice Date,Due Date,Customer,Total";
const PAID = "Payment Date,Supplier,Invoice No,Amount";
const GOT = "Payment Date,Customer,Invoice No,Amount";

const onPaper = (status: string) =>
  ({ paid: null, total: "100", status }) as unknown as BusinessDoc;

describe("money of more than one country, and words for not paid (F12, F13, F14)", () => {
  it("one number and party in two currencies are two bills", async () => {
    await add(
      "Purchase bills.csv",
      "Invoice No,Invoice Date,Supplier,Currency,Item,Qty,Price,Total",
      "B1,2026-10-01,Acme,USD,Bolt,1,100,100",
      "B1,2026-10-01,Acme,EUR,Nut,1,200,200",
      "B1,2026-10-01,Acme,EUR,Pin,1,50,50",
    );
    const bills = service["db"]("w").records("doc");
    expect(bills.map((doc) => [doc.currency, doc.lines.length])).toEqual([
      ["USD", 1],
      ["EUR", 2],
    ]);
  });

  it.each([
    ["USD", []],
    ["EUR", ["below-cost"]],
  ])("a cost in %s against a price in euros", async (money, checks) => {
    await add("Stock list.csv", "Item,Stock Qty,Unit Cost,Currency", `Mug,9,60,${money}`);
    await add(
      "Sales invoices.csv",
      "Invoice No,Invoice Date,Customer,Currency,Item,Qty,Price,Total",
      "S1,2026-12-20,Rose Cafe,EUR,Mug,1,50,50",
    );
    const all = leaks().findings.flatMap((item) => [item.check, ...(item.also ?? [])]);
    expect(all.filter((check) => check === "below-cost")).toEqual(checks);
  });

  it.each([
    "Not yet paid",
    "Not fully settled",
    "To be paid",
    "Yet to be paid",
    "Payment pending",
    "Awaiting payment",
    "Unpaid",
  ])("%s is not paid", (status) => {
    expect(paidOnPaper(onPaper(status)).isZero()).toBe(true);
  });

  it.each(["Paid", "Settled", "Paid in full"])("%s is paid", (status) => {
    expect(paidOnPaper(onPaper(status)).isZero()).toBe(false);
  });
});

describe("payments", () => {
  it("the same payment in two exports that overlap is one payment", async () => {
    await add("Purchase bills.csv", BILLS, "B1,2026-10-01,Acme,1000", "B2,2026-11-01,Acme,500");
    await add("Supplier payments oct.csv", PAID, "2026-10-20,Acme,B1,1000");
    await add(
      "Supplier payments oct-nov.csv",
      PAID,
      "2026-10-20,Acme,B1,1000",
      "2026-11-20,Acme,B2,500",
    );
    expect(found()).toEqual([]);
  });

  it("and does not hide what a customer still owes", async () => {
    await add("Sales invoices.csv", SALES, "S1,2026-10-01,2026-10-31,Rose Cafe,1000");
    await add("Customer payments oct.csv", GOT, "2026-10-20,Rose Cafe,S1,400");
    await add("Customer payments q4.csv", GOT, "2026-10-20,Rose Cafe,S1,400");
    expect(found()).toEqual([["unpaid", "600", "sure"]]);
  });

  it("two equal payments inside one file stay two", async () => {
    await add("Purchase bills.csv", BILLS, "B1,2026-10-01,Acme,1000");
    const twice = ["2026-10-20,Acme,B1,1000", "2026-10-20,Acme,B1,1000"];
    await add("Supplier payments oct.csv", PAID, ...twice);
    await add("Supplier payments q4.csv", PAID, ...twice);
    expect(found()).toEqual([["double", "1000", "sure"]]);
  });

  it("a payment that bounced is taken back, not counted again", async () => {
    await add("Purchase bills.csv", BILLS, "B1,2026-10-01,Acme,1000");
    await add(
      "Supplier payments.csv",
      PAID,
      "2026-10-20,Acme,B1,1000",
      "2026-10-22,Acme,B1,-1000",
      "2026-10-25,Acme,B1,1000",
    );
    await add("Sales invoices.csv", SALES, "S1,2026-10-01,2026-10-31,Rose Cafe,1000");
    await add(
      "Customer payments.csv",
      GOT,
      "2026-10-20,Rose Cafe,S1,1000",
      "2026-10-24,Rose Cafe,S1,-1000",
    );
    expect(found()).toEqual([["unpaid", "1000", "sure"]]);
  });

  it("a bank that writes every payment with a minus still means payments", async () => {
    await add("Purchase bills.csv", BILLS, "B1,2026-10-01,Acme,1000");
    const rows = ["2026-10-20,Acme,B1,-1000", "2026-10-21,Acme,B1,-1000"];
    await add("Supplier payments.csv", PAID, ...rows);
    expect(found()).toEqual([["double", "1000", "sure"]]);
  });

  it("a bill before tax is not paid too much when the tax is paid", async () => {
    const { tables } = await look("Purchase bills.csv", [
      "Invoice No,Invoice Date,Supplier,Taxable Value",
      "B1,2026-10-01,Acme,1000",
    ]);
    expect(tables[0]?.sure).toBe(false);
    await add(
      "Purchase bills.csv",
      "Invoice No,Invoice Date,Supplier,Taxable Value",
      "B1,2026-10-01,Acme,1000",
      "B2,2026-10-02,Acme,1000",
    );
    await add(
      "Supplier payments.csv",
      PAID,
      "2026-10-20,Acme,B1,590",
      "2026-10-25,Acme,B1,590",
      "2026-10-26,Acme,B2,1180",
      "2026-10-27,Acme,B2,1180",
    );
    expect(found()).toEqual([["double", "1180", "look"]]);
  });

  it("adds the tax that stands beside the value before tax", async () => {
    const head = "Invoice No,Invoice Date,Due Date,Customer,Taxable Value,GST Amount";
    await add("Sales invoices.csv", head, "S1,2026-10-01,2026-10-31,Rose Cafe,1000,180");
    expect(found()).toEqual([["unpaid", "1180", "sure"]]);
  });
});

describe("invoices", () => {
  it("a newer file with another amount for the same invoice stands in for the older one", async () => {
    const head = "Invoice No,Invoice Date,Due Date,Customer,Amount Due";
    await add("Open sales invoices nov.csv", head, "S1,2026-10-01,2026-10-31,Rose Cafe,1000");
    await add("Open sales invoices dec.csv", head, "S1,2026-10-01,2026-10-31,Rose Cafe,400");
    expect(found()).toEqual([["unpaid", "400", "sure"]]);
  });

  it("the rows of a document that was left out go with it", async () => {
    await add(
      "Sales invoices.csv",
      "Invoice No,Invoice Date,Due Date,Customer,Item,Quantity,Price",
      "S1,2026-10-01,2026-10-31,Rose Cafe,Pen,1,100",
      "S2,2026-02-31,2026-10-31,Hill Shop,Cup,1,50",
      ",,,,Book,1,1000",
      "S3,2026-10-15,2026-10-31,Hill Shop,Cup,1,70",
    );
    expect(found()).toEqual([
      ["unpaid", "100", "sure"],
      ["unpaid", "70", "sure"],
    ]);
  });

  it("a part payment before the due date is no deduction", async () => {
    await add("Sales invoices.csv", SALES, "S1,2026-12-20,2027-02-20,Rose Cafe,1000");
    await add("Customer payments.csv", GOT, "2026-12-21,Rose Cafe,S1,800");
    expect(found()).toEqual([]);
  });

  it("one account number on every month's bill is no double bill", async () => {
    await add(
      "Purchase bills.csv",
      BILLS,
      "ACC778,2026-09-01,City Phone,999",
      "ACC778,2026-10-01,City Phone,999",
      "ACC778,2026-11-01,City Phone,999",
    );
    await add(
      "Supplier payments.csv",
      PAID,
      "2026-09-10,City Phone,ACC778,999",
      "2026-10-10,City Phone,ACC778,999",
      "2026-11-10,City Phone,ACC778,999",
    );
    expect(found()).toEqual([]);
  });

  it("a supplier's bill entered twice, one row under the other, is said", async () => {
    const row = "R-2,2026-10-06,Delta Paper,PO-2,Boxes,50,4.00";
    await add(
      "Purchase orders.csv",
      "Order number,Date,Supplier,Item,Quantity,Price",
      "PO-2,2026-10-02,Delta Paper,Boxes,50,4.00",
    );
    await add(
      "Purchase invoices.csv",
      "Invoice number,Date,Supplier,Order,Item,Quantity,Price",
      row,
      row,
    );
    expect(found()).toEqual([["double", "200", "likely"]]);
  });

  it("an invoice that stands twice in a file and is paid once is not owed", async () => {
    const row = "S1,2026-10-01,2026-10-31,Rose Cafe,1000";
    await add("Sales invoices.csv", SALES, row, row);
    await add("Customer payments.csv", GOT, "2026-10-20,Rose Cafe,S1,1000");
    expect(found().filter(([check]) => check === "unpaid")).toEqual([]);
  });
});

describe("agreements", () => {
  it("each incentive note belongs to one period", async () => {
    await add(
      "Dealer incentive agreement.csv",
      "Dealer,Incentive %,Valid From,Valid Until",
      "North Traders,2,2025-01-01,2025-06-30",
      "North Traders,2,2025-07-01,2025-12-31",
    );
    await add(
      "Sales invoices.csv",
      "Invoice No,Invoice Date,Due Date,Customer,Total,Status",
      "S1,2025-03-01,2025-03-31,North Traders,10000,Paid",
      "S2,2025-09-01,2025-09-30,North Traders,15000,Paid",
    );
    const notes = async (second: string) =>
      add(
        "Sales credit notes.csv",
        "Credit Note No,Date,Customer,Amount,Remarks",
        "C1,2025-07-05,North Traders,200,Dealer incentive",
        `C2,2026-01-05,North Traders,${second},Dealer incentive`,
      );
    await notes("300");
    expect(found()).toEqual([]);
    await notes("350");
    expect(found()).toEqual([["incentive", "50", "sure"]]);
  });

  it("a price per piece says nothing about the price of a box", async () => {
    await add("Purchase price list.csv", "Item,Unit,Price", "Pen,pc,10");
    const head = "Invoice No,Invoice Date,Supplier,Item,Unit,Quantity,Price";
    await add("Purchase bills.csv", head, "B1,2026-10-01,Acme,Pen,box,5,100");
    expect(found()).toEqual([]);
  });

  it("a list that names no supplier is only a hint when there are several", async () => {
    await add("Purchase price list.csv", "Item,Price", "Pen,10");
    const head = "Invoice No,Invoice Date,Supplier,Item,Quantity,Price";
    await add(
      "Purchase bills.csv",
      head,
      "B1,2026-10-01,Beta,Pen,100,15",
      "B2,2026-10-02,Acme,Pen,1,10",
    );
    expect(found()).toEqual([["price-above", "500", "look"]]);
  });
});

describe("many rows", () => {
  it("20,000 lines with a price list, and 1,500 quotations with 20,000 orders, stay quick", async () => {
    const day = (n: number) => new Date(Date.UTC(2026, 8, 1 + (n % 90))).toISOString().slice(0, 10);
    const many = (count: number, row: (n: number) => string) =>
      Array.from({ length: count }, (_, n) => row(n));
    await add("Purchase price list.csv", "Item,Price", ...many(2_000, (n) => `Part ${n},10`));
    await add(
      "Purchase bills.csv",
      "Invoice No,Invoice Date,Supplier,Item,Quantity,Price",
      ...many(20_000, (n) => `B${n},${day(n)},Supplier ${n % 50},Part ${n % 2_000},1,10`),
    );
    await add(
      "Quotations to customers.csv",
      "Quotation No,Date,Customer,Total",
      ...many(1_500, (n) => `Q${n},${day(n)},Asker ${n},100`),
    );
    await add(
      "Sales orders.csv",
      "Order No,Order Date,Customer,Total",
      ...many(20_000, (n) => `O${n},${day(n)},Buyer ${n % 900},100`),
    );
    const work = (job: () => unknown) => {
      const from = process.cpuUsage();
      job();
      const { user, system } = process.cpuUsage(from);
      return (user + system) / 1_000;
    };
    expect(work(() => leaks())).toBeLessThan(process.env.CI ? 18_000 : 6_000);
    // The same records again are not worked out again.
    expect(work(() => leaks())).toBeLessThan(700);
    expect(
      work(() => service.cards("w", TODAY, { chances: true, warnings: true, targets: [] })),
    ).toBeLessThan(process.env.CI ? 18_000 : 6_000);
  }, 120_000);
});
