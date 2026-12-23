import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { MemoryLine } from "./MemoryLine";

const crowd = {
  usedPercent: 90,
  programs: [
    { name: "Chrome", mb: 3_277 },
    { name: "Zoom", mb: 922 },
  ],
  couldStart: 3,
};

describe("the PC is full (A16 point 13)", () => {
  it("names the programs with their size and offers to start this task anyway", () => {
    const start = vi.fn();
    render(() => <MemoryLine crowd={crowd} onStartAnyway={start} />);
    expect(screen.getByRole("status").textContent).toContain(
      "This PC's memory is 90% full. In use: Chrome 3.2 GB · Zoom 0.9 GB. Close one and more coworkers can start: 3.",
    );
    const button = screen.getByRole("button", { name: "Start anyway" });
    expect(button.title).toBe("This PC may get slow.");
    fireEvent.click(button);
    expect(start).toHaveBeenCalledOnce();
  });

  it("frees memory with one press and says how much rests (A9 point 1)", async () => {
    window.sahkarmi = { orchestrator: { freeMemory: vi.fn(async () => 2) } } as never;
    render(() => <MemoryLine crowd={crowd} />);
    fireEvent.click(screen.getByRole("button", { name: "Free memory now" }));
    expect(await screen.findByText(/^Put to rest: 2/)).toBeInTheDocument();
  });

  it("is not there when nothing waits", () => {
    render(() => <MemoryLine crowd={null} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});
