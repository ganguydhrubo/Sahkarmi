import { expect, it } from "vitest";

const styles = import.meta.glob("./**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

it("no text is pinned to one side: Arabic and Hebrew read from the right (R2 item 5)", () => {
  expect(Object.keys(styles).length).toBeGreaterThan(10);
  const pinned = Object.entries(styles)
    .filter(([, css]) => /text-align:\s*(left|right)\b/.test(css))
    .map(([file]) => file);
  expect(pinned).toEqual([]);
});
