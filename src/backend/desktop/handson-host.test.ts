import { describe, expect, it, vi } from "vitest";
import type { DesktopHostLike } from "./desktop-host";
import { HandsOnHost, notDoneError, routedToHandsOn, toUnitPoint } from "./handson-host";

const BOUNDS = { x: -1920, y: 0, width: 3840, height: 1080 };
const ENVELOPE = { session_id: "s", generation_id: 1, seq: 1, command_id: "c", scene_revision: 0 };

function standardHost(guard?: (body: Record<string, unknown>) => void) {
  const request = vi.fn(async (body: Record<string, unknown>) => {
    if (body.op === "guard_point") {
      guard?.(body);
      return { ok: true, window: { title: "Notepad", process: "notepad" } };
    }
    return { ok: true, standard: true };
  });
  const host: DesktopHostLike = { request, dispose: vi.fn(async () => undefined) };
  return { host, request };
}

function helper(act: () => Promise<{ isError: boolean; text: string }>) {
  const call = vi.fn(async (name: string, _args: Record<string, unknown>) => {
    if (name === "desktop_observe") {
      return { isError: false, text: JSON.stringify({ bounds: BOUNDS, envelope: ENVELOPE }) };
    }
    if (name === "desktop_act") return act();
    return { isError: false, text: "{}" };
  });
  const close = vi.fn(async () => undefined);
  return { connection: { call, close }, call, close };
}

describe("Hands-on positions", () => {
  it("maps the first and last pixel of a screen left of the main one to 0 and 1", () => {
    const left = { x: -1920, y: 0, width: 1920, height: 1080 };
    expect(toUnitPoint(-1920, 0, left)).toEqual({ x: 0, y: 0 });
    expect(toUnitPoint(-1, 1079, left)).toEqual({ x: 1, y: 1 });
    expect(() => toUnitPoint(0, 10, left)).toThrow("not on any screen");
  });

  it("sends only plain clicks, moves, one-axis scrolls and left drags to Hands-on", () => {
    expect(routedToHandsOn({ op: "click", x: 1, y: 1 })).toBe(true);
    expect(routedToHandsOn({ op: "move", x: 1, y: 1 })).toBe(true);
    expect(routedToHandsOn({ op: "scroll", deltaY: 3, deltaX: 0 })).toBe(true);
    expect(routedToHandsOn({ op: "scroll", deltaY: 0, deltaX: 2 })).toBe(false);
    expect(routedToHandsOn({ op: "drag", button: "right" })).toBe(false);
    for (const op of ["type", "key", "screenshot", "read_ui", "launch", "list_windows"]) {
      expect(routedToHandsOn({ op })).toBe(false);
    }
  });
});

describe("HandsOnHost", () => {
  it("keeps typing, keys and screenshots on the Standard host", async () => {
    const { host, request } = standardHost();
    const { connection, call } = helper(async () => ({ isError: false, text: "{}" }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    await handsOn.request({ op: "type", text: "hi" });
    await handsOn.request({ op: "screenshot" });
    expect(request).toHaveBeenCalledTimes(2);
    expect(call).not.toHaveBeenCalled();
  });

  it("guards the point first, then clicks there on a fresh observation", async () => {
    const { host, request } = standardHost();
    const { connection, call } = helper(async () => ({
      isError: false,
      text: JSON.stringify({ status: "executed", observation_id: 7 }),
    }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    const reply = await handsOn.request({
      op: "click",
      x: -1920,
      y: 0,
      button: "left",
      clicks: 1,
    });
    expect(request).toHaveBeenCalledWith({ op: "guard_point", x: -1920, y: 0, doing: "click" });
    expect(call.mock.calls.map(([name]) => name)).toEqual(["desktop_observe", "desktop_act"]);
    expect(call.mock.calls[1]?.[1]).toEqual({
      envelope: ENVELOPE,
      action: { click: { target: { point: { x: 0, y: 0 } }, button: "left", count: 1 } },
    });
    expect(reply).toMatchObject({ ok: true, engine: "handson", x: -1920, y: 0 });
    await handsOn.dispose();
  });

  it("never reaches Hands-on when the guard refuses (Sahkarmi's own window)", async () => {
    const { host } = standardHost(() => {
      throw new Error("That is Sahkarmi's own window.");
    });
    const { connection, call } = helper(async () => ({ isError: false, text: "{}" }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    await expect(handsOn.request({ op: "click", x: 5, y: 5 })).rejects.toThrow("own window");
    expect(call).not.toHaveBeenCalled();
  });

  it("checks both ends of a drag", async () => {
    const guarded: unknown[] = [];
    const { host } = standardHost((body) => guarded.push([body.x, body.y]));
    const { connection } = helper(async () => ({
      isError: false,
      text: JSON.stringify({ status: "verified" }),
    }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    await handsOn.request({ op: "drag", fromX: 0, fromY: 0, toX: 100, toY: 50, button: "left" });
    expect(guarded).toEqual([
      [0, 0],
      [100, 50],
    ]);
  });

  it("waits on the owner's Hands-on confirmation without repeating the step", async () => {
    const { host } = standardHost();
    const { connection, call } = helper(async () => ({
      isError: false,
      text: JSON.stringify({ status: "reviewing", review_id: 3 }),
    }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    await expect(handsOn.request({ op: "click", x: 0, y: 0 })).rejects.toThrow(
      "confirm this step on its bar",
    );
    expect(call.mock.calls.filter(([name]) => name === "desktop_act")).toHaveLength(1);
  });

  it("says nothing was done while the owner holds the mouse, and 'could not verify' after a lost answer", async () => {
    const { host } = standardHost();
    const paused = Object.assign(new Error("blocked"), { code: -32001 });
    const first = helper(async () => {
      throw paused;
    });
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => first.connection,
    });
    await expect(handsOn.request({ op: "click", x: 0, y: 0 })).rejects.toThrow("Nothing was done");

    const lost = helper(async () => {
      throw new Error("Request timed out");
    });
    const other = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => lost.connection,
    });
    await expect(other.request({ op: "click", x: 0, y: 0 })).rejects.toThrow(
      "Could not verify the last step",
    );
    expect(lost.call.mock.calls.filter(([name]) => name === "desktop_act")).toHaveLength(1);
    expect(notDoneError(new Error("x"))).toBeNull();
  });

  it("Stop sends session_stop and closes the helper", async () => {
    const { host } = standardHost();
    const { connection, call, close } = helper(async () => ({
      isError: false,
      text: JSON.stringify({ status: "executed" }),
    }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    await handsOn.stop();
    expect(call).not.toHaveBeenCalled();
    await handsOn.request({ op: "move", x: 0, y: 0 });
    await handsOn.stop();
    expect(call).toHaveBeenCalledWith("session_stop", {}, expect.any(Number));
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("Hands-on switch and outlines", () => {
  it("sends everything to the Standard host while Settings says Standard", async () => {
    const { host, request } = standardHost();
    const { connection, call } = helper(async () => ({
      isError: false,
      text: JSON.stringify({ status: "executed" }),
    }));
    let on = false;
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      enabled: () => on,
      connect: async () => connection,
    });
    await handsOn.request({ op: "click", x: 1, y: 1 });
    expect(request).toHaveBeenCalledWith({ op: "click", x: 1, y: 1 }, undefined);
    expect(call).not.toHaveBeenCalled();
    // "Show" without Hands-on rests the pointer there; nothing is clicked.
    await handsOn.request({ op: "show", x: 5, y: 6, width: 20, height: 10 });
    expect(request).toHaveBeenLastCalledWith({ op: "move", x: 5, y: 6 }, undefined);
    on = true;
    await handsOn.request({ op: "click", x: 0, y: 0 });
    expect(call.mock.calls.map(([name]) => name)).toEqual(["desktop_observe", "desktop_act"]);
  });

  it("outlines the spot (after the guard) and clears the last outline first", async () => {
    const { host, request } = standardHost();
    const { connection, call } = helper(async () => ({ isError: false, text: "{}" }));
    const handsOn = new HandsOnHost({
      binaryPath: "x",
      standard: host,
      connect: async () => connection,
    });
    const reply = await handsOn.request({ op: "show", x: 100, y: 50, width: 40, height: 20 });
    expect(request).toHaveBeenCalledWith({ op: "guard_point", x: 100, y: 50, doing: "show" });
    expect(call.mock.calls.map(([name, args]) => [name, args])).toEqual([
      ["overlay_annotate", { shapes: [] }],
      [
        "overlay_annotate",
        { shapes: [{ box: { bounds: { x: 80, y: 40, width: 40, height: 20 } } }] },
      ],
    ]);
    expect(reply).toMatchObject({ ok: true, shown: true });
    expect(call.mock.calls.some(([name]) => name === "desktop_act")).toBe(false);
  });
});
