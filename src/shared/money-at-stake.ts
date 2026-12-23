/** Money words that stand beside a number without being one of the world's currency codes. */
const SIGNS =
  "[$€£¥₹₽₩₺₪฿₫₴₦৳]|Rs\\.?|zł|kr\\.?|CHF|R\\$|د\\.إ|ر\\.س|টাকা|রুপি|रुपये|रुपए|रु\\.?|euros?|dollars?|rupees?|taka|pounds?|円|元|원";
const TIMES: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  lakh: 1e5,
  lac: 1e5,
  लाख: 1e5,
  লাখ: 1e5,
  লক্ষ: 1e5,
  million: 1e6,
  mio: 1e6,
  mln: 1e6,
  mn: 1e6,
  m: 1e6,
  bn: 1e9,
  billion: 1e9,
  mrd: 1e9,
  mld: 1e9,
  млн: 1e6,
  тыс: 1e3,
  万: 1e4,
  만: 1e4,
  億: 1e8,
  亿: 1e8,
  억: 1e8,
  cr: 1e7,
  crore: 1e7,
  करोड़: 1e7,
  কোটি: 1e7,
};
const NUMBER = "\\d(?:(?:[\\d.,'’\\u00a0\\u202f]| (?=\\d{3}(?!\\d)))*\\d)?";
/** Not the start of a name: "ALL2000.csv" is no amount in lek. */
const ENDS = "(?![\\p{L}\\d]|\\.\\p{L})";
const BIG_WORDS = Object.keys(TIMES)
  .flatMap((word) => [
    ...new Set([word, word.toUpperCase(), word[0]?.toUpperCase() + word.slice(1)]),
  ])
  .sort((left, right) => right.length - left.length);
const BIG = `(?:\\s?(${BIG_WORDS.join("|")})\\.?(?![\\p{L}\\p{M}]))?`;

let codes: string | null = null;
function currencyCodes(): string {
  codes ??= Intl.supportedValuesOf("currency").join("|");
  return codes;
}

/** Bengali, Hindi and Arabic digits as 0 to 9. */
function plainDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (digit) => {
    const code = digit.codePointAt(0) ?? 48;
    // Every script keeps its ten digits in a row; its zero is found by stepping back.
    let zero = code;
    while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && code - zero < 9) zero -= 1;
    return String(code - zero);
  });
}

/** "1.234,50", "1,23,456.78" and "1 234,50" as a number; good enough to compare with a limit. */
function numberIn(written: string): number {
  const bare = written.replace(/['’ \u00a0\u202f]/g, "");
  const last = Math.max(bare.lastIndexOf("."), bare.lastIndexOf(","));
  const after = bare.length - last - 1;
  const mark = bare[last];
  const both = bare.includes(".") && bare.includes(",");
  // A mark with three digits after it parts thousands, unless the other mark came before it.
  const decimal =
    last >= 0 &&
    (both || ((after !== 3 || /^0[.,]/.test(bare)) && bare.indexOf(mark ?? "") === last))
      ? last
      : -1;
  const whole = (decimal < 0 ? bare : bare.slice(0, decimal)).replace(/[.,]/g, "");
  return Number(`${whole}.${decimal < 0 ? "0" : bare.slice(decimal + 1)}`);
}

/**
 * F1 point 6: the largest amount of money a text names, whatever its currency (0: none). Only
 * numbers beside a currency count: a phone number or a year is no money. Plain code, no AI.
 */
export function largestMoney(text: string): number {
  const plain = plainDigits(text);
  const money = `(?:(?<![\\p{L}])(?:${SIGNS}|${currencyCodes()})(?![\\p{Lu}]))`;
  let most = 0;
  const take = (written = "", times = "") => {
    const value = numberIn(written) * (TIMES[times.toLowerCase()] ?? 1);
    if (Number.isFinite(value) && value > most) most = value;
  };
  for (const match of plain.matchAll(new RegExp(`${money}\\s?(${NUMBER})${BIG}${ENDS}`, "gu"))) {
    take(match[1], match[2]);
  }
  for (const match of plain.matchAll(new RegExp(`(${NUMBER})${BIG}\\s?${money}`, "gu"))) {
    take(match[1], match[2]);
  }
  return most;
}

/** The result needs a second coworker's look: its money is above the owner's limit (0: off). */
export const needsSecondLook = (text: string, limit: number | undefined): boolean =>
  Boolean(limit && limit > 0 && largestMoney(text) > limit);
