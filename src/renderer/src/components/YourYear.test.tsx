import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vitest";
import { YourYear } from "./YourYear";
import { YEAR_WORD_KEYS, YEAR_WORDS } from "./your-year-words";

afterEach(() => vi.restoreAllMocks());
const show = (today: string, tasks = 42) => {
  const yourYear = vi.fn(async () => ({
    ...{ year: 2026, tasks, hours: 12.5, since: "2026-07-01" },
    best: { name: "Maya", tasks: 30 },
  }));
  const saveYourYear = vi.fn(async () => true);
  window.sahkarmi = { orchestrator: { yourYear, saveYourYear } } as never;
  render(() => <YourYear workspaceId="shop" today={today} />);
  return { yourYear, saveYourYear };
};

it("has every word in 17 languages", () => {
  expect(Object.keys(YEAR_WORDS)).toHaveLength(17);
  for (const words of Object.values(YEAR_WORDS)) {
    expect(words.split("|")).toHaveLength(YEAR_WORD_KEYS.length);
  }
});

it("shows the year at its end, says since when, and saves a picture only on a press", async () => {
  const pen = { fillRect: vi.fn(), fillText: vi.fn(), measureText: () => ({ width: 10 }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA");
  const { saveYourYear } = show("2026-12-23");
  expect(await screen.findByText("Maya")).toBeTruthy();
  expect(screen.getByText(/Counted since Jul 1, 2026/)).toBeTruthy();
  expect(saveYourYear).not.toHaveBeenCalled();
  await fireEvent.click(screen.getByRole("button", { name: "Save the picture" }));
  expect(await screen.findByText("Saved.")).toBeTruthy();
  expect(saveYourYear).toHaveBeenCalledWith({
    picture: "data:image/png;base64,AA",
    name: "Your year 2026",
  });
  expect(pen.fillText.mock.calls.map((call) => call[0])).toContain("Maya");
});

it("is not there in the middle of the year, nor with almost no work", async () => {
  expect(show("2026-06-10").yourYear).not.toHaveBeenCalled();
  const { yourYear } = show("2026-12-23", 9);
  await vi.waitFor(() => expect(yourYear).toHaveBeenCalled());
  expect(screen.queryByRole("button", { name: "Save the picture" })).toBeNull();
});
