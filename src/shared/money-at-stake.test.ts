import { describe, expect, it } from "vitest";
import { largestMoney, needsSecondLook } from "./money-at-stake";

describe("money at stake (F1 point 6)", () => {
  it.each([
    ["Total €1.234,50 for March", 1234.5],
    ["Owed: ₹1,23,456.78 and ₹500", 123456.78],
    ["1 234,50 EUR", 1234.5],
    ["$1,200 today", 1200],
    ["CHF 12'500.00", 12500],
    ["USD 0.500", 0.5],
    ["বকেয়া ৳৫০,০০০", 50000],
    ["कुल ₹2.5 लाख", 250000],
    ["about 3 million dollars", 3_000_000],
    ["a loan of $1.5M", 1_500_000],
    ["$2bn in all", 2_000_000_000],
    ["₹2.5 Cr", 25_000_000],
    ["€3 Mio.", 3_000_000],
    ["$40 more than planned", 40],
    ["Rs. 750 due", 750],
    ["¥120000", 120000],
  ])("reads %s", (text, value) => expect(largestMoney(text)).toBeCloseTo(value, 2));

  it("takes no year, phone number, count or file name for money", () => {
    expect(largestMoney("In 2026 call +91 98300 00000 about 4500 rows in ALL2000.csv")).toBe(0);
  });

  it("asks only above the owner's limit, and never while it is off", () => {
    expect(needsSecondLook("Pay €900", 1000)).toBe(false);
    expect(needsSecondLook("Pay €1,000.01", 1000)).toBe(true);
    expect(needsSecondLook("Pay €9,000,000", 0)).toBe(false);
    expect(needsSecondLook("Pay €9,000,000", undefined)).toBe(false);
  });
});
