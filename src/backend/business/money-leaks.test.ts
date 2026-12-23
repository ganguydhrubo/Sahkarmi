import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { businessDesk } from "./business-desk";
import { BusinessService } from "./business-service";
import type { Region } from "./importer";
import { regionOf } from "./region";

/** From a file to a finding and its whole life, with made-up businesses in several countries. */
let folder: string;
let service: BusinessService;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "leaks-"));
  service = new BusinessService(folder);
});
afterEach(() => {
  service.close();
  rmSync(folder, { recursive: true, force: true });
});
const TODAY = "2026-12-23";
const add = async (name: string, content: string, region: Region, workspace = "w1") => {
  const path = join(folder, name);
  writeFileSync(path, content);
  const { tables } = await service.look(workspace, path, region);
  return service.take(
    workspace,
    path,
    tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map })),
    region,
  );
};
const german = regionOf("de-DE", "DE");
const kenyan = regionOf("en-KE", "KE");
const open = (workspace = "w1") =>
  service.leaks(workspace, TODAY).findings.map((item) => [item.check, item.open, item.state]);

describe("the life of a finding", () => {
  it("knows how a region writes dates, numbers and money", () => {
    expect(german).toEqual({
      language: "de",
      dateOrder: "dmy",
      decimalMark: ",",
      currency: "EUR",
    });
    expect(regionOf("en-US", "US")).toMatchObject({ dateOrder: "mdy", currency: "USD" });
    expect(regionOf("ja-JP", "JP")).toMatchObject({ dateOrder: "ymd", currency: "JPY" });
    expect(regionOf("pt-BR", "BR")).toMatchObject({ decimalMark: ",", currency: "BRL" });
  });

  const orders =
    "Bestellnummer;Datum;Lieferant;Artikel;Menge;Preis\nB-1;01.10.2026;Adler Stahl GmbH;Profil;100;18,00\n";
  const bills =
    "Rechnungsnummer;Datum;Lieferant;Bestellung;Artikel;Menge;Preis\nR-1;05.10.2026;Adler Stahl;B-1;Profil;100;20,00\n";

  it("reads the files, finds 200, and the same files again add nothing", async () => {
    await add("Bestellungen Einkauf.csv", orders, german);
    await add("Eingangsrechnungen.csv", bills, german);
    expect(open()).toEqual([["price-above", "200", "possible"]]);
    const before = service.leaks("w1", TODAY);
    await add("Eingangsrechnungen.csv", bills, german);
    await add("Eingangsrechnungen Kopie.csv", bills, german);
    expect(service.leaks("w1", TODAY).findings.map((item) => item.id)).toEqual(
      before.findings.map((item) => item.id),
    );
    expect(before.totals).toEqual([{ currency: "EUR", open: "200", recovered: "0" }]);
    // Another workspace sees nothing of it.
    expect(open("w2")).toEqual([]);
  });

  it("keeps what the owner said, counts what came back, and takes no wrong amounts", async () => {
    await add("Bestellungen Einkauf.csv", orders, german);
    await add("Eingangsrechnungen.csv", bills, german);
    const id = service.leaks("w1", TODAY).findings[0]?.id ?? "";
    service.settleFinding("w1", id, { state: "claim-sent" }, TODAY);
    const part = service.settleFinding(
      "w1",
      id,
      { state: "part-recovered", recovered: "80.10" },
      TODAY,
    );
    expect(part.totals).toEqual([{ currency: "EUR", open: "119.9", recovered: "80.1" }]);
    service.close();
    service = new BusinessService(folder);
    expect(open()).toEqual([["price-above", "119.9", "part-recovered"]]);
    const all = service.settleFinding("w1", id, { state: "recovered" }, TODAY);
    expect(all.totals).toEqual([{ currency: "EUR", open: "0", recovered: "200" }]);
    expect(() =>
      service.settleFinding("w1", id, { state: "possible", recovered: "-5" }, TODAY),
    ).toThrow();
    const none = service.settleFinding("w1", id, { state: "not-a-fault" }, TODAY);
    expect(none.totals).toEqual([]);
  });

  it("a followed invoice that is paid in a newer file counts as recovered", async () => {
    const register = (paid: string) =>
      `Invoice No,Invoice Date,Due Date,Customer,Total Amount,Paid\nK1,01/10/2026,31/10/2026,Mara Clinic,KSh 12500,${paid}\n`;
    await add("Sales invoices.csv", register("0"), kenyan);
    const [finding] = service.leaks("w1", TODAY).findings;
    expect(finding).toMatchObject({ check: "unpaid", open: "12500", currency: "KES" });
    service.settleFinding("w1", finding?.id ?? "", { state: "confirmed" }, TODAY);
    await add("Sales invoices.csv", register("12500"), kenyan);
    expect(open()).toEqual([["unpaid", "0", "recovered"]]);
  });

  it.each([
    ["en", "Order No,Customer,Total", "Payment No,Invoice No,Customer,Amount"],
    ["de", "Bestellnummer,Kunde,Gesamt", "Zahlung Nr,Rechnungsnummer,Kunde,Betrag"],
    ["es", "Pedido,Cliente,Total", "Pago,Factura,Cliente,Importe"],
    ["fr", "Commande,Client,Total TTC", "Règlement,Facture,Client,Montant"],
    ["ja", "注文番号,得意先,合計", "入金番号,請求書番号,得意先,金額"],
    ["ar", "رقم الطلب,العميل,الإجمالي", "رقم الدفعة,رقم الفاتورة,العميل,المبلغ"],
    ["hi", "ऑर्डर संख्या,ग्राहक,कुल", "भुगतान संख्या,चालान संख्या,ग्राहक,राशि"],
    ["tr", "Sipariş No,Müşteri,Toplam", "Ödeme No,Fatura No,Müşteri,Tutar"],
  ])(
    "knows an order's number and what a payment is for (%s)",
    async (_language, order, payment) => {
      const read = async (name: string, head: string, row: string) => {
        const path = join(folder, name);
        writeFileSync(path, `${head}\n${row}\n`);
        return (await service.look("w1", path, kenyan)).tables[0]?.map;
      };
      expect(await read("sale orders.csv", order, "A-1,Mara,100")).toMatchObject({ number: 0 });
      expect(await read("sale payments.csv", payment, "Z-1,F-1,Mara,100")).toMatchObject({
        number: 0,
        ref: 1,
      });
    },
  );

  it("keeps the owner's word when two spellings are joined", async () => {
    await add(
      "Sales invoices.csv",
      "Invoice No,Due Date,Customer,Total Amount\n1,31/10/2026,Mara Clinic,100\n2,31/10/2026,Mara Clinik,50\n",
      kenyan,
    );
    const { findings } = service.leaks("w1", TODAY);
    const second = findings.find((item) => item.party === "Mara Clinik");
    service.settleFinding("w1", second?.id ?? "", { state: "looking" }, TODAY);
    const [pair] = service.maybeSame("w1");
    const [keep, other] =
      pair?.left.name === "Mara Clinic" ? [pair.left, pair.right] : [pair?.right, pair?.left];
    service.settleSame("w1", keep?.id ?? "", other?.id ?? "", true);
    expect(service.leaks("w1", TODAY).findings.map((item) => [item.party, item.state])).toEqual([
      ["Mara Clinic", "possible"],
      ["Mara Clinic", "looking"],
    ]);
  });

  it("takes the owner's limits, and refuses nonsense", () => {
    expect(service.leakSettings("w1")).toEqual({ pricePercent: "0.5", coins: "1" });
    service.leakSettings("w1", { pricePercent: "2", coins: "0" });
    expect(service.leakSettings("w1").pricePercent).toBe("2");
    expect(() => service.leakSettings("w1", { pricePercent: "-1", coins: "0" })).toThrow();
  });
});

describe("a coworker asks for the figures", () => {
  const call = { botId: "b", workspaceId: "w1", turnId: null };
  const desk = (known = true) =>
    businessDesk({
      enabled: () => true,
      known: () => known,
      leaks: async (workspace) => service.leaks(workspace, TODAY),
      look: (workspace, file) => service.look(workspace, file, kenyan),
      take: (workspace, file, choices) => service.take(workspace, file, choices, kenyan),
      mayRead: (_bot, path) => path.startsWith(folder),
      folder: () => folder,
    });
  const said = async (action: string, input: object, known = true) => {
    const answer = await desk(known).actions[action]?.(call, input as Record<string, unknown>);
    return typeof answer === "string" ? answer : (answer?.text ?? "");
  };

  it("adds a clear file from its own folder and gives the overdue amounts by code", async () => {
    writeFileSync(
      join(folder, "Sales invoices.csv"),
      "Invoice No,Invoice Date,Due Date,Customer,Total Amount,Paid\nA1,01/10/2026,31/10/2026,Lake Shop,1000.10,400\nA2,01/12/2026,31/12/2026,Hill Shop,70,0\n",
    );
    expect(await said("business_owed", {}, false)).toContain("No business files");
    expect(await said("business_add", { path: "Sales invoices.csv" })).toContain("Added 2 records");
    const owed = await said("business_owed", {});
    expect(owed).toContain("Lake Shop: 600.1 KES open on A1, due 2026-10-31");
    expect(owed).not.toContain("Hill Shop");
  });

  it("does not read a file outside its folders", async () => {
    await expect(said("business_add", { path: join(tmpdir(), "x.csv") })).rejects.toThrow(
      "Only a file in your own folder",
    );
  });
});
