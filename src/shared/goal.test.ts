import { describe, expect, it } from "vitest";
import { closingIn, goalProgress, planChangeIn } from "./goal";
import type { OrchestratorRun, OrchestratorTask } from "./ipc";

const task = (id: string, extra: Partial<OrchestratorTask>) =>
  ({ id, title: id, dependencies: [], status: "pending", ...extra }) as OrchestratorTask;

describe("a goal", () => {
  it("counts only checked work as progress, and says what is stuck behind a failed task", () => {
    const run = {
      tasks: [
        task("a", { status: "completed", verification: "verified" }),
        task("b", { status: "completed", verification: "unverified" }),
        task("c", { status: "failed" }),
        task("d", { dependencies: ["c"] }),
        task("e", { status: "running" }),
        task("f", { dependencies: ["e"] }),
      ],
    } as OrchestratorRun;
    expect(goalProgress(run)).toEqual({
      checked: 1,
      unchecked: 1,
      stuck: 2,
      working: 1,
      left: 1,
      total: 6,
    });
  });

  it("says nobody is working once the goal is over (62)", () => {
    const run = { status: "failed", tasks: [task("a", { status: "running" })] } as OrchestratorRun;
    expect(goalProgress(run)).toMatchObject({ working: 0, left: 1 });
  });

  it("reads the lines a coworker was asked for, however they are dressed", () => {
    const reply = "Done.\n\n**MEANS:** Less is owed.\n- NEXT: Call the first one.";
    expect(closingIn(reply)).toEqual({ means: "Less is owed.", next: "Call the first one." });
    expect(planChangeIn("PLAN CHANGE: two lists are missing")).toBe("two lists are missing");
    expect(planChangeIn("The plan change was fine")).toBe("");
    expect(closingIn("Done.")).toBeNull();
  });
});
