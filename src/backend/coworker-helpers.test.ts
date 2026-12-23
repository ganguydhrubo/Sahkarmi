// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HelperView } from "../shared/helpers";
import { CoworkerHelpers } from "./coworker-helpers";
import { Desk } from "./desk";

const call = { botId: "b1", workspaceId: "w1", turnId: "t1" };
let home = "";
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "sahkarmi-helpers-"));
});
afterEach(() => rm(home, { recursive: true, force: true }));

function world(room = 4, answer: (task: string) => string | null = (task) => `Answer: ${task}`) {
  let next = 0;
  let open = 0;
  let most = 0;
  const closed: string[] = [];
  const seen: HelperView[][] = [];
  const folders = new Map<string, string>();
  const helpers: CoworkerHelpers = new CoworkerHelpers({
    workspace: () => home,
    room: () => room,
    held: () => null,
    changed: (_botId, _runId, views) => void seen.push(structuredClone(views)),
    open: async (_call, folder) => {
      const threadId = `h${++next}`;
      folders.set(threadId, folder);
      open += 1;
      most = Math.max(most, open);
      return {
        threadId,
        begin: async (task) => {
          const words = answer(task);
          if (words === null) return;
          setTimeout(() => {
            helpers.heard(threadId, { text: words });
            helpers.heard(threadId, { ended: "completed" });
          }, 5);
        },
        close: () => {
          open -= 1;
          closed.push(threadId);
        },
      };
    },
  });
  const desk = new Desk();
  desk.add(helpers.group((botId) => botId === "b1"));
  const use = async (action: string, input: object = {}) =>
    (await desk.call(call, action, input)).text;
  return { helpers, use, desk, seen, closed, folders, most: () => most };
}

describe("helpers inside one coworker (A11 G3)", () => {
  it("runs the parts side by side and gives every answer back, kept in each one's folder", async () => {
    const { use, closed, folders, most, seen } = world();
    const text = await use("run_helpers", { tasks: ["List A", { title: "B", task: "List B" }] });
    expect(text).toContain("Answer: List A");
    expect(text).toContain("## Helper 2: B");
    expect(text).toContain("All helpers are finished");
    expect(most()).toBe(2);
    expect(closed).toHaveLength(2);
    const second = [...folders.values()].find((folder) => folder.endsWith("2")) ?? "";
    const kept = await readFile(join(second, "result.md"), "utf8");
    expect(kept).toBe("Answer: List B");
    expect(new Set(folders.values()).size).toBe(2);
    expect(seen.at(-1)?.map((helper) => helper.state)).toEqual(["done", "done"]);
  });

  it("works one after the other when the PC has room for one", async () => {
    const { use, most } = world(1);
    await use("run_helpers", { tasks: ["a", "b", "c", "d"] });
    expect(most()).toBe(1);
  });

  it("lets a helper look, write only in its own folder, and nothing else", async () => {
    const { helpers, use, folders } = world(4, () => null);
    const running = use("run_helpers", { tasks: ["a", "b"] });
    await vi.waitFor(() => expect(helpers.ownerOf("h2")).toBe("b1"));
    const own = folders.get("h1") ?? "";
    const may = (category: string, ...paths: string[]) =>
      helpers.mayDo("h1", { category: category as "shell", paths });
    // Looking is decided by the coworker's own settings.
    expect(may("file_read", "C:/lists/a.csv")).toBeNull();
    expect(may("file_create", join(own, "part.csv"))).toBe(true);
    expect(may("file_create", join(folders.get("h2") ?? "", "part.csv"))).toBe(false);
    expect(may("file_modify", join(own, "..", "..", "..", "final.csv"))).toBe(false);
    expect(may("file_modify")).toBe(false);
    for (const category of ["shell", "file_delete", "payments", "external_messages"]) {
      expect(may(category, join(own, "x"))).toBe(false);
    }
    helpers.stop("b1");
    await running;
    // Gone: a late step of an ended helper is refused as well.
    expect(helpers.ownerOf("h1")).toBe("b1");
    expect(may("file_create", join(own, "late.csv"))).toBe(false);
  });

  it("stops the helpers with the coworker, those that have not started too", async () => {
    const { helpers, use, closed, folders } = world(1, () => null);
    const running = use("run_helpers", { tasks: ["a", "b"] });
    await vi.waitFor(() => expect(helpers.ownerOf("h1")).toBe("b1"));
    helpers.stop("b1");
    expect(await running).toContain("did not finish");
    expect(closed).toEqual(["h1"]);
    expect(folders.size).toBe(1);
    await expect(use("helpers_result")).rejects.toThrow("no helpers");
  });

  it("says which part is missing when a helper fails", async () => {
    const { use } = world(4, (task) => (task === "b" ? "" : "fine"));
    const text = await use("run_helpers", { tasks: ["a", "b"] });
    expect(text).toContain("say that it is missing");
    expect(text).toContain("fine");
  });

  it("takes 1 to 4 tasks and is not offered to a Claude coworker", async () => {
    const { use, desk } = world();
    await expect(use("run_helpers", { tasks: [] })).rejects.toThrow("1 to 4");
    await expect(use("run_helpers", { tasks: ["1", "2", "3", "4", "5"] })).rejects.toThrow(
      "1 to 4",
    );
    await expect(desk.call({ ...call, botId: "claude" }, "run_helpers", {})).rejects.toThrow(
      "no action",
    );
  });
});
