// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BotStore } from "./bot-store";
import { MailboxStore } from "./mailbox-store";
import { LearnedSkills, learnedSkillNames } from "./skill-library";
import { type DiskMemory, disk, spellings, withKnownPlaces, withMemory } from "./workspace-places";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-places-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const open = async () => {
  const store = new BotStore(join(root, "data"), join(root, "home"));
  await store.initialize();
  return store;
};

it("gives every workspace its own Shared and Downloads folder; the first keeps the old ones", async () => {
  const store = await open();
  const first = store.workspaces().activeWorkspaceId;
  const a = await store.createBot(first);
  const second = (await store.createWorkspace("Bakery & Café")).activeWorkspaceId;
  const b = await store.createBot(second);
  expect(store.placeOf(a.id).shared).toBe(join(root, "home", "Sahkarmi", "Shared"));
  expect(store.placeOf(b.id).shared).toMatch(/Workspaces.Bakery-Café-\w{6}.Shared$/);
  expect(store.placeOf(b.id).downloads).not.toBe(store.placeOf(a.id).downloads);
  await store.renameWorkspace(second, "Other name");
  const again = await open();
  expect(again.placeOf(b.id)).toEqual(store.placeOf(b.id));
});

it("keeps one workspace's files from the other, by path and inside a command", async () => {
  const store = await open();
  const first = store.workspaces().activeWorkspaceId;
  const a = await store.createBot(first);
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const b = await store.createBot(second);
  await new Promise((resolve) => setTimeout(resolve, 30));
  const [fromA, fromB] = [store.placeOf(a.id).shared, store.placeOf(b.id).shared];
  await Promise.all([fromA, fromB].map((folder) => writeFile(join(folder, "prices.csv"), "1")));
  const look = (botId: string, folder: string, reads = true) =>
    store.crossing(botId, [join(folder, "prices.csv")], "", reads);
  expect(look(b.id, fromA)).toBe(store.workspaces().workspaces[0]?.name);
  expect(look(a.id, fromB)).toBe("Bakery");
  expect(look(a.id, fromA)).toBeNull();
  expect(look(b.id, fromB)).toBeNull();
  expect(store.crossing(b.id, [], `type "${join(fromA, "prices.csv")}"`)).not.toBeNull();
  expect(
    store.crossing(b.id, [], `cat '${fromA.replaceAll("\\", "/")}/prices.csv'`),
  ).not.toBeNull();
  expect(store.crossing(b.id, [], `dir ${fromA}`)).not.toBeNull();
  expect(store.crossing(b.id, [], `type "${join(fromB, "prices.csv")}"`)).toBeNull();
  // Skills are for everybody; what one team learnt is not.
  expect(store.crossing(b.id, [join(fromA, "Skills", "Learned", "x.md")])).not.toBeNull();
  expect(store.crossing(b.id, [join(fromA, "Skills", "x.md")])).toBeNull();
});

it("sees the other workspace's files through a folder link too (76)", async () => {
  const store = await open();
  const a = await store.createBot(store.workspaces().activeWorkspaceId);
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const b = await store.createBot(second);
  const [fromA, fromB] = [store.placeOf(a.id).shared, store.placeOf(b.id).shared];
  await writeFile(join(fromA, "prices.csv"), "1");
  // A junction needs no admin rights on Windows; elsewhere the kind is not used.
  const [other, byLink] = [join(root, "other-name"), join(root, "whole")];
  await symlink(fromA, other, "junction");
  expect(store.crossing(b.id, [join(other, "prices.csv")])).not.toBeNull();
  expect(store.crossing(b.id, [join(other, "new", "not-there-yet.csv")])).not.toBeNull();
  expect(store.crossing(a.id, [join(other, "prices.csv")])).toBeNull();
  expect(store.crossing(b.id, [], `type "${join(other, "prices.csv")}"`)).not.toBeNull();
  expect(store.crossing(b.id, [], `type ${join(other, "prices.csv")} && dir`)).not.toBeNull();
  expect(store.crossing(a.id, [], `type "${join(other, "prices.csv")}"`)).toBeNull();
  // The whole home folder reached by another name: the walls stand there as well.
  await symlink(join(root, "home"), byLink, "junction");
  const moved = new BotStore(join(root, "data"), byLink);
  await moved.initialize();
  expect(moved.crossing(a.id, [join(fromB, "x.csv")])).toBe("Bakery");
  expect(moved.crossing(b.id, [join(fromA, "prices.csv")])).not.toBeNull();
  expect(moved.crossing(b.id, [join(fromB, "x.csv")])).toBeNull();
  expect(moved.crossing(b.id, [], `type "${join(fromA, "prices.csv")}"`)).not.toBeNull();
});

it("keeps files of before the split readable for all, and never writable from elsewhere", async () => {
  const shared = join(root, "home", "Sahkarmi", "Shared");
  await mkdir(shared, { recursive: true });
  const old = join(shared, "old.csv");
  await writeFile(old, "1");
  await utimes(old, new Date(2026, 1, 1), new Date(2026, 1, 1));
  await new Promise((resolve) => setTimeout(resolve, 30));
  const store = await open();
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const b = await store.createBot(second);
  expect(store.crossing(b.id, [old])).toBeNull();
  expect(store.crossing(b.id, [], `type "${old}"`)).toBeNull();
  expect(store.crossing(b.id, [old], "", false)).not.toBeNull();
});

it("keeps what a team learnt in its workspace; playbooks of before stay with everybody", async () => {
  const learned = join(root, "home", "Sahkarmi", "Shared");
  const steps = { whenToUse: "often", steps: "1. Look", author: "A" };
  await new LearnedSkills(learned).save({ name: "Old way", ...steps });
  await new Promise((resolve) => setTimeout(resolve, 30));
  const store = await open();
  const a = await store.createBot(store.workspaces().activeWorkspaceId);
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const b = await store.createBot(second);
  await new Promise((resolve) => setTimeout(resolve, 30));
  const [ofA, ofB] = [a, b].map((bot) => new LearnedSkills(() => store.learnedPlaces(bot.id)));
  await ofA?.save({ name: "Margins", ...steps });
  await ofB?.save({ name: "Bread", ...steps });
  const names = async (of?: LearnedSkills) => (await of?.list())?.map((one) => one.name).sort();
  expect(await names(ofA)).toEqual(["Margins", "Old way"]);
  expect(await names(ofB)).toEqual(["Bread", "Old way"]);
  expect(await ofB?.read("margins")).toBeNull();
  expect(learnedSkillNames(store.learnedPlaces(b.id)).join()).not.toContain("Margins");
  // Improving an old one makes this workspace's own copy; the other keeps the old.
  expect((await ofB?.save({ name: "Old way", ...steps, steps: "1. Bake" }))?.version).toBe(2);
  expect(await ofA?.read("old-way")).toContain("1. Look");
});

it("loses nothing when the owner deletes a workspace and moves its coworkers", async () => {
  const store = await open();
  const first = store.workspaces().activeWorkspaceId;
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const third = (await store.createWorkspace("Garage")).activeWorkspaceId;
  const b = await store.createBot(second);
  const before = store.placeOf(b.id).shared;
  await writeFile(join(before, "prices.csv"), "1");
  await store.deleteWorkspace({ workspaceId: second, moveCoworkersTo: first });
  expect(store.crossing(b.id, [join(before, "prices.csv")])).toBeNull();
  expect(store.sharedRootsOf(b.id)).toContain(before);
  const c = await store.createBot(third);
  expect(store.crossing(c.id, [join(before, "prices.csv")])).not.toBeNull();
  await store.deleteWorkspace({ workspaceId: first, moveCoworkersTo: third });
  expect((await open()).crossing(c.id, [join(before, "prices.csv")])).toBeNull();
});

it("puts files sent to a coworker in its workspace, and only its team may open them", async () => {
  const store = await open();
  const a = await store.createBot(store.workspaces().activeWorkspaceId);
  const second = (await store.createWorkspace("Bakery")).activeWorkspaceId;
  const b = await store.createBot(second);
  const mailbox = new MailboxStore(join(root, "data"), store.sharedRoot, {
    sharedFor: (botIds) => store.placeOf(botIds[0]).shared,
    allShared: () => store.allShared(),
  });
  await mailbox.initialize();
  const source = join(root, "recipe.txt");
  await writeFile(source, "flour");
  const send = (botId: string) =>
    mailbox.enqueue({
      sender: { kind: "user" },
      recipientBotIds: [botId],
      text: "Look",
      sourcePaths: [source],
    });
  await send(b.id);
  await send(a.id);
  const pathOf = async (botId: string) => {
    const [delivery] = mailbox.listQueue(botId).deliveries;
    return (await mailbox.resolveAttachment(delivery?.attachments[0]?.id ?? ""))?.path ?? "";
  };
  const [forA, forB] = [await pathOf(a.id), await pathOf(b.id)];
  expect(forB).toContain("Workspaces");
  expect(forA).not.toContain("Workspaces");
  expect(store.crossing(a.id, [forB])).toBe("Bakery");
  expect(store.crossing(b.id, [forA])).not.toBeNull();
  expect(mailbox.partiesOfTransfer(forB)).toEqual([b.id]);
  // Its own message's file stays open to it wherever it lies.
  const own = (path: string) => mailbox.partiesOfTransfer(path)?.includes(a.id) ?? false;
  expect(store.crossing(a.id, [forA], "", true, own)).toBeNull();
});

it("0.42 opened on the same data loses no workspace its folder (37)", async () => {
  const store = await open();
  const tea = (await store.createWorkspace("Tea shop")).activeWorkspaceId;
  const books = (await store.createWorkspace("Books")).activeWorkspaceId;
  const a = await store.createBot(tea);
  await store.renameWorkspace(tea, "Coffee shop");
  await store.deleteWorkspace({ workspaceId: books, moveCoworkersTo: tea });
  const before = store.sharedRootsOf(a.id);
  expect(before).toHaveLength(2);
  // What 0.42 does: it writes bots.json without the part that it does not know.
  const file = join(root, "data", "bots.json");
  const forget = async () => {
    const { walls: _walls, ...rest } = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify(rest));
  };
  await forget();
  expect((await open()).sharedRootsOf(a.id)).toEqual(before);
  // Without the second copy as well (rc9 kept none): found by the end of the folder's name.
  await forget();
  await rm(join(root, "data", "workspace-places.json"));
  expect((await open()).sharedRootsOf(a.id)[0]).toBe(before[0]);
});

it("sees through a link and every other name of the folder on this disk (R2)", async () => {
  const store = await open();
  const a = await store.createBot(store.workspaces().activeWorkspaceId);
  const b = await store.createBot((await store.createWorkspace("Bakery")).activeWorkspaceId);
  const folder = store.placeOf(a.id).shared;
  await writeFile(join(folder, "prices.csv"), "1");
  const mine = store.list().find((bot) => bot.id === b.id)?.workspacePath ?? "";
  await mkdir(mine, { recursive: true });
  await symlink(folder, join(mine, "way"), "junction");
  const old = new Date(Date.now() - 1);
  await utimes(join(folder, "prices.csv"), old, new Date(Date.now() + 5_000));
  expect(store.crossing(b.id, [], "type way\\prices.csv".replaceAll("\\", "/"))).not.toBeNull();
  expect(store.crossing(b.id, ["way/prices.csv"])).not.toBeNull();
  expect(store.crossing(b.id, [], "type notes.txt")).toBeNull();
});

it("a drive that does not answer holds nobody, and nothing is let through (R7)", async () => {
  const real = { ...disk };
  // As Windows does with a drive that went away: no answer for long, then an error.
  let givesUp: () => void = () => undefined;
  const gone = new Promise<never>((_, reject) => {
    givesUp = () => reject(new Error("The network path was not found."));
  });
  gone.catch(() => undefined);
  const dead = () => gone;
  try {
    Object.assign(disk, { realpath: dead, stat: dead });
    let ticks = 0;
    const clock = setInterval(() => (ticks += 1), 10);
    const seen = await withKnownPlaces(() => spellings(join(root, "x")), root, 300);
    clearInterval(clock);
    expect(seen).toBeNull();
    expect(ticks).toBeGreaterThan(5);
  } finally {
    Object.assign(disk, real);
    givesUp();
    await new Promise((done) => setTimeout(done, 10));
  }
  const seen = await withKnownPlaces(() => spellings(join(root, "x")), root, 4_000);
  expect(seen?.value.length).toBeGreaterThan(0);
});

it("a command that goes down from above reaches in as well; a plain look at the list does not", async () => {
  const store = await open();
  const a = await store.createBot(store.workspaces().activeWorkspaceId);
  const b = await store.createBot((await store.createWorkspace("Bakery")).activeWorkspaceId);
  const above = join(store.placeOf(a.id).shared, "..");
  for (const command of [`Get-ChildItem -Recurse "${above}"`, `find "${above}" -name "*.csv"`]) {
    expect(store.crossing(b.id, [], command)).not.toBeNull();
  }
  expect(store.crossing(b.id, [], `ls "${above}"`)).toBeNull();
  // The whole computer is not Sahkarmi's folder: other checks look at that.
  expect(store.crossing(b.id, [], `find "${root}" -name "*.csv"`)).toBeNull();
});

it("asks the disk each question once in a pass over many files, and afresh in the next (86)", async () => {
  const folder = join(root, "Learned");
  await mkdir(folder);
  const files = Array.from({ length: 40 }, (_, index) => join(folder, `skill-${index}.md`));
  const answers: DiskMemory = new Map();
  for (const file of files) withMemory(answers, () => spellings(file));
  // The files are not there: 40 questions for them and one for their folder, not 80.
  expect(answers.size).toBe(41);
  const real = spellings(folder);
  await rm(folder, { recursive: true });
  expect(withMemory(answers, () => spellings(folder))).toEqual(real);
  expect(withMemory(new Map(), () => spellings(folder))).toEqual(spellings(folder));
  // Outside a pass nothing is remembered.
  expect(answers.get(folder)).not.toBeNull();
});

it("stops looking at playbooks when the instructions have enough names (86)", async () => {
  const store = await open();
  const bot = await store.createBot(store.workspaces().activeWorkspaceId);
  const places = store.learnedPlaces(bot.id);
  const skills = new LearnedSkills(places.shared[0] ?? "");
  for (const name of ["One", "Two", "Three", "Four"]) {
    await skills.save({ name, whenToUse: "For a test", steps: "Do it step by step.", author: "A" });
  }
  let looked = 0;
  const may = () => {
    looked += 1;
    return true;
  };
  expect(learnedSkillNames({ ...places, may }, 2)).toHaveLength(2);
  expect(looked).toBe(2);
});
