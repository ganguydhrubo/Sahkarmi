/** Test helpers: jsdom has no canvas and no frame clock, so the tests bring their own. */
import { vi } from "vitest";

export interface FakeCanvas {
  /** Every drawImage / fillRect call since the last reset. */
  calls: { drawImage: number; fillRect: number };
  /** Make the next drawImage calls throw, as a broken canvas would. */
  breakDrawing(broken: boolean): void;
  restore(): void;
}

export function installFakeCanvas(): FakeCanvas {
  const calls = { drawImage: 0, fillRect: 0 };
  let broken = false;
  const context = {
    imageSmoothingEnabled: true,
    fillStyle: "",
    fillRect: () => {
      calls.fillRect++;
    },
    drawImage: () => {
      if (broken) throw new Error("canvas broke");
      calls.drawImage++;
    },
  };
  const spy = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockImplementation((() => context) as never);
  return {
    calls,
    breakDrawing(next) {
      broken = next;
    },
    restore: () => spy.mockRestore(),
  };
}

export interface FakeFrames {
  request: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  /** How many frames are waiting to run. */
  pending(): number;
  /** Runs the waiting frames, as the browser would after `ms` more milliseconds. */
  run(ms?: number): void;
  restore(): void;
}

export function installFakeFrames(): FakeFrames {
  let nextId = 1;
  let clock = 1000;
  const waiting = new Map<number, FrameRequestCallback>();
  const request = vi.fn((callback: FrameRequestCallback) => {
    const id = nextId++;
    waiting.set(id, callback);
    return id;
  });
  const cancel = vi.fn((id: number) => {
    waiting.delete(id);
  });
  vi.stubGlobal("requestAnimationFrame", request);
  vi.stubGlobal("cancelAnimationFrame", cancel);
  return {
    request,
    cancel,
    pending: () => waiting.size,
    run(ms = 16) {
      clock += ms;
      const batch = [...waiting.values()];
      waiting.clear();
      for (const callback of batch) callback(clock);
    },
    restore: () => vi.unstubAllGlobals(),
  };
}
