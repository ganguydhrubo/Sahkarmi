import { afterEach, describe, expect, it } from "vitest";
import { loadLanguage, t } from "./i18n";
import { de } from "./i18n-world";
import { setLanguage } from "./preferences";

describe("language packs", () => {
  afterEach(() => setLanguage("en"));

  it("shows English until a pack loads, then the chosen language", async () => {
    setLanguage("hi");
    expect(t("settings")).toBe("Settings");
    await loadLanguage("hi");
    expect(t("settings")).toBe("सेटिंग्स");
    // Area strings come with the pack.
    expect(t("copyPlain")).toBe("सादा टेक्स्ट कॉपी करें");
  });

  it("loads a world language on demand and falls back to English for missing keys", async () => {
    await loadLanguage("de");
    setLanguage("de");
    expect(de.settings).toBeTruthy();
    expect(t("settings")).toBe(de.settings);
    // Since 0.42 the 14 world languages have their own text for keys that were English only.
    expect(t("copyPlain")).not.toBe("Copy as plain text");
    expect(t("copyPlain").length).toBeGreaterThan(0);
    await loadLanguage("bn");
    setLanguage("bn");
    expect(t("copyPlain")).toBe("সাধারণ লেখা কপি করুন");
  });
});
