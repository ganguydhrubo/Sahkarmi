import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GlobalSearch } from "../components/GlobalSearch";
import { AppNavigation } from "../components/Sidebar";
import { applyFeatures } from "../features";
import { officeEn } from "../i18n-office";
import { officeBn } from "../i18n-office-bn";
import { officeHi } from "../i18n-office-hi";
import { officeWorld } from "../i18n-office-world";
import { SUPPORTED_LANGUAGES, setShowOffice, showOffice } from "../preferences";

afterEach(() => {
  setShowOffice(true);
  applyFeatures([]);
  vi.unstubAllGlobals();
});

function menu(onSelectView = vi.fn()) {
  // The classic icon rail (every place as a button): the simple Home is on by default now.
  applyFeatures([
    {
      id: "simple-home",
      name: "simple-home",
      description: "",
      category: "core",
      origin: "built-in",
      availability: "available",
      reason: null,
      enabled: false,
      canDisable: true,
    },
  ]);
  render(() => (
    <AppNavigation
      view="coworker"
      pendingApprovals={0}
      onSelectView={onSelectView}
      onShowTeam={() => undefined}
    />
  ));
  return onSelectView;
}

describe("the Office in the menu", () => {
  it("has its own entry, and opens the office screen", () => {
    const onSelectView = menu();
    fireEvent.click(screen.getByRole("button", { name: "Office" }));
    expect(onSelectView).toHaveBeenCalledWith("office");
  });

  it("is on by default; Show office off removes the entry at once", () => {
    expect(showOffice()).toBe(true);
    menu();
    expect(screen.getByRole("button", { name: "Office" })).toBeInTheDocument();
    setShowOffice(false);
    expect(screen.queryByRole("button", { name: "Office" })).toBeNull();
    expect(window.localStorage.getItem("sahkarmi:show-office")).toBe("off");
    // The other entries stay.
    expect(screen.getByRole("button", { name: "Tasks" })).toBeInTheDocument();
    setShowOffice(true);
    expect(screen.getByRole("button", { name: "Office" })).toBeInTheDocument();
  });
});

describe("the Office in Ctrl+K search", () => {
  function palette(places: Parameters<typeof GlobalSearch>[0]["places"]) {
    vi.stubGlobal("sahkarmi", { agent: { searchMessages: vi.fn(async () => []) } });
    const onClose = vi.fn();
    const onOpenCoworker = vi.fn();
    render(() => (
      <GlobalSearch
        open
        bots={[]}
        workspaceId={null}
        onClose={onClose}
        onOpenCoworker={onOpenCoworker}
        places={places}
      />
    ));
    return { onClose, onOpenCoworker };
  }

  it("lists the Office by name and opens it with Enter", () => {
    const onOpen = vi.fn();
    const { onClose, onOpenCoworker } = palette([{ id: "office", label: "Office", onOpen }]);
    const input = screen.getByRole("searchbox");
    fireEvent.input(input, { target: { value: "offi" } });
    expect(screen.getByRole("option", { name: "Office" })).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenCoworker).not.toHaveBeenCalled();
  });

  it("opens it with a click, and hides it for other words", () => {
    const onOpen = vi.fn();
    palette([{ id: "office", label: "Office", onOpen }]);
    fireEvent.click(screen.getByRole("option", { name: "Office" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.input(screen.getByRole("searchbox"), { target: { value: "invoice" } });
    expect(screen.queryByRole("option", { name: "Office" })).toBeNull();
  });

  it("has no Office row when the Office is switched off", () => {
    palette([]);
    expect(screen.queryByRole("option", { name: "Office" })).toBeNull();
  });
});

describe("the Office in every language", () => {
  it("has every text in all 17 languages, with the same placeholders", () => {
    const packs: Record<string, Record<string, string>> = {
      en: officeEn,
      hi: officeHi,
      bn: officeBn,
      ...officeWorld,
    };
    expect(Object.keys(packs).sort()).toEqual([...SUPPORTED_LANGUAGES].sort());
    const keys = Object.keys(officeEn).sort();
    const holes = (text: string) => (text.match(/\{[a-z]+\}/g) ?? []).sort().join(",");
    for (const [code, pack] of Object.entries(packs)) {
      expect(`${code}:${Object.keys(pack).sort().join(",")}`).toBe(`${code}:${keys.join(",")}`);
      for (const key of keys) {
        const text = pack[key];
        expect(`${code}.${key}:${text.trim().length > 0}`).toBe(`${code}.${key}:true`);
        expect(`${code}.${key}:${holes(text)}`).toBe(
          `${code}.${key}:${holes((officeEn as Record<string, string>)[key])}`,
        );
        // Really translated: no language other than English repeats the English sentence.
        if (code !== "en" && key !== "officeRetry") {
          expect(`${code}.${key}:${text}`).not.toBe(
            `${code}.${key}:${(officeEn as Record<string, string>)[key]}`,
          );
        }
      }
    }
  });
});
