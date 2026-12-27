import { describe, expect, it } from "vitest";
import { INTEL_CLAUSES, INTEL_TAG_WORDS, INTEL_TAGS, intelTag, intelText } from "./intel-sentences";

const places = (text: string) => [...text.matchAll(/\{\d\}/g)].map(String).sort().join();
/** Every line as src/backend/intelligence writes it. */
const LINES = [
  "No coworker in this workspace can take the work now.",
  "No coworker has a record on data work here yet, so there is no evidence-based pick: Asha is listed first only by order. Finished work will show who is good at it.",
  "Asha has no record on data work yet but ranks first because the others' records are weaker.",
  "Asha has the best record on data work here: 12 data tasks: 9 verified, 1 failed; usually takes 4 min; 2 waiting in its queue.",
  "Ravi cannot take work (its queue is paused), so Asha takes it (no record on data work yet).",
  "Ravi cannot take the task (cannot take work now); Asha takes it (1 code task: 1 verified, 0 failed).",
  "The usual coworker for this work does not exist here, so Asha takes it (no record on ops work yet).",
  "Asha is clearly better at code work here: likely 90% success against 40% for Ravi, a gap of 50 points that is unlikely to be luck on this evidence (95% test). Asha: 20 code tasks: 18 verified, 1 failed. Ravi: 20 code tasks: 5 verified, 12 failed.",
  "Ravi keeps it: 3 code tasks: 1 verified, 1 failed. Asha ranks higher (70%) but the evidence is not strong enough to switch (2 tasks, need 5 and a clear margin).",
  "Advice only: Trying Asha: Ravi succeeds only about 30% on code work here (9 tasks), so other coworkers get a share of this work until one proves better. Asha: no record on code work yet.",
  '"Bills" failed twice with the same error (timeout); another attempt would repeat it, so the retries stopped.',
  "✗ tests: 2 failed, 5 passed (vitest)",
  "✓ tests: 5 passed (vitest)",
  "! 2 of 7 tool calls failed during the work",
  "! the reply admits a problem (could not)",
  "! the reply shows an error (TypeError)",
  "! the reply reports 2 failing test(s) (its claim)",
  "· the reply says 5 tests passed (its claim, not checked)",
  '· the reply mentions 40% of the "done means" points (its claim)',
  "✗ the turn ended with an error",
  "✗ no reply",
  "· nothing outside the coworker's own word could be checked",
  '"Bills" waits for a task that is not in the plan (t9).',
  '2 task(s) wait for each other in a loop and can never start: "Bills", "Stock".',
  "2 tasks that may run at the same time all write out.csv; one would overwrite the other.",
  "3 tasks could run together but all go to the same coworker (b1), so they will wait for each other.",
  '"Bills" cannot start: "Stock" failed.',
  '"Bills" has a 70% predicted chance of failing (history).',
  '"Bills" has used 2 of 3 attempts.',
  '"Bills" is the longest step on the critical path (12 min, estimate).',
];
const LEFT =
  /\b(?:coworker|evidence|record|verified|failed|task|tasks|reply|waiting|queue|because|cannot|attempts?|chance|likely|usually)\b/i;

describe("why a coworker was chosen, in every language (45)", () => {
  it("has every clause with its places, and every word", () => {
    const model = INTEL_CLAUSES.de.split("|");
    for (const [code, row] of Object.entries(INTEL_CLAUSES)) {
      const clauses = row.split("|");
      expect(clauses.length, code).toBe(model.length);
      clauses.forEach((clause, at) => {
        expect(clause.trim(), `${code} ${at}`).not.toBe("");
        expect(places(clause), `${code} ${at}`).toBe(places(model[at] as string));
      });
    }
    for (const [code, row] of Object.entries(INTEL_TAG_WORDS))
      expect(row.split("|").length, code).toBe(INTEL_TAGS.length);
  });

  it("leaves no English behind, and English as it is", () => {
    for (const code of ["bn", "ar", "ja", "ru", "fr"] as const)
      for (const line of LINES) {
        const said = intelText(line, code);
        expect(said, line).not.toBe(line);
        expect(said, line).not.toMatch(LEFT);
        expect(said, line).not.toMatch(/\{\d\}|undefined/);
      }
    for (const line of LINES) expect(intelText(line, "en")).toBe(line);
    expect(intelText("Ravi keeps it: no record on data work yet.", "de")).toBe(
      "Ravi behält die Arbeit: noch keine Erfahrung (Daten).",
    );
    expect(intelTag("team-run", "es")).toBe("trabajo en equipo");
    expect(intelTag("telegram", "es")).toBe("telegram");
  });
});
