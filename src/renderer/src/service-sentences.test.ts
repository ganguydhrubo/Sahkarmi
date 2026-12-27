import { afterEach, expect, it } from "vitest";
import source from "../../backend/agent-service.ts?raw";
import schedules from "../../backend/schedule-store.ts?raw";
import { SIGN_IN_ENDED } from "../../shared/turn-failure";
import { errorText } from "./failure-note";
import { LANGUAGE_OPTIONS, loadLanguage, t } from "./i18n";
import { setLanguage } from "./preferences";
import { STILL_STARTING } from "./service-sentences";

const AGAIN =
  "The AI service had a brief problem, so this message is being sent again in 8 s (try 2 of 2).";
const FRESH =
  "This chat had grown too long for Free AI to read, so Asha carries on in a fresh chat with a note of the work so far. The earlier messages stay here.";
const WAITS = [
  "Claude Code needs a sign-in. The message waits in the queue and starts once you are signed in.",
  "Claude Code is signed out, so this message is waiting. Open Settings > AI and models and click Connect next to Claude Code, or pick another model for this coworker. It starts by itself once signed in.",
];
afterEach(() => setLanguage("en"));

it("says the service's own sentences in every language, with their numbers and names", async () => {
  for (const { code } of LANGUAGE_OPTIONS) {
    await loadLanguage(code);
    setLanguage(code);
    expect(errorText(SIGN_IN_ENDED)).toBe(t("connectSignInEnded"));
    const again = errorText(AGAIN);
    const fresh = errorText(FRESH);
    const waits = WAITS.map((text) => errorText(text));
    for (const text of waits) expect(text).toContain("Claude Code");
    if (code !== "en") expect(waits[0]).toBe(waits[1]);
    if (code !== "en") expect(waits[0]).not.toMatch(/sign-in\. The|[{}|]/);
    expect(again).toContain("8");
    expect(fresh).toContain("Free AI");
    expect(fresh).toContain("Asha");
    expect(`${again}${fresh}`).not.toMatch(/[{}|]/);
    if (code === "en") expect([again, fresh]).toEqual([AGAIN, FRESH]);
    else expect(`${again}${fresh}`).not.toMatch(/brief problem|grown too long/);
  }
});

it("says that Sahkarmi is still starting in every language", async () => {
  expect(schedules).toContain(`"${STILL_STARTING}"`);
  const all = new Set<string>();
  for (const { code } of LANGUAGE_OPTIONS) {
    await loadLanguage(code);
    setLanguage(code);
    const said = errorText(new Error(`Error invoking remote method 'x': Error: ${STILL_STARTING}`));
    expect(said).toContain("Sahkarmi");
    all.add(said);
  }
  expect(all.size).toBe(LANGUAGE_OPTIONS.length);
});

it("the service still writes these sentences", () => {
  expect(source).toContain("so this message is being sent again in ${");
  expect(source).toContain("This chat had grown too long for ${");
  expect(source).toContain("} needs a sign-in. The message waits");
  expect(source).toContain("} is signed out, so this message is waiting.");
  expect(source).toContain("carries on in a fresh chat with a note of the work so far.");
});
