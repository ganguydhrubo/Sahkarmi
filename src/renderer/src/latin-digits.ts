/**
 * Latin digits in every app language (reviewer, 20 Dec): Bangla and Arabic times came out in
 * their own digits ("৯:২৮ AM") beside counts in Latin digits on the same screen. Every date,
 * time and number formatter here gets Latin digits unless the caller asks for another system.
 * Runs once, before the app's first module.
 */
const latin = <T extends object | undefined>(options: T) =>
  ({ numberingSystem: "latn", ...options }) as T;

for (const name of ["DateTimeFormat", "NumberFormat", "RelativeTimeFormat"] as const) {
  const Base = Intl[name] as unknown as new (locales?: unknown, options?: object) => object;
  const Latin = function (this: unknown, locales?: unknown, options?: object) {
    return new Base(locales, latin(options));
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
