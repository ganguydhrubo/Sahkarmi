import { describe, expect, it } from "vitest";
import { coins, money, sum, text } from "./money";
import { currencyIn, dateOrder, decimalMark, readDate, readNumber } from "./values";

describe("money", () => {
  it("adds without the error of JavaScript numbers", () => {
    expect(text(sum(["0.1", "0.2"]))).toBe("0.3");
    expect(text(coins(money("10.005"), "USD"))).toBe("10.01");
    expect(text(coins(money("10.5"), "JPY"))).toBe("11");
    expect(text(coins(money("1.23456"), "KWD"))).toBe("1.235");
  });
});

describe("numbers as people write them", () => {
  it.each([
    ["₹ 1,23,456.50", ".", "123456.5"],
    ["1.234,56 €", ",", "1234.56"],
    ["1 234,56", ",", "1234.56"],
    ["CHF 1’234.50", ".", "1234.5"],
    ["(500.00)", ".", "-500"],
    ["-45", ".", "-45"],
    ["250-", ".", "-250"],
    ["15%", ".", "15"],
    // South Africa, Botswana, Zambia, Peru, Senegal, Sweden, Switzerland, Saudi Arabia.
    ["R 900.00", ".", "900"],
    ["R1 250", ".", "1250"],
    ["P 75.50", ".", "75.5"],
    ["K1,200.00", ".", "1200"],
    ["S/ 45.90", ".", "45.9"],
    ["12 500 FCFA", ",", "12500"],
    ["FCFA 12 500", ",", "12500"],
    ["Skr 80,50", ",", "80.5"],
    ["Fr. 20.–", ".", "20"],
    ["ر.س. 300", ".", "300"],
  ] as const)("%s", (written, mark, value) => {
    expect(readNumber(written, mark)).toBe(value);
  });

  it("leaves words and codes alone", () => {
    for (const word of [
      "Room 12",
      "INV-001",
      "A1",
      "K12",
      "P7",
      "",
      "12/11/2026",
      "Block 4 North",
    ]) {
      expect(readNumber(word, ".")).toBeNull();
    }
  });

  it("finds the coin mark from the column, else from the region", () => {
    expect(decimalMark(["1.234", "12,50"], ".")).toBe(",");
    expect(decimalMark(["1,234", "2,345,678"], ",")).toBe(".");
    expect(decimalMark(["1.234"], ",")).toBe(",");
  });
});

describe("dates", () => {
  it("settles day or month first from the whole column", () => {
    expect(dateOrder(["03/11/2026", "25/11/2026"], "mdy")).toBe("dmy");
    expect(dateOrder(["03/11/2026", "11/25/2026"], "dmy")).toBe("mdy");
    expect(dateOrder(["03/11/2026"], "mdy")).toBe("mdy");
  });

  it("reads numbers and month names, and refuses a day that does not exist", () => {
    expect(readDate("3-Nov-26", "dmy")).toBe("2026-11-03");
    expect(readDate("November 3, 2026", "mdy")).toBe("2026-11-03");
    expect(readDate("3 novembre 2026", "dmy")).toBe("2026-11-03");
    expect(readDate("2026-11-03T10:00:00", "dmy")).toBe("2026-11-03");
    expect(readDate("31/02/2026", "dmy")).toBeNull();
    expect(readDate("1.5", "dmy")).toBeNull();
  });
});

it("knows a currency only where it is clear", () => {
  expect(currencyIn("Total (EUR)")).toBe("EUR");
  expect(currencyIn("৳ 500")).toBe("BDT");
  expect(currencyIn("$ 500")).toBeNull();
  expect(currencyIn("R$ 500")).toBe("BRL");
});
