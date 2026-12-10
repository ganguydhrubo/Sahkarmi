import { describe, expect, it } from "vitest";
import { FEATURES_OFF_BY_DEFAULT } from "../shared/feature-defaults";
import { BUILT_IN_FEATURES } from "./feature-registry";

describe("the window's feature fallback", () => {
  it("lists exactly the built-in features the backend ships off", () => {
    const off = BUILT_IN_FEATURES.filter((feature) => !feature.defaultEnabled).map(
      (feature) => feature.id,
    );
    expect([...FEATURES_OFF_BY_DEFAULT].sort()).toEqual(off.sort());
  });
});
