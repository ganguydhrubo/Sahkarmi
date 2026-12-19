import { describe, expect, it } from "vitest";
import { glimmerFit } from "./muse-glimmer";

describe("Muse Glimmer: offered only where it is known to fit", () => {
  it("runs on a Mac with Apple silicon and 32 GB or more", () => {
    expect(
      glimmerFit({ platform: "darwin", arch: "arm64", totalGb: 32, dedicatedGpu: false }),
    ).toBe("can");
    expect(
      glimmerFit({ platform: "darwin", arch: "arm64", totalGb: 64, dedicatedGpu: false }),
    ).toBe("can");
  });

  it("needs a stronger computer everywhere else, a graphics card's memory being unknown", () => {
    expect(
      glimmerFit({ platform: "darwin", arch: "arm64", totalGb: 16, dedicatedGpu: false }),
    ).toBe("stronger");
    expect(glimmerFit({ platform: "darwin", arch: "x64", totalGb: 64, dedicatedGpu: true })).toBe(
      "stronger",
    );
    expect(glimmerFit({ platform: "win32", arch: "x64", totalGb: 64, dedicatedGpu: true })).toBe(
      "stronger",
    );
    expect(glimmerFit({ platform: "win32", arch: "x64", totalGb: 16, dedicatedGpu: false })).toBe(
      "stronger",
    );
  });
});
