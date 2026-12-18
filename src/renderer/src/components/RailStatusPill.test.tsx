import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import type { UpdatePhase } from "../../../shared/ipc";
import { RailStatusPill } from "./RailStatusPill";

const status = (phase: UpdatePhase) => ({
  phase,
  currentVersion: "0.41.0",
  availableVersion: "0.42.0",
  progress: phase === "downloading" ? 42 : null,
  checkedAt: null,
  message: null,
});

describe("the Updates place in the left column appears by itself (owner, 18 Dec)", () => {
  for (const phase of ["available", "downloading", "ready", "installing", "error"] as const) {
    it(`shows for an app update that is ${phase}`, () => {
      render(() => (
        <RailStatusPill update={status(phase)} newModels={0} toolUpdates={0} onOpen={() => {}} />
      ));
      const place = screen.getByRole("button", { name: /Open Updates/ });
      expect(place).toHaveTextContent("1");
      // One full stop, never two.
      expect(place.getAttribute("aria-label")).not.toMatch(/\.\./);
    });
  }

  it("shows for AI tool updates and new models, and hides when nothing is new", () => {
    const { unmount } = render(() => (
      <RailStatusPill
        update={status("up-to-date")}
        newModels={3}
        toolUpdates={2}
        onOpen={() => {}}
      />
    ));
    expect(screen.getByRole("button", { name: /Open Updates/ })).toHaveTextContent("3");
    unmount();
    render(() => (
      <RailStatusPill
        update={status("up-to-date")}
        newModels={0}
        toolUpdates={0}
        onOpen={() => {}}
      />
    ));
    expect(screen.queryByRole("button", { name: /Open Updates/ })).toBeNull();
  });
});
