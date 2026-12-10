import { describe, expect, it } from "vitest";
import { receiptText } from "./receipt";

describe("receiptText", () => {
  it("names only the parts that are not zero", () => {
    expect(receiptText({ steps: 6, files: 2, approvals: 1, ms: 125_000 })).toBe(
      "Done in 2 min · 6 steps · 2 files · 1 approval",
    );
    expect(receiptText({ steps: 1, files: 0, approvals: 0, ms: 4_200 })).toBe(
      "Done in 4 s · 1 step",
    );
  });
});
