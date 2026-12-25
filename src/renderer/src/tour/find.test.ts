import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { HELP_043, newQuestions } from "../components/help-043-words";
import { loadHelpWords, loadLanguage, type MessageKey, t } from "../i18n";
import { type LanguageCode, setLanguage } from "../preferences";
import { searchStops, stopAnswers, stopLead, stopTitle } from "./find";
import taught from "./help-taught.json";
import { CHAPTERS, STOPS, shownStops } from "./stops";
import { TOUR_WORDS } from "./tour-words";

const LANGUAGES = Object.keys(TOUR_WORDS) as LanguageCode[];
beforeAll(() => loadHelpWords());
afterEach(() => setLanguage("en"));

const answerKeys = new Set(
  STOPS.flatMap((stop) => [
    ...("key" in stop.body ? [stop.body.key] : []),
    ...(stop.more ?? []).flatMap((one) => (typeof one === "number" ? [] : [one[1]])),
  ]) as string[],
);

describe("nothing Help taught is lost (A21 point 4)", () => {
  it("every question and answer of the old Help has a stop", () => {
    const pairs = STOPS.flatMap((stop) =>
      (stop.more ?? []).flatMap((one) => (typeof one === "number" ? [] : [one.join("|")])),
    );
    expect(taught.questions.map((one) => one.join("|")).filter((q) => !pairs.includes(q))).toEqual(
      [],
    );
  });

  it("every screen's own help line has a stop", () => {
    expect(taught.screens.filter((key) => !answerKeys.has(key))).toEqual([]);
  });

  it("every 0.43 question has a stop", () => {
    const used = STOPS.flatMap((stop) =>
      (stop.more ?? []).filter((one) => typeof one === "number"),
    );
    expect([...used].sort()).toEqual(newQuestions().map((_question, index) => index));
    expect(Object.keys(HELP_043).length).toBe(17);
  });
});

describe("the stops", () => {
  it("stand in chapter order, each named once, each with a part to light", () => {
    const order = CHAPTERS.map((one) => one.id);
    const seen = STOPS.map((stop) => order.indexOf(stop.chapter));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(STOPS.map((stop) => stop.id)).size).toBe(STOPS.length);
    expect(STOPS.filter((stop) => stop.targets.length === 0)).toEqual([]);
  });

  it("say something real in all 17 languages", async () => {
    expect(LANGUAGES).toHaveLength(17);
    for (const code of LANGUAGES) {
      expect(TOUR_WORDS[code].split("|"), code).toHaveLength(18);
      for (const hole of ["{min}", "{name}", "{n}"]) expect(TOUR_WORDS[code]).toContain(hole);
      await loadLanguage(code);
      setLanguage(code);
      for (const stop of STOPS) {
        expect(stopTitle(stop), `${code} ${stop.id}`).not.toBe("");
        expect(stopLead(stop), `${code} ${stop.id}`).not.toBe("");
        for (const one of stopAnswers(stop)) expect(one.question && one.answer).toBeTruthy();
      }
    }
  });
});

describe("search (A21 point 5)", () => {
  const questions = (query: string) => searchStops(shownStops(), query).map((hit) => hit.label);

  it.each([
    ["open dive", "helpQDiveLanguage"],
    ["muse", "helpQMuse"],
    ["voice", "helpQVoice"],
    ["slow", "helpQSlow"],
    ["approve", "helpQApprove"],
  ] as const)("“%s” finds %s", (query, key) => {
    expect(questions(query)).toContain(t(key as MessageKey));
  });

  it("finds words in any order, in the question or the answer, and says which stop", () => {
    const hit = searchStops(shownStops(), "MUSE meta").find((one) => one.question);
    expect(hit?.stop.id).toBe("set-ownai");
    expect(questions("zzz nothing")).toEqual([]);
    expect(searchStops(shownStops(), " ")).toHaveLength(shownStops().length);
  });
});
