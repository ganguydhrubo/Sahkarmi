import { describe, expect, it } from "vitest";
import runs from "../../../backend/adaptive-orchestrator.ts?raw";
import memory from "../../../backend/app-memory.ts?raw";
import business from "../../../backend/business-store.ts?raw";
import policy from "../../../backend/permission-policy.ts?raw";
import engine from "../../../backend/team-run-engine.ts?raw";
import voice from "../../../backend/voice/voice-service.ts?raw";
import main from "../../../main/index.ts?raw";
import presets from "../../../shared/mcp-presets.ts?raw";
import catalog from "../../../shared/provider-catalog.ts?raw";
import { LANGUAGE_OPTIONS } from "../i18n";
import { setLanguage } from "../preferences";
import { DETAIL_KEYS, DETAIL_WORDS, detailNote } from "./detail-words";

describe("short lines from the service in the owner's language", () => {
  it("has every line in every other language, with its blanks", () => {
    const codes = LANGUAGE_OPTIONS.map((item) => item.code).filter((code) => code !== "en");
    expect(Object.keys(DETAIL_WORDS).sort()).toEqual(["en", ...codes].sort());
    for (const [code, words] of Object.entries(DETAIL_WORDS)) {
      if (code === "en") continue;
      const row = words.split("|");
      expect(row, code).toHaveLength(DETAIL_KEYS.length);
      for (const [index, key] of DETAIL_KEYS.entries())
        for (const blank of key.match(/\{[ab]\}/g) ?? [])
          expect(row[index], `${code} ${key}`).toContain(blank);
    }
  });

  it("still knows the lines written today", () => {
    const written = (runs + policy + engine + voice + presets + business + memory + main + catalog)
      .replaceAll("${basename(file.path)}", "{a}")
      .replaceAll("${priorTask.title}", "{a}")
      .replaceAll("${instance.botName}", "{b}")
      .replaceAll("Use your Kimi account", "Use your {a} account");
    for (const key of DETAIL_KEYS) expect(written, key).toContain(key);
  });

  it("fills the blanks and leaves an unknown line alone", () => {
    const line = 'Handing off the result of "List" to Asha';
    setLanguage("de");
    expect(detailNote(line)).toBe('Ergebnis von "List" geht an Asha');
    expect(detailNote("Something else.")).toBe("Something else.");
    setLanguage("en");
  });
});
