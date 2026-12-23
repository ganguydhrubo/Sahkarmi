// @vitest-environment node
import { describe, expect, it } from "vitest";
import { type OwnResource, suggestAfter, suggestFor } from "./matcher";

/** A made-up API the owner added from its documentation file. */
const stars: OwnResource = {
  resource: "api",
  id: "api-1",
  name: "Starpath",
  words: ["Get planet positions for a birth date", "getMoonSign", "Kundli matching"],
  allowed: false,
};

describe("C0b point 11: any API and any tool, also the owner's own", () => {
  it("offers his own API by its name to a coworker that may not use it yet", () => {
    expect(suggestFor("Ask Starpath about 4 May", { own: [stars] })).toEqual({
      kind: "allow",
      id: "api-1",
      name: "Starpath",
      why: "named",
      needsKey: false,
      resource: "api",
    });
  });

  it("offers it by one of its operations, without its name", () => {
    expect(suggestFor("Tell me the planet positions for 4 May 1990", { own: [stars] })?.id).toBe(
      "api-1",
    );
    expect(suggestFor("What is my moon sign", { own: [stars] })?.id).toBe("api-1");
  });

  it("says nothing when the coworker may already use it", () => {
    const own = [{ ...stars, allowed: true }];
    expect(suggestFor("Ask Starpath about 4 May", { own })).toBeNull();
    expect(suggestFor("Tell me the planet positions for today", { own })).toBeNull();
  });

  it("does not take a plain word for the name of a tool", () => {
    const own: OwnResource[] = [
      { resource: "mcp", id: "m1", name: "Files", words: [], allowed: false },
    ];
    expect(suggestFor("Open the files again", { own })).toBeNull();
    expect(suggestFor("Use the Files tool for this", { own })?.id).toBe("m1");
  });

  it("asks for the documentation link of an API no list knows", () => {
    expect(suggestFor("Get the panchang with the Prokerala API")).toMatchObject({
      kind: "new-api",
      name: "Prokerala",
    });
    expect(suggestFor("Read my notes through the Obsidianish MCP")).toMatchObject({
      kind: "new-mcp",
      name: "Obsidianish",
    });
    expect(suggestFor("Starpath API diye aajker rashi dekho", { own: [stars] })?.kind).toBe(
      "allow",
    );
  });

  it("names only what a step cannot be done without", () => {
    const step = "Write a blog post and then post it to Slack";
    expect(suggestFor(step, { needsOnly: true })?.id).toBe("slack");
    expect(suggestFor("Write a blog post about shoes", { needsOnly: true })).toBeNull();
  });

  it("does not see a name where there is none", () => {
    expect(suggestFor("Our API is down")).toBeNull();
    expect(suggestFor("Is this API free?")).toBeNull();
    expect(suggestFor("Explain what an API is")).toBeNull();
  });

  it("offers no ready coworker to one that already does this work", () => {
    const message = "Prepare interview questions for a driver";
    expect(suggestFor(message)?.id).toBe("interview-kit-builder");
    expect(suggestFor(message, { about: "HR helper. Writes interview questions." })).toBeNull();
    expect(suggestFor(message, { category: "hr" })?.kind ?? null).not.toBe("coworker");
  });
});

describe("C0b point 2: when the coworker struggles", () => {
  const sheet = "https://docs.google.com/spreadsheets/d/made-up/edit";

  it("offers the app behind a site it had to open by hand", () => {
    const done = { sites: ["https://example.com", sheet], reply: "Added the rows." };
    expect(suggestAfter(done)).toMatchObject({ id: "googlesheets", why: "site" });
    expect(suggestAfter(done, { have: new Set(["googlesheets"]) })).toBeNull();
    expect(suggestAfter(done, { mutedKinds: new Set(["app"]) })).toBeNull();
  });

  it("offers what it says it could not reach, and nothing for an ordinary answer", () => {
    const reply = "The post is ready. Slack is not connected, so I could not send it.";
    expect(suggestAfter({ sites: [], reply })?.id).toBe("slack");
    expect(suggestAfter({ sites: [], reply: "I sent the news to Slack." })).toBeNull();
    expect(suggestAfter({ sites: [], reply: "I could not open the file." })).toBeNull();
  });
});
