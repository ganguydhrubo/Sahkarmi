import { describe, expect, it } from "vitest";
import { JOB_FIELDS, READY_JOBS } from "../../shared/ready-jobs";
import { READY_JOB_LANGUAGES, readyJobWords } from "./ready-job-words";

describe("words of the ready jobs", () => {
  it("has its words in all 17 languages", () => {
    expect(READY_JOB_LANGUAGES).toHaveLength(17);
    for (const code of READY_JOB_LANGUAGES) {
      const words = readyJobWords(code);
      const titles = READY_JOBS.map((job) => words.job(job.id));
      expect(new Set(titles).size, code).toBe(24);
      expect(
        titles.some((title, index) => title === READY_JOBS[index].id),
        code,
      ).toBe(false);
      expect(new Set(JOB_FIELDS.map((field) => words.field(field))).size, code).toBe(8);
    }
  });
});
