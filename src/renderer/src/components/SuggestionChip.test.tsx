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
    const onClose = () => undefined;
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
  });

  it("goes on by itself once the thing works, and stays pressable when it did not open", async () => {
    const onCarryOn = vi.fn();
    const onAct = vi.fn(async () => true);
    render(() => (
      <SuggestionChip
        suggestion={{ ...slack, kind: "allow", resource: "api", name: "Starpath" }}
        onAct={onAct}
        onCarryOn={onCarryOn}
        onClose={() => undefined}
      />
    ));
    expect(screen.getByRole("status")).toHaveTextContent(
      "This coworker cannot use your Starpath yet.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Let it use this" }));
    await vi.waitFor(() => expect(onCarryOn).toHaveBeenCalledTimes(1));
    expect(onCarryOn).toHaveBeenCalledWith(
      "Starpath is connected now. Please carry on with the same task.",
    );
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
