import { describe, expect, it } from "vitest";
import { displayName, roleLine } from "./display-name";

const bot = (id: string, name: string, role = "") => ({ id, name, role });

describe("displayName (owner's case: two coworkers both shown as 'New coworker')", () => {
  it("leaves a unique name alone", () => {
    const team = [bot("a", "Maya"), bot("b", "Emma")];
    expect(displayName(team[0], team)).toBe("Maya");
  });

  it("numbers same-named coworkers in a stable order and never renames them", () => {
    const team = [bot("z9", "New coworker", "New coworker"), bot("a1", "New coworker", "")];
    expect(displayName(team[0], team)).toBe("New coworker 2");
    expect(displayName(team[1], team)).toBe("New coworker 1");
    expect(team[0].name).toBe("New coworker");
    // The same answer whatever order the list is in.
    expect(displayName(team[0], [...team].reverse())).toBe("New coworker 2");
  });

  it("uses the real role when it tells them apart", () => {
    const team = [bot("a", "Asha", "Accounts"), bot("b", "Asha", "Sales")];
    expect(displayName(team[1], team)).toBe("Asha · Sales");
  });

  it("drops a role line that only repeats the name", () => {
    expect(roleLine(bot("a", "New coworker", "New coworker"))).toBe("");
    expect(roleLine(bot("a", "Maya", "Orchestrator"))).toBe("Orchestrator");
  });
});
