import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { SPONSOR_WORDS, SponsoredPlace } from "./SponsoredPlace";

function bridge(one: unknown) {
  const note = vi.fn(async () => undefined);
  window.sahkarmi = { sponsor: { show: vi.fn(async () => one), note } } as never;
  return note;
}
const ONE = { id: "example-1", text: "One short line", button: null, picture: null };

it("draws nothing at all while no sponsor is there", async () => {
  bridge(null);
  const { container } = render(() => <SponsoredPlace place="home" />);
  await Promise.resolve();
  expect(container.innerHTML).toBe("");
});

it("shows one marked line, only one on the screen, and closes", async () => {
  const note = bridge(ONE);
  render(() => (
    <>
      <SponsoredPlace place="home" />
      <SponsoredPlace place="help" />
    </>
  ));
  expect(await screen.findByText("Sponsored")).toBeInTheDocument();
  expect(screen.getAllByText("One short line")).toHaveLength(1);
  await fireEvent.click(screen.getByRole("button", { name: "See more" }));
  expect(note).toHaveBeenCalledWith("clicked", "home", "example-1");
  await fireEvent.click(screen.getByRole("button", { name: "Close Sponsored" }));
  expect(note).toHaveBeenCalledWith("closed", "home", "example-1");
  expect(screen.queryByText("One short line")).toBeNull();
});

it("has its words in 17 languages", () => {
  expect(Object.keys(SPONSOR_WORDS)).toHaveLength(17);
});
