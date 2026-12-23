import { type Amount, money, sum } from "./money";

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

export function middleAmount(values: readonly Amount[]): Amount {
  const sorted = [...values].sort((left, right) => left.comparedTo(right));
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? money(0);
  return sorted.length % 2 ? upper : upper.plus(sorted[middle - 1] ?? 0).dividedBy(2);
}

export const average = (values: readonly Amount[]): Amount =>
  values.length ? sum(values).dividedBy(values.length) : money(0);

/** The usual days between two orders. */
export const usualGap = (days: readonly string[]): number =>
  median(days.slice(1).map((day, index) => daysBetween(days[index] ?? day, day)));

/** Far from the usual: beyond the outer fence of the quarters, and at least twice or half of it. */
export function isOdd(value: Amount, before: readonly Amount[], width: number): boolean {
  if (before.length < 8) return false;
  const sorted = [...before].sort((left, right) => left.comparedTo(right));
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? money(0);
  const [low, high] = [at(0.25), at(0.75)];
  const spread = high.minus(low);
  const middle = middleAmount(before);
  return (
    (value.gt(high.plus(spread.times(width))) && value.gt(middle.times(2))) ||
    (value.lt(low.minus(spread.times(width))) && value.lt(middle.dividedBy(2)))
  );
}

/** Where a period ends when the days that are left go like the days that are gone. */
export function pace(target: Amount, done: Amount, gone: number, all: number) {
  const perDay = done.dividedBy(gone);
  const end = perDay.times(all);
  const left = all - gone;
  return {
    perDay,
    end,
    short: target.minus(end),
    needed: left > 0 ? target.minus(done).dividedBy(left) : null,
  };
}

/** Days from `from` to `to`, both counted, that fall on a day this business sells. */
export function sellingDays(from: string, to: string, weekdays: ReadonlySet<number>): number {
  let count = 0;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (weekdays.has(new Date(day).getUTCDay())) count += 1;
  }
  return count;
}

/** The days of the week with sales in the records; Monday to Friday when there are too few. */
export function weekdaysOf(days: readonly string[]): Set<number> {
  if (days.length < 20) return new Set([1, 2, 3, 4, 5]);
  const counts = new Map<number, number>();
  for (const day of days) {
    const weekday = new Date(day).getUTCDay();
    counts.set(weekday, (counts.get(weekday) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n >= days.length * 0.04).map(([day]) => day));
}
