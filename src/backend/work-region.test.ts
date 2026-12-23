import { describe, expect, it } from "vitest";
import { workRegionRule } from "./work-region";

describe("workRegionRule", () => {
  it("follows the computer's own region, and is Indian only on an Indian PC", () => {
    const german = workRegionRule({ timeZone: "Europe/Berlin", locale: "de-DE" });
    expect(german).toContain("de-DE");
    expect(german).toContain("Europe/Berlin");
    expect(german).not.toMatch(/INR|GST|lakh|India/);
    expect(workRegionRule({ timeZone: "Asia/Calcutta", locale: "en-IN" })).toContain("INR");
  });
});
