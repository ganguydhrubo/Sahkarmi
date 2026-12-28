import { afterEach, expect, it, vi } from "vitest";
import { watchSeen } from "./watch-seen";

afterEach(() => vi.unstubAllGlobals());

it("calls while in view, and not any more once it was let go", () => {
  let seen: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
  const disconnect = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof seen) {
        seen = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    },
  );
  const act = vi.fn();
  const stop = watchSeen(document.createElement("div"), act);
  seen([{ isIntersecting: false }]);
  expect(act).not.toHaveBeenCalled();
  seen([{ isIntersecting: true }]);
  expect(act).toHaveBeenCalledOnce();
  stop();
  expect(disconnect).toHaveBeenCalledOnce();
  seen([{ isIntersecting: true }]);
  expect(act).toHaveBeenCalledOnce();
});
