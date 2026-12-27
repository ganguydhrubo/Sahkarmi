import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GuidanceSettings } from "../components/GuidanceSettings";
import { loadHelpWords, t } from "../i18n";
import { ONBOARDING_KEY, onboardingState, reloadOnboardingForTests } from "../onboarding";
import { bringIntoSight, findPart, GuidedTour, type GuidedTourProps } from "./GuidedTour";
import { shownStops } from "./stops";

beforeAll(() => loadHelpWords());
beforeEach(() => {
  window.localStorage.clear();
  reloadOnboardingForTests();
  (window as unknown as { sahkarmi: object }).sahkarmi = {};
});
afterEach(cleanup);
const WAIT = { timeout: 4_000 };

function openTour(own: Partial<GuidedTourProps> = {}) {
  const props = {
    view: "home" as const,
    inChat: false,
    asking: 0,
    done: {},
    onGo: vi.fn(),
    onReturn: vi.fn(),
    onAction: vi.fn(),
    onEnd: vi.fn(),
    ...own,
  };
  const shown = render(() => <GuidedTour {...props} />);
  return { ...props, close: shown.unmount };
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => document.querySelector(".tour-card h2")?.textContent;
const search = (value: string) =>
  fireEvent.input(screen.getByRole("searchbox"), { target: { value } });

describe("finding a stop (A21 point 5)", () => {
  it("a found question opens its stop with that one answer open", async () => {
    openTour();
    await search("muse meta");
    await press(t("helpQMuse"));
    await waitFor(() => expect(title()).toBe(t("setOwnAi")));
    const open = [...document.querySelectorAll("details[open] summary")];
    expect(open.map((one) => one.textContent)).toEqual([t("helpQMuse")]);
  });

  it("offers the stop of the screen it was opened on, and the list from every card", async () => {
    openTour({ view: "money" });
    await press(/^Start here: Money$/);
    await waitFor(() => expect(title()).toBe("Money"));
    await press("All stops");
    expect(title()).toBe("Show me around");
  });

  it("says so when nothing matches", async () => {
    openTour();
    await search("zzzz");
    expect(screen.getByText(t("helpNoResults", { query: "zzzz" }))).toBeInTheDocument();
  });
});

describe("getting started inside the tour (A21 point 6)", () => {
  it("a stop's button leaves the tour and opens the thing; done, it is not there", async () => {
    const tour = openTour();
    await press(t("setAi"));
    await waitFor(() => expect(title()).toBe(t("setAi")));
    await press(t("welcomeConnect"));
    expect(tour.onAction).toHaveBeenCalledWith("connect");
    // It goes where the button says, not back to the old screen.
    expect(tour.onReturn).not.toHaveBeenCalled();
    tour.close();
    openTour({ done: { connect: true } });
    await press(t("setAi"));
    await waitFor(() => expect(title()).toBe(t("setAi")));
    expect(screen.queryByRole("button", { name: t("welcomeConnect") })).toBeNull();
  });

  it("the founder, Telegram and Discord stand on the first and the last card only", async () => {
    openTour();
    expect(screen.getByRole("button", { name: "Telegram" })).toBeInTheDocument();
    await press(t("helpQContact"));
    await waitFor(() => expect(title()).toBe(t("helpQContact")));
    expect(screen.queryByRole("button", { name: "Telegram" })).toBeNull();
    await press("Finish");
    expect(title()).toBe("You have seen it all");
    expect(screen.getByRole("button", { name: "Discord" })).toBeInTheDocument();
  });

  it("the last card starts a task, connects an AI or closes", async () => {
    for (const [words, called] of [
      ["welcomeStart", "task"],
      ["welcomeConnect", "connect"],
      ["tourFinish", null],
    ] as const) {
      const tour = openTour();
      await press(t("helpQContact"));
      await waitFor(() => expect(title()).toBe(t("helpQContact")));
      await press("Finish");
      await press(t(words));
      if (called) expect(tour.onAction).toHaveBeenCalledWith(called);
      else expect(tour.onAction).not.toHaveBeenCalled();
      expect(tour.onEnd).toHaveBeenCalled();
      tour.close();
      window.localStorage.clear();
      reloadOnboardingForTests();
    }
  });

  it("the tips switch stands in Settings", async () => {
    render(() => <GuidanceSettings />);
    await fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(t("helpTipsLabel")) }));
    expect(onboardingState().tipsOff).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").tipsOff).toBe(true);
  });
});

describe("leaving and going on (A21 point 7)", () => {
  it("opened again after leaving, it goes on from the same step", async () => {
    const tour = openTour();
    await press("Start the tour");
    await press("Next");
    await press("Next");
    const left = title();
    await press("Skip");
    expect(tour.onEnd).toHaveBeenCalledWith("skipped");
    expect(tour.onReturn).toHaveBeenCalledTimes(1);
    tour.close();
    openTour({ view: "money" });
    await press("Continue from step 3");
    expect(title()).toBe(left);
  });

  it("arrow keys move and Tab stays inside the card", async () => {
    openTour();
    await press("Start the tour");
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(title()).toBe(t("workspaceTeam"));
    await fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(title()).toBe("The menu");
    const card = screen.getByRole("dialog");
    const buttons = within(card).getAllByRole("button");
    buttons.at(-1)?.focus();
    await fireEvent.keyDown(buttons.at(-1) as HTMLElement, { key: "Tab" });
    expect(card.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(buttons.at(-1));
  });

  it("goes on when a part is not on the screen", async () => {
    openTour();
    await press("Start the tour");
    await screen.findByText("This part is not on the screen now. You can go on.", {}, WAIT);
    await press("Next");
    expect(document.querySelector(".tour-step")).toHaveTextContent(
      `Step 2 of ${shownStops().length}`,
    );
  });
});

describe("the lit part is on the screen (A21)", () => {
  const at = (element: HTMLElement, top: () => number) => {
    element.getBoundingClientRect = () => new DOMRect(10, top(), 200, 40);
  };

  it("lights the newest finished work of a chat, not the oldest far above", () => {
    document.body.innerHTML =
      '<button class="tool-group-header" id="old"></button><button class="tool-group-header" id="new"></button>';
    for (const one of document.querySelectorAll<HTMLElement>("button")) at(one, () => 5);
    const stop = shownStops().find((one) => one.id === "answer");
    expect(stop && findPart(stop)?.element.id).toBe("new");
    document.body.innerHTML = "";
  });

  it("scrolls at once and again while the chat above it still grows", async () => {
    document.body.innerHTML =
      '<div id="list" style="overflow-y: auto"><button id="part"></button></div>';
    const list = document.querySelector<HTMLElement>("#list") as HTMLElement;
    const part = document.querySelector<HTMLElement>("#part") as HTMLElement;
    list.getBoundingClientRect = () => new DOMRect(0, 100, 300, 300);
    // Inside the window, but behind the chat's own top edge.
    let top = 60;
    at(part, () => top);
    const scroll = vi.fn(() => {
      top = scroll.mock.calls.length === 1 ? 80 : 200;
    });
    part.scrollIntoView = scroll;
    await bringIntoSight(part);
    expect(scroll).toHaveBeenCalledTimes(2);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ behavior: "instant" }));
    document.body.innerHTML = "";
  });
});
