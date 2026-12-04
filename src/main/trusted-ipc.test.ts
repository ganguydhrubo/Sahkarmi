// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (event: unknown, ...args: unknown[]) => unknown;

const registered = vi.hoisted(() => new Map<string, Listener>());
const handleSpy = vi.hoisted(() =>
  vi.fn((channel: string, listener: Listener) => {
    registered.set(channel, listener);
  }),
);

vi.mock("electron", () => ({ ipcMain: { handle: handleSpy } }));

import { handleTrusted } from "./trusted-ipc";

const APP_FRAME = { senderFrame: { url: "sahkarmi-app://app/index.html" } };
const REJECTION = "Rejected IPC request from an untrusted renderer.";

function listenerFor(channel: string): Listener {
  const listener = registered.get(channel);
  if (!listener) throw new Error(`nothing registered for ${channel}`);
  return listener;
}

beforeEach(() => {
  registered.clear();
  handleSpy.mockClear();
  vi.stubEnv("ELECTRON_RENDERER_URL", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("handleTrusted", () => {
  it("registers one ipcMain handler for the channel and does not call the handler yet", () => {
    const handler = vi.fn();
    handleTrusted("demo:one", handler);
    expect(handleSpy).toHaveBeenCalledTimes(1);
    expect(handleSpy.mock.calls[0]?.[0]).toBe("demo:one");
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes the renderer's arguments (not the event) and returns the handler's result", () => {
    const handler = vi.fn((a: number, b: string) => `${a}-${b}`);
    handleTrusted("demo:args", handler);
    const result = listenerFor("demo:args")(APP_FRAME, 7, "x");
    expect(result).toBe("7-x");
    expect(handler).toHaveBeenCalledWith(7, "x");
  });

  it("returns a promise from an async handler unchanged", async () => {
    handleTrusted("demo:async", async () => ({ ok: true }));
    await expect(listenerFor("demo:async")(APP_FRAME)).resolves.toEqual({ ok: true });
  });

  it("lets errors from the handler propagate", () => {
    handleTrusted("demo:boom", () => {
      throw new Error("handler failed");
    });
    expect(() => listenerFor("demo:boom")(APP_FRAME)).toThrow("handler failed");
  });

  it.each([
    ["a foreign web page", { senderFrame: { url: "https://evil.example/" } }],
    ["a missing sender frame", { senderFrame: null }],
    ["no sender frame field", {}],
    ["an empty url", { senderFrame: { url: "" } }],
  ])("rejects %s without calling the handler", (_label, event) => {
    const handler = vi.fn();
    handleTrusted("demo:guarded", handler);
    expect(() => listenerFor("demo:guarded")(event)).toThrow(REJECTION);
    expect(handler).not.toHaveBeenCalled();
  });

  it("checks the development origin from the environment at request time", () => {
    const handler = vi.fn(() => "dev ok");
    handleTrusted("demo:dev", handler);
    vi.stubEnv("ELECTRON_RENDERER_URL", "http://localhost:5321");
    const devEvent = { senderFrame: { url: "http://localhost:5321/index.html" } };
    expect(listenerFor("demo:dev")(devEvent)).toBe("dev ok");
    expect(() => listenerFor("demo:dev")(APP_FRAME)).toThrow(REJECTION);
  });

  it("throws a real Error instance", () => {
    handleTrusted("demo:type", () => 1);
    let caught: unknown;
    try {
      listenerFor("demo:type")({ senderFrame: { url: "https://x.test/" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe(REJECTION);
  });
});
