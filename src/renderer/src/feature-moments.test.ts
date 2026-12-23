import { expect, it } from "vitest";
import { OFFER_KINDS } from "../../shared/usage-counts";
import { FEATURE_MOMENTS } from "./feature-moments";

const PAGES = import.meta.glob(["./**/*.tsx", "!./**/*.test.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const FEATURES = [
  ...["Open Dive", "Board", "Schedules", "Automatic rules", "Ready jobs", "Dashboards", "Mailbox"],
  ...["Sharing", "Helpers", "Goals", "Money leaks", "Value page", "Team AI sheet", "Undo"],
  ...["Compress chat", "Check-ins", "Performance", "Proof of work", "Checked results", "Memory"],
  ...["App suggestions", "Team in 60 seconds", "Sales chances and warnings", "Interrupted work"],
];

it("every feature has the moment it is offered at (A19 point 7)", () => {
  const named = FEATURE_MOMENTS.map((row) => row.feature);
  expect(FEATURES.filter((feature) => !named.includes(feature))).toEqual([]);
  expect(new Set(named).size).toBe(named.length);
  for (const row of FEATURE_MOMENTS) expect(Boolean(row.offer) !== Boolean(row.in)).toBe(true);
  // Each quiet offer belongs to one feature.
  const offers = FEATURE_MOMENTS.flatMap((row) => row.offer ?? []).sort();
  expect(offers).toEqual([...OFFER_KINDS].sort());
});

it("each line of its own is really on a page", () => {
  for (const row of FEATURE_MOMENTS) {
    if (!row.in) continue;
    expect(Object.keys(PAGES)).toContain(`./${row.in}`);
    const name = row.in.replace(/^.*\/|\.tsx$/g, "");
    const shown = Object.entries(PAGES).some(
      ([path, text]) => path !== `./${row.in}` && new RegExp(`\\b${name}\\b`).test(text),
    );
    expect(shown, `${name} is used by a page`).toBe(true);
  }
});
