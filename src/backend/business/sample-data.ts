import type { Side, TableKind } from "../../shared/business";
import { addDays } from "./rhythm";
import type { NewCell } from "./sheet-file";

const n = (number: string): NewCell => ({ number });

/**
 * A small made-up business of no trade and no country: one bill above its order, one bill that is
 * there twice, one customer who has not paid. The figures are in the owner's own currency.
 */
export function sampleSheets(
  word: string,
  today: string,
): Array<{ name: string; kind: TableKind; side: Side; rows: NewCell[][] }> {
  const day = (back: number): NewCell => ({ date: addDays(today, -back) });
  const [supplier, other, customer, item] = ["A", "B", "C", "1"].map((mark) => `${word} ${mark}`);
  const [from = "", second = "", buyer = "", goods = ""] = [supplier, other, customer, item];
  const lines = ["Date", "Supplier", "Item", "Quantity", "Unit price"];
  return [
    {
      ...{ name: "Orders", kind: "order", side: "purchase" },
      rows: [
        ["Order No", ...lines],
        ["O-1", day(60), from, goods, n("100"), n("18")],
      ],
    },
    {
      ...{ name: "Bills", kind: "invoice", side: "purchase" },
      rows: [
        ["Invoice No", ...lines, "Reference"],
        // Rows of one number that follow each other are one bill; apart they are two.
        ["B-2", day(40), second, goods, n("10"), n("9"), null],
        ["B-1", day(50), from, goods, n("100"), n("20"), "O-1"],
        ["B-2", day(40), second, goods, n("10"), n("9"), null],
      ],
    },
    {
      ...{ name: "Invoices", kind: "invoice", side: "sale" },
      rows: [
        ["Invoice No", "Date", "Customer", "Total", "Paid", "Due date"],
        ["S-1", day(45), buyer, n("500"), n("150"), day(15)],
      ],
    },
  ];
}
