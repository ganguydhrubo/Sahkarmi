import { beforeEach, describe, expect, it } from "vitest";
import {
  afterFix,
  stoppedAt,
  taskFailed,
  triedFix,
  usuallyStopsAt,
  wentThrough,
  whatFixedIt,
} from "./moment-memory";

beforeEach(() => localStorage.clear());

describe("what fixed it last time (C0)", () => {
  const round = (action: "again" | "other-ai", ok: boolean, workspace = "w1") => {
    taskFailed("maya", workspace, "ai-silent");
    triedFix("maya", action);
    afterFix("maya", ok);
  };

  it("names the fix that worked before, in this workspace and for this failure only", () => {
    expect(whatFixedIt("w1", "ai-silent")).toBeNull();
    round("again", false);
    expect(whatFixedIt("w1", "ai-silent")).toBeNull();
    round("other-ai", true);
    expect(whatFixedIt("w1", "ai-silent")).toBe("other-ai");
    expect(whatFixedIt("w1", "network")).toBeNull();
    expect(whatFixedIt("w2", "ai-silent")).toBeNull();
    round("other-ai", false);
    expect(whatFixedIt("w1", "ai-silent")).toBeNull();
  });

  it("counts the change of AI, not the message sent after it, and nothing without a failure", () => {
    taskFailed("maya", "w1", "ai-error");
    triedFix("maya", "other-ai");
    triedFix("maya", "again");
    afterFix("maya", true);
    afterFix("maya", true);
    expect(whatFixedIt("w1", "ai-error")).toBe("other-ai");
    triedFix("dev", "again");
    afterFix("dev", true);
    expect(localStorage.getItem("sahkarmi.what-fixed-it")).not.toContain("again");
  });
});

describe("where a job usually stops (C0c point 3)", () => {
  const job = "Download the sales report from the portal";
  const page = "https://portal.example/login?token=made-up-secret";

  it("says it from the third day, keeps no secret of the address, and forgets when it is over", () => {
    stoppedAt("maya", job, page, "2026-12-01");
    expect(usuallyStopsAt("maya", job, "2026-12-02")).toBeNull();
    stoppedAt("maya", job, page, "2026-12-02");
    expect(usuallyStopsAt("maya", job, "2026-12-02")).toBeNull();
    expect(usuallyStopsAt("maya", job, "2026-12-03")).toEqual({
      site: "portal.example",
      url: "https://portal.example/",
    });
    expect(JSON.stringify(localStorage)).not.toContain("made-up-secret");
    expect(usuallyStopsAt("dev", job, "2026-12-03")).toBeNull();
    wentThrough("maya", job, "2026-12-03");
    expect(usuallyStopsAt("maya", job, "2026-12-04")).toBeNull();
  });

  it("takes only web pages", () => {
    for (const url of ["about:blank", "file:///C:/x.html", "nonsense"]) {
      stoppedAt("maya", job, url, "2026-12-01");
      stoppedAt("maya", job, url, "2026-12-02");
    }
    expect(usuallyStopsAt("maya", job, "2026-12-03")).toBeNull();
  });
});
