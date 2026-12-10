import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureState } from "../../../shared/ipc";
import { applyFeatures } from "../features";
import { AppNavigation } from "./Sidebar";

const simple = { id: "simple-home", enabled: true } as FeatureState;

function rail(onSelectView = vi.fn()) {
  render(() => (
    <>
      <AppNavigation
        view="home"
        pendingApprovals={0}
        onSelectView={onSelectView}
        onShowTeam={vi.fn()}
      />
      <p>Outside the rail</p>
    </>
  ));
  const more = screen.getByRole("button", { name: "More" });
  const menu = () => screen.getByRole("menu", { name: "More", hidden: true });
  const isOpen = () => menu().classList.contains("simple-more-open");
  return { onSelectView, more, menu, isOpen };
}

beforeEach(() => {
  window.sahkarmi = {} as unknown as typeof window.sahkarmi;
  applyFeatures([simple]);
});
afterEach(() => applyFeatures([]));

describe("the Simple rail's More menu", () => {
  it("opens on click and an item opens its page", async () => {
    const { onSelectView, more, menu, isOpen } = rail();
    expect(isOpen()).toBe(false);
    await fireEvent.click(more);
    expect(isOpen()).toBe(true);
    expect(more).toHaveAttribute("aria-expanded", "true");
    const schedules = within(menu()).getByRole("menuitem", { name: "Schedules" });
    // A real click starts with mousedown, which the outside-click handler also hears.
    await fireEvent.mouseDown(schedules);
    await fireEvent.click(schedules);
    expect(onSelectView).toHaveBeenCalledWith("schedules");
    expect(isOpen()).toBe(false);
  });

  it("closes with Escape and with a click outside", async () => {
    const { more, isOpen } = rail();
    await fireEvent.click(more);
    await fireEvent.keyDown(document, { key: "Escape" });
    expect(isOpen()).toBe(false);
    await fireEvent.click(more);
    expect(isOpen()).toBe(true);
    await fireEvent.mouseDown(screen.getByText("Outside the rail"));
    expect(isOpen()).toBe(false);
  });
});
