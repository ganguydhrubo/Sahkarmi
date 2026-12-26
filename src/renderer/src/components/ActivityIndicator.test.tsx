import { render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it } from "vitest";
import type { ActivityState } from "../activity";
import { ActivityIndicator, ROTATE_MS } from "./ActivityIndicator";

const THINKING: ActivityState = {
  phase: "thinking",
  category: null,
  detail: null,
  toolFailed: false,
  retry: null,
  key: "thinking:a1",
};

describe("ActivityIndicator", () => {
  it("keeps the same line between rotations while clock ticks arrive", () => {
    const start = Date.now();
    const [now, setNow] = createSignal(start);
    const [activity, setActivity] = createSignal<ActivityState>(THINKING);
    render(() => (
      <ActivityIndicator bot={undefined} activity={activity()} now={now()} activeSince={start} />
    ));
    const secondary = () => document.querySelector(".activity-secondary")?.textContent;
    const first = secondary();
    for (let tick = 1; tick < ROTATE_MS / 1_000; tick += 1) {
      setNow(start + tick * 1_000);
      // A new object with the same event key, as the parent produces every second.
      setActivity({ ...THINKING });
      expect(secondary()).toBe(first);
    }
    setNow(start + ROTATE_MS + 10);
    expect(secondary()).not.toBe(first);
    expect(screen.getByRole("status")).toHaveAccessibleName("Coworker: Working on your request…");
    expect(document.querySelector(".activity-elapsed")?.textContent).toBe("4s");
  });

  it("says in one line that it waits for a result, without the general words (3r)", () => {
    const [line, setLine] = createSignal<string | null>("Waiting for the result…");
    render(() => (
      <ActivityIndicator
        bot={undefined}
        activity={THINKING}
        now={Date.now()}
        activeSince={null}
        line={line()}
      />
    ));
    expect(document.querySelector(".activity-primary")).toHaveTextContent(
      "Waiting for the result…",
    );
    expect(document.querySelector(".activity-secondary")).toBeNull();
    setLine(null);
    expect(document.querySelector(".activity-primary")).toHaveTextContent(
      "Working on your request",
    );
  });

  it("stops the spinner and shows the outcome when the turn ends", () => {
    render(() => (
      <ActivityIndicator
        bot={undefined}
        activity={{ ...THINKING, phase: "failed", key: "failed:1" }}
        now={Date.now()}
        activeSince={null}
      />
    ));
    expect(document.querySelector(".activity-spinner")).toBeNull();
    expect(screen.getByRole("status")).toHaveAccessibleName(
      "Coworker: The task could not be completed. Please try again.",
    );
    expect(document.querySelector(".activity-secondary")).toBeNull();
  });
});
