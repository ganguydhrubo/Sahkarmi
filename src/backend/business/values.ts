import { money, text } from "./money";

/** Reads what people write in a cell: numbers, dates and currencies of any country. */

const ZEROS = ["٠", "۰", "०", "০", "੦", "૦", "๐", "０"].map((zero) => zero.codePointAt(0) ?? 0);

/** Digits of other scripts as 0 to 9; narrow and hard spaces as a plain space. */
export function plainDigits(value: string): string {
  return value
    .replace(/\p{Nd}/gu, (digit) => {
      const code = digit.codePointAt(0) ?? 0;
      const zero = ZEROS.find((start) => code >= start && code < start + 10);
      return zero === undefined ? digit : String(code - zero);
    })
    .replace(/[\u00a0\u202f\u2009]/g, " ")
    .replace(/\u066b/g, ".")
    .replace(/\u066c/g, ",")
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[\u200e\u200f\u061c]/g, "");
}

/** Short forms of money written before a number. */
const FRONT_WORDS =
  /^(rs|re|inr|us|nz|hk|kr|[nsdi]kr|zł|zl|kč|ft|lei|leu|fr|sfr|tk|rp|rm|ksh|tsh|ush|gh|le|sr|bs|kz|km|rf|fc|cf|fg|ar|br|af|db|din|cfa|fcfa|cfpf|лв|грн|ر|جم|دإ|رس|رق|رع|دك|دب|دع|دت|دم|دج|دأ|لل|لس|रु|টাকা|руб|р)$/iu;
/** One letter is money in several countries, but also a code ("K12"): it needs a space or coins. */
const FRONT_LETTER = /^\s*(R|(?:[KPLQ]|S\/)(?=\s|\d*[.,]\d))/;

export type DecimalMark = "." | ",";

/** The number part of a cell: "₹ 1,23,456.50 Dr" → "1,23,456.50"; null when it is not a number. */
function numberPart(value: string): { digits: string; negative: boolean } | null {
  const plain = plainDigits(value).trim();
  const match = /^([^\d]*?)([-+]?)([^\d.,+-]*)(\d[\d.,' ’]*|[.,]\d+)([^\d]*)$/u.exec(plain);
  if (!match) return null;
  const [, before = "", sign = "", between = "", digits = "", after = ""] = match;
  // Words around a number are only a currency, a unit mark or a sign; "Room 12" is a text.
  const around = `${before}${between}${after}`.replace(/[()\s.%+-]/g, "");
  if (around.length > 5 || (/\p{L}{4,}/u.test(around) && !isCurrencyWord(around))) return null;
  // Letters in front are a currency ("Rs", "USD"), else it is a code like "INV-001" or "A1".
  const front = (`${before}${between}`.match(/[\p{L}\p{M}]+/gu) ?? []).join("");
  const hasSign = /\p{Sc}/u.test(`${before}${between}`);
  const known = isCurrencyWord(front) || FRONT_WORDS.test(front);
  if (front && !hasSign && !known && !(front.length === 1 && FRONT_LETTER.test(plain))) return null;
  const negative =
    sign === "-" ||
    before.trim().endsWith("-") ||
    // "250-" is a minus, "20.–" is a price without coins.
    (/^\s*-/.test(after) && !/[.,]$/.test(digits)) ||
    (`${before}${between}`.includes("(") && after.includes(")"));
  return { digits: digits.replace(/[\s'’]/g, "").replace(/[.,]$/, ""), negative };
}

/** Which mark splits the coins in this column. */
export function decimalMark(values: readonly string[], usual: DecimalMark): DecimalMark {
  let point = 0;
  let comma = 0;
  for (const value of values) {
    const digits = numberPart(value)?.digits;
    if (!digits) continue;
    const lastPoint = digits.lastIndexOf(".");
    const lastComma = digits.lastIndexOf(",");
    if (lastPoint < 0 && lastComma < 0) continue;
    if (lastPoint >= 0 && lastComma >= 0) {
      if (lastPoint > lastComma) point += 5;
      else comma += 5;
      continue;
    }
    const mark = lastPoint >= 0 ? "." : ",";
    const parts = digits.split(mark);
    const tail = parts.at(-1)?.length ?? 0;
    // Two of the same mark, or one with a tail that is not three digits, settle it.
    const groups = parts.length > 2;
    const coinsMark = groups ? (mark === "." ? "," : ".") : tail !== 3 ? mark : null;
    if (coinsMark === ".") point += 2;
    if (coinsMark === ",") comma += 2;
  }
  if (point === comma) return usual;
  return point > comma ? "." : ",";
}

export function readNumber(value: string, mark: DecimalMark): string | null {
  const part = numberPart(value);
  if (!part) return null;
  // "12,50" beside "1,250.00" is no way to write thousands: not guessed.
  const [whole = ""] = part.digits.split(mark);
  const groups = whole.split(mark === "." ? "," : ".");
  if (
    groups.length > 1 &&
    (!/^\d{1,4}$/.test(groups[0] ?? "") ||
      !/^\d{3,4}$/.test(groups.at(-1) ?? "") ||
      groups.slice(1, -1).some((group) => !/^\d{2,4}$/.test(group)))
  ) {
    return null;
  }
  const digits =
    mark === "."
      ? part.digits.replaceAll(",", "")
      : part.digits.replaceAll(".", "").replace(",", ".");
  if (!/^\d*\.?\d+$/.test(digits)) return null;
  const amount = money(digits);
  return text(part.negative ? amount.negated() : amount);
}

const SHORT =
  /\d\s*(k|m|b|l|bn|mn|mio|mrd|mld|lakhs?|lacs?|crores?|million|billion|tys|mln|тыс|млн|bin|mil|万|億|亿|만|억|लाख|करोड़|লাখ|লক্ষ|কোটি)\.?\s*\p{Sc}?$/iu;

/** An amount of money. "12.5K" and "2.5 Cr" are rounded sums, not amounts: they are not read. */
export function readMoney(value: string, mark: DecimalMark): string | null {
  const plain = plainDigits(value).trim();
  if (SHORT.test(plain)) return null;
  const amount = readNumber(value, mark);
  // "1,250.00 Cr" is a credit in many ledgers; "2.5 Cr" is twenty-five million.
  const crore = /\dCr\.?$|\d\s+Cr\.?$/i.test(plain) && !/[.,]\d{2}\s*Cr/i.test(plain);
  return crore && amount !== null && money(amount).abs().lt(1000) ? null : amount;
}

/**
 * Nothing in the column says whether "1,234" is a thousand or one and a bit, and the country's
 * own way would give money with three digits of coins.
 */
export function markUnsure(values: readonly string[], usual: DecimalMark): boolean {
  let open = false;
  for (const value of values) {
    const digits = numberPart(value)?.digits ?? "";
    const marks = digits.match(/[.,]/g) ?? [];
    if (marks.length === 0) continue;
    if (marks.length > 1 || !/[.,]\d{3}$/.test(digits) || digits.startsWith("0")) return false;
    if (marks[0] === usual) open = true;
  }
  return open;
}

export type DateOrder = "dmy" | "mdy" | "ymd";

const MONTHS: Record<string, number> = {};
for (const language of "en hi bn ar de es fr he it ja ko nl pl pt ru tr zh".split(" ")) {
  for (const style of ["long", "short"] as const) {
    const format = new Intl.DateTimeFormat(`${language}-u-ca-gregory-nu-latn`, {
      month: style,
      day: "numeric",
      timeZone: "UTC",
    });
    for (let month = 0; month < 12; month += 1) {
      const name = format
        .formatToParts(new Date(Date.UTC(2024, month, 5)))
        .find((part) => part.type === "month")
        ?.value.toLowerCase()
        .replace(/\.$/, "");
      if (name && !/^\d/.test(name)) MONTHS[name] ??= month + 1;
    }
  }
}

function iso(year: number, month: number, day: number): string | null {
  const full = year < 100 ? (year < 70 ? 2000 : 1900) + year : year;
  if (full < 1950 || full > 2100 || month < 1 || month > 12 || day < 1) return null;
  if (day > new Date(Date.UTC(full, month, 0)).getUTCDate()) return null;
  return `${full}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const NUMERIC_DATE = /^(\d{1,4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,4})\s*日?(?:[ T].*)?$/;

function dayOrMonthFirst(values: readonly string[]) {
  let day = 0;
  let month = 0;
  /** Every one of them can be a year, a month and a day. */
  let yearFirst = true;
  for (const value of values) {
    const match = NUMERIC_DATE.exec(plainDigits(value).trim());
    if (!match || (match[1]?.length ?? 0) > 2) continue;
    if ((match[3]?.length ?? 0) > 2 || Number(match[2]) > 12 || Number(match[3]) > 31) {
      yearFirst = false;
    }
    if (Number(match[1]) > 12) day += 1;
    else if (Number(match[2]) > 12) month += 1;
  }
  return { day, month, yearFirst };
}

/** The column holds dates written day first and dates written month first. */
export const datesMixed = (values: readonly string[], usual: DateOrder): boolean => {
  const { day, month, yearFirst } = dayOrMonthFirst(values);
  return day > 0 && month > 0 && !(usual === "ymd" && yearFirst);
};

/** A date by its look that no calendar has: the row is left out and counted. */
export const brokenDate = (value: string, order: DateOrder): boolean =>
  NUMERIC_DATE.test(plainDigits(value).trim()) && readDate(value, order) === null;

/** Day first or month first, seen from the whole column. */
export function dateOrder(values: readonly string[], usual: DateOrder): DateOrder {
  const { day, month, yearFirst } = dayOrMonthFirst(values);
  if (usual === "ymd" && yearFirst) return "ymd";
  if (day === month) return usual === "ymd" ? "dmy" : usual;
  return day > month ? "dmy" : "mdy";
}

export function readDate(value: string, order: DateOrder): string | null {
  const plain = plainDigits(value).trim();
  const numeric = NUMERIC_DATE.exec(plain);
  if (numeric) {
    const [first, second, third] = [numeric[1], numeric[2], numeric[3]].map(Number) as [
      number,
      number,
      number,
    ];
    if ((numeric[1]?.length ?? 0) > 2) return iso(first, second, third);
    if (order === "ymd" && (numeric[3]?.length ?? 0) <= 2) return iso(first, second, third);
    // A thirteenth month is a day, whatever the rest of the column does.
    const monthFirst = first > 12 ? false : second > 12 ? true : order === "mdy";
    return monthFirst ? iso(third, first, second) : iso(third, second, first);
  }
  const words = plain.toLowerCase().match(/[\p{L}\p{M}]+|\d+/gu);
  if (!words || words.length < 3 || words.length > 7) return null;
  const month = words.map((word) => MONTHS[word]).find(Boolean);
  const numbers = words.filter((word) => /^\d+$/.test(word)).map(Number);
  if (!month || numbers.length < 2) return null;
  const [first = 0, second = 0] = numbers;
  return first > 31 ? iso(first, month, second) : iso(second, month, first);
}

const SYMBOLS: Record<string, string> = {
  "₹": "INR",
  "€": "EUR",
  "£": "GBP",
  "₩": "KRW",
  "₺": "TRY",
  "₽": "RUB",
  "₪": "ILS",
  "৳": "BDT",
  "₦": "NGN",
  "₱": "PHP",
  "₫": "VND",
  "฿": "THB",
  "₴": "UAH",
  R$: "BRL",
  zł: "PLN",
};
let codes: Set<string> | null = null;
const isCode = (word: string) => {
  codes ??= new Set(Intl.supportedValuesOf("currency"));
  return codes.has(word);
};
const isCurrencyWord = (word: string) => isCode(word.toUpperCase()) || /^(fcfa|cfpf)$/i.test(word);

/** The currency named in a cell or a heading; signs shared by countries ("$", "¥") say nothing. */
export function currencyIn(value: string): string | null {
  for (const word of value.match(/\b[A-Z]{3}\b/g) ?? []) if (isCode(word)) return word;
  for (const [symbol, code] of Object.entries(SYMBOLS)) {
    if (/^\w/.test(symbol)) {
      if (new RegExp(`(^|[^\\p{L}])${symbol.replace("$", "\\$")}($|[^\\p{L}])`, "u").test(value)) {
        return code;
      }
    } else if (value.includes(symbol)) return code;
  }
  return null;
}

const DOLLARS: Record<string, string> = {
  US: "USD",
  A: "AUD",
  AU: "AUD",
  C: "CAD",
  CA: "CAD",
  HK: "HKD",
  NZ: "NZD",
  S: "SGD",
  SG: "SGD",
  NT: "TWD",
  MX: "MXN",
};
/** Signs and words several countries share, with the money that uses each. */
const SHARED_SIGNS: Array<[RegExp, RegExp, string | null]> = [
  // A bare "$" away from the dollar countries means the dollar of the United States.
  [/\$|\bdollars?\b/i, /^(USD|CAD|AUD|NZD|SGD|HKD|TWD|MXN|ARS|CLP|COP|UYU|JMD|NAD|DOP)$/, "USD"],
  [/¥|￥|円|元|\byen\b|\byuan\b/i, /^(JPY|CNY)$/, null],
  [/(^|[^\p{L}])kr\.?($|[^\p{L}])/iu, /^(SEK|NOK|DKK|ISK)$/, null],
  [/(^|[^\p{L}])rs\.?($|[^\p{L}])|\brupees?\b|₨/iu, /^(INR|PKR|LKR|NPR|MUR)$/, null],
];

/**
 * The money a cell names: its code, "?" where a mark is there that nothing settles, null where
 * no mark is. `home` is the money of the owner's country.
 */
export function currencyMark(value: string, home: string): string | null {
  const plain = value.trim();
  if (!plain) return null;
  const dollar = /(^|[^A-Z])([A-Z]{1,2}) ?\$/i.exec(plain)?.[2]?.toUpperCase();
  if (dollar && DOLLARS[dollar]) return DOLLARS[dollar];
  const clear = currencyIn(plain);
  if (clear) return clear;
  if (/(^|[^\p{L}])euros?($|[^\p{L}])/iu.test(plain)) return "EUR";
  for (const [sign, own, else_] of SHARED_SIGNS) {
    if (sign.test(plain)) return own.test(home) ? home : (else_ ?? "?");
  }
  return null;
}
