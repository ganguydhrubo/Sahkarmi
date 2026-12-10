import { beforeEach, describe, expect, it } from "vitest";
import { noteToolOpened, noteToolTurn, toolsOpenByDefault } from "./tool-trust";

describe("tool steps open or closed per coworker", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts closed, opens while the owner opens steps, closes again after 10 quiet tasks", () => {
    expect(toolsOpenByDefault("asha")).toBe(false);
    noteToolTurn("asha");
    noteToolOpened("asha");
    expect(toolsOpenByDefault("asha")).toBe(true);
    expect(toolsOpenByDefault("ravi")).toBe(false);
    for (let task = 0; task < 9; task += 1) noteToolTurn("asha");
    expect(toolsOpenByDefault("asha")).toBe(true);
    noteToolTurn("asha");
    expect(toolsOpenByDefault("asha")).toBe(false);
  });
});
