import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { BotSummary, Routine, SaveRoutineInput } from "../shared/ipc";

vi.mock("electron", () => ({ dialog: {}, ipcMain: { handle: () => undefined } }));
const { addPack, buildDraft, packPathIn, readPackFile } = await import("./packs");
type Deps = Parameters<typeof addPack>[0];

const lena = {
  id: "lena",
  workspaceId: "w1",
  name: "Lena",
  role: "Order desk",
  description: "Answer orders kindly.",
  avatarShape: "circle",
  avatarColor: "blue",
} as unknown as BotSummary;
const routine = {
  id: "r1",
  name: "Monday orders",
  steps: [
    { id: "a", botId: "lena", instruction: "Read them" },
    {
      id: "b",
      kind: "output",
      botId: "",
      instruction: "",
      output: { kind: "file", folder: "C:\\mine" },
    },
  ],
  cadence: { kind: "daily", time: "09:00" },
  enabled: true,
} as unknown as Routine;

function world() {
  const bots: BotSummary[] = [lena];
  const saved: SaveRoutineInput[] = [];
  const deps = {
    sharedRoot: () => "S",
    listBots: () => bots,
    createBot: vi.fn(async (workspaceId: string) => {
      const bot = { ...lena, id: `new-${bots.length}`, workspaceId, name: "New", description: "" };
      bots.push(bot);
      return bot;
    }),
    updateBot: vi.fn(async (input: { botId: string }) => {
      Object.assign(bots.find((bot) => bot.id === input.botId) ?? {}, input);
    }),
    deleteBot: vi.fn(async () => undefined),
    routines: () => [routine],
    saveRoutine: vi.fn(async (input: SaveRoutineInput) => void saved.push(input)),
    rules: () => [
      {
        id: "x",
        name: "Look first",
        workspaceId: "w1",
        botId: null,
        when: { kind: "before", action: "send" },
        act: { kind: "block" },
        enabled: true,
      },
    ],
    saveRule: vi.fn(async () => undefined),
    ownSkills: async () => [{ name: "Tone", text: "Be brief" }],
    addSkill: vi.fn(async () => undefined),
    ways: () => [{ title: "List orders", steps: ["Sum"] }],
    addWays: vi.fn(),
    appsOf: async () => ["Gmail"],
  };
  return { deps: deps as unknown as Deps & typeof deps, bots, saved };
}

describe("a shared file in the app", () => {
  it("gives the same coworker in another workspace, with its routine switched off", async () => {
    const { deps, bots, saved } = world();
    const pack = await buildDraft(deps, { kind: "coworker", botId: "lena" });
    expect(pack.coworkers[0].ways).toEqual([{ title: "List orders", steps: ["Sum"] }]);
    const added = await addPack(deps, { ...pack, madeBy: "Sample Maker" }, "w2");
    expect(added).toEqual({ botIds: ["new-1"], routines: 1, rules: 1, skills: 1 });
    expect(bots[1]).toMatchObject({
      workspaceId: "w2",
      name: "Lena",
      role: "Order desk",
      description: "Answer orders kindly.",
      sharedBy: "Sample Maker",
    });
    expect(saved[0]).toMatchObject({
      enabled: false,
      cadence: { kind: "daily", time: "09:00" },
      steps: [{ botId: "new-1" }, { output: { kind: "file", folder: join("S", "Results") } }],
    });
    // A rule for their whole team only holds the coworker that came with it here.
    expect(deps.saveRule).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: "w2", botId: "new-1" }),
    );
  });

  it("shares a routine with its coworkers", async () => {
    const pack = await buildDraft(world().deps, { kind: "routine", id: "r1" });
    expect(pack.routines.map((item) => item.name)).toEqual(["Monday orders"]);
    expect(pack.coworkers.map((item) => item.name)).toEqual(["Lena"]);
    expect(pack.skills).toEqual([]);
  });

  it("leaves no half-made coworker when something fails", async () => {
    const { deps } = world();
    const pack = await buildDraft(deps, { kind: "coworker", botId: "lena" });
    deps.saveRoutine.mockRejectedValue(new Error("no"));
    await expect(addPack(deps, pack, "w2")).rejects.toThrow("no");
    expect(deps.deleteBot).toHaveBeenCalledWith("new-1");
  });

  it("finds the double-clicked file and refuses one that is too large", async () => {
    expect(packPathIn(["app.exe", "--x", "C:\\a\\Lena.SAHKARMI"])).toBe("C:\\a\\Lena.SAHKARMI");
    expect(packPathIn(["app.exe", "--a.sahkarmi", "sahkarmi://open"])).toBeNull();
    const folder = await mkdtemp(join(tmpdir(), "pack-"));
    const path = join(folder, "big.sahkarmi");
    await writeFile(path, " ".repeat(1_000_001));
    await expect(readPackFile(path)).rejects.toThrow("too large");
    await rm(folder, { recursive: true, force: true });
  });
});
