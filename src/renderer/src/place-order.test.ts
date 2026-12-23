import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  orderPlaces,
  type PlaceUse,
  placeOf,
  RAIL_PLACES,
  readPlaceUse,
  recordPlaceUse,
} from "./place-order";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

beforeEach(() => window.localStorage.clear());

describe("menu order by use (P2-6)", () => {
  it("keeps the usual order until there are 14 days of use", () => {
    const use: PlaceUse = { since: "2026-12-01", days: { "2026-12-10": { insights: 50 } } };
    expect(orderPlaces(use, ["home"], day("2026-12-10"))).toEqual([...RAIL_PLACES]);
    expect(orderPlaces(null, ["home"], day("2026-12-10"))).toEqual([...RAIL_PLACES]);
  });

  it("moves the places used most in the last 14 days up; pins keep their spot", () => {
    const use: PlaceUse = {
      since: "2026-11-01",
      days: {
        "2026-12-09": { insights: 9, library: 4 },
        "2026-12-10": { automate: 6, work: 1 },
        // Older than 14 days: not counted.
        "2026-11-10": { approvals: 99 },
      },
    };
    expect(orderPlaces(use, ["home"], day("2026-12-10"))).toEqual([
      "home",
      "insights",
      "automate",
      "library",
      "work",
      "coworkers",
      "approvals",
      "connections",
    ]);
    // Approvals pinned: stays fourth (its usual spot, after Work) whatever the counts.
    expect(orderPlaces(use, ["home", "approvals"], day("2026-12-10"))).toEqual([
      "home",
      "insights",
      "automate",
      "approvals",
      "library",
      "work",
      "coworkers",
      "connections",
    ]);
  });

  it("counts opens per day and drops days older than 14", () => {
    recordPlaceUse("work", day("2026-11-01"));
    recordPlaceUse("work", day("2026-12-10"));
    recordPlaceUse("work", day("2026-12-10"));
    const use = readPlaceUse();
    expect(use?.since).toBe("2026-11-01");
    expect(use?.days).toEqual({ "2026-12-10": { work: 2 } });
  });

  it("knows which rail place a screen belongs to", () => {
    expect(placeOf("home")).toBe("home");
    expect(placeOf("coworker")).toBe("coworkers");
    expect(placeOf("approvals")).toBe("approvals");
    expect(placeOf("workflows")).toBe("work");
    expect(placeOf("settings")).toBeNull();
  });
});

describe("shortcut tips (P2-6)", () => {
  afterEach(() => {
    vi.resetModules();
    window.sessionStorage.clear();
  });

  it("names the key once, on the second mouse use in a session", async () => {
    window.sessionStorage.clear();
    const showToast = vi.fn();
    vi.doMock("./toast", () => ({ showToast }));
    const { noteMouseUse } = await import("./shortcut-tips");
    noteMouseUse("search");
    expect(showToast).not.toHaveBeenCalled();
    noteMouseUse("search");
    expect(showToast).toHaveBeenCalledWith({ text: "Tip: Ctrl+K does this from the keyboard." });
    noteMouseUse("search");
    noteMouseUse("settings");
    expect(showToast).toHaveBeenCalledTimes(1);
    vi.doUnmock("./toast");
  });

  it("stays quiet when the owner switched tips off", async () => {
    const showToast = vi.fn();
    vi.doMock("./toast", () => ({ showToast }));
    const { noteMouseUse, setShortcutTips } = await import("./shortcut-tips");
    setShortcutTips(false);
    noteMouseUse("new-coworker");
    noteMouseUse("new-coworker");
    expect(showToast).not.toHaveBeenCalled();
    setShortcutTips(true);
    vi.doUnmock("./toast");
  });
});

describe("menu order by use is the owner's choice (design ticket 09)", () => {
  it("is off for a new profile and for one that never chose", async () => {
    window.localStorage.clear();
    vi.resetModules();
    const fresh = await import("./place-order");
    expect(fresh.railByUse()).toBe(false);
  });

  it("stays on for an owner who switched it on", async () => {
    window.localStorage.setItem("sahkarmi:rail-by-use", "on");
    vi.resetModules();
    const chosen = await import("./place-order");
    expect(chosen.railByUse()).toBe(true);
    chosen.setRailByUse(false);
    expect(window.localStorage.getItem("sahkarmi:rail-by-use")).toBe("off");
  });
});
