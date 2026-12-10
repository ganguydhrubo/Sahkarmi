// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isUsed, requiredClasses } from "./css-unused";

describe("css-unused (P2-14)", () => {
  it("judges a selector only by the classes it needs", () => {
    expect(requiredClasses(".a .b > .c:hover")).toEqual(["a", "b", "c"]);
    // A class inside :not()/:is()/:where()/:has() never makes a rule dead.
    expect(requiredClasses("button:not(.gone):is(.x, .y)")).toEqual([]);
    expect(requiredClasses(".card:has(.gone) .title")).toEqual(["card", "title"]);
    // Escaped (Tailwind-style) names are left alone.
    expect(requiredClasses(".size-\\[18px\\]")).toBeNull();
  });

  it("keeps classes the code builds from a prefix or a library adds", () => {
    const words = new Set(["bot-row", "status"]);
    expect(isUsed("bot-row", words, [])).toBe(true);
    expect(isUsed("status-working", words, ["status-"])).toBe(true);
    expect(isUsed("katex-display", words, ["katex"])).toBe(true);
    expect(isUsed("bot-row-preview", words, ["status-"])).toBe(false);
  });
});
