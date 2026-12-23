import { Decimal } from "decimal.js";

/**
 * Every amount, rate and total of Part F goes through here. Amounts are kept as decimal text; a
 * JavaScript number is never used for money.
 */
const Money = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Amount = Decimal;

export const money = (value: string | number | Decimal | null | undefined): Amount =>
  new Money(value === null || value === undefined || value === "" ? 0 : value);

export const sum = (values: Iterable<string | Amount | null | undefined>): Amount => {
  let total = money(0);
  for (const value of values) total = total.plus(money(value));
  return total;
};

/** Plain decimal text, without an exponent and without tail zeros. */
export const text = (value: Amount): string => value.toFixed();

/** Digits after the point for a currency (0 for yen, 2 for most, 3 for the dinars). */
export function coinDigits(currency: string | null): number {
  if (!currency) return 2;
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** Rounded to the smallest coin of the currency. */
export const coins = (value: Amount, currency: string | null): Amount =>
  value.toDecimalPlaces(coinDigits(currency));

export const smallestCoin = (currency: string | null): Amount =>
  money(10).pow(-coinDigits(currency));
