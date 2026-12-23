import type { Place } from "../../../shared/business";
import { language } from "../preferences";
import { moneyWord } from "./money-words";

/** Decimal text in the reader's own writing. The text goes in whole: nothing is rounded. */
export function amountText(value: string, currency: string | null): string {
  const digits = Math.min(20, value.split(".")[1]?.length ?? 0);
  const options: Intl.NumberFormatOptions = currency
    ? { style: "currency", currency, currencyDisplay: "narrowSymbol" }
    : {};
  try {
    const usual = new Intl.NumberFormat(language(), options).resolvedOptions();
    const least = usual.minimumFractionDigits ?? 0;
    return new Intl.NumberFormat(language(), {
      ...options,
      // A round sum is written without empty coins.
      minimumFractionDigits: digits === 0 ? 0 : Math.max(least, digits),
      maximumFractionDigits: Math.max(least, digits),
    }).format(value as Intl.StringNumericLiteral);
  } catch {
    return [value, currency].filter(Boolean).join(" ");
  }
}

/** Minutes as hours with one digit. */
export const hoursText = (minutes: number): string =>
  new Intl.NumberFormat(language(), { maximumFractionDigits: 1 }).format(minutes / 60);

export function dayText(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  return new Intl.DateTimeFormat(language(), { dateStyle: "medium", timeZone: "UTC" }).format(day);
}

export const fileName = (path: string) => path.split(/[/\\]/).pop() ?? path;

/** "sales.xlsx · May · D14", as the program that opens the file shows it. */
export const placeText = (place: Place): string =>
  [
    fileName(place.file),
    place.sheet,
    place.row ? `${place.column ?? ""}${place.row}` : null,
    place.page ? `PDF ${place.page}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

export const partyText = (party: string) => party || moneyWord("field:party");
