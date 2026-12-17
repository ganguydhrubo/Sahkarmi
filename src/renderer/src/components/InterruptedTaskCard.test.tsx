import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { QueueSnapshot } from "../../../shared/ipc";
import { InterruptedTaskCard } from "./InterruptedTaskCard";

const delivery = (id: string, text: string) =>
  ({ id, text, offerRerun: true }) as unknown as QueueSnapshot["deliveries"][number];

describe("Interrupted tasks", () => {
  it("shows one card for several, with how many more and one Dismiss all", async () => {
    const dismissInterrupted = vi.fn(async () => undefined);
    window.sahkarmi = {
      ...window.sahkarmi,
      agent: { ...window.sahkarmi?.agent, dismissInterrupted, rerunInterrupted: vi.fn() },
    } as unknown as typeof window.sahkarmi;
    const queue = {
      botId: "maya",
      paused: false,
      deliveries: [delivery("a", "Yes"), delivery("b", "Yes."), delivery("c", "Open notepad")],
    } as unknown as QueueSnapshot;
    render(() => <InterruptedTaskCard botId="maya" botName="Maya" queue={queue} />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByText("Open notepad")).toBeInTheDocument();
    expect(screen.getByText("and 2 more interrupted task(s)")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Dismiss all" }));
    await waitFor(() => expect(dismissInterrupted).toHaveBeenCalledTimes(3));
  });
});
