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

describe("Live screen words", () => {
  it("reads the screen after a change even in silence, sends only new words, and forgets them on stop", async () => {
    const { ScreenWatch } = await import("./screen-watch");
    const { screenTextNote } = await import("./screen-text");
    let shade = 0;
    const image = () =>
      ({
        resize: () => ({ toBitmap: () => Buffer.alloc(32 * 18 * 4, shade) }),
        toJPEG: () => Buffer.from([shade]),
        isEmpty: () => false,
      }) as unknown as Electron.NativeImage;
    const reads: number[] = [];
    let now = 1_000;
    const watch = new ScreenWatch({
      intervalMs: 60_000,
      frameWidth: 1280,
      now: () => now,
      capture: async () => image(),
      displaySize: () => ({ width: 1920, height: 1080 }),
      readText: async (jpeg) => {
        reads.push(jpeg[0] ?? -1);
        return [`Window ${jpeg[0]}`];
      },
    });
    (watch as unknown as { start(): void }).start();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(watch.takeText()?.lines).toEqual(["Window 0"]);
    expect(watch.takeText()).toBeNull();
    // The screen changes while the owner says nothing: it is read again after the quiet gap.
    shade = 200;
    now += 5_000;
    await watch.look();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(watch.takeText()?.lines).toEqual(["Window 200"]);
    expect(reads).toEqual([0, 200]);
    watch.stop();
    expect(watch.takeText()).toBeNull();
    expect(screenTextNote(["A", "B"], new Date(2026, 0, 1, 9, 5, 7))).toContain("at 09:05:07");
  });
});
