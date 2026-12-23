import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BusinessService } from "./business-service";
import type { Region } from "./importer";
import { regionOf } from "./region";
import { numberStyles } from "./table-reader";

/** Tables of made-up shops that once gave a wrong figure (review of 23 December). */
let folder: string;
let service: BusinessService;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "sums-"));
  service = new BusinessService(folder);
});
afterEach(() => {
  service.close();
  rmSync(folder, { recursive: true, force: true });
});
const TODAY = "2026-12-23";
const india = regionOf("en-IN", "IN");
const german = regionOf("de-DE", "DE");
const add = async (name: string, content: string | Buffer, region: Region = india) => {
  const path = join(folder, name);
  writeFileSync(path, content);
  const { tables } = await service.look("w", path, region);
  const taken = await service.take(
    "w",
    path,
    tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map })),
    region,
  );
  return { ...taken, sure: tables.every((table) => table.sure) };
};
const totals = () =>
  Object.fromEntries(
    service.leaks("w", TODAY).totals.map(({ currency, open }) => [currency, open]),
  );
const checks = () => service.leaks("w", TODAY).findings.map((item) => `${item.check} ${item.open}`);
const HEAD = "Invoice No,Invoice Date,Due Date,Customer";
const DAY = "2026-10-01,2026-10-31";

describe("currencies", () => {
  it("never adds another country's money to the owner's, and leaves out what it cannot tell", async () => {
    const taken = await add(
      "sales invoices.csv",
      `${HEAD},Total,Currency\nS1,${DAY},A,1000,INR\nS2,${DAY},B,1000,US$\nS3,${DAY},C,1000,Euro\nS4,${DAY},D,1000,kr\n`,
    );
    expect(totals()).toEqual({ INR: "1000", USD: "1000", EUR: "1000" });
    expect(taken.skipped).toBe(1);
  });

  it("reads the sign in the cell and in an Excel number format", async () => {
    await add(
      "sales invoices.csv",
      `${HEAD},Total\nS1,${DAY},A,"$1,000.00"\nS2,${DAY},B,"₹1,000.00"\n`,
    );
    expect(totals()).toEqual({ INR: "1000", USD: "1000" });
  });
});

describe("one document, one total", () => {
  it("adds the lines when the column Total is the line's", async () => {
    await add(
      "sales invoices.csv",
      `${HEAD},Item,Quantity,Unit Price,Total\nS1,${DAY},A,Pen,10,5,50\nS1,${DAY},A,Book,2,100,200\nS2,${DAY},B,Pen,10,5,50\nS2,${DAY},B,Cup,1,50,50\n`,
    );
    expect(checks()).toEqual(["unpaid 250", "unpaid 100"]);
  });

  it("keeps the document's total when it stands on every line", async () => {
    await add(
      "sales invoices.csv",
      `${HEAD},Item,Quantity,Unit Price,Total\nS1,${DAY},A,Pen,10,5,250\nS1,${DAY},A,Book,2,100,250\n`,
    );
    expect(checks()).toEqual(["unpaid 250"]);
  });

  it("does not take a payment off twice beside Amount Due", async () => {
    await add(
      "sales invoices.csv",
      `${HEAD},Total,Amount Paid,Amount Due\nS1,${DAY},A,1000,400,600\n`,
    );
    expect(checks()).toEqual(["unpaid 600"]);
  });

  it("uses Amount Due when there is no total", async () => {
    await add("sales invoices.csv", `${HEAD},Amount Paid,Amount Due\nS1,${DAY},A,400,600\n`);
    expect(checks()).toEqual(["unpaid 600"]);
  });

  it.each(["Paid", "Bezahlt", "已付", "भुगतान किया"])(
    "owes nothing when the status is %s",
    async (word) => {
      await add(
        "sales invoices.csv",
        `${HEAD},Total,Status\nS1,${DAY},A,1000,${word}\nS2,${DAY},B,300,Not paid\nS3,${DAY},B,50,Partially paid\n`,
      );
      expect(checks()).toEqual(["unpaid 300", "unpaid 50"]);
    },
  );

  it("takes no sum row for a record", async () => {
    const taken = await add(
      "sales invoices.csv",
      `${HEAD},Item,Quantity,Unit Price,Amount\nS1,${DAY},A,Pen,10,5,50\nS1,${DAY},A,Book,2,100,200\n,,,,Total,,,250\n`,
    );
    expect(checks()).toEqual(["unpaid 250"]);
    expect(taken.skipped).toBe(1);
    const paid = await add(
      "supplier payments.csv",
      "Payment No,Payment Date,Supplier,Against Invoice,Total\nP1,2026-10-05,X,B1,400\nTotal,,,,400\n",
    );
    expect(paid).toMatchObject({ added: 1, skipped: 1 });
  });

  it("adds tax given as a rate, with or without its sign", async () => {
    for (const [name, heading] of [
      ["one", "GST %"],
      ["two", "GST"],
    ]) {
      await add(
        `sales invoices ${name}.csv`,
        `${HEAD},Item,Quantity,Unit Price,${heading}\n${name},${DAY},A,Pen,10,100,18\n`,
      );
    }
    expect(checks()).toEqual(["unpaid 1180", "unpaid 1180"]);
  });
});

describe("files that overlap", () => {
  const first = `${HEAD},Total,Paid\nS1,${DAY},A,500,0\n`;
  it("believes the newer file, and loses nothing when the older goes", async () => {
    const old = await add("sales invoices october.csv", first);
    await add(
      "sales invoices november.csv",
      `${HEAD},Total,Paid\nS1,${DAY},A,500,500\nS2,${DAY},A,70,0\n`,
    );
    expect(checks()).toEqual(["unpaid 70"]);
    service.removeSource("w", old.source?.id ?? "");
    expect(checks()).toEqual(["unpaid 70"]);
  });

  it("keeps an invoice that both files hold when the first is removed", async () => {
    const old = await add("sales invoices october.csv", first);
    await add(
      "sales invoices november.csv",
      `${HEAD},Total,Paid\nS1,${DAY},A,500,0\nS2,${DAY},A,70,0\n`,
    );
    service.removeSource("w", old.source?.id ?? "");
    expect(totals()).toEqual({ INR: "570" });
  });

  it("counts money the owner typed once when its payment comes in a file", async () => {
    await add("sales invoices.csv", `${HEAD},Total\nS1,${DAY},A,500\n`);
    const id = service.leaks("w", TODAY).findings[0]?.id ?? "";
    service.settleFinding("w", id, { state: "claim-sent", recovered: "200" }, TODAY);
    expect(checks()).toEqual(["unpaid 300"]);
    await add(
      "customer payments.csv",
      "Payment No,Payment Date,Customer,Against Invoice,Total\nR1,2026-11-05,A,S1,200\n",
    );
    expect(checks()).toEqual(["unpaid 300"]);
  });

  it("holds an agreement once, and only its highest step reached", async () => {
    const head = "Supplier,Rebate %,Minimum value,Valid from,Valid until\n";
    const steps = "Acme,1,1000,2026-01-01,2026-11-30\nAcme,3,5000,2026-01-01,2026-11-30\n";
    await add("rebate agreement supplier.csv", head + steps);
    await add(
      "rebate agreement supplier new.csv",
      `${head}${steps}Beta,2,10,2026-01-01,2026-11-30\n`,
    );
    await add(
      "purchase invoices.csv",
      "Invoice No,Invoice Date,Supplier,Total\nB1,2026-10-01,Acme,6000\n",
    );
    expect(checks()).toEqual(["rebate 180"]);
  });
});

describe("numbers and dates", () => {
  it("asks when nothing settles 1,234, and reads it as a thousand", async () => {
    const taken = await add(
      "Ausgangsrechnungen.csv",
      "Rechnungsnummer;Rechnungsdatum;Fällig am;Kunde;Gesamtbetrag\nS1;01.10.2026;31.10.2026;A;1,234\nS2;01.10.2026;31.10.2026;B;2,500\n",
      german,
    );
    expect(taken.sure).toBe(false);
    expect(totals()).toEqual({ EUR: "3734" });
  });

  it("leaves out and counts what is written in no known way", async () => {
    const taken = await add(
      "sales invoices.csv",
      `${HEAD},Total\nS1,${DAY},A,"1,250.00"\nS2,${DAY},B,"12,50"\nS3,${DAY},C,12.5K\nS4,${DAY},D,₹2.5 Cr\nS5,2026-13-45,2026-10-31,E,"9,000.00"\nS6,${DAY},F,"100.00 Cr"\n`,
    );
    expect(checks()).toEqual(["unpaid 1250", "unpaid 100"]);
    expect(taken.skipped).toBe(4);
  });

  it("reads a year first where the country writes it first, and asks when a column mixes orders", async () => {
    const japan = regionOf("ja-JP", "JP");
    await add("sales invoices.csv", `${HEAD},Total\nS1,26/10/01,26/10/31,A,500\n`, japan);
    expect(service.leaks("w", TODAY).findings[0]?.date).toBe("2026-10-31");
    const mixed = await add(
      "sales invoices mixed.csv",
      `${HEAD},Total\nM1,25/04/2026,25/05/2026,A,500\nM2,04/25/2026,05/25/2026,A,600\n`,
    );
    expect(mixed).toMatchObject({ sure: false, added: 2, skipped: 0 });
  });
});

describe("payments and credits", () => {
  it("shares one payment out over the invoices it names", async () => {
    await add("sales invoices.csv", `${HEAD},Total\nS1,${DAY},A,200\nS2,${DAY},A,200\n`);
    await add(
      "customer payments.csv",
      'Payment No,Payment Date,Customer,Against Invoice,Total\nR1,2026-11-05,A,"S1, S2",300\n',
    );
    expect(checks()).toEqual(["unpaid 100"]);
  });

  it("takes no credit of another currency off", async () => {
    await add("sales invoices.csv", `${HEAD},Total,Currency\nS1,${DAY},A,1000,USD\n`);
    await add(
      "sales credit notes.csv",
      "Credit Note No,Date,Customer,Against Invoice,Total,Currency\nC1,2026-11-05,A,S1,1000,INR\n",
    );
    expect(totals()).toEqual({ USD: "1000" });
  });
});

it("reads the currency of an Excel cell from its number format", () => {
  const { marks, dates } = numberStyles(
    `<styleSheet><numFmts><numFmt numFmtId="170" formatCode="#,##0.00\\ [$€-407]"/><numFmt numFmtId="171" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="172" formatCode="[$-409]d-mmm-yy"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="170"/><xf numFmtId="171"/><xf numFmtId="172"/></cellXfs></styleSheet>`,
  );
  expect([...marks]).toEqual([
    [1, "€"],
    [2, "$"],
  ]);
  expect([...dates]).toEqual([3]);
});
