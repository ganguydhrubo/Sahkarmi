import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { appCommands, GO_TO_VIEWS } from "../app-commands";
import { MAIN_PLACES, menuStyle, railOrder, setMenuStyle } from "../place-order";
import FeaturesView from "./FeaturesView";

function stubApis() {
  window.sahkarmi = {
    ...window.sahkarmi,
    telegram: { ...window.sahkarmi?.telegram, status: vi.fn(async () => ({ paired: false })) },
    ownAi: { ...window.sahkarmi?.ownAi, list: vi.fn(async () => [{ id: "x" }]) },
    voice: {
      ...window.sahkarmi?.voice,
      getState: vi.fn(async () => ({ models: [{ installed: true }], systemVoiceLanguages: [] })),
    },
  } as unknown as typeof window.sahkarmi;
}

describe("All features and the simple menu", () => {
  it("lists every place Ctrl+K opens, plus Hands-on Live and the setting features, each once", async () => {
    stubApis();
    const setView = vi.fn();
    const openSettings = vi.fn();
    const startLive = vi.fn();
    render(() => (
      <FeaturesView setView={setView} openSettings={openSettings} startLive={startLive} />
    ));
    // The page opens on "What do you want to do?"; the full list (parity) is the second tab.
    fireEvent.click(await screen.findByRole("tab", { name: "Every feature" }));
    const items = await screen.findAllByRole("listitem");
    const ids = items.map((item) => item.getAttribute("data-feature"));
    expect(new Set(ids).size).toBe(ids.length);
    // Same list as Ctrl+K: every "go to" command (except this page itself) is on the page.
    const commands = appCommands({
      bots: () => [],
      setView: () => undefined,
      selectBot: () => undefined,
      editBot: () => undefined,
      markUnread: () => undefined,
      setBotMuted: () => undefined,
      createCoworker: () => undefined,
      toggleSidebar: () => undefined,
      startTour: () => undefined,
      openHelp: () => undefined,
      checkUpdates: () => undefined,
      refreshModels: () => undefined,
      startLive: () => undefined,
    });
    for (const command of commands.filter((entry) => entry.id.startsWith("go:"))) {
      if (command.id === "go:features") continue;
      expect(ids).toContain(command.id);
    }
    expect(commands.some((command) => command.id === "live:start")).toBe(true);
    // Every line is written, never an empty description.
    for (const item of items) expect(item.querySelector("small")?.textContent?.trim()).toBeTruthy();
    // The phone is not linked: it says so, and its button sets it up.
    await waitFor(() =>
      expect(
        document.querySelector('[data-feature="settings:telegram"]')?.getAttribute("data-state"),
      ).toBe("setup"),
    );
    await fireEvent.click(
      within(document.querySelector('[data-feature="settings:telegram"]') as HTMLElement).getByRole(
        "button",
      ),
    );
    expect(openSettings).toHaveBeenCalledWith("telegram");
    await fireEvent.click(
      within(document.querySelector('[data-feature="live"]') as HTMLElement).getByRole("button"),
    );
    expect(startLive).toHaveBeenCalled();
    await fireEvent.click(
      within(document.querySelector('[data-feature="go:board"]') as HTMLElement).getByRole(
        "button",
      ),
    );
    expect(setView).toHaveBeenCalledWith("board");
    // Search narrows the list.
    await fireEvent.input(screen.getByRole("searchbox"), { target: { value: "kanban-never" } });
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("the simple menu keeps four main places (plus pins and Approvals); the full menu keeps all", () => {
    const before = menuStyle();
    setMenuStyle("simple");
    const simple = railOrder();
    for (const place of MAIN_PLACES) expect(simple).toContain(place);
    expect(simple).not.toContain("library");
    setMenuStyle("full");
    expect(railOrder()).toContain("library");
    expect(railOrder()).toContain("insights");
    setMenuStyle(before);
    expect(GO_TO_VIEWS.some((entry) => entry.view === "features")).toBe(true);
  });
});
