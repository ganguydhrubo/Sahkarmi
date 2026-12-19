import { describe, expect, it } from "vitest";
import { registerAppCommands } from "./app-commands";
import { allCommands } from "./commands";
import { applyFeatures } from "./features";
import "./voice-commands";

describe("spoken-only commands", () => {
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
