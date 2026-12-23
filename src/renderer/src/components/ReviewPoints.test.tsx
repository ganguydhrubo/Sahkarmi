import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { REVIEW_KEYS, REVIEW_WORDS } from "../review-words";
import { ReviewPoints } from "./ReviewPoints";

describe("the result of a check on a card (F9)", () => {
  it("shows checks, both readings, what the app worked out, and what is unsure", () => {
    render(() => (
      <ReviewPoints
        coworker="Asha"
        review={{
          ...{ verdict: "fix", reason: "Off", reviewerBotId: "m", at: "" },
          checks: [
            { what: "names", ok: true },
            { what: "total", ok: false },
          ],
          points: [
            {
              ...{ point: "Total of March", written: "210", found: "200" },
              ...{ source: "sales.xlsx, B14", sum: "120 + 80", settled: "found" },
            },
          ],
          corrected: ["Dealer name"],
          unsure: ["Freight"],
        }}
      />
    ));
    expect(screen.getByText("2 checks made, 1 passed")).toBeTruthy();
    for (const text of ["Total of March", "210", "200", "120 + 80", "Dealer name", "Freight"]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByText(/keeps this/)).toBeNull();
  });

  it("has its words in 17 languages", () => {
    const marks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.keys(REVIEW_WORDS)).toHaveLength(17);
    for (const words of Object.values(REVIEW_WORDS)) {
      expect(words.split("|")).toHaveLength(REVIEW_KEYS.length);
      expect(marks(words)).toBe(marks(REVIEW_WORDS.en));
    }
  });
});
