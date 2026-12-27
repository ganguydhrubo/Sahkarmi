import { describe, expect, it } from "vitest";
import registry from "../../../backend/feature-registry.ts?raw";
import usage from "../../../backend/usage-service.ts?raw";
import shortcut from "../../../main/handson-shortcut.ts?raw";
import { LANGUAGE_OPTIONS } from "../i18n";
import { setLanguage } from "../preferences";
import { APP_NOTE_KEYS, APP_NOTE_WORDS, appNote } from "./app-note-words";

describe("the main process's English lines in the app's language", () => {
  it("has every line in all the other languages, with its blanks", () => {
    const codes = LANGUAGE_OPTIONS.map((item) => item.code).filter((code) => code !== "en");
    expect(Object.keys(APP_NOTE_WORDS).sort()).toEqual(["en", ...codes].sort());
    for (const code of codes) {
      const row = APP_NOTE_WORDS[code].split("|");
      expect(row, code).toHaveLength(APP_NOTE_KEYS.length);
      for (const [index, key] of APP_NOTE_KEYS.entries()) {
        for (const blank of key.match(/\{[ab]\}/g) ?? []) expect(row[index], code).toContain(blank);
      }
    }
  });

  it("still knows the lines the main process writes today", () => {
    const written = (registry + usage + shortcut).replace(
      /\$\{(?:accelerator|label|requirement\.minimum|PROVIDER_LABELS\[provider\])\}/g,
      "{a}",
    );
    setLanguage("bn");
    for (const [index, key] of APP_NOTE_KEYS.entries()) {
      if (index !== 4) expect(written, key).toContain(key);
      const line = key.replace("{a}", "7").replace("{b}", "8");
      expect(appNote(line), key).not.toBe(line);
    }
  });

  it("fills the blanks and leaves an unknown line alone", () => {
    const line = "Another program already uses Control+Alt+Space. Choose other keys for calls.";
    expect(appNote(line)).toContain("Control+Alt+Space");
    expect(appNote(line)).not.toContain("Another");
    expect(appNote("Something new.")).toBe("Something new.");
  });
});
