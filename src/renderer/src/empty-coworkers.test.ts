import { afterEach, expect, it } from "vitest";
import { NO_MESSAGES_PREVIEW, previewLine, TEAM_PLAN_PREVIEW } from "./empty-coworkers";
import { setLanguage } from "./preferences";

afterEach(() => setLanguage("en"));

it("shows the app's own two chat lines in the app's language, and a real message as it is", () => {
  expect(previewLine(NO_MESSAGES_PREVIEW)).toBe("No messages yet");
  expect(previewLine(TEAM_PLAN_PREVIEW)).toBe("Planned the team's steps");
  setLanguage("de");
  expect(previewLine(NO_MESSAGES_PREVIEW)).not.toBe("No messages yet");
  expect(previewLine(TEAM_PLAN_PREVIEW)).toBe("Schritte des Teams geplant");
  expect(previewLine("The list is ready.")).toBe("The list is ready.");
});
