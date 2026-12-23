// @vitest-environment node

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AgentProviderId } from "../shared/ipc";
import { COST_MIN_SAMPLES, TurnCosts } from "./turn-costs";

const MB = 1024 * 1024;
const row = (pid: number, ppid: number, name: string, mb: number) => ({
  pid,
  ppid,
  name,
  bytes: mb * MB,
});
const working = (entries: [AgentProviderId, number][]) => new Map(entries);

describe("what one working coworker costs (A16)", () => {
  it("uses the first guesses until a value is measured", () => {
    const costs = new TurnCosts();
    expect([costs.costOf("claude"), costs.costOf("codex"), costs.costOf(undefined)]).toEqual([
      450, 150, 150,
    ]);
  });

  it("Claude: its program with everything it started, averaged over the open ones", () => {
    const costs = new TurnCosts();
    const rows = [
      row(1, 0, "Sahkarmi.exe", 500),
      row(10, 1, "claude.exe", 300),
      row(11, 10, "node.exe", 60),
      row(20, 1, "claude.exe", 240),
      // Someone else's Claude and a version check are not ours to count.
      row(30, 999, "claude.exe", 900),
      row(40, 1, "claude.exe", 12),
    ];
    for (let i = 0; i < COST_MIN_SAMPLES; i += 1) {
      costs.note({ rows, rootPid: 1, working: working([["claude", 2]]), programs: new Map() });
    }
    expect(costs.costOf("claude")).toBe(300);
  });

  it("a shared program: its growth over its size at rest, for each coworker in it", () => {
    const costs = new TurnCosts();
    const note = (mb: number, count: number, pid = 7) =>
      costs.note({
        rows: [row(1, 0, "Sahkarmi.exe", 500), row(pid, 1, "codex.exe", mb)],
        rootPid: 1,
        working: working([["codex", count]]),
        programs: new Map([["codex", pid]]),
      });
    // Never seen at rest: nothing is learned from it.
    note(700, 2);
    note(100, 0);
    for (let i = 0; i < COST_MIN_SAMPLES; i += 1) note(340, 3);
    // A restarted program is not compared with the old one's rest size.
    note(5_000, 1, 8);
    expect(costs.costOf("codex")).toBe(80);
  });

  it("one odd reading never opens or closes the gates, and values are kept between starts", async () => {
    const folder = await mkdtemp(join(tmpdir(), "turn-costs-"));
    try {
      const path = join(folder, "turn-costs.json");
      const costs = new TurnCosts(path);
      await costs.initialize();
      const rows = [row(1, 0, "Sahkarmi.exe", 500), row(2, 1, "claude", 9_000)];
      for (let i = 0; i < COST_MIN_SAMPLES; i += 1) {
        costs.note({ rows, rootPid: 1, working: working([["claude", 1]]), programs: new Map() });
      }
      expect(costs.costOf("claude")).toBe(2_000);
      await costs.save();
      const again = new TurnCosts(path);
      await again.initialize();
      expect(again.costOf("claude")).toBe(2_000);
      expect(again.measured().claude?.samples).toBe(COST_MIN_SAMPLES);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
