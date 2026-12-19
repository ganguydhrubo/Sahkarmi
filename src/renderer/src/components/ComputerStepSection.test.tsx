import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { StepStatus } from "../../../shared/computer-step";
import { ComputerStepRow, limitLine } from "./ComputerStepSection";

const reading = { totalGb: 3.8, cores: 4, freeGb: 1.1 };

describe("Settings › Features: Performance level (the light way)", () => {
  it("says the level, why and what it means, and under Automatic how to get more", () => {
    const onChoose = vi.fn();
    render(() => (
      <ComputerStepRow
        status={{ step: "light", reason: "memory", choice: "auto", reading, capNow: 1 }}
        onChoose={onChoose}
      />
    ));
    expect(screen.getByTestId("computer-step-line").textContent).toBe(
      "Light: this computer has 4 GB of memory. One coworker's AI works at a time and the others wait their turn. No warm-up, less motion. Close other apps and more coworkers can work at once.",
    );
    const select = screen.getByLabelText(/Performance level/) as HTMLSelectElement;
    expect([...select.options].map((option) => option.text)).toEqual([
      "Automatic (recommended)",
      "Light",
      "Standard",
      "Strong",
    ]);
    fireEvent.change(select, { target: { value: "standard" } });
    expect(onChoose).toHaveBeenCalledWith("standard");
  });

  it("a chosen level says so and does not promise more", () => {
    render(() => (
      <ComputerStepRow
        status={{ step: "standard", reason: "chosen", choice: "standard", reading }}
        onChoose={() => undefined}
      />
    ));
    expect(screen.getByTestId("computer-step-line").textContent).toBe(
      "Standard: you chose it. Two coworkers' AI work at a time and the others wait their turn.",
    );
  });

  it("says when the level holds the owner's number lower right now", () => {
    const status: StepStatus = {
      step: "light",
      reason: "memory",
      choice: "auto",
      reading,
      capNow: 1,
    };
    expect(limitLine(status, 3)).toBe("This computer's level limits it to 1 now.");
    expect(limitLine({ ...status, capNow: 3 }, 3)).toBeNull();
    expect(limitLine(null, 3)).toBeNull();
  });
});
