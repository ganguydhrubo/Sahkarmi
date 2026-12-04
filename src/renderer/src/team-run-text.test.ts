import { describe, expect, it } from "vitest";
import { teamPlanAsk, teamPlanReply } from "./team-run-text";

describe("team plan in the lead's chat", () => {
  it("shows the planning request as its goal", () => {
    const ask = [
      "[Team run planning] Plan this goal as a short list of tasks for your team. Do not start the work yourself.",
      "",
      "Goal: Plan a small Diwali offer for our sweet shop",
      "",
      "Coworkers you can give tasks to:",
      "- bot-1: Arjun (Research)",
    ].join("\n");
    expect(teamPlanAsk(ask)).toBe("Team run: Plan a small Diwali offer for our sweet shop");
    expect(teamPlanAsk("Plan my day")).toBeNull();
  });

  it("shows the JSON plan as a numbered list, fenced or not", () => {
    const plan = JSON.stringify({
      tasks: [
        { title: "Write the offer brief", description: "Decide the discount.", role: "ops" },
        { title: "Make the price list", description: "", dependsOn: [1] },
      ],
    });
    const list = "1. **Write the offer brief**: Decide the discount.\n2. **Make the price list**";
    expect(teamPlanReply(plan)).toBe(list);
    expect(teamPlanReply(`\`\`\`json\n${plan}\n\`\`\``)).toBe(list);
  });

  it("leaves every other reply alone", () => {
    expect(teamPlanReply("Here is your plan: 1. Buy sweets")).toBeNull();
    expect(teamPlanReply('{"tasks":[{"title":""}]}')).toBeNull();
    expect(teamPlanReply('{"tasks":[{"title":"Half a pl')).toBeNull();
    expect(teamPlanReply('{"answer": 42}')).toBeNull();
  });
});
