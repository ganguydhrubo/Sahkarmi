import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextStepOffer } from "./NextStepOffer";

afterEach(() => window.localStorage.clear());

function offer(onAccept = vi.fn(), working = 3) {
  return render(() => (
    <NextStepOffer
      botId="b1"
      taskId={`t-${Math.random()}`}
      away={false}
      statuses={() =>
        Object.fromEntries(Array.from({ length: working }, (_, i) => [`b${i}`, "working"]))
      }
      messages={() => []}
      approvals={() => []}
      errorShown={() => false}
      live={() => false}
      phonePaired={() => true}
      onAccept={onAccept}
    />
  ));
}

describe("next-step offer line", () => {
  it("offers the Office while three coworkers work, and opens it on Yes", () => {
    const onAccept = vi.fn();
    offer(onAccept);
    fireEvent.click(screen.getByRole("button", { name: "Open Office" }));
    expect(onAccept).toHaveBeenCalledWith("office-busy");
  });

  it("shows nothing without a signal, and stays away after Not now", () => {
    const empty = offer(vi.fn(), 0);
    expect(empty.container.textContent).toBe("");
    empty.unmount();
    const shown = offer();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    shown.unmount();
    const again = offer();
    expect(again.container.textContent).toBe("");
  });
});
