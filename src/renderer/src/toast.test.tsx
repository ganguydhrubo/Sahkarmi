import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toast } from "./components/Toast";
import { dismissToast, optimistic, showToast, toast } from "./toast";

afterEach(() => {
  dismissToast();
  vi.useRealTimers();
});

/** A request the test settles by hand, so "before the save finishes" can be checked. */
function pendingRequest() {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((done, fail) => {
    resolve = () => done();
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("optimistic", () => {
  it("changes the value before the save finishes, and keeps it when the save works", async () => {
    const [value, setValue] = createSignal(false);
    const request = pendingRequest();
    const done = optimistic({
      apply: () => setValue(true),
      revert: () => setValue(false),
      request: () => request.promise,
      failedText: "not saved",
    });
    expect(value()).toBe(true);
    request.resolve();
    await done;
    expect(value()).toBe(true);
    expect(toast()).toBeNull();
  });

  it("puts the old value back and says so when the save fails", async () => {
    const [value, setValue] = createSignal("old");
    const request = pendingRequest();
    const done = optimistic({
      apply: () => setValue("new"),
      revert: () => setValue("old"),
      request: () => request.promise,
      failedText: "That change could not be saved, so it was put back.",
    });
    expect(value()).toBe("new");
    request.reject(new Error("disk full"));
    await done;
    expect(value()).toBe("old");
    expect(toast()).toMatchObject({ tone: "error" });
  });
});

describe("the one toast", () => {
  it("keeps one message: a newer one replaces the older, and Undo runs once", async () => {
    const undo = vi.fn();
    render(() => <Toast />);
    showToast({ text: "Deleted Emma", undo });
    showToast({ text: "Deleted Omar", undo });
    expect(screen.queryByText("Deleted Emma")).toBeNull();
    expect(screen.getByText("Deleted Omar")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("goes away by itself", () => {
    vi.useFakeTimers();
    render(() => <Toast />);
    showToast({ text: "Saved" }, 1_000);
    expect(screen.getByText("Saved")).toBeInTheDocument();
    vi.advanceTimersByTime(1_001);
    expect(screen.queryByText("Saved")).toBeNull();
  });
});
