import { fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dismissalKey, seasonPhaseFor, seasonTime } from "./calendar";
import type { SeasonBannerProps } from "./index";
import SeasonBanner from "./SeasonBanner";
import { countdown, locale, messages, numberLocale } from "./season-strings";
import { SETTLE_MS } from "./snow";

describe("local calendar", () => {
  it.each([
    ["2026-12-18T23:59", null],
    ["2026-12-19T00:00", "christmas"],
    ["2026-12-25T23:59", "christmas"],
    ["2026-12-26T00:00", "countdown"],
    ["2026-12-31T23:59", "countdown"],
    ["2027-01-01T00:00", "newyear"],
    ["2027-01-04T23:59", "newyear"],
    ["2027-01-05T00:00", null],
    ["2027-12-25T12:00", null],
    ["invalid", null],
  ])("%s → %s", (date, phase) => expect(seasonPhaseFor(new Date(date))).toBe(phase));

  it("follows local dawn, dusk and the final minute", () => {
    for (const [hour, night] of [
      [5, true],
      [6, false],
      [16, false],
      [17, true],
    ] as const)
      expect(seasonTime(new Date(2026, 11, 24, hour)).night).toBe(night);
    expect(seasonTime(new Date(2026, 11, 31, 23, 59, 59, 925))).toMatchObject({
      minutes: 1,
      hours: 0,
      days: 1,
      next: 75,
    });
  });
});

describe("localised greetings", () => {
  it("covers every supported language with complete strings, numbers and units", () => {
    expect(Object.keys(messages)).toEqual(
      "en bn hi ar de es fr he it ja ko nl pl pt ru tr zh".split(" "),
    );
    for (const [code, copy] of Object.entries(messages)) {
      expect(copy).toHaveLength(7);
      expect(copy.every((s) => s.trim().length > 0 && !s.includes("�"))).toBe(true);
      for (const i of [2, 3, 4] as const) expect(copy[i]).toContain("#");
      const lang = locale(code);
      const text = countdown(lang, 1, 18, 45);
      expect(text).not.toMatch(/#|undefined/);
      expect(text).toContain(new Intl.NumberFormat(numberLocale(lang)).format(45));
      expect(countdown(lang, 4, 0, 0)).toContain("#");
    }
    expect(locale("bn-IN")).toBe("bn");
    expect(locale("zh-Hans")).toBe("zh");
    expect(locale("xx")).toBe("en");
  });
});

describe("banner ownership", () => {
  let focus = true;
  let system = false;
  let intersect: (on: boolean) => void;
  const disconnect = vi.fn();
  const request = vi.fn(() => 42);
  const cancel = vi.fn();
  const added = vi.fn(),
    removed = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 14, 30));
    localStorage.removeItem(dismissalKey);
    focus = true;
    system = false;
    vi.spyOn(document, "hasFocus").mockImplementation(() => focus);
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    vi.stubGlobal("requestAnimationFrame", request);
    vi.stubGlobal("cancelAnimationFrame", cancel);
    vi.stubGlobal("matchMedia", () => ({
      matches: system,
      addEventListener: added,
      removeEventListener: removed,
    }));
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersect = (isIntersecting) =>
            callback(
              [{ isIntersecting } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            );
        }
        observe() {
          intersect(true);
        }
        disconnect = disconnect;
      },
    );
    const ctx = { setTransform: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.removeItem(dismissalKey);
  });
  function mount(options: Partial<SeasonBannerProps> = {}) {
    const result = render(() => <SeasonBanner lang="en" dir="ltr" visible {...options} />);
    return { ...result, scene: () => result.container.querySelector<HTMLElement>(".sb-scene") };
  }
  it("switches phase live and removes every resource at expiry", () => {
    vi.setSystemTime(new Date(2026, 11, 25, 23, 59, 59));
    const x = mount({ reducedMotion: true });
    expect(x.scene()?.dataset.phase).toBe("christmas");
    vi.advanceTimersByTime(1000);
    expect(x.scene()?.dataset.phase).toBe("countdown");
    expect(x.getByText("6 days to go")).toBeInTheDocument();
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 0));
    vi.advanceTimersByTime(60000);
    expect(x.scene()?.dataset.phase).toBe("newyear");
    expect(x.getByRole("heading")).toHaveAccessibleName("Happy New Year 2027");
    vi.setSystemTime(new Date(2027, 0, 4, 23, 59));
    vi.advanceTimersByTime(60000);
    expect(x.scene()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    expect(disconnect).toHaveBeenCalled();
  });
  it("flips the live year at midnight, including the party sign", () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 50));
    const x = mount();
    expect(x.scene()?.querySelector(".sb-year span")).toBeNull();
    vi.advanceTimersByTime(9999);
    expect(x.scene()?.dataset.phase).toBe("countdown");
    vi.advanceTimersByTime(1);
    expect(x.scene()?.querySelector(".sb-year span")).toHaveTextContent("2026");
    expect(x.scene()?.querySelector(".sb-man text")).toHaveTextContent("2027");
  });
  it("updates countdown minutes in reduced motion without scheduling a frame", () => {
    vi.setSystemTime(new Date(2026, 11, 31, 17, 29, 56));
    const x = mount({ reducedMotion: true });
    const before = x.scene()?.querySelector("p")?.textContent;
    vi.advanceTimersByTime(4000);
    expect(x.scene()?.querySelector("p")?.textContent).not.toEqual(before);
    expect(request).not.toHaveBeenCalled();
  });
  it("honours the system setting even if the override is false", () => {
    system = true;
    const x = mount({ reducedMotion: false });
    expect(x.scene()?.dataset.still).toBe("true");
    expect(request).not.toHaveBeenCalled();
  });
  it.each(["ar", "he"])("mirrors the scene and translates the close button in %s", (lang) => {
    const x = mount({ lang, dir: "rtl" });
    expect(x.scene()).toHaveAttribute("dir", "rtl");
    expect(x.getByRole("button")).toHaveAccessibleName(messages[locale(lang)][6]);
    expect(x.scene()?.querySelector(".sb-land")).toHaveAttribute("aria-hidden", "true");
  });
  it("follows a live app language change, including the sign", () => {
    vi.setSystemTime(new Date(2026, 11, 27, 12));
    const [lang, change] = createSignal("en");
    const x = render(() => (
      <SeasonBanner lang={lang()} dir={lang() === "ar" ? "rtl" : "ltr"} visible />
    ));
    expect(x.getByText("5 days to go")).toBeInTheDocument();
    change("bn");
    expect(x.getByText("আর ৫ দিন")).toBeInTheDocument();
    expect(x.container.querySelector(".sb-man text")).toHaveTextContent("৫");
    change("ar");
    expect(x.container.querySelector(".sb-man text")).toHaveTextContent("٥");
    expect(x.container.querySelector(".sb-scene")).toHaveAttribute("dir", "rtl");
  });
  it("dismisses once and stays dismissed after remount", () => {
    const onClose = vi.fn();
    const x = mount({ onClose });
    fireEvent.click(x.getByRole("button"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(x.scene()).toBeNull();
    expect(localStorage.getItem(dismissalKey)).toBe("1");
    // jsdom queues its own zero-delay storage event after setItem.
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);
    x.unmount();
    expect(mount().scene()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each([{ enabled: false }, { visible: false }, { now: () => new Date(2027, 0, 5) }])(
    "does no work when unavailable %o",
    (options) => {
      expect(mount(options).scene()).toBeNull();
      expect(request).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it("pauses immediately off screen and after ten seconds of blur", () => {
    const x = mount();
    // The new screen is painted first, then the snow starts (A7).
    expect(request).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SETTLE_MS);
    expect(request).toHaveBeenCalledTimes(1);
    intersect(false);
    expect(x.scene()?.dataset.paused).toBe("true");
    expect(vi.getTimerCount()).toBe(0);
    intersect(true);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(request).toHaveBeenCalledTimes(2);
    focus = false;
    window.dispatchEvent(new Event("blur"));
    vi.advanceTimersByTime(9999);
    expect(x.scene()?.dataset.paused).toBe("false");
    vi.advanceTimersByTime(1);
    expect(x.scene()?.dataset.paused).toBe("true");
    expect(vi.getTimerCount()).toBe(0);
    focus = true;
    window.dispatchEvent(new Event("focus"));
    expect(x.scene()?.dataset.paused).toBe("false");
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(x.scene()?.dataset.paused).toBe("true");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("starts no snow when the banner is gone before the new screen has settled", () => {
    const x = mount();
    x.unmount();
    vi.advanceTimersByTime(SETTLE_MS * 2);
    expect(request).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("chooses lite on a four-core device and permits an explicit override", () => {
    vi.spyOn(navigator, "hardwareConcurrency", "get").mockReturnValue(4);
    const auto = mount();
    expect(auto.scene()?.dataset.lite).toBe("true");
    auto.unmount();
    expect(mount({ lite: false }).scene()?.dataset.lite).toBe("false");
  });
  it("disposes observers, timers, frames and listeners on unmount", () => {
    const listen = vi.spyOn(window, "addEventListener"),
      off = vi.spyOn(window, "removeEventListener");
    const doc = vi.spyOn(document, "addEventListener"),
      undo = vi.spyOn(document, "removeEventListener");
    const x = mount();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    vi.advanceTimersByTime(SETTLE_MS);
    x.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(cancel).toHaveBeenCalledWith(42);
    expect(disconnect).toHaveBeenCalledOnce();
    for (const [type, fn] of listen.mock.calls)
      if (type === "blur" || type === "focus") expect(off).toHaveBeenCalledWith(type, fn);
    for (const [type, fn] of doc.mock.calls)
      if (type === "visibilitychange") expect(undo).toHaveBeenCalledWith(type, fn);
    expect(removed).toHaveBeenCalledWith("change", added.mock.calls[0][1]);
    expect(x.container.querySelector("canvas")).toBeNull();
  });
});
