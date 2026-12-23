import { describe, expect, it } from "vitest";
import { disagreeing, endsSoon, mayUse, mergeMemory, moreFromTags, wordsOn } from "./agent-memory";
import type { AgentMemory } from "./ipc";

const memory = (over: Partial<AgentMemory>): AgentMemory => ({
  ...{ id: "m", workspaceId: "w", category: "discount-rule", key: "Discount for Nordlys" },
  ...{ content: "3%", tags: [], createdAt: "2026-01-01", updatedAt: "2026-01-01" },
  ...over,
});

describe("what a memory may be used for (F10)", () => {
  it("each reach lets in only who it is for", () => {
    const at = (more: AgentMemory["more"]) => memory({ more });
    const asha = { botId: "asha", threadId: "t1", about: "Offer for Nordlys AS" };
    expect(mayUse(memory({}), asha)).toBe(true);
    expect(mayUse(at({ reach: "owner" }), asha)).toBe(false);
    expect(mayUse(at({ reach: "coworker", reachId: "asha" }), asha)).toBe(true);
    expect(mayUse(at({ reach: "coworker", reachId: "ravi" }), asha)).toBe(false);
    expect(mayUse(at({ reach: "chat", reachId: "t1" }), asha)).toBe(true);
    expect(mayUse(at({ reach: "chat", reachId: "t2" }), asha)).toBe(false);
    expect(mayUse(at({ reach: "party", party: "Nordlys" }), asha)).toBe(true);
    expect(mayUse(at({ reach: "party", party: "Lys" }), asha)).toBe(false);
    expect(mayUse(at({ reach: "party", party: "山田" }), { about: "山田様の見積" })).toBe(true);
    expect(mayUse(at({ off: true }), asha)).toBe(false);
  });

  it("the words of the day the paper was written", () => {
    const rule = memory({
      content: "4%",
      more: {
        validFrom: "2026-04-01",
        validUntil: "2027-03-31",
        versions: [
          { content: "3%", at: "", validUntil: "2026-03-31" },
          { content: "a slip of the pen", at: "" },
        ],
      },
    });
    const said = (...days: string[]) => wordsOn(rule, days).map((one) => one.content);
    expect(said("2026-03-31")).toEqual(["3%"]);
    expect(said("2026-04-01")).toEqual(["4%"]);
    expect(said("2027-04-01")).toEqual([]);
    expect(said("2026-02-01", "2026-05-01")).toEqual(["3%", "4%"]);
    expect(endsSoon(rule, "2027-03-10")).toBe(true);
    expect(endsSoon(rule, "2027-04-01")).toBe(false);
  });

  it("an AI cannot change a rule, also not by calling it a fact", () => {
    const rule = memory({ more: { confirmedAt: "2026-01-01" } });
    const save = { key: rule.key, content: "9%", category: "fact" as const, tags: [] };
    const fresh = { id: "n", workspaceId: "w", now: "2026-06-01" };
    const asked = mergeMemory(rule, { ...save, owner: false }, fresh);
    expect(asked).toMatchObject({ content: "3%", category: "discount-rule" });
    expect(asked.more?.waiting?.content).toBe("9%");
    const done = mergeMemory(
      asked,
      { ...save, category: "discount-rule", owner: true, more: {} },
      fresh,
    );
    expect(done.content).toBe("9%");
    expect(done.more?.waiting).toBeUndefined();
    expect(done.more?.versions?.[0]?.content).toBe("3%");
  });

  it("reads what a coworker says in the tags", () => {
    const tags = ["kind:price-rule", "for:Nordlys AS", "from:2026-04-01", "only:me"];
    expect(moreFromTags([...tags, "tea"], { botId: "asha" })).toEqual({
      tags: ["tea"],
      category: "price-rule",
      more: {
        party: "Nordlys AS",
        validFrom: "2026-04-01",
        ...{ reach: "coworker", reachId: "asha" },
      },
    });
    // "Only for this name" without a name would shut everybody out.
    expect(moreFromTags(["only:party"], { botId: "asha" }).more).toEqual({});
  });

  it("two rules that disagree are shown on both", () => {
    const one = memory({ id: "a", key: "Dealer discount 2025", more: { party: "Nordlys" } });
    const two = memory({
      ...{ id: "b", key: "Dealer discount 2026", content: "4%" },
      more: { party: "nordlys" },
    });
    expect([...disagreeing([one, two])]).toEqual([
      ["a", ["b"]],
      ["b", ["a"]],
    ]);
    const later = { ...two, more: { party: "Nordlys", validFrom: "2026-04-01" } };
    const ended = { ...one, more: { party: "Nordlys", validUntil: "2026-03-31" } };
    expect(disagreeing([ended, later]).size).toBe(0);
    expect(disagreeing([one, { ...two, key: "Freight" }]).size).toBe(0);
  });
});
