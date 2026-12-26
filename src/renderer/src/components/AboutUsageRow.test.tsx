import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { AboutCard } from "./AboutCard";

it("shows the usage switch as one quiet row; its details open without flipping it", async () => {
  const set = vi.fn(async (on: boolean) => (on ? "on" : "off"));
  window.sahkarmi = { usageCount: { get: async () => "on", set } } as never;
  render(() => <AboutCard version="0.43.0" />);
  const box = await screen.findByRole<HTMLInputElement>("checkbox", {
    name: "Send anonymous usage data",
  });
  const row = box.closest(".about-usage") as HTMLElement;
  expect(box.checked).toBe(true);
  expect(row.querySelectorAll("p")).toHaveLength(0);
  expect(document.body.textContent).not.toMatch(/share sahkarmi/i);

  fireEvent.click(screen.getByRole("button", { name: "What is counted" }));
  expect(row.textContent).toMatch(/file names or paths/);
  // Sponsored lines are counted too, so the row says so.
  expect(row.textContent).toMatch(/sponsored line/);
  expect(set).not.toHaveBeenCalled();
  expect(box.checked).toBe(true);

  fireEvent.click(box);
  await waitFor(() => expect(set).toHaveBeenCalledWith(false));
});
