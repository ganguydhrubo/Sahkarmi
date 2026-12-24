/**
 * Latin digits in every app language (reviewer, 20 Dec): Bangla and Arabic times came out in
 * their own digits ("৯:২৮ AM") beside counts in Latin digits on the same screen. Every date,
 * time and number formatter here gets Latin digits unless the caller asks for another system.
 * Runs once, before the app's first module.
 *
 * Making a formatter takes about a millisecond and one screen asks for dozens of the same, so
 * each kind is made once and handed out again (A7). A formatter never changes; one for dates
 * belongs to the PC's time zone, so a PC that travels gets new ones.
 */
const latin = <T extends object | undefined>(options: T) =>
  ({ numberingSystem: "latn", ...options }) as T;

const made = new Map<string, object>();
const zone = () => {
  const year = new Date().getFullYear();
  return [0, 6].map((month) => new Date(year, month, 1).getTimezoneOffset()).join();
};

for (const name of ["DateTimeFormat", "NumberFormat", "RelativeTimeFormat"] as const) {
  const Base = Intl[name] as unknown as new (locales?: unknown, options?: object) => object;
  const Latin = function (this: unknown, locales?: unknown, options?: object) {
    const key = [name, name === "DateTimeFormat" ? zone() : "", locales, JSON.stringify(options)];
    const found = made.get(key.join("|"));
    if (found) return found;
    const formatter = new Base(locales, latin(options));
    if (made.size > 400) made.clear();
    made.set(key.join("|"), formatter);
    return formatter;
  } as unknown as typeof Base & { supportedLocalesOf: unknown };
  Latin.prototype = Base.prototype;
  Latin.supportedLocalesOf = (
    Base as unknown as { supportedLocalesOf: unknown }
  ).supportedLocalesOf;
  (Intl as unknown as Record<string, unknown>)[name] = Latin;
}

for (const [proto, names] of [
  [Date.prototype, ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]],
  [Number.prototype, ["toLocaleString"]],
] as const) {
  for (const name of names) {
    const own = (proto as unknown as Record<string, (...args: unknown[]) => string>)[name];
    if (!own) continue;
    (proto as unknown as Record<string, unknown>)[name] = function (
      this: unknown,
      locales?: unknown,
      options?: object,
    ) {
      return own.call(this, locales, latin(options));
    };
  }
}

export {};
