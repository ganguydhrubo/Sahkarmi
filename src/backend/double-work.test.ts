// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { QueueDelivery } from "../shared/ipc";
import { FileHolds, sameWork } from "./double-work";
import { OutsideLedger } from "./outside-ledger";
import { ProofStore } from "./proof-store";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const job = {
  senderId: "lead",
  recipientId: "ben",
  text: "Prepare the price list for spring",
  files: [{ name: "prices.xlsx" }],
};
const delivery = (extra: object = {}) =>
  ({
    id: "d",
    recipientBotId: "asha",
    sender: { kind: "bot", botId: "cleo" },
    text: "prepare the price list, for spring!",
    attachments: [{ name: "Prices.xlsx" }],
    replyToMessageId: null,
    status: "completed",
    turnId: "t",
    createdAt: "2026-12-23T08:00:00Z",
    ...extra,
  }) as unknown as QueueDelivery;

describe("no work twice", () => {
  it("finds the same job with the same files, running or finished in the last day", () => {
    expect(sameWork(job, [delivery()], NOW)?.id).toBe("d");
    expect(sameWork(job, [delivery({ status: "running" })], NOW)?.id).toBe("d");
    for (const other of [
      { status: "failed" },
      { createdAt: "2026-12-21T08:00:00Z" },
      { attachments: [{ name: "costs.xlsx" }] },
      { text: "Prepare the price list for summer" },
      // The same coworker asks a second one for another opinion.
      { sender: { kind: "bot", botId: "lead" } },
    ]) {
      expect(sameWork(job, [delivery(other)], NOW)).toBeNull();
    }
    const thanks = { ...job, text: "Thank you!", files: [] };
    expect(sameWork(thanks, [delivery({ text: "Thank you!", attachments: [] })], NOW)).toBeNull();
  });

  it("one writer for a file; the second waits and goes on the moment it is free", async () => {
    const holds = new FileHolds();
    holds.take("asha", ["C:\\Shared\\Plan.docx"]);
    expect(holds.holder("asha", ["c:/shared/plan.docx"])).toBeNull();
    expect(await holds.whenFree("ben", ["c:/shared/plan.docx"], 5)).toMatchObject({
      botId: "asha",
    });
    const started = Date.now();
    const waiting = holds.whenFree("ben", ["c:/shared/plan.docx"], 60_000);
    holds.release("asha");
    expect(await waiting).toBeNull();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("a hold ends by itself, so a coworker that broke off blocks nobody for long", () => {
    let now = 0;
    const holds = new FileHolds(1_000, () => now);
    holds.take("asha", ["/a"]);
    now = 1_001;
    expect(holds.holder("ben", ["/a"])).toBeNull();
  });

  it("two coworkers, one customer: the second is told who has it, once", async () => {
    const store = new ProofStore(":memory:");
    const team = [
      { id: "asha", name: "Asha" },
      { id: "ben", name: "Ben" },
    ];
    const ledger = new OutsideLedger(store, {
      turnOf: (botId) => ({ turnId: `turn-${botId}`, job: botId }),
      colleaguesOf: (botId) => team.filter((bot) => bot.id !== botId),
    });
    const mail = (print: string, target = "mara@example.com") => ({
      kind: "app" as const,
      name: "gmail_send_email",
      target,
      print,
    });
    await ledger.run(
      "asha",
      mail("offer"),
      async () => 1,
      () => ({ success: true, text: "" }),
    );
    expect(ledger.refusal("ben", mail("offer"))).toContain("Asha did exactly this");
    expect(ledger.refusal("ben", mail("other", "Mara@example.com"))).toContain("Asha wrote to");
    expect(ledger.refusal("ben", mail("other", "Mara@example.com"))).toBeNull();
    expect(ledger.refusal("ben", mail("third", "ola@example.com"))).toBeNull();
    // F9: begun by a colleague and not known to have gone through is not "did".
    store.begin({ ...mail("bill", "ida@example.com"), botId: "asha", turnId: "t", job: "asha" });
    const begun = ledger.refusal("ben", mail("bill", "ida@example.com"));
    expect(begun).toContain("not known whether it went through");
    expect(begun).not.toContain("did exactly this");
    // Its own messages are its own business.
    expect(ledger.refusal("asha", mail("again"))).toBeNull();
    store.close();
  });
});
