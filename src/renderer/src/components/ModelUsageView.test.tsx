import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { OwnAiUsageRows } from "./ModelUsageView";

const row = (providerId: string, tokens30d: number) => ({
  providerId,
  tokensToday: 0,
  tokens7d: tokens30d,
  tokens30d,
  turns30d: 3,
  lastAt: "2026-12-10T10:00:00.000Z",
});

describe("OwnAiUsageRows", () => {
  it("names each own AI and shows its own numbers", () => {
    render(() => (
      <OwnAiUsageRows
        rows={[row("sahkarmi-groq0001", 12_000), row("sahkarmi-gone0002", 40)]}
        names={{ "sahkarmi-groq0001": "Groq" }}
      />
    ));
    expect(screen.getByText("Your own AIs")).toBeTruthy();
    expect(screen.getByText("Groq")).toBeTruthy();
    expect(screen.getByText("An AI you removed")).toBeTruthy();
    expect(screen.getAllByText("3 tasks")).toHaveLength(2);
  });

  it("says plainly when no task used an own AI", () => {
    render(() => <OwnAiUsageRows rows={[]} names={{ "sahkarmi-groq0001": "Groq" }} />);
    expect(screen.getByText(/No task has used one of your own AIs/)).toBeTruthy();
  });
});
