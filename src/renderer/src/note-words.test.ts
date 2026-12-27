import { expect, it } from "vitest";
import service from "../../backend/agent-service.ts?raw";
import { NOTE_WORDS, noteWord, takeOverSentence } from "./note-words";
import { type LanguageCode, setLanguage } from "./preferences";

const holes = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort().join();

it("has every note word, with its places, in all 17 languages (45)", () => {
  const english = NOTE_WORDS.en.split("|");
  expect(Object.keys(NOTE_WORDS)).toHaveLength(17);
  for (const [code, row] of Object.entries(NOTE_WORDS)) {
    const words = row.split("|");
    expect(words.length, code).toBe(english.length);
    words.forEach((word, at) => {
      expect(word.trim(), `${code} ${at}`).not.toBe("");
      expect(holes(word), `${code} ${at}`).toBe(holes(english[at] as string));
    });
  }
  setLanguage("bn");
  expect(noteWord("notice")).toBe("Sahkarmi-র বার্তা");
});

it("says who answers now in the person's language, as the service writes it today", () => {
  const lines = [
    "The free AI is busy right now, so Asha is answering this message on Gemini. Your next message goes back to the free AI.",
    "Claude says this coworker's model is no longer available, so Asha is answering this message on the free AI. Your next message goes back to Claude.",
    "OpenCode's free limit is used up, so Asha is answering this message on Kiro (also free). Your next message goes back to its own model.",
    "Claude's limit is used up, so Asha is answering this message on the free model. Your next message goes back to Claude.",
    "ChatGPT's limit on this account is used up, so Asha is carrying on the same work with your other ChatGPT account (Shop).",
    "Google's limit for this account is used up, so Gemini moved to your next Google account and Asha is answering your message again there.",
  ];
  for (const code of Object.keys(NOTE_WORDS) as LanguageCode[]) {
    setLanguage(code);
    for (const line of lines) {
      const said = takeOverSentence(line);
      if (code === "en") expect(said).toBeNull();
      else {
        expect(said, `${code} ${line}`).toContain("Asha");
        expect(said).not.toMatch(/the free|used up|[{}|]/);
      }
    }
  }
  setLanguage("en");
  for (const part of [
    "is answering this message on",
    "is carrying on the same work with your other",
  ])
    expect(service).toContain(part);
});
