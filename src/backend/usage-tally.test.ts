import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COUNT_FEATURES, COUNT_SETTINGS, COUNT_VIEWS, countKey } from "../shared/usage-counts";
import { BUILT_IN_FEATURES } from "./feature-registry";
import { UsageEvents } from "./usage-events";
import { countsFromEvent, UsageTally } from "./usage-tally";

const roots: string[] = [];
const open: Array<{ tally: UsageTally; events: UsageEvents }> = [];
afterEach(async () => {
  for (const { tally, events } of open.splice(0)) {
    await events.close();
    await tally.save();
  }
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true, maxRetries: 5 })),
  );
});

const INSTALL = "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e";
const COMMON = {
  version: "0.42.0",
  os: "darwin",
  osBuild: "24.1.0",
  ramBand: "16 GB",
  channel: "installer",
};

async function setup(options: { on?: boolean; day?: Date } = {}) {
  const root = await mkdtemp(join(tmpdir(), "sahkarmi-tally-"));
  roots.push(root);
  let on = options.on ?? true;
  let now = options.day ?? new Date(2026, 11, 19, 10);
  const bodies: string[] = [];
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(String(init.body));
    return new Response('{"ok":true}');
  });
  const tally = new UsageTally(root, { enabled: () => on, now: () => now, saveAfterMs: 10 });
  await tally.initialize(true);
  const events = new UsageEvents(root, {
    installId: () => INSTALL,
    enabled: () => on,
    common: COMMON,
    url: "https://relay.test/",
    fetch,
    now: () => now,
    timeZone: () => "Asia/Kolkata",
    flushEveryMs: 3_600_000,
    counts: tally,
  });
  await events.initialize();
  open.push({ tally, events });
  return {
    root,
    tally,
    events,
    fetch,
    bodies,
    setOn: (value: boolean) => (on = value),
    setNow: (value: Date) => (now = value),
    counts: () => {
      const all = bodies.flatMap(
        (body) => (JSON.parse(body) as { events: Array<Record<string, unknown>> }).events,
      );
      const merged: Record<string, number> = {};
      for (const event of all.filter((e) => e.name === "usage_counts")) {
        for (const [key, value] of Object.entries(event)) {
          if (key !== "name" && key !== "at") merged[key] = (merged[key] ?? 0) + Number(value);
        }
      }
      return merged;
    },
  };
}

describe("UsageTally", () => {
  it("the counted feature list is the built-in registry, all 53", () => {
    expect([...COUNT_FEATURES].sort()).toEqual(BUILT_IN_FEATURES.map((f) => f.id).sort());
    expect(COUNT_FEATURES).toHaveLength(53);
  });

  it("the first-run funnel counts each step once, in the hourly batch", async () => {
    const t = await setup();
    // A first run: setup, language, the free AI, the sample job, then the owner's own jobs.
    t.events.record("setup_step", { step: "language", state: "shown" });
    t.events.record("setup_step", { step: "language", state: "finished" });
    t.events.record("provider_connected", { provider: "opencode", plan: "free", place: "setup" });
    t.events.record("feature_used", { feature: "first-result", action: "started" });
    t.events.record("feature_used", { feature: "first-result", action: "finished" });
    for (let i = 0; i < 3; i++) {
      t.events.record("message_sent", {
        count: 1,
        image: 0,
        document: 0,
        spreadsheet: 0,
        other: 0,
      });
      t.events.record("turn_completed", {
        outcome: "success",
        totalMs: 42_000,
        tools: 2,
        provider: "opencode",
        source: "user",
      });
    }
    // The setup screen shown again later does not count twice.
    t.events.record("setup_step", { step: "language", state: "shown" });
    await t.events.flush();
    const counts = t.counts();
    expect(counts).toMatchObject({
      "funnel.setup-opened": 1,
      "funnel.language-chosen": 1,
      "funnel.free-ai-chosen": 1,
      "funnel.sample-started": 1,
      "funnel.sample-finished": 1,
      "funnel.own-job-started": 1,
      "funnel.own-job-finished": 1,
      "first-result.under-10s": 1,
      "job.finished": 3,
      "job-time.10s-1m": 3,
      "job-ai.free": 3,
      "used.provider-opencode": 1,
    });
    // A day later: the second-day step, once; the funnel steps never again.
    t.setNow(new Date(2026, 11, 20, 9));
    t.tally.noteDayOpen("2026-12-19");
    t.tally.noteDayOpen("2026-12-19");
    t.events.record("setup_step", { step: "language", state: "finished" });
    await t.events.flush();
    const after = t.counts();
    expect(after["funnel.second-day"]).toBe(1);
    expect(after["funnel.language-chosen"]).toBe(1);
    expect(after["open.day"]).toBe(1);
  });

  it("jobs: started, finished, failed with the fixed reason codes, retries", async () => {
    const t = await setup();
    for (let i = 0; i < 4; i++) t.tally.count("job", "started");
    t.events.record("turn_completed", { outcome: "success", totalMs: 3_000, tools: 0 });
    t.events.record("turn_completed", {
      outcome: "failed",
      failureCode: "failed",
      reason: "network",
      totalMs: 90_000,
      tools: 1,
      provider: "own-ai",
    });
    t.events.record("turn_completed", {
      outcome: "failed",
      failureCode: "cancelled",
      reason: "stopped-by-you",
      totalMs: 1_000,
      tools: 0,
      provider: "claude",
    });
    t.events.record("limit_reached", { limit: "usage", next: "retried" });
    await t.events.flush();
    expect(t.counts()).toMatchObject({
      "job.started": 4,
      "job.finished": 1,
      "job.failed": 2,
      "job.retried": 1,
      "job-fail.no-network": 1,
      "job-fail.stopped-by-user": 1,
      "job-time.under-10s": 2,
      "job-time.1-5m": 1,
      "job-ai.own-key": 1,
      "job-ai.signed-in": 1,
      "money.plan-limit": 1,
    });
  });

  it("approvals, updates, crashes and money signals follow from the events already recorded", () => {
    expect(countsFromEvent("approval_decided", { decision: "allow", tool: "payment" })).toEqual([
      "used.approvals",
    ]);
    expect(countsFromEvent("update_step", { step: "found" })).toEqual(["update.offered"]);
    expect(countsFromEvent("crash", { process: "gpu", reason: "crashed" })).toEqual(["crash.gpu"]);
    expect(countsFromEvent("link_clicked", { which: "sponsor" })).toEqual(["money.sponsor"]);
    expect(countsFromEvent("pro_interest", { from: "settings" })).toEqual(["money.pro-waitlist"]);
    expect(countsFromEvent("handson_opened", { via: "chat", mode: "local" })).toEqual([
      "live.started",
    ]);
    expect(countsFromEvent("chat_text", { text: "hello" })).toEqual([]);
    expect(countsFromEvent("crash", { process: "C:\\secret" })).toEqual([]);
  });

  it("once a day: the open and features used today count once per day", async () => {
    const t = await setup();
    t.tally.noteDayOpen(null);
    t.tally.noteDayOpen(null);
    t.tally.count("used", "browser");
    t.tally.count("used", "browser");
    expect(t.tally.peek()).toEqual({ "open.day": 1, "used.browser": 1 });
    t.setNow(new Date(2026, 11, 20, 9));
    t.tally.noteDayOpen(null);
    t.tally.count("used", "browser");
    expect(t.tally.peek()).toEqual({ "open.day": 2, "used.browser": 2 });
  });

  it("names off the list are never counted", async () => {
    const t = await setup();
    t.tally.add("view.Salary 2026.xlsx");
    t.tally.add("chat.hello");
    t.tally.count("view", "C:\\Users\\me");
    t.tally.count("moment", "New Year!", "shown");
    expect(t.tally.peek()).toEqual({});
  });

  it("opt-out: nothing is counted, what waited is thrown away, and nothing is sent", async () => {
    const t = await setup();
    t.tally.count("view", "board");
    t.events.record("turn_completed", { outcome: "success", totalMs: 3_000, tools: 0 });
    t.setOn(false);
    t.events.clear();
    t.tally.count("view", "home");
    t.tally.noteDayOpen(null);
    t.events.record("turn_completed", { outcome: "success", totalMs: 3_000, tools: 0 });
    await t.events.flush();
    await t.events.close();
    expect(t.fetch).not.toHaveBeenCalled();
    expect(t.tally.peek()).toEqual({});
    expect(t.tally.take()).toBeNull();
  });

  it("a copy that was off from the start sends nothing at all", async () => {
    const t = await setup({ on: false });
    t.tally.count("view", "board");
    t.tally.noteDayOpen(null);
    await t.events.flush();
    expect(t.fetch).not.toHaveBeenCalled();
  });

  it("a busy day's hourly packet stays under 4 KB; what does not fit waits for the next hour", async () => {
    const t = await setup();
    // A busy hour: every screen, every Settings section, many features, jobs, voice and moments.
    for (const view of COUNT_VIEWS) for (let i = 0; i < 30; i++) t.tally.count("view", view);
    for (const section of COUNT_SETTINGS) t.tally.count("settings", section);
    for (const feature of COUNT_FEATURES.slice(0, 30)) t.tally.count("used", feature);
    for (let i = 0; i < 500; i++) {
      t.tally.count("job", "started");
      t.tally.count("job", "finished");
    }
    for (const id of ["open-board", "new-task", "pin-coworker", "run-schedule"]) {
      t.tally.count("voice", id, "reversible", "done");
    }
    t.tally.count("moment", "new-year-2027", "shown");
    t.tally.count("approval", "phone", "allowed");
    const waiting = Object.keys(t.tally.peek()).length;
    expect(waiting).toBeGreaterThan(80);
    await t.events.flush();
    expect(t.bodies).toHaveLength(1);
    const size = new TextEncoder().encode(t.bodies[0]).length;
    // Reported in the review pack: the size of the biggest hourly packet.
    console.info(`busy hourly packet: ${size} bytes, ${waiting} different counts`);
    expect(size).toBeLessThan(4096);
    expect(t.counts()["job.finished"]).toBe(500);
    expect(t.counts()["view.board"]).toBe(30);
  });

  it("a very busy hour keeps the rest for the next packet instead of growing it", async () => {
    const t = await setup();
    let made = 0;
    for (const feature of COUNT_FEATURES) {
      for (const way of ["on", "off"]) {
        t.tally.count("switch", feature, way);
        made += 1;
      }
    }
    for (const view of COUNT_VIEWS) {
      t.tally.count("view", view);
      made += 1;
    }
    await t.events.flush();
    const first = t.bodies[0] ?? "";
    expect(new TextEncoder().encode(first).length).toBeLessThan(5120);
    const left = Object.keys(t.tally.peek()).length;
    expect(left).toBe(made - 120);
    await t.events.flush();
    expect(Object.keys(t.tally.peek())).toHaveLength(0);
    expect(Object.keys(t.counts())).toHaveLength(made);
  });

  it("counts survive a restart until they are sent", async () => {
    const t = await setup();
    t.tally.count("preview", "pdf");
    await t.tally.save();
    const again = new UsageTally(t.root, { enabled: () => true });
    await again.initialize();
    expect(again.peek()).toEqual({ [countKey("preview", "pdf") ?? ""]: 1 });
  });
});
