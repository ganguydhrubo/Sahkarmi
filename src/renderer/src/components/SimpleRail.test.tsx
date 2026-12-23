import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureState } from "../../../shared/ipc";
import { applyFeatures } from "../features";
import { HUBS } from "../hubs";
import { setMenuStyle } from "../place-order";
import { AppNavigation } from "./Sidebar";

const simple = { id: "simple-home", enabled: true } as FeatureState;

/** Every screen the old More list offered (owner, 10 Dec: it repeated the hubs). */
const FORMER_MORE = [
  "tasks",
  "board",
  "orchestrator",
  "activity",
  "office",
  "memory",
  "knowledge",
  "files",
  "schedules",
  "routines",
  "workflows",
  "usage",
  "business",
  "marketplace",
];

function rail(onSelectView = vi.fn()) {
  render(() => (
    <>
      <AppNavigation
        view="home"
        pendingApprovals={0}
        onSelectView={onSelectView}
        onShowTeam={vi.fn()}
        onToggleHelp={vi.fn()}
        onOpenSearch={vi.fn()}
      />
      <p>Outside the rail</p>
    </>
  ));
  return { onSelectView, nav: screen.getByRole("navigation", { name: "Sahkarmi" }) };
}

beforeEach(() => {
  window.sahkarmi = {} as unknown as typeof window.sahkarmi;
  applyFeatures([simple]);
});
afterEach(() => applyFeatures([]));

describe("the Simple rail", () => {
  it("keeps the simple menu to the main places, with the rest under All features", () => {
    setMenuStyle("simple");
    const { nav } = rail();
    const names = within(nav)
      .getAllByRole("button")
      .map((button) => button.textContent?.trim());
    expect(names).toEqual(
      expect.arrayContaining(["Home", "Coworkers", "Work", "Automate", "All features"]),
    );
    expect(names).not.toContain("Library");
    expect(names).not.toContain("Insights");
  });

  it("shows every place in the open column, in the owner's order (A14 row 2)", () => {
    setMenuStyle("simple");
    render(() => (
      <AppNavigation
        layout="places"
        view="connections"
        pendingApprovals={2}
        onSelectView={vi.fn()}
        onShowTeam={vi.fn()}
      />
    ));
    const places = [...document.querySelectorAll(".simple-rail-place")];
    expect(places.map((place) => place.querySelector("span")?.textContent)).toEqual([
      "Home",
      "Coworkers",
      "Work",
      "Approvals",
      "Automate",
      "Insights",
      "Connections",
      "Library",
    ]);
    for (const place of places) expect(place.querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Connections" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("names each place once, with no More list repeating the hubs", () => {
    setMenuStyle("full");
    const { nav } = rail();
    const names = within(nav)
      .getAllByRole("button")
      .map((button) => button.textContent?.trim())
      .filter((name): name is string => Boolean(name));
    expect(names).toEqual(
      expect.arrayContaining([
        "Home",
        "Coworkers",
        "Work",
        "Approvals",
        "Automate",
        "Library",
        "Insights",
        "Search",
        "Help",
        "Settings",
      ]),
    );
    expect(within(nav).queryByRole("button", { name: "More" })).toBeNull();
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps every screen More used to list as a tab in one of the hubs", () => {
    const tabs = HUBS.flatMap((hub) => hub.tabs.map((tab) => tab.view));
    for (const view of FORMER_MORE) expect(tabs, view).toContain(view);
  });

  it("opens a hub on its tab from the rail", async () => {
    const { onSelectView, nav } = rail();
    await fireEvent.click(within(nav).getByRole("button", { name: "Automate" }));
    expect(onSelectView).toHaveBeenCalledWith("automate");
  });
});
