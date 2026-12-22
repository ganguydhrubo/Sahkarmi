import { describe, expect, it } from "vitest";
import { AGENT_CATALOG } from "./agent-catalog";
import { suggestTeam, workWords } from "./team-suggest";

const ids = (line: string) => suggestTeam(line, AGENT_CATALOG).map((template) => template.id);

describe("C1: a team from one line about the person's work", () => {
  it("always gives three different coworkers", () => {
    for (const line of [
      "I run a clothes shop and sell on Instagram",
      "আমার একটা কোচিং সেন্টার আছে",
      "मेरी किराने की दुकान है, हिसाब और जीएसटी",
      "",
      "zzz qqq",
    ]) {
      const team = ids(line);
      expect(team).toHaveLength(3);
      expect(new Set(team).size).toBe(3);
    }
  });

  it("understands everyday Hindi and Bangla words for the work", () => {
    expect(workWords("मेरी दुकान का हिसाब")).toEqual(expect.any(Set));
    const hindi = workWords("मेरी दुकान का हिसाब");
    expect(hindi.has("shop")).toBe(true);
    expect(hindi.has("accounts")).toBe(true);
    expect(workWords("আমার কোচিং").has("school")).toBe(true);
  });

  it("picks coworkers that fit the work", () => {
    expect(ids("I need help with GST invoices and accounts")).toContain("gst-accountant");
    expect(ids("customers keep asking questions on whatsapp")).toContain("customer-support");
  });
});
