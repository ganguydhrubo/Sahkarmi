import { beforeEach, describe, expect, it } from "vitest";
import { assignTeamLooks, teamLook } from "./crew-looks";

beforeEach(() => window.localStorage.clear());

describe("team looks (owner: faces must not change)", () => {
  const team = [
    { id: "maya", avatarModel: "startup" as const, workspaceId: "w" },
    { id: "emma", avatarModel: null, workspaceId: "w" },
    { id: "omar", workspaceId: "w" },
    { id: "sofia", avatarModel: "outreach" as const, workspaceId: "w" },
    { id: "kenji", workspaceId: "w" },
  ];

  it("gives a first team five different faces, keeping saved ones", () => {
    const looks = assignTeamLooks(team);
    expect(new Set(team.map((bot) => looks.get(bot.id))).size).toBe(5);
    expect(looks.get("maya")).toBe("startup");
    expect(looks.get("sofia")).toBe("outreach");
    expect(teamLook("emma")).toBe(looks.get("emma"));
  });

  it("never changes anyone's face when coworkers are added, removed or reordered", () => {
    const first = assignTeamLooks(team);
    const faces = () => Object.fromEntries(team.map((bot) => [bot.id, first.get(bot.id)]));
    const before = faces();
    const reordered = assignTeamLooks([...team].reverse());
    const removed = assignTeamLooks(team.filter((bot) => bot.id !== "emma"));
    const added = assignTeamLooks([{ id: "zed", workspaceId: "w" }, ...team]);
    for (const looks of [reordered, removed, added]) {
      for (const [id, face] of Object.entries(before)) {
        if (looks.has(id)) expect(looks.get(id), id).toBe(face);
      }
    }
  });

  it("gives a newcomer a face its neighbours do not have", () => {
    assignTeamLooks(team);
    const looks = assignTeamLooks([
      ...team.slice(0, 2),
      { id: "new", workspaceId: "w" },
      ...team.slice(2),
    ]);
    expect(looks.get("new")).not.toBe(looks.get("emma"));
    expect(looks.get("new")).not.toBe(looks.get("omar"));
  });

  it("shows a second coworker with the same saved character another one", () => {
    const looks = assignTeamLooks([
      { id: "a", avatarModel: "startup" as const, workspaceId: "w" },
      { id: "b", avatarModel: "startup" as const, workspaceId: "w" },
    ]);
    expect(looks.get("a")).toBe("startup");
    expect(looks.get("b")).not.toBe("startup");
  });
});
