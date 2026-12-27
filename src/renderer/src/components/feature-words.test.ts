import { describe, expect, it } from "vitest";
import registry from "../../../backend/feature-registry.ts?raw";
import { LANGUAGE_OPTIONS } from "../i18n";
import { setLanguage } from "../preferences";
import { appNote } from "./app-note-words";
import { FEATURE_IDS, FEATURE_WORDS, featureWords } from "./feature-words";

/** Every feature(id, name, description, ...) of the registry. */
const text = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`;
const BUILT_IN_FEATURES = [
  ...registry.matchAll(
    new RegExp(String.raw`^  feature\(\s*"([\w-]+)",\s*${text},\s*${text}`, "gm"),
  ),
].map(([, id = "", name = "", description = ""]) => ({
  id,
  name: name.slice(1, -1),
  description: description.slice(1, -1),
}));

const codes = LANGUAGE_OPTIONS.map((item) => item.code).filter((code) => code !== "en");

describe("Settings > Features in the owner's language", () => {
  it("has one entry for every feature in every language", () => {
    expect(Object.keys(FEATURE_WORDS).sort()).toEqual(["en", ...codes].sort());
    expect(new Set(FEATURE_IDS).size).toBe(FEATURE_IDS.length);
    for (const [code, row] of Object.entries(FEATURE_WORDS)) {
      if (code === "en") continue;
      const entries = row.split("|");
      expect(entries, code).toHaveLength(FEATURE_IDS.length);
      for (const entry of entries) expect(entry.split("~")[1], code).toBeTruthy();
    }
  });

  it("knows every feature this build ships", () => {
    expect(BUILT_IN_FEATURES).toHaveLength(registry.match(/^ {2}feature\(/gm)?.length ?? 0);
    const known = new Set(BUILT_IN_FEATURES.map((feature) => feature.id));
    expect(FEATURE_IDS.filter((id) => !known.has(id))).toEqual([]);
    // The others (Money leaks and its neighbours) are in app-note-words.
    for (const code of codes) {
      setLanguage(code);
      for (const feature of BUILT_IN_FEATURES)
        expect(featureWords(feature).description, `${feature.id} ${code}`).not.toBe(
          feature.description,
        );
    }
  });

  it("leaves English and an imported feature as they came", () => {
    const own = { id: "someone-elses", name: "New thing", description: "Does it." };
    setLanguage("bn");
    expect(featureWords(own)).toEqual({ name: "New thing", description: "Does it." });
    const [first] = BUILT_IN_FEATURES;
    if (!first) throw new Error("no features");
    expect(appNote("Sign in to Claude to use it.")).toContain("Claude");
    setLanguage("en");
    expect(featureWords(first).name).toBe(first.name);
  });
});
