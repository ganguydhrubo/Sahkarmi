import { describe, expect, it } from "vitest";
import {
  ApprovalCodes,
  addressOf,
  isFromOwner,
  looksForged,
  mailSafe,
  needsDesktop,
  ownWords,
  readDecision,
  referencedIds,
} from "./email-safety";

describe("email safety: whose mail it is", () => {
  it("accepts only the owner's exact address", () => {
    expect(addressOf("Asha Rao <Asha@Gmail.com>")).toBe("asha@gmail.com");
    expect(isFromOwner("Asha <asha@gmail.com>", "asha@gmail.com")).toBe(true);
    expect(isFromOwner("asha@gmail.com.evil.io", "asha@gmail.com")).toBe(false);
    expect(isFromOwner("Asha <asha@gmail.co>", "asha@gmail.com")).toBe(false);
    expect(isFromOwner("asha@gmail.com <x@evil.io>", "asha@gmail.com")).toBe(false);
    expect(isFromOwner(null, "asha@gmail.com")).toBe(false);
  });

  it("ignores mail the owner's server marked as forged", () => {
    expect(looksForged("mx.google.com; dkim=pass; spf=pass; dmarc=pass")).toBe(false);
    expect(looksForged(["mx.google.com; dmarc=fail (p=NONE)"])).toBe(true);
    expect(looksForged("spf=softfail smtp.mailfrom=x; dkim=fail")).toBe(true);
    expect(looksForged("spf=fail; dkim=pass")).toBe(false);
    expect(looksForged([])).toBe(false);
  });

  it("reads the ids a reply answers", () => {
    expect(referencedIds("<A@x>", ["<b@y> <c@z>"], null)).toEqual(["a@x", "b@y", "c@z"]);
  });
});

describe("email safety: what the owner wrote", () => {
  it("drops the quoted mail below a reply", () => {
    const body = [
      "Make the GST summary for October",
      "",
      "On Wed, 10 Dec 2026 at 10:00, Sahkarmi <asha@gmail.com> wrote:",
      "> Reply to this mail with a task",
    ].join("\r\n");
    expect(ownWords(body)).toBe("Make the GST summary for October");
    expect(ownWords("ok\n-----Original Message-----\nFrom: x")).toBe("ok");
    expect(ownWords("> only a quote")).toBe("");
  });

  it.each([
    ["YES 482913", { decision: "approved", code: "482913" }],
    ["ok 482913, go ahead", { decision: "approved", code: "482913" }],
    ["no 482913", { decision: "rejected", code: "482913" }],
    ["হ্যাঁ 482913", { decision: "approved", code: "482913" }],
    ["না 482913", { decision: "rejected", code: "482913" }],
    ["482913", null],
    ["yes no 482913", null],
    ["YES", null],
    ["Thanks!\n\nOn Wed wrote:\n> YES 482913", null],
  ])("%j → %j", (text, expected) => {
    expect(readDecision(text)).toEqual(expected);
  });

  it("keeps sensitive approvals on the desktop", () => {
    expect(needsDesktop({ category: "payment" })).toBe(true);
    expect(needsDesktop({ category: "message" })).toBe(true);
    expect(needsDesktop({ category: "other", permissionCategory: "publication" })).toBe(true);
    expect(needsDesktop({ category: "other", permissionCategory: "file_modify" })).toBe(false);
    expect(needsDesktop({ category: "data" })).toBe(false);
  });

  it("never puts keys, tokens or passwords in a mail", () => {
    const text = mailSafe(
      "Use sk-proj-abcdefghijklmnop1234 and Bearer abcdefghijklmnop123, password: hunter2",
    );
    expect(text).not.toMatch(/abcdefghijklmnop|hunter2/);
    expect(mailSafe("x".repeat(5000), 100)).toHaveLength(100);
  });
});

describe("one-time approval codes", () => {
  it("work once, for their own approval only", () => {
    const codes = new ApprovalCodes();
    const code = codes.issue("ap_1");
    expect(code).toMatch(/^\d{6}$/);
    expect(codes.use("000000" === code ? "111111" : "000000")).toBeNull();
    expect(codes.use(code)).toBe("ap_1");
    expect(codes.use(code)).toBeNull();
  });

  it("expire, and stop when the approval is decided elsewhere", () => {
    let now = 1_000;
    const codes = new ApprovalCodes(() => now, 60_000);
    const late = codes.issue("ap_1");
    now += 60_001;
    expect(codes.use(late)).toBeNull();
    const decided = codes.issue("ap_2");
    codes.forget("ap_2");
    expect(codes.use(decided)).toBeNull();
  });
});
