import { describe, expect, it } from "vitest";
import { AGENT_CATALOG } from "./agent-catalog";
import { JOB_FIELDS, READY_JOBS, readyJobGuide } from "./ready-jobs";

describe("ready jobs", () => {
  it("has three for each of the eight kinds of work, each with its own id", () => {
    expect(READY_JOBS).toHaveLength(24);
    expect(new Set(READY_JOBS.map((job) => job.id)).size).toBe(24);
    for (const field of JOB_FIELDS) {
      expect(READY_JOBS.filter((job) => job.field === field)).toHaveLength(3);
    }
  });

  it.each(READY_JOBS)("$id: a real coworker, a small sample and one file at the end", (job) => {
    expect(AGENT_CATALOG.some((agent) => agent.id === job.coworker)).toBe(true);
    expect(job.sample.text.trim().split("\n").length).toBeGreaterThanOrEqual(3);
    expect(job.sample.text.length).toBeLessThan(1_500);
    if (job.sample.name.endsWith(".csv")) {
      const widths = job.sample.text
        .trim()
        .split("\n")
        .map((row) => row.split(",").length);
      expect(new Set(widths).size).toBe(1);
    }
    expect(job.makes).toMatch(/^[a-z-]+\.(csv|md|html)$/);
    expect(job.makes).not.toBe(job.sample.name);
    const guide = readyJobGuide(job, "bn");
    expect(guide).toContain(`Save the result as ${job.makes}`);
    expect(guide).toContain("in Bangla");
  });
});
