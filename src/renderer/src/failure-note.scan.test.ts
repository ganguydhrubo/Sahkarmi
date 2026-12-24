import { expect, it } from "vitest";

/**
 * Lines that hold an error's own text and never show it: the translator itself, the answer to a
 * live AI model, the recorder's callback (its owner cleans it), and the notes the app wrote.
 */
const ALLOWED: Record<string, number> = {
  "./failure-note.ts": 1,
  "./components/HandsOnLive.tsx": 1,
  "./local-dictation.ts": 1,
  "./App.tsx": 1,
};

it("no screen prints an error's own text: it goes through failure-note.ts (A9 point 9)", () => {
  const files = import.meta.glob(["./**/*.ts", "./**/*.tsx", "!./**/*.test.*", "!./preview/**"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
  const raw = /\b(?:error|cause|reason|problem|err)\.message\b|\bString\((?:error|cause|err)\)/;
  const found: Record<string, number> = {};
  for (const [file, text] of Object.entries(files)) {
    for (const line of text.split("\n")) {
      if (raw.test(line) && !line.includes("errorText(")) found[file] = (found[file] ?? 0) + 1;
    }
  }
  expect(found).toEqual(ALLOWED);
});
