import { describe, expect, it } from "vitest";
import type { BotMessage } from "./data";
import { t } from "./i18n";
import { receiptText, withNotes } from "./receipt";

describe("receiptText", () => {
  it("names only the parts that are not zero", () => {
    expect(receiptText({ steps: 6, files: 2, approvals: 1, ms: 125_000 })).toBe(
      "Done in 2 min · 6 steps · 2 files · 1 approval",
    );
    expect(receiptText({ steps: 1, files: 0, approvals: 0, ms: 4_200 })).toBe(
      "Done in 4 s · 1 step",
    );
  });
});

describe("a message that failed before the app was opened (55)", () => {
  const mine = (id: string, extra: Partial<BotMessage> = {}): BotMessage => ({
    ...{ id, author: "you", body: "Make the list", time: "9:00", turnId: id },
    ...extra,
  });
  const failed = mine("m1", { status: "Failed", failedFor: "usage-limit" });

  it("says why again, with its one button", () => {
    const note = withNotes([failed], []).at(-1);
    expect(note).toMatchObject({ author: "bot", fix: "usage-limit", body: t("failWhyUsageLimit") });
    expect(note?.resume).toBeUndefined();
  });

  it("goes on instead of starting again when its work had begun", () => {
    const tool: BotMessage = { ...mine("t1"), author: "bot", kind: "tool", turnId: "m1" };
    const note = withNotes([{ ...failed, failedFor: "network" }, tool], []).at(-1);
    expect(note).toMatchObject({ fix: "network", resume: true, body: t("workStopped") });
  });

  it("is quiet once the owner wrote again or a note of this run stands there", () => {
    expect(withNotes([failed, mine("m2")], [])).toHaveLength(2);
    const now: BotMessage = { ...mine("n1"), author: "bot", fix: "network" };
    expect(withNotes([failed], [now])).toHaveLength(2);
    expect(withNotes([mine("m3", { status: "Failed" })], [])).toHaveLength(1);
  });
});
