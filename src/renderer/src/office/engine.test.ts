import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type CrewMember, createOffice, TICK_MS } from "./engine";
import {
  type FakeCanvas,
  type FakeFrames,
  installFakeCanvas,
  installFakeFrames,
} from "./test-canvas";

let fakeCanvas: FakeCanvas;
let frames: FakeFrames;

beforeEach(() => {
  vi.useFakeTimers();
  fakeCanvas = installFakeCanvas();
  frames = installFakeFrames();
});

afterEach(() => {
  frames.restore();
  fakeCanvas.restore();
  vi.useRealTimers();
});

const crew = (...statuses: CrewMember["status"][]): CrewMember[] =>
  statuses.map((status, index) => ({ id: `bot-${index}`, status }));

function office(options: { reducedMotion?: boolean; onError?: (error: unknown) => void } = {}) {
  const canvas = document.createElement("canvas");
  return createOffice(canvas, { reducedMotion: false, dark: false, ...options });
}

/** Lets time pass in small frames until nobody walks any more (at most `seconds`). */
function settle(seconds = 30): void {
  for (let step = 0; step < seconds * 20 && frames.pending() > 0; step++) frames.run(50);
}

describe("office engine: what runs, and when", () => {
  it("runs nothing until it is shown", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    expect(engine.running()).toEqual({ timer: false, frame: false, timeout: false });
    expect(frames.request).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(fakeCanvas.calls.drawImage).toBe(0);
  });

  it("draws one frame when shown, then only the slow timer keeps going", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    expect(engine.running()).toEqual({ timer: true, frame: true, timeout: false });
    frames.run();
    expect(fakeCanvas.calls.drawImage).toBeGreaterThan(0);
    // Everybody is still: no frame is waiting, only the one slow timer.
    expect(frames.pending()).toBe(0);
    expect(vi.getTimerCount()).toBe(1);
    const requests = frames.request.mock.calls.length;
    for (let tick = 0; tick < 4; tick++) {
      vi.advanceTimersByTime(TICK_MS);
      frames.run();
    }
    // Two ticks a second, one frame per tick, nothing more.
    expect(frames.request.mock.calls.length - requests).toBe(4);
    expect(frames.pending()).toBe(0);
  });

  it("does not redraw when nothing changed", () => {
    const engine = office();
    engine.setCrew(crew("idle"));
    engine.setActive(true);
    frames.run();
    const drawn = fakeCanvas.calls.drawImage;
    engine.setHighlight(null);
    engine.setFinished(0);
    engine.setDark(false);
    expect(frames.pending()).toBe(0);
    expect(fakeCanvas.calls.drawImage).toBe(drawn);
  });

  it("stops everything while hidden and starts again when shown", () => {
    const engine = office();
    engine.setCrew(crew("working", "waiting"));
    engine.setActive(true);
    frames.run();
    engine.setActive(false);
    expect(engine.running()).toEqual({ timer: false, frame: false, timeout: false });
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    const requests = frames.request.mock.calls.length;
    const drawn = fakeCanvas.calls.drawImage;
    // Half a minute hidden, with the app still sending updates: no timer, no frame, no drawing.
    vi.advanceTimersByTime(30_000);
    engine.setCrew(crew("idle", "working"));
    engine.say("bot-0", "bot-1");
    engine.cheer("bot-1");
    engine.setFinished(5);
    expect(frames.request.mock.calls.length).toBe(requests);
    expect(fakeCanvas.calls.drawImage).toBe(drawn);
    expect(vi.getTimerCount()).toBe(0);
    engine.setActive(true);
    expect(engine.running().timer).toBe(true);
    frames.run();
    expect(fakeCanvas.calls.drawImage).toBeGreaterThan(drawn);
    // What happened meanwhile is simply true now: nobody walks in late.
    expect(engine.stateOf("bot-0")?.state).toBe("idle");
    expect(engine.stateOf("bot-1")?.state).toBe("type");
  });

  it("leaves no timer and no frame behind after dispose, even mid-walk", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    frames.run();
    engine.setCrew(crew("waiting", "idle"));
    frames.run();
    expect(engine.stateOf("bot-0")?.state).toBe("walk");
    expect(frames.pending()).toBe(1);
    engine.dispose();
    expect(engine.running()).toEqual({ timer: false, frame: false, timeout: false });
    expect(frames.pending()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    // A disposed office cannot be woken up again.
    engine.setActive(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
  });
});

describe("office engine: characters follow the app", () => {
  it("types when working, sleeps when idle, shows an error at the desk", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle", "error"));
    engine.setActive(true);
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "type", place: "desk" });
    expect(engine.stateOf("bot-1")).toMatchObject({ state: "idle", place: "desk" });
    expect(engine.stateOf("bot-2")).toMatchObject({ state: "error", place: "desk" });
  });

  it("walks to the counter for an approval, waits, and walks back after it", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    frames.run();
    const desk = engine.boxOf("bot-0");
    engine.setCrew(crew("waiting", "idle"));
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "walk", place: "counter" });
    settle();
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "wait", place: "counter" });
    // Standing still again: frames stop.
    expect(frames.pending()).toBe(0);
    const atCounter = engine.boxOf("bot-0");
    expect(atCounter).not.toEqual(desk);
    const room = engine.layout();
    expect(atCounter?.x).toBeGreaterThan(room.counter.x - 16);
    // A click on the character at the counter finds it; the empty desk does not.
    expect(engine.hit((atCounter?.x ?? 0) + 8, (atCounter?.y ?? 0) + 12)).toBe("bot-0");
    expect(engine.hit((desk?.x ?? 0) + 8, (desk?.y ?? 0) + 20)).toBeNull();
    engine.setCrew(crew("working", "idle"));
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "walk", place: "desk" });
    settle();
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "type", place: "desk" });
    expect(engine.boxOf("bot-0")).toEqual(desk);
  });

  it("walks to the other desk for a message, talks, and walks home", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle", "idle"));
    engine.setActive(true);
    frames.run();
    engine.say("bot-0", "bot-2");
    expect(engine.stateOf("bot-0")).toMatchObject({
      state: "walk",
      place: "visit",
      activity: "messaging",
    });
    settle();
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "idle", place: "visit" });
    // The talk lasts a few slow ticks, then the walk home begins.
    vi.advanceTimersByTime(TICK_MS * 6);
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "walk", place: "desk" });
    settle();
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "type", place: "desk" });
  });

  it("ignores a message to oneself or to someone who is not there", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    engine.say("bot-0", "bot-0");
    engine.say("bot-0", "stranger");
    engine.say("stranger", "bot-0");
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "type", place: "desk" });
  });

  it("gives a new coworker a desk at once and keeps the others where they are", () => {
    const engine = office();
    engine.setCrew(crew("working"));
    engine.setActive(true);
    expect(engine.layout().desks).toHaveLength(1);
    const first = engine.boxOf("bot-0");
    engine.setCrew(crew("working", "idle"));
    expect(engine.layout().desks).toHaveLength(2);
    expect(engine.boxOf("bot-0")).toEqual(first);
    expect(engine.boxOf("bot-1")).not.toBeNull();
    expect(engine.boxOf("bot-1")).not.toEqual(first);
    // And a coworker who left is gone.
    engine.setCrew([{ id: "bot-1", status: "idle" }]);
    expect(engine.stateOf("bot-0")).toBeNull();
    expect(engine.layout().desks).toHaveLength(1);
  });

  it.each([1, 8, 39, 60])("draws %i coworkers without a hitch", (count) => {
    const onError = vi.fn();
    const engine = office({ onError });
    const statuses: CrewMember["status"][] = ["working", "idle", "waiting", "error"];
    engine.setCrew(
      Array.from({ length: count }, (_, index) => ({
        id: `bot-${index}`,
        status: statuses[index % statuses.length],
      })),
    );
    engine.setActive(true);
    engine.cheer("bot-0");
    engine.setHighlight("bot-0");
    frames.run();
    vi.advanceTimersByTime(TICK_MS * 3);
    settle(2);
    expect(onError).not.toHaveBeenCalled();
    expect(engine.layout().desks).toHaveLength(count);
  });
});

describe("office engine: reduced motion", () => {
  it("nobody walks and no timer ticks; a sign shows the state instead", () => {
    const engine = office({ reducedMotion: true });
    engine.setCrew(crew("working", "waiting", "idle"));
    engine.setActive(true);
    expect(engine.running()).toEqual({ timer: false, frame: true, timeout: false });
    frames.run();
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.pending()).toBe(0);
    // Waiting is shown at the desk, with a bell, not by a walk to the counter.
    expect(engine.stateOf("bot-1")).toMatchObject({ state: "wait", place: "desk" });
    const desk = engine.boxOf("bot-0");
    engine.say("bot-0", "bot-2");
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "type", place: "desk" });
    expect(engine.boxOf("bot-0")).toEqual(desk);
    // The speech sign goes away by itself: one timeout, then nothing is left running.
    expect(engine.running().timeout).toBe(true);
    frames.run();
    vi.advanceTimersByTime(4_000);
    frames.run();
    expect(engine.running()).toEqual({ timer: false, frame: false, timeout: false });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("switching it on stops a walk at once; switching it off brings the timer back", () => {
    const engine = office();
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    frames.run();
    engine.setCrew(crew("waiting", "idle"));
    expect(engine.stateOf("bot-0")?.state).toBe("walk");
    engine.setReducedMotion(true);
    expect(engine.stateOf("bot-0")).toMatchObject({ state: "wait", place: "desk" });
    expect(engine.running().timer).toBe(false);
    engine.setReducedMotion(false);
    expect(engine.running().timer).toBe(true);
    expect(engine.stateOf("bot-0")).toMatchObject({ place: "counter" });
  });
});

describe("office engine: when drawing fails", () => {
  it("reports once, stops everything, and stays stopped", () => {
    const onError = vi.fn();
    const engine = office({ onError });
    engine.setCrew(crew("working", "idle"));
    engine.setActive(true);
    frames.run();
    fakeCanvas.breakDrawing(true);
    vi.advanceTimersByTime(TICK_MS);
    frames.run();
    expect(onError).toHaveBeenCalledTimes(1);
    expect((onError.mock.calls[0][0] as Error).message).toBe("canvas broke");
    expect(engine.running()).toEqual({ timer: false, frame: false, timeout: false });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5_000);
    engine.setCrew(crew("idle", "idle"));
    expect(frames.pending()).toBe(0);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("refuses to start without a 2D canvas", () => {
    fakeCanvas.restore();
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(() => office()).toThrow("The office needs a 2D canvas.");
    spy.mockRestore();
    fakeCanvas = installFakeCanvas();
  });
});
