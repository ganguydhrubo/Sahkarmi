import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { StepStatus } from "../../../shared/computer-step";
import { ComputerStepRow, nowLine } from "./ComputerStepSection";

const reading = { totalGb: 3.8, cores: 4, freeGb: 1.1 };

describe("Settings › Features: Performance level (the light way)", () => {
  it("says the level, why and what it means, and under Automatic how to get more", () => {
    const onChoose = vi.fn();
    render(() => (
      <ComputerStepRow
        status={{ step: "light", reason: "memory", choice: "auto", reading }}
        onChoose={onChoose}
      />
    ));
    expect(screen.getByTestId("computer-step-line").textContent).toBe(
      "Light: this computer has 4 GB of memory. Free memory decides how many work at once, up to your number. Close other apps and more coworkers can work at once.",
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
      "Standard: you chose it. Free memory decides how many work at once, up to your number.",
    );
  });

  it("Light, when chosen, says one at a time", () => {
    render(() => (
      <ComputerStepRow
        status={{ step: "light", reason: "chosen", choice: "light", reading }}
        onChoose={() => undefined}
      />
    ));
    expect(screen.getByTestId("computer-step-line").textContent).toContain(
      "One coworker's AI works at a time",
    );
  });

  it("says how many can work now, on which AIs, and the free memory", () => {
    const status: StepStatus = {
      step: "strong",
      reason: "fits",
      choice: "auto",
      reading,
      now: { total: 9, claude: 3, shared: 6, freeMb: 3_174, allClaude: false },
    };
    expect(nowLine(status, 64)).toBe(
      "9 can work now: 3 on Claude, 6 on shared AIs. 3.1 GB is free.",
    );
    const claudeOnly = { total: 4, claude: 4, shared: 0, freeMb: 3_174, allClaude: true };
    expect(nowLine({ ...status, now: claudeOnly }, 64)).toContain("Your whole team is on Claude");
    expect(nowLine({ ...status, now: claudeOnly }, 4)).not.toContain("Your whole team");
    expect(nowLine(null, 3)).toBeNull();
  });
});
