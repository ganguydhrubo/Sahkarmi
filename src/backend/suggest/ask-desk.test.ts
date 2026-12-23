// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Desk } from "../desk";
import { askDesk, docsLink } from "./ask-desk";
import { type OwnResource, type Suggestion, suggestFor } from "./matcher";

const call = { botId: "b1", workspaceId: "w1", turnId: null };
const own: OwnResource[] = [
  { resource: "api", id: "stars", name: "Star Charts API", words: [], allowed: false },
  { resource: "api", id: "rain", name: "Rain API", words: [], allowed: true },
];

function world() {
  const offered: Suggestion[] = [];
  const desk = new Desk();
  desk.add(
    askDesk({
      enabled: () => true,
      own: async () => own,
      known: async (_botId, text) => suggestFor(text, {}),
      offer: (_botId, found) => void offered.push(found),
    }),
  );
  return {
    offered,
    ask: async (input: object) => (await desk.call(call, "ask_for", JSON.stringify(input))).text,
  };
}

describe("a coworker asks for an app or an API in the middle of a task (C0b 11)", () => {
  it("offers a public API it found, with the documentation link", async () => {
    const { ask, offered } = world();
    const text = await ask({
      kind: "api",
      name: "Tide Tables",
      link: "https://tides.example/docs",
    });
    expect(text).toContain("one button for Tide Tables");
    expect(offered).toEqual([
      expect.objectContaining({
        kind: "new-api",
        name: "Tide Tables",
        link: "https://tides.example/docs",
      }),
    ]);
  });

  it("asks leave for what the owner already added, and says when it may be used already", async () => {
    const { ask, offered } = world();
    await ask({ kind: "api", name: "star charts" });
    expect(offered).toEqual([expect.objectContaining({ kind: "allow", id: "stars" })]);
    expect(await ask({ kind: "api", name: "Rain" })).toContain("already use Rain API");
    expect(offered).toHaveLength(1);
  });

  it("takes an app from the list, and refuses one that is in no list", async () => {
    const { ask, offered } = world();
    await ask({ kind: "app", name: "Google Sheets" });
    expect(offered[0]).toMatchObject({ kind: "app", name: "Google Sheets" });
    await expect(ask({ kind: "app", name: "Zzyzxapp" })).rejects.toThrow("not in the list");
  });

  it("shows only a plain https link", () => {
    expect(docsLink("https://a.example/docs")).toBe("https://a.example/docs");
    for (const bad of ["http://a.example", "javascript:alert(1)", "https://u:p@a.example", 5]) {
      expect(docsLink(bad)).toBeNull();
    }
  });
});
