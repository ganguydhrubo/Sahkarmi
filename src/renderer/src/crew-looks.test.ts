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
    const shown = ["startup", looks.get("emma"), looks.get("omar"), "outreach", looks.get("kenji")];
    expect(new Set(shown).size).toBe(5);
    expect(teamLook("emma")).toBe(looks.get("emma"));
    // Stable: the same answer on the next start.
    expect(assignTeamLooks([...team].reverse()).get("omar")).toBe(looks.get("omar"));
  });
});
