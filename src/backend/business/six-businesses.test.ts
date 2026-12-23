import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BusinessService } from "./business-service";
import type { Region } from "./importer";
import { regionOf } from "./region";

/** Part F is for any business: the whole way from the files to the findings, six times. */
let folder: string;
let service: BusinessService;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "six-"));
  service = new BusinessService(folder);
});
afterEach(() => {
  service.close();
  rmSync(folder, { recursive: true, force: true });
});
const TODAY = "2026-12-23";
const add = async (name: string, rows: string[], region: Region) => {
  const path = join(folder, name);
  writeFileSync(path, rows.join("\n"));
  const { tables, problem } = await service.look("w1", path, region);
  expect(problem).toBeNull();
  // The columns are taken as the app proposes them; nothing is corrected by hand.
  await service.take(
    "w1",
    path,
    tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map })),
    region,
  );
};
const found = () =>
  service
    .leaks("w1", TODAY)
    .findings.map((item) => `${item.check} ${item.open} ${item.currency}`)
    .sort();
const cards = () =>
  service
    .cards("w1", TODAY, { chances: true, warnings: true, targets: [] })
    .cards.map((card) => card.kind)
    .sort();

describe("six made-up businesses", () => {
  it("a maker in Austria, euro with VAT", async () => {
    const at = regionOf("de-AT", "AT");
    await add(
      "Bestellungen Lieferanten.csv",
      [
        "Bestellnummer;Datum;Lieferant;Artikel;Menge;Einzelpreis",
        "B-1;02.11.2026;Holz Nord;Platte;100;18,00",
      ],
      at,
    );
    await add(
      "Eingangsrechnungen.csv",
      [
        "Rechnungsnummer;Rechnungsdatum;Lieferant;Artikel;Menge;Einzelpreis;MwSt;Referenz",
        "H-7;09.11.2026;Holz Nord;Platte;100;20,00;400,00;B-1",
      ],
      at,
    );
    // 100 plates billed at 20 instead of the 18 of the order.
    expect(found()).toEqual(["price-above 200 EUR"]);
  });
  it("a distributor in India, rupee with GST", async () => {
    const at = regionOf("en-IN", "IN");
    await add(
      "sales invoices.csv",
      [
        "Invoice No,Invoice Date,Customer,Item,Qty,Rate,GST,Due Date,Paid",
        'S-1,05/10/2026,Asha Stores,Tiles,1000,"1,25.50","22,590.00",04/11/2026,0',
      ],
      at,
    );
    // 1,000 tiles at 125.50 and 22,590.00 tax, nothing paid.
    expect(found()).toEqual(["unpaid 148090 INR"]);
  });
  it("a shop in the United States, dollars, month first", async () => {
    const at = regionOf("en-US", "US");
    await add("price list.csv", ["Product,Unit Price,Valid From", "Mug,$12.00,01/01/2026"], at);
    await add(
      "sales orders.csv",
      [
        "Order No,Order Date,Customer,Product,Qty,Unit Price",
        "1001,12/05/2026,Counter,Mug,10,$12.00",
        "1002,12/19/2026,Counter,Mug,10,$9.00",
      ],
      at,
    );
    await add(
      "sales invoices.csv",
      [
        "Invoice No,Invoice Date,Customer,Product,Qty,Unit Price",
        "I-1,12/05/2026,Counter,Mug,10,$12.00",
        "I-2,12/19/2026,Counter,Mug,10,$9.00",
      ],
      at,
    );
    // Ten mugs at 9 under the list price of 12.
    expect(found()).toEqual(["price-below 30 USD"]);
  });
  it("a services firm in Britain, pounds, no stock", async () => {
    const at = regionOf("en-GB", "GB");
    await add(
      "sales invoices.csv",
      [
        "Invoice No,Invoice Date,Client,Service,Hours,Rate,Due Date,Paid",
        "101,01/09/2026,Birch Ltd,Advice,10,£80.00,01/10/2026,£800.00",
        "102,01/10/2026,Birch Ltd,Advice,12,£80.00,31/10/2026,£500.00",
      ],
      at,
    );
    // 12 hours at 80 are 960; 500 is paid. The first bill is settled.
    expect(found()).toEqual(["unpaid 460 GBP"]);
  });
  it("an online seller with two currencies", async () => {
    const at = regionOf("en-IE", "IE");
    await add(
      "sales invoices.csv",
      [
        "Invoice No,Invoice Date,Customer,Total,Currency,Due Date,Paid",
        "E1,01/11/2026,Ana,100.00,EUR,15/11/2026,0",
        "U1,02/11/2026,Bob,100.00,USD,16/11/2026,0",
      ],
      at,
    );
    // Two currencies are never added up.
    expect(found()).toEqual(["unpaid 100 EUR", "unpaid 100 USD"]);
    expect(
      service
        .leaks("w1", TODAY)
        .totals.map((total) => total.currency)
        .sort(),
    ).toEqual(["EUR", "USD"]);
  });
  it("a general office with no sales", async () => {
    const at = regionOf("en-ZA", "ZA");
    await add(
      "supplier bills.csv",
      [
        "Invoice No,Invoice Date,Supplier,Total,Due Date",
        "P-1,01/12/2026,Paper House,R 900.00,28/12/2026",
        "P-1,01/12/2026,Paper House,R 900.00,28/12/2026",
      ],
      at,
    );
    // The same bill twice. Nothing about sales is asked or claimed.
    expect(found()).toEqual(["double 900 ZAR"]);
    expect(cards()).toEqual(["to-pay"]);
    expect(
      service
        .leaks("w1", TODAY)
        .missing.every((item) => item.needs.every((need) => need.side === "purchase")),
    ).toBe(true);
  });

  it("sample data shows the way, is marked, enters no total and leaves nothing behind", async () => {
    const at = regionOf("pt-BR", "BR");
    expect(await service.addSample("w1", "Exemplo", TODAY, at)).toEqual({ added: 5 });
    const report = service.leaks("w1", TODAY);
    expect(found()).toEqual(["double 90 BRL", "price-above 200 BRL", "unpaid 350 BRL"]);
    expect(report.findings.every((item) => item.sample)).toBe(true);
    expect(report.totals).toEqual([]);
    expect(cards()).toEqual([]);
    expect(service.maybeSame("w1")).toEqual([]);
    // A second press adds nothing. The owner's own file with the same headings is asked about anew.
    await service.addSample("w1", "Exemplo", TODAY, at);
    expect(service.sources("w1")).toHaveLength(1);
    const [source] = service.sources("w1");
    expect(service.removeSource("w1", source?.id ?? "")).toEqual([]);
    expect(found()).toEqual([]);
  });
});
