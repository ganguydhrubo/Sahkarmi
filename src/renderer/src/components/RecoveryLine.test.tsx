import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vitest";
import RecoveryLine, { RECOVERY_WORDS } from "./RecoveryLine";

const before = window.sahkarmi;
afterEach(() => {
  window.sahkarmi = before;
});

const show = (recovery: { carriedOn: string[]; needsYou: string[] }, onOpen = vi.fn()) => {
  window.sahkarmi = {
    ...before,
    proof: { recovery: async () => recovery },
  } as unknown as typeof window.sahkarmi;
  const names: Record<string, string> = { a: "Asha", b: "Ben" };
  const view = render(() => <RecoveryLine nameOf={(id) => names[id]} onOpen={onOpen} />);
  return { view, onOpen };
};

it("speaks all 17 languages", () => {
  expect(Object.keys(RECOVERY_WORDS)).toHaveLength(17);
  for (const pair of Object.values(RECOVERY_WORDS)) {
    expect(pair.every((words) => words.includes("{names}"))).toBe(true);
  }
});

it("draws nothing when nothing was cut off, or its coworker is gone", async () => {
  const { view } = show({ carriedOn: [], needsYou: ["gone"] });
  await Promise.resolve();
  expect(view.container.textContent).toBe("");
});

it("names what went on and opens the one that waits", async () => {
  const { view, onOpen } = show({ carriedOn: ["a"], needsYou: ["b"] });
  expect(await screen.findByText(/Cut-off work went on: Asha\./)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Needs you: Ben." }));
  expect(onOpen).toHaveBeenCalledWith("b");
  await fireEvent.click(screen.getByRole("button", { name: /close|hide/i }));
  expect(view.container.textContent).toBe("");
});
