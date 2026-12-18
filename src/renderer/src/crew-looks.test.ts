import { describe, expect, it } from "vitest";
import { assignTeamLooks, teamLook } from "./crew-looks";

describe("team looks (owner: Maya, Emma and Omar all showed the same face)", () => {
  it("spreads the five characters across a team, keeping chosen ones", () => {
    const team = [
      { id: "maya", avatarModel: "startup" as const, workspaceId: "w" },
      { id: "emma", avatarModel: null, workspaceId: "w" },
      { id: "omar", workspaceId: "w" },
      { id: "sofia", avatarModel: "outreach" as const, workspaceId: "w" },
      { id: "kenji", workspaceId: "w" },
    ];
    const looks = assignTeamLooks(team);
    const shown = team.map((bot) => looks.get(bot.id));
    expect(looks.get("maya")).toBe("startup");
    expect(looks.get("sofia")).toBe("outreach");
    expect(new Set(shown).size).toBe(5);
    expect(teamLook("emma")).toBe(looks.get("emma"));
    // Stable: the same answer on the next start.
    expect(assignTeamLooks(team).get("omar")).toBe(looks.get("omar"));
  });

  it("shows a different character when two coworkers saved the same one", () => {
    const looks = assignTeamLooks([
      { id: "maya", avatarModel: "startup" as const, workspaceId: "w" },
      { id: "omar", avatarModel: "startup" as const, workspaceId: "w" },
    ]);
    expect(looks.get("maya")).toBe("startup");
    expect(looks.get("omar")).not.toBe("startup");
  });

  it("never gives neighbours in a big team the same face", () => {
    const team = Array.from({ length: 9 }, (_, i) => ({
      id: `b${i}`,
      avatarModel: i === 0 || i === 2 ? ("outreach" as const) : null,
      workspaceId: "w",
    }));
    const looks = team.map((bot) => assignTeamLooks(team).get(bot.id));
    expect(new Set(looks.slice(0, 5)).size).toBe(5);
    for (let i = 1; i < looks.length; i += 1) expect(looks[i]).not.toBe(looks[i - 1]);
  });
});
