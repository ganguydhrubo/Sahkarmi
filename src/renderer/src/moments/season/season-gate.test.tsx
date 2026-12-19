import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seasonPhaseFor } from "./calendar";
import { SeasonMount } from "./SeasonMount";
import { nextSeasonCheck } from "./season-gate";

vi.mock("./index", () => ({
  SeasonBanner: (props: { lang: string; dir: "ltr" | "rtl"; onClose: () => void }) => (
    <div class="sb-scene" lang={props.lang} dir={props.dir}>
      <button type="button" onClick={props.onClose}>
        Close
      </button>
    </div>
  ),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("local season gate", () => {
  it("checks every campaign boundary in seven computer time zones", () => {
    try {
      for (const zone of [
        "Asia/Kolkata",
        "America/New_York",
        "America/Los_Angeles",
        "Europe/London",
        "Asia/Tokyo",
        "Australia/Sydney",
        "Pacific/Auckland",
      ]) {
        vi.stubEnv("TZ", zone);
        for (const [year, month, day, before, after] of [
          [2026, 11, 19, null, "christmas"],
          [2026, 11, 26, "christmas", "countdown"],
          [2027, 0, 1, "countdown", "newyear"],
          [2027, 0, 5, "newyear", null],
        ] as const) {
          const boundary = new Date(year, month, day).getTime();
          expect(seasonPhaseFor(new Date(boundary - 1)), zone).toBe(before);
          expect(seasonPhaseFor(new Date(boundary)), zone).toBe(after);
          expect(seasonPhaseFor(new Date(boundary + 1)), zone).toBe(after);
          expect(nextSeasonCheck(new Date(boundary - 1)), zone).toBe(1);
        }
        expect(nextSeasonCheck(new Date(2027, 0, 5))).toBeNull();
        expect(seasonPhaseFor(new Date(2027, 11, 19))).toBeNull();
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("schedules the next dawn or dusk with one timer", () => {
    const beforeDawn = new Date(2026, 11, 24, 5, 59, 59, 999);
    const beforeDusk = new Date(2026, 11, 24, 16, 59, 59, 999);
    expect(nextSeasonCheck(beforeDawn)).toBe(1);
    expect(nextSeasonCheck(beforeDusk)).toBe(1);
    expect(nextSeasonCheck(new Date(2026, 11, 24, 6))).toBe(
      new Date(2026, 11, 24, 17).getTime() - new Date(2026, 11, 24, 6).getTime(),
    );
  });

  it("activates across midnight, resyncs on focus, and removes itself after expiry", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 23, 59, 59, 999));
    const view = render(() => <SeasonMount lang="en" />);
    expect(view.container.querySelector(".sb-scene")).toBeNull();
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(view.container.querySelector(".sb-scene")).not.toBeNull();
    expect(vi.getTimerCount()).toBe(1);

    vi.setSystemTime(new Date(2027, 0, 5));
    window.dispatchEvent(new Event("focus"));
    expect(view.container.querySelector(".sb-scene")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    view.unmount();
  });

  it("updates the language and stops scheduling after a dismissal", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 12));
    const [lang, setLang] = createSignal("ar");
    const view = render(() => <SeasonMount lang={lang()} />);
    expect(view.container.querySelector(".sb-scene")?.getAttribute("dir")).toBe("rtl");
    setLang("he");
    expect(view.container.querySelector(".sb-scene")?.getAttribute("lang")).toBe("he");
    view.container.querySelector("button")?.click();
    expect(view.container.querySelector(".sb-scene")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    view.unmount();
  });

  it("resyncs after a local time-zone change when the window regains focus", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-18T20:00:00Z"));
      vi.stubEnv("TZ", "America/New_York");
      const view = render(() => <SeasonMount lang="en" />);
      expect(view.container.querySelector(".sb-scene")).toBeNull();

      vi.stubEnv("TZ", "Asia/Kolkata");
      window.dispatchEvent(new Event("focus"));
      expect(view.container.querySelector(".sb-scene")).not.toBeNull();

      vi.setSystemTime(new Date(2027, 0, 5));
      document.dispatchEvent(new Event("visibilitychange"));
      expect(view.container.querySelector(".sb-scene")).toBeNull();
      view.unmount();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
