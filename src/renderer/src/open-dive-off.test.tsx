import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { switchOpenDive } from "../../shared/open-dive";
import FeaturesView from "./components/FeaturesView";
import HandsOnEngineRow from "./components/HandsOnEngineRow";
import { TopBar } from "./components/TopBar";
import { WhatsNewCard } from "./components/WhatsNewDialog";
import { chooseOffer, emptyMemory, type NextStepSignals, tryThis } from "./next-steps";
import { openDiveHost } from "./open-dive-host";
import { shownStops } from "./tour/stops";

const DIVE = /open dive/i;

describe("0.43 without Open Dive (owner, 26 Dec)", () => {
  beforeEach(() => switchOpenDive(false));
  afterEach(() => {
    switchOpenDive(true);
    localStorage.clear();
  });

  it("has no button in the top bar and no feature, idea or command", async () => {
    window.sahkarmi = {
      telegram: { status: async () => ({ paired: false }) },
      ownAi: { list: async () => [] },
      voice: { getState: async () => ({ models: [], systemVoiceLanguages: [] }) },
    } as never;
    render(() => <TopBar view="home" waiting={0} onOpenPlace={vi.fn()} onHandsOn={vi.fn()} />);
    render(() => <FeaturesView setView={vi.fn()} openSettings={vi.fn()} startLive={vi.fn()} />);
    expect(document.body.textContent).not.toMatch(DIVE);
    expect(document.body.textContent).not.toMatch(/work by voice/i);
    fireEvent.click(await screen.findByRole("tab", { name: "Every feature" }));
    await screen.findAllByRole("listitem");
    expect(document.body.innerHTML).not.toMatch(DIVE);
  });

  it("keeps the desktop engine row in Settings, without the shortcut", async () => {
    const shortcut = vi.fn(async () => ({ enabled: true, accelerator: "Ctrl+Space" }));
    window.sahkarmi = { ...window.sahkarmi, live: { shortcut } } as never;
    render(() => (
      <HandsOnEngineRow
        state={{ desktopEngine: "standard", handsOnAvailable: true } as never}
        setPolicy={vi.fn()}
        run={vi.fn()}
        runShown={vi.fn()}
      />
    ));
    await waitFor(() => expect(document.body.textContent).not.toBe(""));
    expect(shortcut).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toMatch(DIVE);
  });

  it("has no line in What's new, the tour, Help or the offers", () => {
    localStorage.setItem("sahkarmi_seen_release", "0.41.0");
    const { container } = render(() => <WhatsNewCard version="0.42.0" />);
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(DIVE);
    expect(JSON.stringify(shownStops())).not.toMatch(/dive/i);
    expect(tryThis().all).toBe(7);
    const now = Date.now();
    const signals = {
      now,
      requests: Array.from({ length: 6 }, (_, index) => ({
        key: `r${index}`,
        at: now,
        long: true,
      })),
      teamRuns: 0,
      attachments: [],
    } as unknown as NextStepSignals;
    expect(chooseOffer(signals, emptyMemory())).not.toBe("dive-voice");
    switchOpenDive(true);
    expect(chooseOffer(signals, emptyMemory())).toBe("dive-voice");
  });

  it("listens to nothing and opens nothing", () => {
    const live = { onCommand: vi.fn(), context: vi.fn(), command: vi.fn() };
    window.sahkarmi = { ...window.sahkarmi, live } as never;
    openDiveHost({} as never).open("maya");
    for (const call of Object.values(live)) expect(call).not.toHaveBeenCalled();
  });
});
