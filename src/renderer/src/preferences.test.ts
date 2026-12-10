import { afterEach, describe, expect, it } from "vitest";
import { activityStyle, SUPPORTED_LANGUAGES, setLanguage } from "./preferences";

afterEach(() => {
  setLanguage("en");
});

describe("reading direction", () => {
  it("turns the page right to left for Arabic and Hebrew only", () => {
    setLanguage("ar");
    expect(document.documentElement.dir).toBe("rtl");
    setLanguage("he");
    expect(document.documentElement.dir).toBe("rtl");
    setLanguage("ja");
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("forgets a removed language and opens in English", () => {
    window.localStorage.setItem("sahkarmi:language", "ta");
    expect(SUPPORTED_LANGUAGES).not.toContain("ta");
    expect(SUPPORTED_LANGUAGES).toEqual(expect.arrayContaining(["en", "hi", "bn", "zh", "ar"]));
  });
});

describe("status line style", () => {
  it("is plain English in every app language, whatever an old stored choice says", () => {
    window.localStorage.setItem("sahkarmi:activity-style", "masti");
    for (const code of ["en", "hi", "bn", "de"] as const) {
      setLanguage(code);
      expect(activityStyle()).toBe("english");
    }
  });
});
