import { describe, expect, it } from "vitest";
import type { QueueSnapshot } from "../../shared/ipc";
import type { BotProfile } from "./data";
import { teamWork } from "./team-work";

const bot = (id: string, name: string) => ({ id, name }) as BotProfile;
const bots = [bot("ceo", "Asha"), bot("acc", "Mitra"), bot("sales", "Rohan")];

function queue(botId: string, sender: QueueSnapshot["deliveries"][number]["sender"]) {
  return {
    botId,
    paused: false,
    deliveries: [{ id: "d1", messageId: "m1", recipientBotId: botId, sender, status: "running" }],
  } as unknown as QueueSnapshot;
}

const base = {
  bots,
  activeTurns: {},
  messages: {},
  planLines: {},
  forTemplate: "{doing} · for {name}",
  now: 1_000,
};

describe("teamWork", () => {
  it("says who gave the job when a coworker gave it", () => {
    const work = teamWork({
      ...base,
      workingBotIds: ["acc"],
      queues: { acc: queue("acc", { kind: "bot", botId: "ceo" }) },
    });
    expect(work.acc.line).toMatch(/ · for Asha$/);
    expect(work.acc.line.length).toBeGreaterThan(" · for Asha".length);
    expect(work.acc.kind).not.toBeNull();
  });

  it("a teammate's answer is not a job it gave (A13 point 13)", () => {
    const given = queue("acc", { kind: "bot", botId: "ceo" });
    const answer = queue("ceo", { kind: "bot", botId: "acc" });
    Object.assign(given.deliveries[0], {
      status: "completed",
      messageId: "job-1",
      createdAt: "2026-12-23T01:00:00Z",
    });
    Object.assign(answer.deliveries[0], {
      replyToMessageId: "job-1",
      createdAt: "2026-12-23T01:05:00Z",
    });
    const work = teamWork({
      ...base,
      workingBotIds: ["ceo"],
      queues: { acc: given, ceo: answer },
    });
    expect(work.ceo.from).toBeUndefined();
    expect(work.ceo.line).not.toContain("Mitra");
    // Later the same teammate gives a job of its own: that one is for Mitra.
    Object.assign(answer.deliveries[0], { replyToMessageId: null, text: "Check the rates" });
    const later = teamWork({
      ...base,
      workingBotIds: ["ceo"],
      queues: { acc: given, ceo: answer },
    });
    expect(later.ceo.from).toBe("acc");
    expect(later.ceo.line).toBe("Check the rates · for Mitra");
  });

  it("adds no name when the owner gave the job", () => {
    const work = teamWork({
      ...base,
      workingBotIds: ["sales"],
      queues: { sales: queue("sales", { kind: "user" }) },
    });
    expect(work.sales.line).not.toContain("for");
    expect(work.sales.line.length).toBeGreaterThan(0);
  });

  it("uses the coworker's own plan step when there is one", () => {
    const work = teamWork({
      ...base,
      workingBotIds: ["acc"],
      queues: { acc: queue("acc", { kind: "bot", botId: "ceo" }) },
      planLines: { acc: "Step 2 of 4: Checking the GST numbers" },
    });
    expect(work.acc.line).toBe("Step 2 of 4: Checking the GST numbers · for Asha");
  });

  it("lists only coworkers that are working", () => {
    const work = teamWork({ ...base, workingBotIds: [], queues: {} });
    expect(work).toEqual({});
  });
});
