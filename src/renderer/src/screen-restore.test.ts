import { describe, expect, it } from "vitest";
import { readOpenScreen, saveOpenScreen } from "./screen-restore";

describe("the open screen kept for a crash reload", () => {
  it("is empty on a fresh start", () => {
    expect(readOpenScreen()).toBeNull();
  });

  it("keeps the screen, the coworker and the right panels together", () => {
    saveOpenScreen({ view: "coworker" });
    saveOpenScreen({ botId: "bot-1" });
    saveOpenScreen({ panels: { "bot-1": "browser" } });
    expect(readOpenScreen()).toEqual({
      view: "coworker",
      botId: "bot-1",
      panels: { "bot-1": "browser" },
    });
  });

  it("ignores a damaged entry", () => {
    sessionStorage.setItem("sahkarmi.open-screen", "{not json");
    expect(readOpenScreen()).toBeNull();
  });

  it("forgets the crashing view on a safe reload", () => {
    const original = window.location.href;
    sessionStorage.setItem("sahkarmi.open-screen", JSON.stringify({ view: "office" }));
    window.history.replaceState(null, "", "?crash-recovery=1");
    try {
      expect(readOpenScreen()).toBeNull();
      expect(sessionStorage.getItem("sahkarmi.open-screen")).toBeNull();
    } finally {
      window.history.replaceState(null, "", original);
    }
  });
});
