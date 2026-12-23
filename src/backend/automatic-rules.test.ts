import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRule } from "../shared/automatic-rules";
import type { AgentEvent } from "../shared/ipc";
import { AutomaticRules, type RuleHost } from "./automatic-rules";
import { runRuleCheck } from "./rule-check";

let folder: string;
let rules: AutomaticRules;
let host: { [K in keyof RuleHost]: ReturnType<typeof vi.fn> };
let added: ((files: string[]) => void) | null;
const stop = vi.fn();

const rule = (over: Record<string, unknown> = {}) => ({
  id: "r1",
  name: "Check the mail",
  workspaceId: "w1",
  botId: null,
  when: { kind: "before", action: "send" },
  act: { kind: "tell", text: "Is the price list attached?" },
  enabled: true,
  ...over,
});
const ended = (status = "completed", botId = "riya") =>
  ({ type: "turn-completed", botId, threadId: "t", turnId: "u1", status }) as AgentEvent;
const send = (turnId = "u1", botId = "riya") =>
  rules.before({ botId, turnId, category: "external_messages" });

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "rules-"));
  added = null;
  stop.mockClear();
  host = {
    workspaceOf: vi.fn((id: string) => (id === "other" ? "w2" : "w1")),
    workFolderOf: vi.fn(() => folder),
    leadOf: vi.fn(() => "lead"),
    tell: vi.fn(async () => undefined),
    runRoutine: vi.fn(async () => undefined),
    runWorkflow: vi.fn(async () => undefined),
    notify: vi.fn(),
    check: vi.fn(async () => ({ ok: false, output: "Line 3 has no price" })),
    watch: vi.fn((_folder: string, onFiles: (files: string[]) => void) => {
      added = onFiles;
      return stop;
    }),
    log: vi.fn(),
  };
  rules = new AutomaticRules(folder, host as unknown as RuleHost);
  await rules.initialize();
});
afterEach(async () => {
  rules.dispose();
  await rules.save(rule({ enabled: false })).catch(() => undefined);
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

describe("automatic rules before an action", () => {
  it("gives the checklist once in a task, then lets the same step through", async () => {
    await rules.save(rule());
    expect(await send()).toMatchObject({ kind: "refuse" });
    expect(await send()).toBeNull();
    expect((await send("u2"))?.reason).toContain("Is the price list attached?");
    // Another workspace and another kind of action are not touched.
    expect(await send("u3", "other")).toBeNull();
    expect(await rules.before({ botId: "riya", turnId: "u4", category: "payments" })).toBeNull();
  });

  it("asks or blocks, and a block wins over a question", async () => {
    await rules.save(rule({ act: { kind: "ask" } }));
    expect(await send()).toMatchObject({ kind: "ask" });
    await rules.save(rule({ id: "r2", botId: "riya", act: { kind: "block" } }));
    expect(await send()).toMatchObject({ kind: "refuse" });
    expect(await send("u1", "dev")).toMatchObject({ kind: "ask" });
  });

  it("runs a check command only after the owner approved exactly that command", async () => {
    const command = "node check.js";
    await rules.save(rule({ act: { kind: "check", command, approved: "node old.js" } }));
    expect(rules.list()[0]).toMatchObject({ enabled: false, act: { approved: null } });
    expect(await send()).toBeNull();
    expect(host.check).not.toHaveBeenCalled();
    await rules.save(rule({ act: { kind: "check", command, approved: command } }));
    expect((await send())?.reason).toContain("Line 3 has no price");
    host.check.mockResolvedValue({ ok: true, output: "" });
    expect(await send()).toBeNull();
  });
});

describe("automatic rules after something happened", () => {
  it("starts on the chosen ending only, and its own task starts nothing", async () => {
    await rules.save(
      rule({
        when: { kind: "task-ended", result: "failed" },
        act: { kind: "tell", text: "Say why" },
      }),
    );
    rules.handleEvent(ended());
    rules.handleEvent(ended("interrupted"));
    expect(host.tell).not.toHaveBeenCalled();
    rules.handleEvent(ended("failed"));
    expect(host.tell).toHaveBeenCalledWith("riya", '[Automatic rule "Check the mail"]\nSay why');
    // The task the rule itself started also fails: no circle.
    rules.handleEvent(ended("failed"));
    expect(host.tell).toHaveBeenCalledTimes(1);
  });

  it("stops after 20 starts in an hour", async () => {
    await rules.save(
      rule({ when: { kind: "task-ended", result: "any" }, act: { kind: "notify" } }),
    );
    for (let i = 0; i < 30; i += 1) rules.handleEvent(ended());
    expect(host.notify).toHaveBeenCalledTimes(20);
  });

  it("tells about new approvals, not the ones that waited since before the start", async () => {
    await rules.save(rule({ when: { kind: "approval-asked" }, act: { kind: "notify" } }));
    const list = (...ids: string[]) =>
      rules.handleEvent({
        type: "approvals-changed",
        approvals: ids.map((id) => ({ id, botId: "riya", title: id, status: "pending" })),
      } as unknown as AgentEvent);
    list("old");
    expect(host.notify).not.toHaveBeenCalled();
    list("old", "new");
    list("old", "new");
    expect(host.notify).toHaveBeenCalledTimes(1);
    expect(host.notify.mock.calls[0][1]).toBe("new");
  });

  it("watches a folder while the rule is on, and hands the file to the lead", async () => {
    const when = { kind: "file-saved", folder: "C:\\inbox" };
    await rules.save(rule({ when, act: { kind: "tell", text: "Sort it" } }));
    added?.(["C:\\inbox\\bill.pdf"]);
    expect(host.tell.mock.calls[0]).toEqual([
      "lead",
      '[Automatic rule "Check the mail"]\nSort it\nFile: C:\\inbox\\bill.pdf',
    ]);
    await rules.save(rule({ when, act: { kind: "tell", text: "Sort it" }, enabled: false }));
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("is still there after a restart", async () => {
    await rules.save(rule());
    const again = new AutomaticRules(folder, host as unknown as RuleHost);
    await again.initialize();
    expect(again.list("w1")).toHaveLength(1);
    expect(again.list("w2")).toHaveLength(0);
  });
});

it("refuses a rule whose parts do not fit", () => {
  expect(readRule(rule({ when: { kind: "ai-switched" }, act: { kind: "block" } }))).toBeNull();
  expect(readRule(rule({ when: { kind: "before", action: "toString" } }))).toBeNull();
  expect(readRule(rule({ name: "" }))).toBeNull();
});

describe("the check command", () => {
  it("passes the file outside the command, keeps app secrets out, and stops in time", async () => {
    process.env.FAKE_APP_KEY = "hidden-value";
    const node = `"${process.execPath}"`;
    const seen = await runRuleCheck(
      `${node} -p "process.env.SAHKARMI_FILE + (process.env.FAKE_APP_KEY || '-none')"`,
      folder,
      "a & b.txt",
    );
    delete process.env.FAKE_APP_KEY;
    expect(seen).toEqual({ ok: true, output: "a & b.txt-none" });
    expect((await runRuleCheck(`${node} -e "process.exit(3)"`, folder, null)).ok).toBe(false);
    const slow = await runRuleCheck(`${node} -e "setTimeout(()=>{},20000)"`, folder, null, 700);
    expect(slow.ok).toBe(false);
    expect(slow.output).toContain("Stopped after");
    await new Promise((resolve) => setTimeout(resolve, 500));
  });
});

describe("rules never stop ordinary work (A19 point 6)", () => {
  const block = (over: Record<string, unknown> = {}) =>
    rule({ when: { kind: "before", action: "delete" }, act: { kind: "block" }, ...over });
  const remove = (turnId = "u1", more: { question?: boolean } = {}) =>
    rules.before({ botId: "riya", turnId, category: "file_delete", ...more });

  it("no rule is there after an install", async () => {
    expect(rules.list()).toEqual([]);
    for (const category of ["external_messages", "file_delete", "shell"] as const) {
      expect(await rules.before({ botId: "riya", turnId: "u1", category })).toBeNull();
    }
  });

  it("says once in the chat which rule stopped it", async () => {
    const stopped = vi.fn();
    (host as unknown as RuleHost).stopped = stopped;
    await rules.save(block({ name: "Never delete" }));
    expect(await remove()).toMatchObject({ kind: "refuse" });
    await remove();
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(stopped).toHaveBeenCalledWith(expect.objectContaining({ name: "Never delete" }), "riya");
  });

  it("allow once lets exactly one step through and tells the coworker to go on", async () => {
    await rules.save(block());
    await remove();
    await rules.answerStop("r1", "riya", "once");
    expect(host.tell).toHaveBeenCalledWith("riya", expect.stringContaining("one time"));
    // The question before the step does not use it up; the step does; another coworker has none.
    expect(await remove("u2", { question: true })).toBeNull();
    expect(
      await rules.before({ botId: "asha", turnId: "u2", category: "file_delete" }),
    ).not.toBeNull();
    expect(await remove("u2")).toBeNull();
    expect(await remove("u2")).toMatchObject({ kind: "refuse" });
  });

  it("the rule can be turned off from the chat", async () => {
    await rules.save(block());
    await rules.answerStop("r1", "riya", "off");
    expect(rules.list()[0]?.enabled).toBe(false);
    expect(await remove()).toBeNull();
  });
});
