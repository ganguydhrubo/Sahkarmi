import { createRoot } from "solid-js";
import { expect, it, vi } from "vitest";
import { onPressFailed, PRESS_FAILED_WORDS, pressFailed } from "./press-failed";

it("a press that fails is said in all 17 languages (A19 point 5)", () => {
  expect(new Set(Object.values(PRESS_FAILED_WORDS)).size).toBe(17);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const show = vi.fn();
  const stop = createRoot((dispose) => {
    onPressFailed(show);
    return dispose;
  });
  pressFailed(new Error("no"));
  expect(show).toHaveBeenCalledExactlyOnceWith(PRESS_FAILED_WORDS.en);
  stop();
  pressFailed();
  expect(show).toHaveBeenCalledTimes(1);
});
