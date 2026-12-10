import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type AppCommandDeps, GO_TO_VIEWS, registerAppCommands } from "./app-commands";
import { searchCommands } from "./command-search";
import { allCommands, registerCommands, resetCommandsForTests, runCommand } from "./commands";
import type { BotProfile } from "./data";
import { applyFeatures } from "./features";
import { tEnglish } from "./i18n";
import { bn } from "./i18n-bn";
import { hi } from "./i18n-hi";
import { setLanguage, setShowOffice } from "./preferences";
import { SECTIONS } from "./settings-section";

const emma = {
  id: "emma",
  name: "Emma",
  role: "Accounts",
  notifications: true,
} as BotProfile;
const omar = { id: "omar", name: "Omar", role: "Sales", notifications: false } as BotProfile;

function deps(): AppCommandDeps {
  return {
    bots: () => [emma, omar],
    setView: vi.fn(),
    selectBot: vi.fn(),
    editBot: vi.fn(),
    markUnread: vi.fn(),
    setBotMuted: vi.fn(),
    createCoworker: vi.fn(),
    toggleSidebar: vi.fn(),
    startTour: vi.fn(),
    openHelp: vi.fn(),
    checkUpdates: vi.fn(),
    refreshModels: vi.fn(),
  };
}

beforeEach(() => {
  window.localStorage.clear();
  resetCommandsForTests();
  // Every gated place on, so the registry shows everything it can.
  applyFeatures(
    [
      "knowledge-base",
      "shared-files",
      "schedules",
      "model-usage",
      "business-targets",
      "devices",
    ].map((id) => ({ id, enabled: true }) as never),
  );
  setShowOffice(true);
});

afterEach(() => {
  setLanguage("en");
  applyFeatures([]);
});

describe("the command registry", () => {
  it("has a command for every screen and every settings section", () => {
    registerAppCommands(deps());
    const ids = new Set(allCommands().map((command) => command.id));
    for (const entry of GO_TO_VIEWS) expect(ids, entry.view).toContain(`go:${entry.view}`);
    for (const section of SECTIONS) expect(ids, section.id).toContain(`settings:${section.id}`);
    for (const id of ["app:new-coworker", "app:sidebar", "app:finish-sound", "app:help"]) {
      expect(ids).toContain(id);
    }
    for (const bot of [emma, omar]) {
      for (const kind of ["mute", "unread", "edit"]) expect(ids).toContain(`bot:${kind}:${bot.id}`);
    }
  });

  it("gives every command a label and a breadcrumb in English, Hindi and Bengali", () => {
    registerAppCommands(deps());
    for (const command of allCommands()) {
      for (const key of [command.labelKey, command.breadcrumbKey]) {
        expect(tEnglish(key).trim(), `${command.id} en ${key}`).not.toBe("");
        expect(hi[key]?.trim(), `${command.id} hi ${key}`).toBeTruthy();
        expect(bn[key]?.trim(), `${command.id} bn ${key}`).toBeTruthy();
      }
    }
  });

  it('"mute accounts" mutes the Accounts coworker', () => {
    const app = deps();
    registerAppCommands(app);
    const [first] = searchCommands("mute accounts");
    expect(first?.id).toBe("bot:mute:emma");
    if (first) runCommand(first);
    expect(app.setBotMuted).toHaveBeenCalledWith("emma", true);
  });

  it("offers Unmute for a muted coworker", () => {
    const app = deps();
    registerAppCommands(app);
    const [first] = searchCommands("unmute omar");
    expect(first?.id).toBe("bot:mute:omar");
    if (first) runCommand(first);
    expect(app.setBotMuted).toHaveBeenCalledWith("omar", false);
  });

  it("finds settings by an alias the name does not say", () => {
    registerAppCommands(deps());
    expect(searchCommands("tailscale").map((command) => command.id)).toContain("settings:telegram");
    expect(searchCommands("ollama")[0]?.id).toBe("settings:ownai");
  });

  it("matches the app language and English together", async () => {
    registerAppCommands(deps());
    setLanguage("hi");
    await vi.waitFor(() => expect(searchCommands("सहकर्मी").length).toBeGreaterThan(0));
    expect(searchCommands("new coworker")[0]?.id).toBe("app:new-coworker");
  });

  it("offers recently used commands first when nothing is typed", () => {
    const app = deps();
    registerAppCommands(app);
    expect(searchCommands("")).toEqual([]);
    const board = allCommands().find((command) => command.id === "go:board");
    const help = allCommands().find((command) => command.id === "app:help");
    if (!board || !help) throw new Error("missing commands");
    runCommand(board);
    runCommand(help);
    expect(searchCommands("").map((command) => command.id)).toEqual(["app:help", "go:board"]);
    expect(app.setView).toHaveBeenCalledWith("board");
  });

  it("drops a source's commands when it unregisters", () => {
    const run = vi.fn();
    const remove = registerCommands("chat", () => [
      { id: "chat:attach", labelKey: "attachFile", breadcrumbKey: "cmdGroupChat", chat: true, run },
    ]);
    expect(searchCommands("", { chatOnly: true }).map((command) => command.id)).toEqual([
      "chat:attach",
    ]);
    remove();
    expect(allCommands()).toEqual([]);
  });
});
