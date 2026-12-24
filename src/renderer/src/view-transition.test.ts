import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTransition } from "./view-transition";

const animate = vi.fn();
const motion = (reduce: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce })),
  );
const show = (name: string) => () => {
  document.body.innerHTML = `<section class="${name}"></section>`;
};

beforeEach(() => {
  animate.mockReset();
  Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
});
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("the soft rise of a new screen (P2-10)", () => {
  it("just makes the change where nothing can move (tests, old engines)", () => {
    motion(false);
    Reflect.deleteProperty(Element.prototype, "animate");
    const update = vi.fn(show("center-view"));
    withTransition("screen", update);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("moves only the new part, and never the whole window (A7)", () => {
    motion(false);
    const whole = vi.fn();
    Object.defineProperty(document, "startViewTransition", { value: whole, configurable: true });
    withTransition("screen", show("center-view"));
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.contexts[0]).toBe(document.querySelector(".center-view"));
    expect(whole).not.toHaveBeenCalled();
    Reflect.deleteProperty(document, "startViewTransition");
  });

  it("does not move the old screen while the new one is still being loaded", () => {
    motion(false);
    show("center-view")();
    withTransition("screen", () => undefined);
    expect(animate).not.toHaveBeenCalled();
  });

  it("skips the movement when the owner asked for less motion", () => {
    motion(true);
    const update = vi.fn(show("center-view"));
    withTransition("screen", update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(animate).not.toHaveBeenCalled();
  });
});
