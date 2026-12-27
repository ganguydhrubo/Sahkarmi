import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FileProposal, TableChoice } from "../../shared/business";
import { BusinessDb } from "./business-db";
import { BusinessService } from "./business-service";
import type { Region } from "./importer";
import { type NewCell, sheetFile } from "./sheet-file";

/** Six made-up businesses, each in another country, language, currency and way of writing. */
const region = (
  language: string,
  currency: string,
  dateOrder: Region["dateOrder"] = "dmy",
  decimalMark: Region["decimalMark"] = ".",
): Region => ({ language, currency, dateOrder, decimalMark });

let folder: string;
let service: BusinessService;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "business-"));
  service = new BusinessService(folder);
});
afterEach(() => {
  service.close();
  rmSync(folder, { recursive: true, force: true });
});

const file = (name: string, content: string | Buffer) => {
  const path = join(folder, name);
  writeFileSync(path, content);
  return path;
};
const choices = (proposal: FileProposal): TableChoice[] =>
  proposal.tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map }));
/** A PDF of one page with words at their places, or with no text (as a scanner makes it). */
const pdf = (words: Array<[string, number, number]>) => {
  const content = words.length
    ? words
        .map(([text, left, bottom]) => `BT /F1 10 Tf ${left} ${bottom} Td (${text}) Tj ET`)
        .join("\n")
    : "0 0 10 10 re f";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const at = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  return Buffer.from(
    `${body}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
    "latin1",
  );
};
const docs = (workspace = "w1") => {
  service.close();
  const db = new BusinessDb(join(folder, "business", `${workspace}.sqlite`));
  const records = { docs: db.records("doc"), agreements: db.records("agreement") };
  db.close();
  return records;
};
const takeAll = async (path: string, where: Region) => {
  const proposal = await service.look("w1", path, where);
  expect(proposal.problem).toBeNull();
  return { proposal, result: await service.take("w1", path, choices(proposal), where) };
};

describe("business records from any program's export", () => {
  it("reads a German workshop's invoices with semicolons and decimal commas", async () => {
    const path = file(
      "Ausgangsrechnungen.csv",
      Buffer.from(
        "Rechnungsnummer;Rechnungsdatum;Kunde;Gesamtbetrag;Bezahlt\r\n" +
          "R-100;03.11.2026;Müller Bau GmbH;1.234,50 €;0,00 €\r\n" +
          "R-101;14.11.2026;Vogel KG;980,00 €;980,00 €\r\n",
        "latin1",
      ),
    );
    const { proposal, result } = await takeAll(path, region("de", "EUR", "dmy", ","));
    expect(proposal.tables[0]).toMatchObject({ kind: "invoice", side: "sale", sure: true });
    expect(result).toMatchObject({ added: 2, skipped: 0 });
    expect(docs().docs[0]).toMatchObject({
      number: "R-100",
      date: "2026-11-03",
      total: "1234.5",
      currency: "EUR",
      place: { row: 2, column: "D" },
    });
  });

  it("reads an American clinic's dates month first", async () => {
    const path = file(
      "Patient invoices.csv",
      "Invoice No,Invoice Date,Patient,Total Amount\nA1,11/03/2026,Jane Roe,$250.00\nA2,11/25/2026,John Poe,$75.25\n",
    );
    await takeAll(path, region("en", "USD", "mdy"));
    expect(docs().docs.map((doc) => [doc.date, doc.total, doc.currency])).toEqual([
      ["2026-11-03", "250", "USD"],
      ["2026-11-25", "75.25", "USD"],
    ]);
  });

  it("keeps the real address in an Excel file with empty rows, empty cells and dates", async () => {
    const rows: NewCell[][] = [
      ["Lakeside Traders, sales register"],
      [],
      [null, "Invoice No", "Invoice Date", "Customer", "Item", "Qty", "Rate", "Amount"],
      [
        null,
        "7",
        { date: "2026-11-05" },
        "Asha Stores",
        "Cement",
        { number: "200" },
        { number: "340.1" },
        { number: "68020" },
      ],
      [null, null, null, null, "Sand", { number: "3" }, { number: "0.1" }, { number: "0.3" }],
      [
        null,
        "8",
        { date: "2026-11-06" },
        "Bina Mart",
        null,
        null,
        null,
        { number: "0.30000000000000004" },
      ],
    ];
    const path = file("register.xlsx", sheetFile([{ name: "Sales invoices", rows }]));
    await takeAll(path, region("en", "INR"));
    const [first] = docs().docs;
    expect(first).toMatchObject({ number: "7", date: "2026-11-05", total: "68020.3" });
    expect(first?.lines.map((line) => [line.item, line.place.column, line.place.row])).toEqual([
      ["Cement", "G", 4],
      ["Sand", "G", 5],
    ]);
  });

  it("reads a Japanese shop's purchases without coins", async () => {
    const path = file(
      "仕入先請求書.csv",
      '請求書番号,請求日,仕入先,合計\nK-1,2026年11月3日,青空商事,"¥12,500"\n',
    );
    await takeAll(path, region("ja", "JPY", "ymd"));
    expect(docs().docs[0]).toMatchObject({
      side: "purchase",
      date: "2026-11-03",
      total: "12500",
      currency: "JPY",
    });
  });

  it("reads an Egyptian school's Arabic digits", async () => {
    const path = file(
      "فواتير العملاء.csv",
      'رقم الفاتورة,تاريخ,العميل,الإجمالي\n١٢,٠٣/١١/٢٠٢٦,مدرسة النور,"١٬٢٥٠٫٥٠"\n',
    );
    await takeAll(path, region("ar", "EGP"));
    expect(docs().docs[0]).toMatchObject({ date: "2026-11-03", total: "1250.5", currency: "EGP" });
  });

  it("reads a Brazilian agency's price list", async () => {
    const path = file(
      "tabela de preços.csv",
      "Produto;Preço unitário;Válido de\nLogotipo;R$ 1.500,00;01/10/2026\n",
    );
    await takeAll(path, region("pt", "BRL", "dmy", ","));
    expect(docs().agreements[0]).toMatchObject({
      type: "price",
      item: "Logotipo",
      rate: "1500",
      from: "2026-10-01",
      currency: "BRL",
    });
  });

  it("adds nothing for the same file or an overlapping export, but keeps a double inside one", async () => {
    const where = region("en", "GBP");
    const head = "Invoice No,Invoice Date,Customer,Total\n";
    const one = "S1,01/10/2026,Acorn Ltd,£10.00\n";
    const two = "S2,02/10/2026,Birch Ltd,£20.00\n";
    const path = file("sales invoices a.csv", head + one + two);
    expect((await takeAll(path, where)).result.added).toBe(2);
    expect((await takeAll(path, where)).result.added).toBe(0);
    const later = file("sales invoices b.csv", `${head}${two}S3,03/10/2026,Cedar Ltd,£5.00\n`);
    expect((await takeAll(later, where)).result).toMatchObject({ added: 1, known: 1 });
    const double = file(
      "sales invoices c.csv",
      `${head}S9,03/10/2026,Cedar,£5\nS9,03/10/2026,Cedar,£5\n`,
    );
    expect((await takeAll(double, where)).result.added).toBe(2);
    expect(docs().docs).toHaveLength(5);
  });

  it("remembers the owner's columns for files of the same shape", async () => {
    const where = region("en", "GBP");
    const first = await service.look("w1", file("x1.csv", "Ref A,Who,Sum X\n1,Acorn,10\n"), where);
    expect(first.tables[0]?.sure).toBe(false);
    await service.take(
      "w1",
      first.file,
      [
        {
          sheet: null,
          kind: "payment",
          side: "sale",
          map: { number: 0, party: 1, total: 2 },
        },
      ],
      where,
    );
    const next = await service.look("w1", file("x2.csv", "Ref A,Who,Sum X\n2,Birch,20\n"), where);
    expect(next.tables[0]).toMatchObject({
      remembered: true,
      sure: true,
      kind: "payment",
      map: { number: 0, party: 1, total: 2 },
    });
  });

  it("joins only what is surely one party and asks about the rest", async () => {
    const path = file(
      "customer invoices.csv",
      "Invoice No,Customer,Total\n1,Northwind Traders Ltd,5\n2,NORTHWIND TRADERS LIMITED,6\n3,Northwnd Traders,7\n4,Depot 1,8\n5,Depot 2,9\n",
    );
    await takeAll(path, region("en", "USD"));
    expect(service.parties("w1")).toHaveLength(4);
    const [pair, ...others] = service.maybeSame("w1");
    expect(others).toEqual([]);
    expect(pair && [pair.left.name, pair.right.name].sort()).toEqual([
      "Northwind Traders Ltd",
      "Northwnd Traders",
    ]);
    if (pair) expect(service.settleSame("w1", pair.left.id, pair.right.id, true)).toEqual([]);
    expect(service.parties("w1")).toHaveLength(3);
  });

  it("reads a table on a PDF page and names a scan as a scan", async () => {
    const where = region("en", "USD");
    const path = file(
      "customer invoices.pdf",
      pdf([
        ["Sales of November", 50, 760],
        ["Invoice No", 50, 720],
        ["Invoice Date", 130, 720],
        ["Customer", 230, 720],
        ["Paid", 380, 720],
        ["Total", 480, 720],
        ["P1", 50, 700],
        ["05/11/2026", 130, 700],
        ["Acorn", 230, 700],
        ["Ltd", 264, 700],
        // Nothing paid: the cell is empty and the total must stay the total.
        ["1,250.00", 470, 700],
        ["P2", 50, 680],
        ["06/11/2026", 130, 680],
        ["Birch Ltd", 230, 680],
        ["300.00", 370, 680],
        ["300.00", 475, 680],
      ]),
    );
    await takeAll(path, where);
    expect(docs().docs[0]).toMatchObject({
      number: "P1",
      date: "2026-11-05",
      total: "1250",
      paid: null,
      place: { page: 1, row: 3 },
    });
    expect((await service.look("w1", file("scan.pdf", pdf([])), where)).problem).toBe("scan");
  });

  it("says what is wrong with a file that is no table", async () => {
    const where = region("en", "USD");
    const locked = file("locked.xlsx", Buffer.from("d0cf11e0a1b11ae10000000000000000", "hex"));
    expect((await service.look("w1", locked, where)).problem).toBe("locked");
    expect((await service.look("w1", file("empty.csv", ""), where)).problem).toBe("empty");
    expect((await service.look("w1", file("photo.png", "x"), where)).problem).toBe("unknown");
  });

  it("takes in 20,000 rows within a few seconds and keeps workspaces apart", async () => {
    const lines = Array.from(
      { length: 20_000 },
      (_, index) => `N${index},05/11/2026,Firm ${index % 500},${index}.10`,
    );
    const path = file(
      "sales invoices.csv",
      `Invoice No,Invoice Date,Customer,Total\n${lines.join("\n")}`,
    );
    // The work itself, not the clock: other programs on a busy PC do not count.
    const start = process.cpuUsage();
    expect((await takeAll(path, region("en", "USD"))).result.added).toBe(20_000);
    // GitHub's shared Macs are several times slower than a person's computer.
    const used = process.cpuUsage(start);
    expect((used.user + used.system) / 1000).toBeLessThan(process.env.CI ? 24_000 : 8_000);
    expect(service.sources("w2")).toEqual([]);
  });
});
