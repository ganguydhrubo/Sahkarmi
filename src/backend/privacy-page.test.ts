// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SITE_NOTES_URL } from "./site-notes";
import { USAGE_COUNTS_EVENT, USAGE_EVENT_RULES } from "./usage-events";

const page = readFileSync("PRIVACY.md", "utf8");

it("names every usage event the app may send", () => {
  const missing = [...Object.keys(USAGE_EVENT_RULES), USAGE_COUNTS_EVENT].filter(
    (name) => !page.includes(`**${name}**`),
  );
  expect(missing).toEqual([]);
});

it("names the files the app reads from the website every day", () => {
  expect(page).toContain(SITE_NOTES_URL.replace("https://", ""));
  expect(page).toContain("**The sponsor file.**");
});
