import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { ComputerStepSection } from "./ComputerStepSection";

describe("Settings › Features: This computer (the light way)", () => {
  it("says the step, why, what it means, and saves the owner's choice", async () => {
    const reading = { totalGb: 3.8, cores: 4, freeGb: 1.1 };
    let verdict = { step: "light", reason: "memory", choice: "auto", reading };
    const setEngineSettings = vi.fn(async (patch: { computerStep: string }) => {
      verdict = { step: patch.computerStep, reason: "chosen", choice: patch.computerStep, reading };
      return {};
    });
    window.sahkarmi = {
      ...window.sahkarmi,
      orchestrator: {
        ...window.sahkarmi?.orchestrator,
        computerStep: vi.fn(async () => verdict),
        setEngineSettings,
      },
    } as unknown as typeof window.sahkarmi;
    render(() => <ComputerStepSection />);
    const line = await screen.findByTestId("computer-step-line");
    expect(line.textContent).toBe(
      "Light step: it has 4 GB of memory. One coworker's AI works at a time and the others wait their turn; no warm-up; less motion.",
    );
    const select = screen.getByLabelText("Step") as HTMLSelectElement;
    expect(select.value).toBe("auto");
    fireEvent.change(select, { target: { value: "standard" } });
    await vi.waitFor(() =>
      expect(setEngineSettings).toHaveBeenCalledWith({ computerStep: "standard" }),
    );
    await vi.waitFor(() =>
      expect(screen.getByTestId("computer-step-line").textContent).toContain(
        "Standard step: you chose it.",
      ),
    );
  });
});
