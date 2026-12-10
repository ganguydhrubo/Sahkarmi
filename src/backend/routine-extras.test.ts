// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type RoutineExecutor, RoutineStore } from "./routine-store";
import { RoutineWebhooks, webhookInput, webhookKeysMatch } from "./routine-webhooks";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-routine-extras-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function clock() {
  let at = Date.parse("2026-12-03T09:00:00.000Z");
  return () => {
    at += 60_000;
    return new Date(at);
  };
}

function executor(): RoutineExecutor & { sent: string[] } {
  const sent: string[] = [];
  return {
    sent,
    async send(_botId, text) {
      sent.push(text);
      return `d-${sent.length}`;
    },
    async waitFor() {
      return { ok: true, reply: "done", error: null };
    },
  };
}

const step = (instruction: string, botId = "asha") => ({ botId, instruction });

describe("routine versions", () => {
  it("keeps the version before each real change, newest first, up to 10", async () => {
    const store = new RoutineStore(root, clock());
    await store.initialize();
    const id = (
      await store.save({ name: "Bills", steps: [step("v0")], cadence: null, enabled: true })
    ).routines[0].id;
    // Saving without a change keeps no version.
    await store.save({
      id,
      name: "Bills",
      steps: store.state().routines[0].steps,
      cadence: null,
      enabled: true,
    });
    expect(store.versions(id)).toEqual([]);
    for (let n = 1; n <= 12; n += 1) {
      await store.save({ id, name: "Bills", steps: [step(`v${n}`)], cadence: null, enabled: true });
    }
    const versions = store.versions(id);
    expect(versions).toHaveLength(10);
    expect(versions.map((v) => v.steps[0].instruction)).toEqual([
      "v11",
      "v10",
      "v9",
      "v8",
      "v7",
      "v6",
      "v5",
      "v4",
      "v3",
      "v2",
    ]);
  });

  it("restores an earlier version and keeps the current one as a version", async () => {
    const store = new RoutineStore(root, clock());
    await store.initialize();
    const id = (
      await store.save({ name: "Leads", steps: [step("old way")], cadence: null, enabled: false })
    ).routines[0].id;
    await store.save({
      id,
      name: "Leads v2",
      steps: [step("new way")],
      cadence: null,
      enabled: false,
    });
    const [old] = store.versions(id);
    await store.restoreVersion(id, old.id);
    const routine = store.state().routines[0];
    expect(routine).toMatchObject({ name: "Leads", enabled: false });
    expect(routine.steps[0].instruction).toBe("old way");
    expect(store.versions(id)[0]).toMatchObject({ name: "Leads v2" });
    // Saved to disk, and gone with the routine.
    const file = JSON.parse(await readFile(join(root, "routines.json"), "utf8"));
    expect(file.versions.length).toBe(2);
    await store.delete(id);
    const after = JSON.parse(await readFile(join(root, "routines.json"), "utf8"));
    expect(after.versions).toEqual([]);
  });

  it("drops versions that used a deleted coworker", async () => {
    const store = new RoutineStore(root, clock());
    await store.initialize();
    const id = (
      await store.save({
        name: "Mix",
        steps: [step("a", "ravi"), step("b")],
        cadence: null,
        enabled: true,
      })
    ).routines[0].id;
    await store.save({ id, name: "Mix", steps: [step("b")], cadence: null, enabled: true });
    expect(store.versions(id)).toHaveLength(1);
    await store.deleteBotData("ravi");
    expect(store.versions(id)).toEqual([]);
  });
});

describe("webhook routines", () => {
  it("runs only while on, passes what was sent to step 1, and reruns with it", async () => {
    const store = new RoutineStore(root, clock());
    await store.initialize();
    const exec = executor();
    store.start(exec);
    const id = (
      await store.save({
        name: "New order",
        steps: [step("Make the invoice"), step("Send it")],
        cadence: null,
        trigger: { kind: "webhook" },
        enabled: false,
      })
    ).routines[0].id;
    await expect(store.runFromWebhook(id, "x")).rejects.toThrow(/not switched on/);
    await store.setEnabled(id, true);
    await store.runFromWebhook(id, '{\n  "customer": "Acme"\n}');
    await store.idle();
    expect(exec.sent[0]).toContain("Another app started this routine");
    expect(exec.sent[0]).toContain('"customer": "Acme"');
    expect(exec.sent[1]).not.toContain("Another app started");
    const [run] = store.state().runs;
    expect(run).toMatchObject({ trigger: "webhook", status: "done" });
    await store.rerunFrom(run.id, run.steps[0].stepId);
    await store.idle();
    expect(exec.sent[2]).toContain('"customer": "Acme"');
    store.stop();
  });
});

async function post(
  url: string,
  body: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = request(url, { method: "POST", headers }, (res) => {
      let text = "";
      res.on("data", (chunk) => {
        text += chunk;
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(text || "{}") }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

describe("webhook server", () => {
  // Port 0: the system picks a free port. A fixed random port can fall in a range Windows reserves.
  const ports = [0];
  const routine = (id: string, enabled: boolean, kind: "webhook" | null = "webhook") => ({
    id,
    name: id,
    steps: [],
    cadence: null,
    trigger: kind ? { kind } : null,
    enabled,
    createdAt: "",
    lastRunAt: null,
    nextRunAt: null,
  });

  it("listens only while a webhook routine is on, and checks the key and the caller", async () => {
    const runs: Array<[string, string]> = [];
    let busy = false;
    const hooks = new RoutineWebhooks(root, {
      ports,
      run: async (id, input) => {
        if (busy) throw new Error("This routine is already running.");
        runs.push([id, input]);
      },
    });
    await hooks.initialize();
    try {
      await hooks.sync([routine("r1", false)]);
      expect(hooks.port).toBeNull();
      expect(hooks.info("r1").url).toBeNull();

      await hooks.sync([routine("r1", true), routine("plain", true, null)]);
      const url = hooks.info("r1").url as string;
      expect(hooks.port).toBeGreaterThan(0);
      expect(url).toMatch(new RegExp(`^http://127\\.0\\.0\\.1:${hooks.port}/routines/r1\\?key=`));
      expect(hooks.info("plain").url).toBeNull();
      const key = new URL(url).searchParams.get("key") as string;
      const bare = url.split("?")[0];

      expect((await post(bare, "hi")).status).toBe(401);
      expect((await post(`${bare}?key=wrong`, "hi")).status).toBe(401);
      expect((await post(url, "hi", { Origin: "https://evil.example" })).status).toBe(403);
      expect((await post(`${bare}x`, "hi", { "X-Sahkarmi-Key": key })).status).toBe(401);
      expect((await post(url, "x".repeat(70_000))).status).toBe(413);
      // Broken addresses and odd ids get an answer; they never crash or hang.
      expect((await post(`${bare.replace(/r1$/, "%E0%A4%A")}?key=${key}`, "hi")).status).toBe(400);
      expect((await post(`${bare.replace(/r1$/, "__proto__")}?key=${key}`, "hi")).status).toBe(401);
      expect((await post(`${bare.replace(/r1$/, "constructor")}?key=${key}`, "hi")).status).toBe(
        401,
      );

      const ok = await post(bare, '{"amount":4200}', {
        "X-Sahkarmi-Key": key,
        "Content-Type": "application/json",
      });
      expect(ok).toMatchObject({ status: 202, body: { ok: true } });
      expect(runs).toEqual([["r1", '{\n  "amount": 4200\n}']]);

      busy = true;
      expect(await post(url, "again")).toMatchObject({
        status: 409,
        body: { error: "This routine is already running." },
      });
      busy = false;

      // A new key: the old address stops working.
      const renewed = await hooks.newKey("r1");
      expect(renewed.url).not.toBe(url);
      expect((await post(url, "old")).status).toBe(401);
      expect((await post(renewed.url as string, "new")).status).toBe(202);

      // Keys live in their own file, never in routines.json.
      const saved = JSON.parse(await readFile(join(root, "routine-webhooks.json"), "utf8"));
      expect(Object.keys(saved.keys)).toEqual(["r1"]);

      // Switched off: the server stops.
      await hooks.sync([routine("r1", false)]);
      expect(hooks.port).toBeNull();
      // Routine gone: its key goes too.
      await hooks.sync([]);
      const cleared = JSON.parse(await readFile(join(root, "routine-webhooks.json"), "utf8"));
      expect(cleared.keys).toEqual({});
    } finally {
      await hooks.stop();
    }
  });

  it("starts workflows at their own address, never with a routine's key", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-wf-hooks-"));
    const flows: Array<[string, string]> = [];
    const routines: string[] = [];
    const hooks = new RoutineWebhooks(root, {
      ports,
      run: async (id) => {
        routines.push(id);
      },
      runWorkflow: async (id, input) => {
        flows.push([id, input]);
      },
    });
    await hooks.initialize();
    try {
      await hooks.sync([routine("r1", true)]);
      await hooks.syncWorkflows(["w1", "w2"], ["w1"]);
      const url = hooks.workflowInfo("w1").url as string;
      expect(url).toMatch(/\/workflows\/w1\?key=/);
      // Switched off: no address shown and a call is refused.
      expect(hooks.workflowInfo("w2").url).toBeNull();
      expect((await post(url, "order 55")).status).toBe(202);
      expect(flows).toEqual([["w1", "order 55"]]);
      // A routine's key never opens a workflow, and a workflow's never opens a routine.
      const routineKey = new URL(hooks.info("r1").url as string).searchParams.get("key");
      expect((await post(url.replace(/key=.*/, `key=${routineKey}`), "x")).status).toBe(401);
      const flowKey = new URL(url).searchParams.get("key");
      const routineUrl = (hooks.info("r1").url as string).replace(/key=.*/, `key=${flowKey}`);
      expect((await post(routineUrl, "x")).status).toBe(401);
      expect(routines).toEqual([]);
      // Routines changing never drop the workflow keys; the server stays up while one is on.
      await hooks.sync([]);
      expect(hooks.port).toBeGreaterThan(0);
      expect(hooks.workflowInfo("w1").url).toBe(url);
      await hooks.syncWorkflows([], []);
      expect(hooks.port).toBeNull();
    } finally {
      await hooks.stop();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("compares keys safely and shows JSON tidily", () => {
    expect(webhookKeysMatch("abc", "abc")).toBe(true);
    expect(webhookKeysMatch("abd", "abc")).toBe(false);
    expect(webhookKeysMatch(null, "abc")).toBe(false);
    expect(webhookInput(Buffer.from('{"a":1}'), undefined)).toBe('{\n  "a": 1\n}');
    expect(webhookInput(Buffer.from("{not json"), "application/json")).toBe("{not json");
    expect(webhookInput(Buffer.from("plain words"), "text/plain")).toBe("plain words");
  });
});
