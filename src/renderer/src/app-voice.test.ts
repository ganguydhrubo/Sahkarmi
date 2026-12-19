import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCKED_FEATURES } from "./app-commands";
import { riskOf, runAppCommand, spokenOpen } from "./app-voice";
import { registerCommands } from "./commands";

let remove: (() => void) | null = null;
afterEach(() => remove?.());

describe("running Sahkarmi by voice", () => {
  it("sorts commands into look, reversible and ask-first", () => {
    expect(riskOf("go:board")).toBe(0);
    expect(riskOf("settings:telegram")).toBe(0);
    expect(riskOf("nav:back")).toBe(0);
    expect(riskOf("ws:new")).toBe(1);
    expect(riskOf("feature:off:office")).toBe(1);
    expect(riskOf("routine:run:r1")).toBe(1);
    // Anything not known to be safe keeps the owner's own approval.
    expect(riskOf("bot:delete:b1")).toBe(2);
    expect(riskOf("something:new")).toBe(2);
  });

  it("never offers the safety core as a switch", () => {
    expect([...LOCKED_FEATURES].sort()).toEqual(["approvals", "permissions", "task-queue"]);
  });

  it("runs a level 0 or 1 command on its handler, refuses level 2, and asks for missing words", async () => {
    const open = vi.fn();
    const create = vi.fn();
    const remover = vi.fn();
    remove = registerCommands("test", () => [
      { id: "go:board", labelKey: "navBoard", breadcrumbKey: "cmdGroupGoTo", run: open },
      {
        id: "ws:new",
        labelKey: "cmdNewWorkspace",
        breadcrumbKey: "cmdGroupApp",
        args: [{ name: "name", description: "The new workspace's name." }],
        run: () => undefined,
        runWith: create,
      },
      { id: "bot:delete:b1", labelKey: "navBoard", breadcrumbKey: "cmdGroupApp", run: remover },
    ]);
    expect((await runAppCommand("go:board")).done).toBe(true);
    expect(open).toHaveBeenCalledOnce();
    const asked = await runAppCommand("ws:new");
    expect(asked.done).toBe(false);
    expect(asked.line).toContain("name");
    expect((await runAppCommand("ws:new", { name: "Shop" })).done).toBe(true);
    expect(create).toHaveBeenCalledWith({ name: "Shop" });
    expect((await runAppCommand("bot:delete:b1")).done).toBe(false);
    expect(remover).not.toHaveBeenCalled();
  });

  it("opens a place from a short spoken phrase and leaves longer speech to the coworker", async () => {
    const open = vi.fn();
    remove = registerCommands("test", () => [
      {
        id: "go:board",
        labelKey: "navBoard",
        breadcrumbKey: "cmdGroupGoTo",
        aliases: ["kanban"],
        run: open,
      },
    ]);
    expect((await spokenOpen("open the board"))?.done).toBe(true);
    expect(open).toHaveBeenCalledOnce();
    expect(await spokenOpen("open the board and then write a long report about sales")).toBeNull();
    expect(await spokenOpen("what is the weather")).toBeNull();
  });
});
