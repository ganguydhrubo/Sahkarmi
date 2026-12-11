import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  type DepthCounts,
  parseInstallLink,
  screenBand,
  streakDays,
  UsageDepth,
} from "./usage-depth";
import { sanitizeUsageEvent } from "./usage-events";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "sahkarmi-usage-depth-"));
  roots.push(root);
  return root;
}

function counts(over: Partial<DepthCounts> = {}): DepthCounts {
  return {
    coworkers: 9,
    customCoworkers: 1,
    schedulesOn: 2,
    routines: 0,
    workflows: 1,
    customSkills: 0,
    learnedSkills: 1,
    mcpServers: 0,
    connectors: 1,
    knowledgeFiles: 14,
    aisConnected: 2,
    phoneLinked: true,
    emailOn: false,
    briefOn: true,
    remoteOn: false,
    paidAi: true,
    ownKey: false,
    startsWithPc: false,
    defaultMode: "quick",
    screenWidth: 1536,
    tasksByDay: [
      { day: "2026-12-09", done: 3, auto: 1 },
      { day: "2026-12-10", done: 5, auto: 2 },
      { day: "2026-12-11", done: 0, auto: 0 },
    ],
    ...over,
  };
}

/** A clock the test moves, and a recorder that keeps every event after the real sanitizer. */
function harness(start = "2026-12-11T09:00:00") {
  let now = new Date(start);
  const events: Array<Record<string, unknown>> = [];
  const record = (name: string, fields?: Record<string, unknown>) => {
    const event = sanitizeUsageEvent(name, fields, now);
    expect(event, `${name} ${JSON.stringify(fields)}`).not.toBeNull();
    if (event) events.push(event);
  };
  return {
    events,
    record,
    now: () => now,
    set: (iso: string) => {
      now = new Date(iso);
    },
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

describe("install source and the share link", () => {
  it("reads only clean tags from the app's own link, and nothing from any other link", () => {
    expect(
      parseInstallLink("sahkarmi://open?src=YouTube&medium=video&campaign=dec-launch&ref=k7x2p9q1"),
    ).toEqual({
      src: "youtube",
      medium: "video",
      campaign: "dec-launch",
      ref: "k7x2p9q1",
    });
    expect(parseInstallLink("sahkarmi://open?src=asha@example.com&ref=../../etc")).toEqual({
      src: null,
      medium: null,
      campaign: null,
      ref: null,
    });
    expect(parseInstallLink("sahkarmi://run-task?text=delete")).toBeNull();
    expect(parseInstallLink("https://sahkarmi.site/?ref=abc")).toBeNull();
    expect(parseInstallLink("not a url")).toBeNull();
  });

  it("sends install_source once from the channel, and once more when the link arrives", async () => {
    const h = harness();
    const depth = new UsageDepth(await folder(), {
      record: h.record,
      channel: "store",
      now: h.now,
    });
    await depth.initialize(null);
    expect(h.events).toEqual([expect.objectContaining({ name: "install_source", via: "store" })]);
    depth.installLink("sahkarmi://open?src=friend&ref=abc12345");
    depth.installLink("sahkarmi://open?src=again");
    expect(h.events).toHaveLength(2);
    expect(h.events[1]).toMatchObject({
      via: "link",
      src: "friend",
      ref: "abc12345",
      medium: null,
    });
    // A second start sends nothing again.
    const again = new UsageDepth(roots[0] ?? "", {
      record: h.record,
      channel: "store",
      now: h.now,
    });
    await again.initialize(null);
    expect(h.events).toHaveLength(2);
  });

  it("maps the install channel to the fixed words", async () => {
    for (const [channel, via] of [
      ["installer", "installer"],
      ["scoop", "unknown"],
      ["other", "unknown"],
    ] as const) {
      const h = harness();
      const depth = new UsageDepth(await folder(), { record: h.record, channel, now: h.now });
      await depth.initialize(null);
      expect(h.events[0]).toMatchObject({ name: "install_source", via });
    }
  });

  it("makes one random share code, keeps it, and never uses the install id", async () => {
    const h = harness();
    const root = await folder();
    const depth = new UsageDepth(root, { record: h.record, channel: "installer", now: h.now });
    await depth.initialize("2026-12-01");
    const link = depth.shareLink();
    expect(link).toMatch(/^https:\/\/sahkarmi\.site\/\?ref=[a-z2-9]{8}$/);
    const again = new UsageDepth(root, { record: h.record, channel: "installer", now: h.now });
    await again.initialize("2026-12-01");
    expect(again.shareLink()).toBe(link);
    const other = new UsageDepth(await folder(), {
      record: h.record,
      channel: "installer",
      now: h.now,
    });
    await other.initialize("2026-12-01");
    expect(other.shareLink()).not.toBe(link);
  });
});

describe("the daily picture", () => {
  it("goes out once a local day, in bands and yes/no only", async () => {
    const h = harness("2026-12-11T09:00:00");
    const depth = new UsageDepth(await folder(), {
      record: h.record,
      channel: "installer",
      now: h.now,
    });
    await depth.initialize("2026-11-30");
    depth.picture(counts);
    depth.picture(counts);
    const pictures = h.events.filter((event) => event.name === "app_active");
    expect(pictures).toHaveLength(1);
    expect(pictures[0]).toMatchObject({
      days_since_install: "8-14",
      install_week: "2026-W49",
      active_minutes: "0",
      sessions: "0",
      coworkers: "4-10",
      custom_coworkers: "1",
      schedules_on: "2-3",
      routines: "0",
      knowledge_files: "11-30",
      ais_connected: "2-3",
      phone_linked: true,
      paid_ai: true,
      default_mode: "quick",
      screen: "medium",
      // Yesterday and the day before had tasks; today none yet: a streak of 2.
      streak_days: "2-3",
      tasks_yesterday: "4-10",
      auto_tasks_yesterday: "2-3",
    });
    for (const value of Object.values(pictures[0] ?? {})) {
      expect(typeof value === "number").toBe(false);
    }
    // The next day it goes out again, with yesterday's minutes.
    h.set("2026-12-12T08:00:00");
    depth.picture(counts);
    expect(h.events.filter((event) => event.name === "app_active")).toHaveLength(2);
  });

  it("counts minutes in front and sessions from focus, and reports them the next day", async () => {
    const h = harness("2026-12-11T09:00:00");
    const depth = new UsageDepth(await folder(), {
      record: h.record,
      channel: "installer",
      now: h.now,
    });
    await depth.initialize("2026-12-01");
    depth.noteFocus(true);
    h.advance(20 * 60_000);
    depth.noteFocus(false);
    h.advance(5 * 60_000);
    depth.noteFocus(true); // 5 minutes away: the same session
    h.advance(10 * 60_000);
    depth.noteFocus(false);
    h.advance(2 * 60 * 60_000);
    depth.noteFocus(true); // 2 hours away: a new session
    h.advance(60_000);
    expect(depth.minutesToday()).toBe(31);
    depth.noteFocus(false);
    h.set("2026-12-12T09:00:00");
    depth.picture(counts);
    expect(h.events.at(-1)).toMatchObject({
      name: "app_active",
      active_minutes: "16-60",
      sessions: "2-3",
    });
  });

  it("says app_closed with today's minutes on a normal close", async () => {
    const h = harness("2026-12-11T09:00:00");
    const depth = new UsageDepth(await folder(), {
      record: h.record,
      channel: "installer",
      now: h.now,
    });
    await depth.initialize("2026-12-01");
    depth.noteFocus(true);
    h.advance(70 * 60_000);
    await depth.close();
    expect(h.events.at(-1)).toMatchObject({ name: "app_closed", minutes: "61-180" });
  });

  it("notes a come-back only after three or more quiet days", async () => {
    const h = harness("2026-12-01T09:00:00");
    const root = await folder();
    const depth = new UsageDepth(root, { record: h.record, channel: "installer", now: h.now });
    await depth.initialize("2026-12-01");
    depth.noteOpened();
    h.set("2026-12-02T09:00:00");
    depth.noteOpened();
    expect(h.events.filter((event) => event.name === "came_back")).toHaveLength(0);
    h.set("2026-12-07T09:00:00");
    depth.noteOpened("notification");
    expect(h.events.at(-1)).toMatchObject({
      name: "came_back",
      after_days: "4-7",
      by: "notification",
    });
    h.set("2026-12-07T15:00:00");
    depth.noteOpened();
    expect(h.events.filter((event) => event.name === "came_back")).toHaveLength(1);
  });

  it("streak and screen bands", () => {
    expect(
      streakDays([
        { day: "a", done: 1, auto: 0 },
        { day: "b", done: 2, auto: 0 },
      ]),
    ).toBe(2);
    expect(
      streakDays([
        { day: "a", done: 1, auto: 0 },
        { day: "b", done: 0, auto: 0 },
      ]),
    ).toBe(1);
    expect(
      streakDays([
        { day: "a", done: 0, auto: 0 },
        { day: "b", done: 0, auto: 0 },
      ]),
    ).toBe(0);
    expect(streakDays([])).toBe(0);
    expect(screenBand(1280)).toBe("small");
    expect(screenBand(1536)).toBe("medium");
    expect(screenBand(2560)).toBe("large");
  });
});
