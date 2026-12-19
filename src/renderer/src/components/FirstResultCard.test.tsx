import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import FirstResultCard from "./FirstResultCard";

it("offers one next step after the first result and lets the owner dismiss it", async () => {
  const onChooseFile = vi.fn();
  const onClose = vi.fn();
  render(() => <FirstResultCard onChooseFile={onChooseFile} onClose={onClose} />);
  expect(document.querySelector(".first-result-card")).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Choose a file" }));
  expect(onChooseFile).toHaveBeenCalledOnce();
  await fireEvent.click(screen.getByRole("button", { name: /Not now/i }));
  expect(onClose).toHaveBeenCalledOnce();
});
