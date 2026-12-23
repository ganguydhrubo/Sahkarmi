import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ChatFollow, followChat, NEAR_END_PX } from "./chat-follow";

const VIEW = 600;
let content = 0;
let view = VIEW;
let top = 0;
let clock = 0;
let away = false;
let element: HTMLDivElement;
let follow: ChatFollow;
const end = () => Math.max(0, content - view);

/** A scroll box as the browser has it: the position is kept within the content. */
function box(height: number) {
  content = height;
  view = VIEW;
  top = 0;
  element = document.createElement("div");
  document.body.append(element);
  Object.defineProperties(element, {
    scrollHeight: { get: () => content },
    clientHeight: { get: () => view },
    scrollTop: {
      get: () => Math.min(top, end()),
      set: (value: number) => {
        top = Math.max(0, Math.min(value, end()));
        element.dispatchEvent(new Event("scroll"));
      },
    },
  });
  follow = followChat(
    element,
    (value) => {
      away = value;
    },
    () => clock,
  );
  element.addEventListener("scroll", () => follow.onScroll());
  follow.pin();
}
const wheel = (pixels: number) => {
  element.dispatchEvent(new Event("wheel"));
  element.scrollTop += pixels;
};
const fromEnd = () => content - element.scrollTop - view;
const stream = (pixels: number) => {
  content += pixels;
  clock += 16;
  follow.keep();
};

describe("the chat follows the newest message (A13 points 28 to 30)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clock = 10_000;
    box(100_000);
  });
  afterEach(() => {
    follow.dispose();
    element.remove();
    vi.useRealTimers();
  });

  it("one wheel notch up shows the button, and nothing pulls the view back", () => {
    wheel(-100);
    expect(away).toBe(true);
    const place = element.scrollTop;
    for (let index = 0; index < 50; index += 1) stream(20);
    expect(element.scrollTop).toBe(place);
    expect(away).toBe(true);
  });

  it.each([1, 1.25, 1.5])(
    "many small steps up count at %s zoom, also while a reply streams",
    (zoom) => {
      let button = false;
      for (let step = 0; step < 400; step += 1) {
        wheel(-0.6 / zoom);
        stream(1);
        button ||= away;
        expect(away).toBe(fromEnd() > NEAR_END_PX);
      }
      expect(button).toBe(true);
    },
  );

  it("a slow drag of the scrollbar counts, however long it takes", () => {
    element.dispatchEvent(new Event("pointerdown"));
    for (let step = 0; step < 300; step += 1) {
      clock += 100;
      element.scrollTop -= 0.4;
    }
    expect(fromEnd()).toBeGreaterThan(NEAR_END_PX);
    expect(away).toBe(true);
    window.dispatchEvent(new Event("pointerup"));
    expect(away).toBe(true);
  });

  it("within 80 px there is no button, and going down again follows", () => {
    wheel(-60);
    expect(away).toBe(false);
    wheel(-200);
    expect(away).toBe(true);
    wheel(240);
    expect(away).toBe(false);
    stream(500);
    expect(fromEnd()).toBe(0);
  });

  it("after sending, the end is in view and stays there for the whole reply", () => {
    wheel(-5_000);
    follow.pin();
    // The message box shrinks (the view grows, the position is cut), then the message appears.
    view += 160;
    element.dispatchEvent(new Event("scroll"));
    content += 900;
    element.dispatchEvent(new Event("scroll"));
    for (let index = 0; index < 100; index += 1) {
      stream(30);
      expect(fromEnd()).toBe(0);
      expect(away).toBe(false);
    }
  });

  it("content that grows late without a word from the app still ends at the end", () => {
    content += 400;
    element.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(300);
    expect(fromEnd()).toBe(0);
  });

  it("a view moved by search or a screen reader stays, with the button", () => {
    element.scrollTop = 500;
    vi.advanceTimersByTime(300);
    expect(element.scrollTop).toBe(500);
    expect(away).toBe(true);
  });

  it("a bar that takes room under the chat never hides the last lines (A13 point 17)", () => {
    // At the end: the end stays in view.
    view -= 24;
    follow.keep();
    expect(fromEnd()).toBe(0);
    // Reading just above the end: what was the lowest visible line still is.
    wheel(-50);
    const lowest = element.scrollTop + view;
    view -= 60;
    follow.keep();
    expect(element.scrollTop + view).toBe(lowest);
    // Reading far above: the text does not move.
    wheel(-3_000);
    const place = element.scrollTop;
    view -= 60;
    follow.keep();
    expect(element.scrollTop).toBe(place);
    expect(away).toBe(true);
  });

  it("a chat shorter than the window never shows the button", () => {
    follow.dispose();
    box(300);
    element.dispatchEvent(new Event("wheel"));
    element.dispatchEvent(new Event("scroll"));
    expect(away).toBe(false);
    stream(700);
    expect(fromEnd()).toBe(0);
  });
});
