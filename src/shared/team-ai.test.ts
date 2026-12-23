// @vitest-environment node

import { describe, expect, it } from "vitest";
import { type AgentModelId, providerForModel } from "./ipc";
import {
  bestFit,
  isLightRole,
  spreadAis,
  type TeamAiFacts,
  type TeamAiRow,
  togetherCount,
} from "./team-ai";

const CLAUDE = { provider: "claude", model: "claude-opus-5", costMb: 450 } as const;
const CODEX = { provider: "codex", model: "gpt-5.6-sol", costMb: 150 } as const;
const FREE = { provider: "opencode", model: "opencode-free", costMb: 150 } as const;
const facts = (over: Partial<TeamAiFacts> = {}): TeamAiFacts => ({
  ais: [CLAUDE, CODEX, FREE],
  roomMb: 3_000,
  limit: 12,
  ...over,
});
const row = (botId: string, about: string, over: Partial<TeamAiRow> = {}): TeamAiRow => ({
  botId,
  about,
  lead: false,
  model: "opencode-free",
  ...over,
});
/** A made-up team of ten. */
const team = [
  row("lead", "Team lead", { lead: true }),
  row("dev", "Software engineer"),
  row("research", "Market researcher"),
  row("writer", "Content writer"),
  row("inbox", "Inbox organizer"),
  row("notes", "Meeting notes"),
  row("remind", "Payment reminders"),
  row("entry", "Data entry clerk"),
  row("sales", "Sales planner"),
  row("legal", "Contract reviewer"),
];
const counts = (choice: Record<string, AgentModelId>, provider: string) =>
  Object.values(choice).filter((model) => providerForModel(model) === provider).length;

describe("AIs for a team", () => {
  it("best fit: a strong AI for the lead and thinking roles, the free one for light roles", () => {
    const choice = bestFit(team, facts());
    expect(choice.lead).toBe(CLAUDE.model);
    expect(choice.dev).toBe(CLAUDE.model);
    for (const id of ["inbox", "notes", "remind", "entry"]) expect(choice[id]).toBe(FREE.model);
    expect(isLightRole("Data analyst")).toBe(false);
  });

  it("best fit: a record on this kind of work decides over the rule", () => {
    const record = { claude: { good: 2, total: 10 }, codex: { good: 9, total: 10 } };
    expect(bestFit([row("dev", "Software engineer", { record })], facts()).dev).toBe(CODEX.model);
    const few = { codex: { good: 3, total: 3 } };
    expect(bestFit([row("dev", "Software engineer", { record: few })], facts()).dev).toBe(
      CLAUDE.model,
    );
  });

  it("only AIs that are ready; the person's own AI is never left by itself", () => {
    expect(bestFit(team, facts({ ais: [FREE] })).lead).toBe(FREE.model);
    expect(bestFit(team, facts({ ais: [] })).dev).toBe("opencode-free");
    const own = [row("own", "Software engineer", { model: "opencode:sahkarmi-abc/llama" })];
    expect(bestFit(own, facts()).own).toBe("opencode:sahkarmi-abc/llama");
    expect(spreadAis(own, facts()).own).toBe("opencode:sahkarmi-abc/llama");
  });

  it.each([800, 1_500, 2_400, 3_000, 8_000])("spread: with %i MB all that can, work", (roomMb) => {
    const choice = spreadAis(team, facts({ roomMb }));
    const heavy = counts(choice, "claude");
    expect(heavy * CLAUDE.costMb).toBeLessThanOrEqual(roomMb);
    // Never fewer at once than with everybody on shared AIs, and not all on the free one.
    const most = Math.min(10, Math.floor(roomMb / 150));
    expect(togetherCount(Object.values(choice), facts({ roomMb }), providerForModel)).toBe(most);
    expect(counts(choice, "opencode")).toBeLessThanOrEqual(5);
    if (heavy > 0) expect(choice.lead).toBe(CLAUDE.model);
  });

  it("the owner's own number is the ceiling, and one can always work", () => {
    const models = team.map(() => CLAUDE.model);
    expect(togetherCount(models, facts({ roomMb: 0 }), providerForModel)).toBe(1);
    expect(togetherCount(models, facts({ roomMb: 90_000, limit: 4 }), providerForModel)).toBe(4);
  });
});
