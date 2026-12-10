import { describe, expect, it } from "vitest";
import {
  clearMilestone,
  noteJobDone,
  noteRoutineBySelf,
  pendingMilestone,
  workingSince,
} from "./milestones";

describe("milestones", () => {
  it("each fires once: first job, 100th job, first routine by itself", () => {
    localStorage.clear();
    expect(workingSince()).toMatch(/^\d{4}-/);
    noteJobDone();
    expect(pendingMilestone()).toBe("first-job");
    clearMilestone();
    for (let job = 2; job < 100; job += 1) noteJobDone();
    expect(pendingMilestone()).toBeNull();
    noteJobDone();
    expect(pendingMilestone()).toBe("hundred-jobs");
    clearMilestone();
    noteRoutineBySelf();
    expect(pendingMilestone()).toBe("first-routine");
    clearMilestone();
    noteRoutineBySelf();
    noteJobDone();
    expect(pendingMilestone()).toBeNull();
  });
});
