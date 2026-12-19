export type SeasonPhase = "christmas" | "countdown" | "newyear";

// Numeric local dates deliberately avoid UTC conversion at the edges.
const launch = 20261219;
const afterChristmas = 20261226;
const newYear = 20270101;
const end = 20270105;
export const dismissalKey = "sahkarmi:season:2026-27:closed";

export function seasonPhaseFor(now: Date): SeasonPhase | null {
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (!(day >= launch && day < end)) return null;
  return day < afterChristmas ? "christmas" : day < newYear ? "countdown" : "newyear";
}

export function seasonTime(now: Date) {
  const hours = now.getHours();
  const remaining = Math.ceil((new Date(2027, 0, 1).getTime() - now.getTime()) / 60000);
  return {
    night: hours < 6 || hours >= 17,
    days: 32 - now.getDate(),
    hours: Math.floor(remaining / 60),
    minutes: remaining % 60,
    next: 60000 - now.getSeconds() * 1000 - now.getMilliseconds(),
  };
}
