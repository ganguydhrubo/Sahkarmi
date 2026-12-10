import { afterEach, describe, expect, it, vi } from "vitest";
import { withTransition } from "./view-transition";

/** Gives the test document a startViewTransition (jsdom has none). */
function setStart(start: unknown) {
  Object.defineProperty(document, "startViewTransition", {
    value: start,
    configurable: true,
    writable: true,
  });
}

function motion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce })),
  );
}

afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
});

describe("view transitions (P2-10)", () => {
  it("just makes the change where the browser has no view transitions (tests, old engines)", () => {
    motion(false);
    const update = vi.fn();
    withTransition("screen", update);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("animates the change and marks its kind while it runs", async () => {
    motion(false);
    let finish: () => void = () => undefined;
    const start = vi.fn((update: () => void) => {
      update();
      return { finished: new Promise<void>((resolve) => (finish = resolve)) };
    });
    setStart(start);
    const update = vi.fn();
    withTransition("palette", update);
    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vt).toBe("palette");
    // A second change while one runs happens at once, without a second transition.
    const second = vi.fn();
    withTransition("toast", second);
    expect(second).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.documentElement.dataset.vt).toBeUndefined();
  });

  it("skips the animation when the owner asked for less motion", () => {
    motion(true);
    const start = vi.fn();
    setStart(start);
    const update = vi.fn();
    withTransition("screen", update);
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
