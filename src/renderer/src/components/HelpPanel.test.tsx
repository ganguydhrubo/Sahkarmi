import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadHelpWords, loadLanguage, t } from "../i18n";
import { setLanguage } from "../preferences";
import { HelpPanel } from "./HelpPanel";
import { HELP_043, newQuestions } from "./help-043-words";

// Help's English words load with the panel; load them before the first render.
beforeAll(async () => {
  await loadHelpWords();
});

function noop() {}

function openHelp() {
  render(() => (
    <HelpPanel
      view="home"
      providerConnected
      hasTask
      routineCount={0}
      onClose={noop}
      onConnect={noop}
      onStartTask={noop}
      onOpenSkills={noop}
      onOpenRoutines={noop}
      onStartTour={noop}
    />
  ));
}

/** Types into Help's search and returns the questions shown. */
function search(query: string): string[] {
  fireEvent.input(screen.getByPlaceholderText(t("helpSearch")), { target: { value: query } });
  return [...document.querySelectorAll(".help-topic summary")].map(
    (summary) => summary.textContent ?? "",
  );
}

beforeEach(() => {
  (window as unknown as { sahkarmi: object }).sahkarmi = {};
});
afterEach(() => {
  cleanup();
  setLanguage("en");
});

describe("Help search finds the 0.42 answers", () => {
  it.each([
    ["open dive", "helpQDive"],
    ["open dive", "helpQDiveLanguage"],
    ["muse", "helpQMuse"],
    ["voice", "helpQDiveLanguage"],
    ["voice", "helpQVoice"],
    ["slow", "helpQSlow"],
    ["language", "helpQDiveLanguage"],
    ["approve", "helpQApprove"],
  ] as const)("“%s” shows %s", (query, key) => {
    openHelp();
    expect(search(query)).toContain(t(key));
  });

  it("names Open Dive in Latin letters and never by an old name", () => {
    openHelp();
    const text = document.querySelector(".help-panel")?.textContent ?? "";
    search("dive");
    const answers = [...document.querySelectorAll(".help-topic p")].map((p) => p.textContent);
    expect(answers.join(" ")).toContain("Open Dive");
    expect(`${text} ${answers.join(" ")}`).not.toMatch(/hands-on|sahkarmi call/i);
  });

  it("lists the 17 languages Open Dive hears, with Hebrew as early support", () => {
    const answer = t("helpADiveLanguage");
    for (const name of [
      "English",
      "Bangla",
      "Hindi",
      "Arabic",
      "German",
      "Spanish",
      "French",
      "Hebrew (early support",
      "Italian",
      "Japanese",
      "Korean",
      "Dutch",
      "Polish",
      "Portuguese",
      "Russian",
      "Turkish",
      "Chinese",
    ]) {
      expect(answer).toContain(name);
    }
    expect(answer).toContain("answers aloud in English, Bangla, Hindi and Chinese");
  });

  it("points the slow-computer answer at the 0.42 place", () => {
    openHelp();
    search("slow");
    const answers = [...document.querySelectorAll(".help-topic p")].map((p) => p.textContent);
    expect(answers.join(" ")).toContain("Features › Speed and memory");
    expect(answers.join(" ")).not.toContain("Features › Memory limit");
  });

  it("finds the new questions in Bengali and Hindi too, Open Dive kept in Latin letters", async () => {
    for (const code of ["bn", "hi"] as const) {
      await loadLanguage(code);
      setLanguage(code);
      openHelp();
      const shown = search("Open Dive");
      expect(shown).toContain(t("helpQDive"));
      expect(t("helpQDive")).toContain("Open Dive");
      expect(t("helpQDive")).not.toBe("What is Open Dive, and how do I start it?");
      cleanup();
    }
  });
});

describe("Help about 0.43", () => {
  it("has four questions in 17 languages, each with the four names of the app's own words", () => {
    expect(Object.keys(HELP_043)).toHaveLength(17);
    for (const [code, line] of Object.entries(HELP_043)) {
      expect([code, line.split("|").length]).toEqual([code, 8]);
      expect([code, [...line.matchAll(/\{(\w+)\}/g)].map((found) => found[1])]).toEqual([
        code,
        ["money", "undo", "ask", "free"],
      ]);
    }
  });

  it("finds them, with the button named as the app names it", async () => {
    openHelp();
    expect(search("take back")).toContain(newQuestions()[1]?.question);
    expect(newQuestions()[3]?.answer).toContain(t("memFree"));
    await loadLanguage("bn");
    setLanguage("bn");
    expect(newQuestions()[0]?.answer).toContain("“টাকা”");
  });
});
