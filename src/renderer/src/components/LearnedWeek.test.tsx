import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LanguageCode } from "../preferences";
import LearnedWeek, { WORDS, weekLine } from "./LearnedWeek";

const WEEK = { ways: 3, clean: 14, minutes: 40 };
const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;

beforeEach(() => {
  window.localStorage.clear();
  bridge.sahkarmi = { intelligence: { learnedWeek: vi.fn(async () => WEEK) } };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  bridge.sahkarmi = before;
});

describe("what was learned this week", () => {
  it("says it on Home once a week, and not again after it was closed", async () => {
    const first = render(() => <LearnedWeek />);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Learned this week · new ways of working: 3 · tasks without an old error: 14 · minutes saved: 40",
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByRole("status")).toBeNull();
    first.unmount();
    render(() => <LearnedWeek />);
    await Promise.resolve();
    expect(window.sahkarmi.intelligence?.learnedWeek).toHaveBeenCalledTimes(1);
  });

  it("has nothing to say when nothing was learned, and words in every language", () => {
    expect(weekLine({ ways: 0, clean: 0, minutes: 0 }, "en")).toBeNull();
    for (const code of Object.keys(WORDS) as LanguageCode[]) {
      expect(weekLine(WEEK, code)).toMatch(/3.*14.*40/);
    }
  });
});
