import { describe, expect, it } from "vitest";
import { takeFirstLight } from "./job-done";

describe("first light", () => {
  it("fires once, on the first finished job ever", () => {
    localStorage.clear();
    expect(takeFirstLight()).toBe(true);
    expect(takeFirstLight()).toBe(false);
  });
});
