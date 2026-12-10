import { render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const renderToString = vi.fn((tex: string) => `<span class="katex">${tex}</span>`);
vi.mock("katex", () => ({ default: { renderToString } }));
vi.mock("katex/dist/katex.min.css", () => ({}));

import { MathBlock } from "./RichExtras";

/** A stand-in IntersectionObserver the test moves by hand. */
let observers: { callback: IntersectionObserverCallback; options?: IntersectionObserverInit }[];
class FakeObserver {
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    observers.push({ callback, options });
  }
  observe() {}
  disconnect() {}
}
function scrollNear() {
  for (const { callback } of observers) {
    callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  }
}

beforeEach(() => {
  observers = [];
  renderToString.mockClear();
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe("long chats (new-5)", () => {
  it("typesets a formula only when it comes near the screen", async () => {
    render(() => <MathBlock tex="E = mc^2" fallback={<pre>E = mc^2</pre>} />);
    expect(screen.getByText("E = mc^2")).toBeInTheDocument();
    expect(observers[0]?.options?.rootMargin).toBe("800px 0px");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(renderToString).not.toHaveBeenCalled();

    scrollNear();
    await waitFor(() => expect(renderToString).toHaveBeenCalledWith("E = mc^2", expect.anything()));
    await waitFor(() => expect(document.querySelector(".md-math .katex")).not.toBeNull());
  });
});
