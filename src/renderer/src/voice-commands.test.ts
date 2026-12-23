import { describe, expect, it, vi } from "vitest";
import { GO_TO_VIEWS, registerAppCommands } from "./app-commands";
import { findAppCommands, riskOf } from "./app-voice";
import { allCommands, paletteRequest } from "./commands";
import sidebar from "./components/Sidebar.tsx?raw";
import { applyFeatures } from "./features";

describe("spoken-only commands", () => {
  it("reaches every screen of the app", () => {
    const union = /export type CenterView =([\s\S]*?)HubId;/.exec(sidebar)?.[1] ?? "";
    const views = [...union.matchAll(/\| "([a-z]+)"/g)].map((found) => found[1]);
    expect(views.length).toBeGreaterThan(20);
    const reached = GO_TO_VIEWS.map((entry) => String(entry.view));
    // Settings is reached by its sections.
    expect(views.filter((view) => view !== "settings" && !reached.includes(view ?? ""))).toEqual(
      [],
    );
  });

  it("opens and stops a coworker, runs a schedule or a workflow, and searches", async () => {
    const run = vi.fn(async () => ({ workflows: [], runs: [] }));
    window.sahkarmi = {
      workflows: { list: async () => ({ workflows: [{ id: "w1", name: "Night copy" }] }), run },
    } as never;
    const deps = { selectBot: vi.fn(), stopBot: vi.fn(), runSchedule: vi.fn() };
    const none = () => undefined;
    const stop = registerAppCommands({
      ...{ setView: none, editBot: none, markUnread: none, setBotMuted: none },
      ...{ createCoworker: none, toggleSidebar: none, startTour: none, openHelp: none },
      ...{ checkUpdates: none, refreshModels: none, isWorking: (id: string) => id === "riya" },
      bots: () =>
        [
          { id: "riya", name: "Riya" },
          { id: "amit", name: "Amit" },
        ] as never,
      schedules: () => [{ id: "s1", name: "Morning prices" }],
      ...deps,
    });
    const first = async (query: string) => (await findAppCommands(query))[0]?.id;
    expect(await first("Night copy")).toBe("workflow:run:w1");
    expect(await first("Morning prices")).toBe("schedule:run:s1");
    const ids = allCommands().map((command) => command.id);
    expect(ids).toContain("bot:stop:riya");
    expect(ids).not.toContain("bot:stop:amit");
    const byId = (id: string) => allCommands().find((command) => command.id === id);
    byId("bot:amit")?.run();
    expect(deps.selectBot).toHaveBeenCalledWith("amit");
    byId("workflow:run:w1")?.run();
    expect(run).toHaveBeenCalledWith("w1");
    byId("app:find")?.runWith?.({ text: "the tax file" });
    expect(paletteRequest()).toEqual({ chatOnly: false, query: "the tax file" });
    expect(["bot:amit", "app:find", "bot:stop:riya", "workflow:run:w1"].map(riskOf)).toEqual([
      0, 0, 1, 1,
    ]);
    stop();
  });

  it("never offers the approvals, permissions or task-queue switches, by any id", () => {
    applyFeatures(
      ["approvals", "permissions", "task-queue", "office"].map((id) => ({
        id,
        name: id,
        description: "",
        category: "core",
        origin: "built-in",
        availability: "available",
        reason: null,
        enabled: true,
        canDisable: true,
      })) as never,
    );
    const stop = registerAppCommands({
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
      setFeature: async () => undefined,
    });
    const ids = allCommands().map((command) => command.id);
    expect(ids).toContain("feature:off:office");
    // Opening the Approvals page or the Permissions section is fine; switching them is not.
    expect(
      ids.filter((id) => /^feature:/.test(id) && /approvals|permissions|task-queue/.test(id)),
    ).toEqual([]);
    // No command at all can decide an approval or change a permission.
    expect(ids.filter((id) => /^(approval|permission|perm):/.test(id))).toEqual([]);
    stop();
  });
});
