import { render } from "@solidjs/testing-library";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Entry = { target: Element; contentRect: { width: number } };
let answer: (entries: Entry[]) => void = () => undefined;
let observers = 0;

beforeEach(() => {
  observers = 0;
  vi.resetModules();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: (entries: Entry[]) => void) {
        observers += 1;
        answer = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("slides a long line with the widths the observer brings, and never asks the page itself (A7)", async () => {
  const { ScrollLine } = await import("./ScrollLine");
  const asked = vi.spyOn(Element.prototype, "scrollWidth", "get");
  render(() => (
    <>
      <ScrollLine text="Checks the supplier statement of September" />
      <ScrollLine text="Free" />
    </>
  ));
  const [long, short] = document.querySelectorAll(".scroll-line");
  const width = (target: Element | null | undefined, size: number) =>
    ({ target, contentRect: { width: size } }) as Entry;
  answer([
    ...[width(long, 100), width(long?.firstElementChild, 180)],
    ...[width(short, 100), width(short?.firstElementChild, 30)],
  ]);
  expect(long).toHaveClass("scroll-line-moving");
  expect((long as HTMLElement).style.getPropertyValue("--scroll-distance")).toBe("-80px");
  expect(short).not.toHaveClass("scroll-line-moving");
  // A row out of view has no size yet: it waits for the real one.
  answer([width(long, 0), width(long?.firstElementChild, 0)]);
  expect(long).not.toHaveClass("scroll-line-moving");
  expect(asked).not.toHaveBeenCalled();
  expect(observers).toBe(1);
  asked.mockRestore();
});
