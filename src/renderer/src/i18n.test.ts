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

describe("Help in all 17 languages (reviewer R2.1, 20 Dec)", () => {
  it("has every Help question, answer and tip the panel shows in every language", async () => {
    const raw = (files: Record<string, unknown>) =>
      Object.values(files as Record<string, string>).join(String.fromCharCode(10));
    const panel = raw(
      import.meta.glob("./components/HelpPanel.tsx", {
        query: "?raw",
        import: "default",
        eager: true,
      }),
    );
    const keys = [...new Set(panel.match(/"help[QAT][A-Za-z0-9]+"/g) ?? [])].map((key) =>
      key.slice(1, -1),
    );
    expect(keys.length).toBeGreaterThan(100);
    // Every dictionary file, sorted by its name: -bn is Bengali, -hi Hindi, -world shared by the 14.
    const all = import.meta.glob("./i18n*.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as Record<string, string>;
    const pick = (test: (file: string) => boolean) =>
      Object.entries(all)
        .filter(([file]) => !file.endsWith(".test.ts") && test(file))
        .map(([, text]) => text)
        .join(String.fromCharCode(10));
    const bengali = pick((file) => file.endsWith("-bn.ts"));
    const hindi = pick((file) => file.endsWith("-hi.ts"));
    const shared = pick((file) => file.includes("world"));
    const english = pick((file) => !/-(bn|hi)\.ts$/.test(file) && !file.includes("world"));
    const gaps = import.meta.glob("./i18n-gap/*.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(gaps)).toHaveLength(14);
    const has = (text: string, key: string) => new RegExp(`^[ \\t]+${key}:`, "m").test(text);
    // A world language has a key in its own gap file, or in a shared world file for all 14.
    const count = (text: string, key: string) =>
      (text.match(new RegExp(`^[ \\t]+${key}:`, "gm")) ?? []).length;
    for (const key of keys) {
      expect(has(english, key), `en ${key}`).toBe(true);
      expect(has(bengali, key), `bn ${key}`).toBe(true);
      expect(has(hindi, key), `hi ${key}`).toBe(true);
      const inShared = count(shared, key) >= 14;
      for (const [file, text] of Object.entries(gaps)) {
        expect(has(text, key) || inShared, `${file} ${key}`).toBe(true);
      }
    }
  });
});

it("never offers or names a Sahkarmi cloud in any language (work order, section 10)", () => {
  const files = import.meta.glob(["./i18n*.ts", "./i18n-gap/*.ts", "!./i18n.test.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
  expect(Object.keys(files).length).toBeGreaterThan(14);
  const word =
    /\bcloud(?!flare)|ক্লাউড|क्लाउड|سحاب|облач|クラウド|클라우드|云端|chmur|\bbulut|en la nube|na nuvem|חשבון ענן|בענן/i;
  const found = Object.entries(files).flatMap(([file, text]) =>
    text.split("\n").flatMap((line) => (word.test(line) ? [`${file}: ${line.trim()}`] : [])),
  );
  expect(found).toEqual([]);
});
