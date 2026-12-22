import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import SuggestionChip, { mutedSuggestions } from "./SuggestionChip";

const slack = {
  kind: "app" as const,
  id: "slack",
  name: "Slack",
  why: "named" as const,
  needsKey: false,
};

afterEach(() => window.localStorage.removeItem("sahkarmi:suggest-muted"));

describe("C0b: the suggestion chip", () => {
  it("opens the normal flow, then carries the same task on without retyping", () => {
    const onAct = vi.fn(async () => undefined);
    const onCarryOn = vi.fn();
    const onClose = vi.fn();
    render(() => (
      <SuggestionChip suggestion={slack} onAct={onAct} onCarryOn={onCarryOn} onClose={onClose} />
    ));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Connect Slack so this coworker can do this directly.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(onAct).toHaveBeenCalledWith(slack);
    fireEvent.click(screen.getByRole("button", { name: "Done, carry on" }));
    expect(onCarryOn).toHaveBeenCalledWith(
      "Slack is connected now. Please carry on with the same task.",
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("Not now hides it for 30 days", () => {
    const onClose = vi.fn();
    render(() => (
      <SuggestionChip
        suggestion={slack}
        onAct={async () => undefined}
        onCarryOn={() => undefined}
        onClose={onClose}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onClose).toHaveBeenCalled();
    expect(mutedSuggestions()).toEqual(["slack"]);
    expect(mutedSuggestions(Date.now() + 31 * 24 * 60 * 60 * 1000)).toEqual([]);
  });

  it("says before the click when the person's own key is needed", () => {
    render(() => (
      <SuggestionChip
        suggestion={{
          kind: "api",
          id: "weatherapi",
          name: "WeatherAPI",
          why: "work",
          needsKey: true,
        }}
        onAct={async () => undefined}
        onCarryOn={() => undefined}
        onClose={() => undefined}
      />
    ));
    expect(screen.getByRole("status")).toHaveTextContent("Needs your own key.");
  });
});
