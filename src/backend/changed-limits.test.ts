import { describe, expect, it } from "vitest";
import { ChangedLimits, claimsOldLimit, OWNERS_PLACES_RULE } from "./changed-limits";

const OLD = "The built-in browser has an upload limit of 200 MB per file.";

describe("limits that are gone", () => {
  it("knows an old claim about uploads or files for a colleague, and nothing else", () => {
    for (const claim of [
      OLD,
      "Error: File is larger than 200 MB: C:/video.mp4",
      "ask for a browser takeover when a video is over 200 MB (this one has 310 MB)",
      "stock.zip exceeds the 100 MB limit.",
      "I can’t create files outside my permitted folders, so I didn’t write it anywhere.",
      "I cannot write outside my own working directory.",
    ]) {
      expect(claimsOldLimit(claim), claim).toBe(true);
    }
    for (const other of [
      "Buy 200 MB of data",
      "Upload the report today",
      "The site takes at most 100 posts",
      "I can't come outside today, my folder is full",
    ]) {
      expect(claimsOldLimit(other), other).toBe(false);
    }
  });

  it("tells an older chat once, a new chat never, and any chat whose message carries the claim", () => {
    const limits = new ChangedLimits();
    const older = limits.with("t1", "Send the report", true);
    expect(older).toMatch(/^Send the report\n\n\[Sahkarmi: /);
    expect(older).toContain("no size limit");
    // ChatGPT keeps the instructions its chat began with: the newer rule comes this way (R1).
    expect(older).toContain(OWNERS_PLACES_RULE);
    expect(limits.with("t1", "And the next", true)).toBe("And the next");
    expect(limits.with("t2", "Hello", false)).toBe("Hello");
    expect(limits.with("t2", `Go on\n${OLD}`, false)).toContain("no size limit");
    // The chat was shortened: what it was told may be gone.
    limits.forget("t1");
    expect(limits.with("t1", "Next", true)).toContain("no size limit");
  });
});
