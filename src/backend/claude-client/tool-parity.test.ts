// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAHKARMI_DYNAMIC_TOOLS } from "../agent-service/team-tools";

/*
 * Claude coworkers get the team tools from a hand-written copy (sahkarmi-servers.ts). Every team
 * tool the other AIs get must be there too, or a Claude coworker silently cannot do it (A10 #1:
 * create_or_update_routine was missing).
 */
describe("Claude's team tools", () => {
  it("include every team tool the other AIs get", () => {
    const source = readFileSync(join(import.meta.dirname, "sahkarmi-servers.ts"), "utf8");
    const claude = new Set(
      [...source.matchAll(/forward\("([a-z_]+)"\)/g)].map((match) => match[1]),
    );
    const team = SAHKARMI_DYNAMIC_TOOLS.tools.map((tool) => tool.name);
    expect(team.filter((name) => !claude.has(name))).toEqual([]);
  });
});
