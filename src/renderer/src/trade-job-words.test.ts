import { describe, expect, it } from "vitest";
import { LANGUAGE_OPTIONS } from "./i18n";
import { setLanguage } from "./preferences";
import { TRADE_JOB_WORDS } from "./trade-job-words";
import { TRADES } from "./trade-names";
import { powerJobs, starterJobs } from "./trades";

describe("Home's ready jobs in every language", () => {
  it("shows no English job in another language, in the same order", () => {
    const english = new Map(
      [...TRADES.flatMap((trade) => starterJobs(trade, "en")), ...powerJobs("en")].map((job) => [
        job.id,
        job,
      ]),
    );
    for (const { code } of LANGUAGE_OPTIONS) {
      if (code === "en") continue;
      setLanguage(code);
      const jobs = [...TRADES.flatMap((trade) => starterJobs(trade, code)), ...powerJobs(code)];
      expect(
        jobs.map((job) => job.id),
        code,
      ).toEqual([...english.keys()]);
      for (const job of jobs) {
        expect(job.title, `${code} ${job.id}`).not.toBe(english.get(job.id)?.title);
        expect(job.title.length, `${code} ${job.id}`).toBeGreaterThan(1);
        expect(job.prompt, `${code} ${job.id}`).not.toContain("~");
        expect(job.prompt, `${code} ${job.id}`).not.toContain("Ask me for any detail");
      }
    }
  });

  it("holds exactly the jobs trades.ts has", () => {
    const count = TRADES.flatMap((trade) => starterJobs(trade, "en")).length;
    const power = powerJobs("en").length;
    for (const [code, row] of Object.entries(TRADE_JOB_WORDS)) {
      if (!row) continue;
      const parts = row.split("|");
      expect(parts, code).toHaveLength(1 + count + power);
      for (const part of parts.slice(-power)) expect(part.split("~"), code).toHaveLength(2);
    }
  });

  it("keeps the words with their job when the order follows use", () => {
    setLanguage("de");
    const usual = starterJobs("shop", "de");
    const last = usual.at(-1);
    if (!last) throw new Error("no jobs");
    expect(starterJobs("shop", "de", { [last.id]: 3 })[0]).toEqual(last);
  });
});
