// @vitest-environment node

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type StepWay, withoutRepairNotes, withWay } from "../shared/step-repair";
import { faultOf, repairWait, runStep, type StepCheck, type StepReply } from "./step-repair";
import { WorkflowEngine } from "./workflow-engine";
import { WorkflowGraphStore } from "./workflow-graph-store";

type Turn = { error?: string } & Partial<StepCheck>;

function site(turns: Turn[]) {
  const sent: string[] = [];
  const slept: number[] = [];
  const at = (id: string) => turns[Number(id)] ?? {};
  return {
    sent,
    slept,
    ports: {
      send: async (text: string) => `${sent.push(text) - 1}`,
      waitFor: async (id: string): Promise<StepReply> => {
        const { error } = at(id);
        return error ? { ok: false, reply: null, error } : { ok: true, reply: "ok", error: null };
      },
      check: async (id: string): Promise<StepCheck> => ({
        ending: at(id).ending ?? "unchecked",
        missing: at(id).missing ?? "",
        done: at(id).done ?? [],
      }),
      sleep: async (ms: number) => {
        slept.push(ms);
      },
      stopped: () => false,
    },
  };
}

describe("a step that puts itself right (F7)", () => {
  it("knows the kinds of fault", () => {
    expect(faultOf("net::ERR_INTERNET_DISCONNECTED")).toBe("passing");
    expect(faultOf("EBUSY: resource busy")).toBe("passing");
    expect(faultOf("The browser was closed")).toBe("passing");
    expect(faultOf("HTTP 429 Too Many Requests")).toBe("limit");
    expect(faultOf("Could not find the button Save")).toBe("way");
    expect(faultOf("Please sign in again")).toBe("lasting");
    expect(faultOf("The owner declined")).toBe("lasting");
    expect(faultOf("Something odd")).toBe("lasting");
  });

  it("waits longer each time, at most three times", async () => {
    const down = site(Array.from({ length: 9 }, () => ({ error: "network error" })));
    const result = await runStep("Send it", down.ports);
    expect(result).toMatchObject({ ok: false, tries: 4 });
    expect(down.slept).toEqual([10_000, 60_000, 240_000]);
    expect(repairWait("limit", 0)).toBeGreaterThan(repairWait("passing", 0));
  });

  it("a changed button: the next way, and what is done is never asked for again", async () => {
    const page = site([
      { error: "Could not find the button Save", done: ["crm_create_note → Mara"] },
      { ending: "checked" },
    ]);
    const result = await runStep("Save the report", page.ports);
    expect(result).toMatchObject({ ok: true, repair: { how: "app", checked: true } });
    expect(page.sent[1]).toContain("Already done, never do it again: crm_create_note → Mara.");
    expect(page.slept).toEqual([]);
    // The repeat guard still knows it as the same job.
    expect(withoutRepairNotes(page.sent[1] ?? "")).toBe("Save the report");
    expect(withoutRepairNotes(withWay("Save the report", "page"))).toBe("Save the report");
  });

  it("what may have gone out is not tried again; it is the owner's to say", async () => {
    const lost = site([{ error: "ETIMEDOUT", ending: "unknown" }]);
    expect(await runStep("Send it", lost.ports)).toMatchObject({ ok: false, tries: 1 });
    expect(lost.sent).toHaveLength(1);
  });

  it("a result with a part missing is done once more, not over and over", async () => {
    const gaps = site([
      { ending: "gap", missing: "report.xlsx" },
      { ending: "gap", missing: "report.xlsx" },
    ]);
    expect(await runStep("Write it", gaps.ports)).toMatchObject({ ok: true, tries: 2 });
    expect(gaps.sent[1]).toContain("report.xlsx");
  });

  it("without records to look at, a step is tried exactly once", async () => {
    const down = site([{ error: "network error" }]);
    const { check: _check, ...blind } = down.ports;
    expect(await runStep("Send it", blind)).toMatchObject({ ok: false, tries: 1 });
  });
});

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function workflow(turns: Turn[], node: { retries?: number; way?: StepWay } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-repair-"));
  dirs.push(dir);
  const store = new WorkflowGraphStore(dir);
  await store.initialize();
  const { ports, sent } = site(turns);
  const engine = new WorkflowEngine(store, {
    executor: {
      send: (_bot, text) => ports.send(text),
      waitFor: (_bot, id) => ports.waitFor(id),
      check: (_bot, id) => ports.check(id),
    },
    bots: () => [{ id: "asha", name: "Asha" }],
    leadBotId: () => "asha",
    setTimer: (run) => setTimeout(run, 0),
    clearTimer: (handle) => clearTimeout(handle as NodeJS.Timeout),
  });
  engine.start();
  const saved = await store.save({
    name: "Report",
    nodes: [
      { id: "s", type: "start", x: 0, y: 0 },
      { id: "a", type: "coworker", x: 1, y: 0, botId: "asha", text: "Save the report", ...node },
    ],
    edges: [{ id: "e", from: "s", to: "a" }],
    start: { mode: "manual" },
    enabled: true,
  });
  const run = async () => {
    await engine.runNow(saved.id);
    await engine.idle();
    const [last] = engine.state().runs;
    return { status: last?.status, step: last?.steps.at(-1) };
  };
  return { engine, store, sent, run, id: saved.id };
}

describe("a workflow that repairs itself (F7)", () => {
  it("button changed, network cut, limit, browser restarted: it finishes each time", async () => {
    for (const error of [
      "Could not find the button Save",
      "net::ERR_INTERNET_DISCONNECTED",
      "HTTP 429 Too Many Requests",
      "The browser was restarted",
    ]) {
      const flow = await workflow([{ error }, { ending: "checked" }]);
      const { status, step } = await flow.run();
      expect(status, error).toBe("done");
      expect(step).toMatchObject({ status: "done", tries: 2, repair: { checked: true } });
      expect(step?.note).toBeUndefined();
      flow.engine.stop();
    }
  });

  it("keeps a checked way as a new version of the step, with the old one still there", async () => {
    const flow = await workflow([
      { error: "Could not find the button Save" },
      { ending: "checked" },
      { ending: "checked" },
    ]);
    expect((await flow.run()).step?.repair).toMatchObject({ how: "app", kept: true });
    expect(flow.store.get(flow.id)?.nodes[1]?.way).toBe("app");
    expect(flow.store.versions(flow.id).map((version) => version.nodes[1]?.way)).toEqual([
      "app",
      undefined,
    ]);
    // The next run begins with it.
    expect((await flow.run()).step?.tries).toBeUndefined();
    expect(flow.sent[2]).toContain("[Way]");
    flow.engine.stop();
  });

  it("a repair that was not checked changes nothing for good", async () => {
    const flow = await workflow([{ error: "Could not find the button Save" }, {}]);
    expect((await flow.run()).step?.repair).toEqual({
      fault: "Could not find the button Save",
      how: "app",
      checked: false,
    });
    expect(flow.store.get(flow.id)?.nodes[1]?.way).toBeUndefined();
    flow.engine.stop();
  });
});
