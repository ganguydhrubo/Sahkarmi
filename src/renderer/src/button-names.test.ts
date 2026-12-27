import { expect, it } from "vitest";
import { LANGUAGE_OPTIONS, loadLanguage, type MessageKey, t, tEnglish } from "./i18n";
import { setLanguage } from "./preferences";

/** Texts that tell the owner which button to press, and the buttons they name. */
const NAMED: Array<[MessageKey, MessageKey[]]> = [
  ["helpATakeover", ["takeOver", "handBack"]],
  ["helpATeach", ["takeOver", "teachStart", "teachStop"]],
  ["helpASide", ["sideAskOpen"]],
  ["helpAClear", ["msgRemove", "menuClearChat"]],
  ["helpAQuiet", ["menuMarkUnread"]],
  ["failWhyToolServer", ["mcpxTest"]],
];

it("names a button as the button itself reads, in every language", async () => {
  for (const { code } of LANGUAGE_OPTIONS) {
    await loadLanguage(code);
    setLanguage(code);
    for (const [text, buttons] of NAMED)
      for (const button of buttons) {
        expect(t(text), `${code} ${text}`).toContain(t(button).replace("…", ""));
        if (code !== "en" && t(button) !== tEnglish(button))
          expect(t(text), `${code} ${text}`).not.toContain(`"${tEnglish(button)}"`);
      }
  }
  setLanguage("en");
});
