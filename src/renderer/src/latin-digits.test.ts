import { describe, expect, it, vi } from "vitest";
import "./latin-digits";

const at = new Date(2026, 11, 20, 9, 28);
const native = /[०-९০-৯٠-٩۰-۹]/;

describe("Latin digits in every app language (reviewer, 20 Dec)", () => {
  it("writes Bangla, Hindi and Arabic times and numbers with Latin digits", () => {
    for (const locale of ["bn-IN", "hi-IN", "ar-SA", "ar-EG"]) {
      const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(
        at,
      );
      expect(time).not.toMatch(native);
      expect(time).toMatch(/9|09/);
      expect(at.toLocaleTimeString(locale)).not.toMatch(native);
      expect((1234.5).toLocaleString(locale)).not.toMatch(native);
      expect(new Intl.NumberFormat(locale).format(7)).toBe("7");
      expect(new Intl.RelativeTimeFormat(locale).format(-3, "minute")).not.toMatch(native);
    }
  });

  it("makes each kind of formatter once, and dates anew when the time zone changes (A7)", () => {
    const ask = () => new Intl.DateTimeFormat("de", { timeStyle: "short" });
    const first = ask();
    expect(ask()).toBe(first);
    expect(new Intl.DateTimeFormat("de", { dateStyle: "short" })).not.toBe(first);
    expect(new Intl.DateTimeFormat("fr", { timeStyle: "short" })).not.toBe(first);
    const moved = vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(543);
    expect(ask()).not.toBe(first);
    moved.mockRestore();
    expect(ask()).toBe(first);
  });

  it("keeps working as a constructor and keeps another system when asked for one", () => {
    expect(new Intl.DateTimeFormat("bn-IN") instanceof Intl.DateTimeFormat).toBe(true);
    expect(Intl.NumberFormat.supportedLocalesOf(["bn"])).toEqual(["bn"]);
    expect(new Intl.NumberFormat("bn-IN", { numberingSystem: "beng" }).format(7)).toBe("৭");
  });
});
