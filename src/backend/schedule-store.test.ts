// @vitest-environment node

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScheduledTask } from "../shared/ipc";
import { nextRunAfter, parseCadence, ScheduleStore } from "./schedule-store";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

// Monday 20 October 2026, 10:15 local time.
const monday = new Date(2026, 9, 19 + 1, 10, 15, 0, 0);

describe("nextRunAfter", () => {
  it("runs daily tasks later today or tomorrow", () => {
    expect(nextRunAfter({ kind: "daily", time: "18:00" }, monday)).toEqual(
      new Date(2026, 9, 20, 18, 0),
    );
    expect(nextRunAfter({ kind: "daily", time: "09:00" }, monday)).toEqual(
      new Date(2026, 9, 21, 9, 0),
    );
  });

  it("skips weekends for weekday tasks", () => {
    const friday = new Date(2026, 9, 23, 19, 0);
    expect(nextRunAfter({ kind: "weekdays", time: "09:30" }, friday)).toEqual(
      new Date(2026, 9, 26, 9, 30),
    );
  });

  it("finds the next matching weekday for weekly tasks", () => {
    expect(nextRunAfter({ kind: "weekly", day: 6, time: "11:00" }, monday)).toEqual(
      new Date(2026, 9, 24, 11, 0),
    );
  });

  it("runs hourly at the top of the next hour and refuses past one-offs", () => {
    expect(nextRunAfter({ kind: "hourly" }, monday)).toEqual(new Date(2026, 9, 20, 11, 0));
    expect(nextRunAfter({ kind: "once", at: new Date(2026, 9, 1).toISOString() }, monday)).toBe(
      null,
    );
  });
});

describe("parseCadence", () => {
  it("rejects malformed schedules", () => {
    expect(() => parseCadence({ kind: "daily", time: "25:00" })).toThrow("24-hour");
    expect(() => parseCadence({ kind: "weekly", day: 9, time: "10:00" })).toThrow("day");
    expect(() => parseCadence({ kind: "biweekly" })).toThrow("Unknown");
  });
});

describe("ScheduleStore", () => {
  it("runs due tasks once, advances them, and persists across restarts", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-schedules-"));
    roots.push(root);
    let now = monday;
    const store = new ScheduleStore(root, () => now);
    await store.initialize();
    const ran: ScheduledTask[] = [];
    store.start(async (task) => {
      ran.push(task);
    });

    const task = await store.create({
      botId: "asha-accounts",
      text: "Send me the day's collections summary",
      cadence: { kind: "daily", time: "18:00" },
    });
    expect(task.nextRunAt).toBe(new Date(2026, 9, 20, 18, 0).toISOString());

    now = new Date(2026, 9, 20, 18, 0, 30);
    await store.tick();
    await store.tick();
    expect(ran).toHaveLength(1);
    expect(store.list()[0]?.nextRunAt).toBe(new Date(2026, 9, 21, 18, 0).toISOString());

    await store.setEnabled(task.id, false);
    now = new Date(2026, 9, 22, 18, 0, 30);
    await store.tick();
    expect(ran).toHaveLength(1);
    store.stop();

    const restored = new ScheduleStore(root, () => now);
    await restored.initialize();
    expect(restored.list()).toMatchObject([{ id: task.id, enabled: false }]);
  });

  it("disables one-off tasks after they run", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-schedules-"));
    roots.push(root);
    let now = monday;
    const store = new ScheduleStore(root, () => now);
    await store.initialize();
    const ran: string[] = [];
    store.start(async (task) => {
      ran.push(task.id);
    });
    const task = await store.create({
      botId: "kavya-content",
      text: "Post the Diwali offer",
      cadence: { kind: "once", at: new Date(2026, 9, 20, 12, 0).toISOString() },
    });
    now = new Date(2026, 9, 20, 12, 1);
    await store.tick();
    await store.tick();
    expect(ran).toEqual([task.id]);
    expect(store.list()[0]).toMatchObject({ enabled: false, nextRunAt: null });
    store.stop();
  });
});

describe("why a scheduled task ran late or waited", () => {
  async function storeAt(clock: { now: Date }) {
    const root = await mkdtemp(join(tmpdir(), "sk-schedule-notes-"));
    roots.push(root);
    const store = new ScheduleStore(root, () => clock.now);
    await store.initialize();
    return store;
  }

  it("says a run was late when Sahkarmi was closed at its time, and clears it on time", async () => {
    const clock = { now: new Date(2026, 9, 20, 8, 0) };
    const store = await storeAt(clock);
    const ran: string[] = [];
    await store.create({
      botId: "chief",
      text: "Send the stock list",
      cadence: { kind: "daily", time: "09:00" },
    });
    store.start(async (task) => {
      ran.push(task.id);
    });
    store.stop();
    // The app was closed at 9:00 and opened at 11:30.
    clock.now = new Date(2026, 9, 20, 11, 30);
    store.start(async (task) => {
      ran.push(task.id);
    });
    await vi.waitFor(() => expect(ran).toHaveLength(1));
    store.stop();
    const [late] = store.list();
    expect(late?.lastNote).toMatchObject({
      kind: "late",
      dueAt: new Date(2026, 9, 20, 9, 0).toISOString(),
    });

    clock.now = new Date(2026, 9, 21, 9, 0, 20);
    store.start(async (task) => {
      ran.push(task.id);
    });
    await vi.waitFor(() => expect(ran).toHaveLength(2));
    store.stop();
    expect(store.list()[0]?.lastNote).toBeNull();
  });

  it("says it is waiting while coworkers are paused, and says why it could not start", async () => {
    const clock = { now: new Date(2026, 9, 20, 8, 0) };
    const store = await storeAt(clock);
    await store.create({
      botId: "chief",
      text: "Check GST mails",
      cadence: { kind: "daily", time: "09:00" },
    });
    store.setPaused(true);
    store.start(async () => {
      throw new Error("Chief is not connected to an AI.");
    });
    clock.now = new Date(2026, 9, 20, 9, 1);
    await store.tick();
    expect(store.list()[0]?.lastNote?.kind).toBe("paused");

    store.setPaused(false);
    await vi.waitFor(() =>
      expect(store.list()[0]?.lastNote).toMatchObject({
        kind: "failed",
        detail: "Chief is not connected to an AI.",
      }),
    );
    // A cause the app knows goes with it as one word, so the window can say it in any language.
    store.start(
      async () => {
        throw new Error("fetch failed");
      },
      () => "network",
    );
    clock.now = new Date(2026, 9, 21, 9, 1);
    await vi.waitFor(async () => {
      await store.tick();
      expect(store.list()[0]?.lastNote).toMatchObject({
        detail: "fetch failed",
        reason: "network",
      });
    });
    store.stop();
  });

  it("keeps 'send the result to my phone' and lets the owner turn it off", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sahkarmi-schedule-phone-"));
    const store = new ScheduleStore(dir);
    await store.initialize();
    const task = await store.create({
      botId: "emma",
      text: "Sales summary",
      cadence: { kind: "daily", time: "09:00" },
      sendResultToPhone: true,
    });
    expect(task.sendResultToPhone).toBe(true);
    expect((await store.setSendToPhone(task.id, false)).sendResultToPhone).toBeUndefined();
    const again = new ScheduleStore(dir);
    await again.initialize();
    expect(again.list()[0]?.sendResultToPhone).toBeUndefined();
  });
});

describe("Run now before the AIs are ready (fault 50)", () => {
  it("says so and keeps a one-time task, which then runs once", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-schedule-early-"));
    roots.push(root);
    const store = new ScheduleStore(root, () => monday);
    await store.initialize();
    const at = new Date(2026, 9, 21, 9, 0).toISOString();
    const { id } = await store.create({ botId: "chief", text: "x", cadence: { kind: "once", at } });
    await expect(store.runNow(id)).rejects.toThrow("still starting");
    expect(store.list()[0]).toMatchObject({ enabled: true, lastRunAt: null, nextRunAt: at });
    const runner = vi.fn(async () => undefined);
    store.start(runner);
    await store.runNow(id);
    expect(runner).toHaveBeenCalledTimes(1);
    store.stop();
  });
});
