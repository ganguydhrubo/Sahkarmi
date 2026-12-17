import { describe, expect, it } from "vitest";
import { profileFor } from "./hardware-profile";
import { signatureDistance, signatureOf } from "./screen-watch";

describe("Live screen watcher", () => {
  it("tells a real change from the same picture", () => {
    const black = Buffer.alloc(4 * 4, 0);
    const white = Buffer.alloc(4 * 4, 255);
    const a = signatureOf(black, 4);
    expect(signatureDistance(a, signatureOf(black, 4))).toBe(0);
    expect(signatureDistance(a, signatureOf(white, 4))).toBeGreaterThan(200);
    expect(signatureDistance(a, new Uint8Array(3))).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("Hardware profile", () => {
  const gb = 1024 ** 3;
  it("looks at the screen less often and sends smaller frames on modest computers", () => {
    const light = profileFor({ cores: 2, totalBytes: 4 * gb, freeBytes: gb, dedicatedGpu: false });
    const standard = profileFor({
      cores: 4,
      totalBytes: 8 * gb,
      freeBytes: 2 * gb,
      dedicatedGpu: false,
    });
    const strong = profileFor({
      cores: 12,
      totalBytes: 16 * gb,
      freeBytes: 8 * gb,
      dedicatedGpu: true,
    });
    expect([light.tier, standard.tier, strong.tier]).toEqual(["light", "standard", "strong"]);
    expect(light.screenIntervalMs).toBeGreaterThan(standard.screenIntervalMs);
    expect(standard.screenIntervalMs).toBeGreaterThan(strong.screenIntervalMs);
    expect(light.frameWidth).toBeLessThan(strong.frameWidth);
  });
});
