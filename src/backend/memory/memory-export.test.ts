import { expect, it } from "vitest";
import { memoriesCsv } from "./memory-export";

it("exports every state, and no text becomes a formula", () => {
  const text = memoriesCsv([
    {
      ...{ id: "m", category: "price-rule", key: 'Tea "A"', content: "=1+1", tags: [] },
      ...{ createdAt: "", updatedAt: "2026-01-02" },
      more: {
        confirmedAt: "2026-01-02",
        waiting: { content: "13", at: "" },
        versions: [{ content: "11", at: "" }],
      },
    },
  ]);
  const lines = text.trim().split("\r\n");
  expect(lines).toHaveLength(4);
  expect(lines[1]).toContain('"Tea ""A""","price-rule","\'=1+1"');
  expect(lines.slice(1).map((line) => line.split(",").at(-1))).toEqual([
    '"in use"',
    '"waiting"',
    '"earlier"',
  ]);
});
