import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { SaveWorkflowInput } from "../shared/workflow-graph";
import type { RoutineApprovalResult } from "./routine-store";
import { notifyBoardTaskDone, WorkflowEngine } from "./workflow-engine";
import { WorkflowGraphStore } from "./workflow-graph-store";

const dirs: string[] = [];
const engines: WorkflowEngine[] = [];

afterEach(async () => {
  for (const engine of engines.splice(0)) engine.stop();
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const BOTS = [
  { id: "asha", name: "Asha" },
  { id: "vikram", name: "Vikram" },
  { id: "neha", name: "Neha" },
];

/** A stand-in team: every message is answered at once with a fixed reply per coworker. */
function fakeTeam(replies: Record<string, string>, decision: RoutineApprovalResult = "approved") {
  const sent: Array<{ botId: string; text: string }> = [];
  const asked: string[] = [];
  return {
    sent,
    asked,
    executor: {
      send: async (botId: string, text: string) => {
        sent.push({ botId, text });
        return `d${sent.length}`;
      },
      waitFor: async (botId: string) => ({
        ok: true,
        reply: replies[botId] ?? "ok",
        error: null,
      }),
      askApproval: async (input: { question: string }) => {
        asked.push(input.question);
        return decision;
      },
    },
  };
}

async function setup(team: ReturnType<typeof fakeTeam>, phone: string[] | null = null) {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-wf-engine-"));
  dirs.push(dir);
  const store = new WorkflowGraphStore(dir);
  await store.initialize();
  const notes: string[] = [];
  const engine = new WorkflowEngine(store, {
    executor: team.executor,
    bots: () => BOTS,
    leadBotId: () => "asha",
    notify: (note) => notes.push(note.body || note.title),
    sendToPhone: () =>
      phone
        ? async (text: string) => {
            phone.push(text);
          }
        : null,
  });
  engines.push(engine);
  engine.start();
  return { store, engine, notes };
}

const chain: SaveWorkflowInput = {
  name: "Hand over",
  nodes: [
    { id: "start", type: "start", x: 0, y: 0 },
    { id: "a", type: "coworker", x: 1, y: 0, botId: "asha", text: "List unpaid invoices" },
    { id: "ask", type: "ask", x: 2, y: 0, text: "Send the reminders?" },
    { id: "b", type: "coworker", x: 3, y: 0, botId: "vikram", text: "Send the reminders" },
    { id: "held", type: "end", x: 3, y: 1, text: "Not sent." },
  ],
  edges: [
    { id: "e1", from: "start", to: "a" },
    { id: "e2", from: "a", to: "ask" },
    { id: "e3", from: "ask", to: "b", label: "yes" },
    { id: "e4", from: "ask", to: "held", label: "no" },
  ],
  start: { mode: "manual" },
  enabled: true,
};

describe("WorkflowEngine", () => {
  it("passes each coworker's result to the next one, through the owner's yes", async () => {
    const team = fakeTeam({ asha: "Invoice 12 is unpaid", vikram: "Sent" });
    const { store, engine } = await setup(team);
    const saved = await store.save(chain);
    await engine.runNow(saved.id);
    await engine.idle();
    expect(team.sent.map((entry) => entry.botId)).toEqual(["asha", "vikram"]);
    expect(team.sent[1]?.text).toContain("Invoice 12 is unpaid");
    expect(team.asked).toEqual(["Send the reminders?"]);
    const run = engine.state().runs[0];
    expect(run?.status).toBe("done");
    expect(run?.steps.map((step) => step.nodeId)).toEqual(["start", "a", "ask", "b"]);
    expect(run?.steps.find((step) => step.nodeId === "ask")?.branch).toBe("yes");
  });

  it("follows the No arrow and never sends the second step", async () => {
    const team = fakeTeam({ asha: "Invoice 12 is unpaid" }, "rejected");
    const { store, engine } = await setup(team);
    const saved = await store.save(chain);
    await engine.runNow(saved.id);
    await engine.idle();
    expect(team.sent.map((entry) => entry.botId)).toEqual(["asha"]);
    const run = engine.state().runs[0];
    expect(run?.status).toBe("done");
    expect(run?.steps.at(-1)?.nodeId).toBe("held");
  });

  it("stops, or is deleted, while it waits for the owner, and its card closes (65)", async () => {
    const team = fakeTeam({ asha: "Invoice 12 is unpaid" });
    const cards: AbortSignal[] = [];
    team.executor.askApproval = async (input: { question: string; signal?: AbortSignal }) => {
      team.asked.push(input.question);
      if (input.signal) cards.push(input.signal);
      return new Promise<RoutineApprovalResult>((resolve) =>
        input.signal?.addEventListener("abort", () => resolve("approved")),
      );
    };
    const { store, engine } = await setup(team);
    const saved = await store.save(chain);
    const asked = async (count: number) => {
      while (team.asked.length < count) await new Promise((resolve) => setTimeout(resolve, 5));
    };
    await engine.runNow(saved.id);
    await asked(1);
    const run = (await engine.stopRun(engine.state().runs[0]?.id ?? "")).runs[0];
    expect(run?.status).toBe("stopped");
    expect(cards[0]?.aborted).toBe(true);
    await engine.idle();
    // Even a Yes that comes at that moment starts nothing.
    expect(team.sent.map((entry) => entry.botId)).toEqual(["asha"]);
    // It runs again, with a card of its own, and can be deleted while that one waits.
    await engine.runNow(saved.id);
    await asked(2);
    expect(cards[1]?.aborted).toBe(false);
    expect((await engine.deleteWorkflow(saved.id)).workflows).toEqual([]);
    expect(cards[1]?.aborted).toBe(true);
  });

  it("refuses to run a workflow that is not finished", async () => {
    const team = fakeTeam({});
    const { store, engine } = await setup(team);
    const saved = await store.save({ ...chain, edges: chain.edges.slice(1) });
    await expect(engine.runNow(saved.id)).rejects.toThrow(/not ready/);
    expect(team.sent).toEqual([]);
  });

  it("a switched-on Board workflow runs once when a Board task is done", async () => {
    const team = fakeTeam({ asha: "Filed" });
    const { store, engine } = await setup(team);
    await store.save({
      ...chain,
      name: "After the Board",
      nodes: chain.nodes.slice(0, 2),
      edges: chain.edges.slice(0, 1),
      start: { mode: "board" },
    });
    notifyBoardTaskDone({ title: "GST return", result: "Done, filed" });
    await engine.idle();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await engine.idle();
    expect(team.sent).toHaveLength(1);
    expect(team.sent[0]?.text).toContain("Done, filed");
  });

  it("runs fanned-out steps side by side and joins both results for the next step", async () => {
    const order: string[] = [];
    let releaseAsha: () => void = () => undefined;
    const team = fakeTeam({ asha: "Sales 40", vikram: "Stock 12", neha: "Report" });
    const waitFor = team.executor.waitFor;
    team.executor.waitFor = async (botId: string) => {
      order.push(`wait:${botId}`);
      // Asha is slow: Vikram must start before she finishes.
      if (botId === "asha") await new Promise<void>((resolve) => (releaseAsha = resolve));
      return waitFor(botId);
    };
    const { store, engine } = await setup(team);
    const saved = await store.save({
      name: "Fan out",
      nodes: [
        { id: "start", type: "start", x: 0, y: 0 },
        { id: "a", type: "coworker", x: 1, y: 0, botId: "asha", text: "Sales" },
        { id: "v", type: "coworker", x: 1, y: 1, botId: "vikram", text: "Stock" },
        { id: "n", type: "coworker", x: 2, y: 0, botId: "neha", text: "Write the report" },
        { id: "sticky", type: "note", x: 5, y: 5, text: "Remember the GST" },
      ],
      edges: [
        { id: "e1", from: "start", to: "a" },
        { id: "e2", from: "start", to: "v" },
        { id: "e3", from: "a", to: "n" },
        { id: "e4", from: "v", to: "n" },
      ],
      start: { mode: "manual" },
      enabled: true,
    });
    await engine.runNow(saved.id);
    // Both branches start before either finishes; wait for that rather than a fixed time.
    for (let tries = 0; tries < 200 && order.length < 2; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(order).toEqual(["wait:asha", "wait:vikram"]);
    expect(team.sent.map((entry) => entry.botId)).toEqual(["asha", "vikram"]);
    releaseAsha();
    await engine.idle();
    const joined = team.sent.find((entry) => entry.botId === "neha")?.text ?? "";
    expect(joined).toContain("From Asha:\nSales 40");
    expect(joined).toContain("From Vikram:\nStock 12");
    const run = engine.state().runs[0];
    expect(run?.status).toBe("done");
    expect(run?.steps.some((step) => step.nodeId === "sticky")).toBe(false);
  });

  it("a box fed only by the arrow not taken is skipped, and the run still ends well", async () => {
    const team = fakeTeam({ asha: "Nothing unpaid" }, "rejected");
    const { store, engine } = await setup(team);
    const saved = await store.save({
      ...chain,
      nodes: [
        ...chain.nodes,
        { id: "after", type: "coworker", x: 4, y: 0, botId: "asha", text: "Log it" },
      ],
      edges: [...chain.edges, { id: "e5", from: "b", to: "after" }],
    });
    await engine.runNow(saved.id);
    await engine.idle();
    const run = engine.state().runs[0];
    expect(run?.status).toBe("done");
    expect(run?.steps.map((step) => step.nodeId)).toEqual(["start", "a", "ask", "held"]);
  });

  it("sends the result to the paired phone, and says so plainly when no phone is paired", async () => {
    const phone: string[] = [];
    const team = fakeTeam({ asha: "Today: 12 orders" });
    const { store, engine } = await setup(team, phone);
    const graph = {
      name: "To my phone",
      nodes: [
        { id: "start", type: "start" as const, x: 0, y: 0 },
        { id: "a", type: "coworker" as const, x: 1, y: 0, botId: "asha", text: "Count orders" },
        { id: "p", type: "phone" as const, x: 2, y: 0, text: "Daily orders" },
      ],
      edges: [
        { id: "e1", from: "start", to: "a" },
        { id: "e2", from: "a", to: "p" },
      ],
      start: { mode: "manual" as const },
      enabled: true,
    };
    const saved = await store.save(graph);
    await engine.runNow(saved.id);
    await engine.idle();
    expect(phone[0]).toContain("Daily orders");
    expect(phone[0]).toContain("Today: 12 orders");
    expect(engine.state().runs[0]?.steps.at(-1)?.note).toBe("sent-to-phone");

    const second = await setup(fakeTeam({ asha: "x" }));
    const again = await second.store.save(graph);
    await second.engine.runNow(again.id);
    await second.engine.idle();
    const run = second.engine.state().runs[0];
    expect(run?.status).toBe("failed");
    expect(run?.steps.at(-1)?.note).toBe("no-phone");
  });
});
