import { describe, expect, it } from "vitest";
import { chooseStep, isStepChoice, STEP_PLANS } from "./computer-step";

describe("the light way: a step for this computer at every start", () => {
  it("picks light at about 4 GB or 2 cores, strong at 16 GB with 8 cores, standard between", () => {
    expect(chooseStep({ totalGb: 3.8, cores: 4, freeGb: 1.2 })).toMatchObject({
      step: "light",
      reason: "memory",
    });
    expect(chooseStep({ totalGb: 8, cores: 2, freeGb: 4 })).toMatchObject({
      step: "light",
      reason: "cores",
    });
    expect(chooseStep({ totalGb: 7.9, cores: 4, freeGb: 3 })).toMatchObject({
      step: "standard",
      reason: "fits",
    });
    expect(chooseStep({ totalGb: 15.8, cores: 8, freeGb: 6 })).toMatchObject({
      step: "strong",
      reason: "fits",
    });
  });

  it("moves one step down when free memory is very low at start", () => {
    expect(chooseStep({ totalGb: 16, cores: 8, freeGb: 1 })).toMatchObject({
      step: "standard",
      reason: "free",
    });
    expect(chooseStep({ totalGb: 8, cores: 4, freeGb: 1 })).toMatchObject({
      step: "light",
      reason: "free",
    });
  });

  it("keeps the owner's own choice", () => {
    expect(chooseStep({ totalGb: 32, cores: 16, freeGb: 20 }, "light")).toMatchObject({
      step: "light",
      reason: "chosen",
      choice: "light",
    });
    expect(isStepChoice("auto")).toBe(true);
    expect(isStepChoice("turbo")).toBe(false);
  });

  it("does less at once on lighter steps, never nothing", () => {
    expect(STEP_PLANS.light.aiTools).toBeGreaterThanOrEqual(1);
    expect(STEP_PLANS.light.aiTools).toBeLessThan(STEP_PLANS.standard.aiTools);
    expect(STEP_PLANS.standard.aiTools).toBeLessThan(STEP_PLANS.strong.aiTools);
    expect(STEP_PLANS.light).toMatchObject({ warmUp: false, lightLook: true });
  });
});
