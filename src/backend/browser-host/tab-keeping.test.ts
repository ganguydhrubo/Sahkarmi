// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClosedTabs, KEEP_TABS, OLD_TAB_MS, tabsToClose, tidySavedTabs } from "./tab-keeping";

const tab = (id: string, lastUsed: number, kept = false) => ({ id, lastUsed, protected: kept });

describe("tabs at the end of a task (A13 point 31)", () => {
  it("closes tabs the task never touched, never a protected one", () => {
    expect(tabsToClose([tab("old", 1), tab("owner", 1, true), tab("new", 9)], 5)).toEqual(["old"]);
  });

  it("while the plan is open only the oldest over the limit close", () => {
    const tabs = Array.from({ length: 8 }, (_, index) => tab(`t${index}`, index));
    expect(tabsToClose(tabs, null).sort()).toEqual(["t0", "t1", "t2"]);
  });

  it("leaves at most five after 50 tasks", () => {
    let tabs: ReturnType<typeof tab>[] = [];
    for (let task = 0; task < 50; task += 1) {
      for (let page = 0; page < 7; page += 1) tabs.push(tab(`${task}-${page}`, task * 10 + page));
      const closing = new Set(tabsToClose(tabs, task * 10));
      tabs = tabs.filter((entry) => !closing.has(entry.id));
      expect(tabs.length).toBeLessThanOrEqual(KEEP_TABS);
    }
    expect(tabs[0].id.startsWith("49-")).toBe(true);
  });
});

describe("the one clean-up at start", () => {
  const saved = (id: string, bot: string, extra = {}) => ({
    id,
    url: `https://site.test/${id}`,
    ownerThreadId: null,
    ownerBotId: bot,
    ...extra,
  });

  it("starts a profile of 1,154 undated tabs and 31 coworkers with under 100, losing none", () => {
    const tabs = Array.from({ length: 1_154 }, (_, index) => saved(`t${index}`, `b${index % 31}`));
    const { kept, closed } = tidySavedTabs(tabs, Date.now());
    expect(kept.length).toBeLessThan(100);
    expect(kept.length + closed.length).toBe(1_154);
    expect(kept.map((entry) => entry.id)).toContain("t1153");
  });

  it("closes dated tabs unused for a week, keeps the owner's own", () => {
    const now = Date.now();
    const old = { lastUsed: now - OLD_TAB_MS - 1 };
    const { kept } = tidySavedTabs(
      [
        saved("old", "b", old),
        saved("mine", "b", { ...old, ownerOpened: true }),
        saved("new", "b", { lastUsed: now }),
      ],
      now,
    );
    expect(kept.map((entry) => entry.id)).toEqual(["mine", "new"]);
  });
});

describe("Recently closed", () => {
  let folder = "";
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "closed-tabs-"));
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));
  const closed = (id: string, closedAt = Date.now()) => ({
    id,
    url: `https://site.test/${id}`,
    title: id,
    ownerBotId: "b",
    ownerThreadId: null,
    closedAt,
  });

  it("survives a restart, keeps coworkers apart, forgets after 30 days", async () => {
    const path = join(folder, "closed.json");
    const first = new ClosedTabs(path);
    await first.add([closed("a"), closed("ancient", Date.now() - 31 * 86_400_000)], true);
    const second = new ClosedTabs(path);
    await second.load();
    expect(second.list("b").map((entry) => entry.id)).toEqual(["a"]);
    expect(second.list("other")).toEqual([]);
    expect(second.tidied).toBe(2);
    await second.seen();
    const third = new ClosedTabs(path);
    await third.load();
    expect(third.tidied).toBe(0);
  });

  it("says when the list could not be written (3a, fault 3)", async () => {
    const path = join(folder, "closed.json");
    expect(await new ClosedTabs(path).add([closed("a")])).toBe(true);
    await rm(path);
    await mkdir(path);
    expect(await new ClosedTabs(path).add([closed("b")])).toBe(false);
  });

  it("a damaged list is put aside, not written over", async () => {
    const path = join(folder, "closed.json");
    await writeFile(path, '{"tabs":[');
    expect(await new ClosedTabs(path).add([closed("a")])).toBe(true);
    expect((await readdir(folder)).some((name) => name.startsWith("closed.json.corrupt-"))).toBe(
      true,
    );
  });
});
