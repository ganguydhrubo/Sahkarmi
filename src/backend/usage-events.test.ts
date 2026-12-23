import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachmentKind,
  cleanSlug,
  countBand,
  crashCode,
  dayBand,
  isoWeek,
  minuteBand,
  sanitizeUsageEvent,
  USAGE_ACTIONS,
  USAGE_EVENT_RULES,
  USAGE_FEATURES,
  type UsageEventName,
  UsageEvents,
  usageModelName,
  usageProviderName,
  workKindOf,
} from "./usage-events";
import { UsagePing } from "./usage-ping";
import { UsageSignals } from "./usage-signals";

const roots: string[] = [];
const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  await Promise.all(
    servers.splice(0).map((server) => new Promise((done) => server.close(() => done(null)))),
  );
});

async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "sahkarmi-usage-events-"));
  roots.push(root);
  return root;
}

const NOW = new Date("2026-12-04T10:15:42.000Z");
const COMMON = {
  version: "0.39.0",
  os: "win32",
  osBuild: "10.0.26100",
  ramBand: "16 GB",
  channel: "installer",
};

/** One good example of every event, with every field filled. */
const EXAMPLES: Record<UsageEventName, Record<string, string | number | boolean | null>> = {
  app_opened: {},
  app_updated: { from: "0.38.0", to: "0.39.0" },
  setup_step: { step: "provider", state: "finished" },
  provider_connected: { provider: "claude", plan: "plan" },
  message_sent: { count: 1, image: 1, document: 0, spreadsheet: 2, other: 0 },
  turn_completed: {
    outcome: "failed",
    failureCode: "interrupted",
    totalMs: 41_250,
    firstOutputMs: 900,
    tools: 7,
    provider: "codex",
    model: "gpt-5.6-terra",
  },
  token_usage: {
    provider: "claude",
    model: "claude-sonnet-5",
    input: 1200,
    cached: 300,
    output: 450,
  },
  feature_used: { feature: "knowledge", action: "opened" },
  tool_used: { tool: "browser", ok: true },
  limit_reached: { limit: "usage", next: "switched-ai" },
  unclean_exit: { process: "app", reason: "not-closed-properly" },
  crash: { process: "gpu", reason: "crashed", code: 3221225477, sig: "access-violation" },
  freeze: { process: "main", seconds: 4, tasks: 2 },
  resources: { cpuAvg: 3, cpuPeak: 41, ramAvgMb: 512, ramPeakMb: 901, startMs: 2400 },
  first_answer: { seconds: 12, provider: "claude" },
  task_rated: { good: true, kind: "content" },
  auto_run: { what: "schedule", ok: true },
  thing_changed: { thing: "schedule", state: "added", from: "offer" },
  approval_decided: { decision: "allow", tool: "payment" },
  update_step: { step: "failed", reason: "install-failed" },
  sponsor_shown: { sponsor: "example-one", place: "home" },
  sponsor_clicked: { sponsor: "example-one", place: "help" },
  sponsor_closed: { sponsor: "example-one", place: "connections" },
  handson_opened: { via: "shortcut", mode: "local" },
  handson_first_action: { kind: "instant" },
  install_source: {
    via: "link",
    src: "youtube",
    medium: "video",
    campaign: "dec-launch",
    ref: "k7x2p9q1",
  },
  first_task_shown: {},
  share_clicked: { place: "home" },
  link_clicked: { which: "sponsor" },
  notification: { kind: "task-done", state: "clicked" },
  came_back: { after_days: "4-7", by: "notification" },
  app_active: {
    days_since_install: "8-14",
    install_week: "2026-W49",
    active_minutes: "16-60",
    sessions: "2-3",
    coworkers: "4-10",
    custom_coworkers: "1",
    schedules_on: "2-3",
    routines: "0",
    workflows: "1",
    custom_skills: "0",
    learned_skills: "1",
    mcp_servers: "0",
    connectors: "1",
    knowledge_files: "11-30",
    ais_connected: "2-3",
    phone_linked: true,
    email_on: false,
    brief_on: true,
    remote_on: false,
    paid_ai: true,
    own_key: false,
    starts_with_pc: true,
    default_mode: "quick",
    screen: "medium",
    streak_days: "2-3",
    tasks_yesterday: "4-10",
    auto_tasks_yesterday: "1",
  },
  app_closed: { minutes: "61-180" },
  question_answered: { id: "q4", choice: 2 },
  question_skipped: { id: "q1" },
  pro_interest: { from: "limit" },
  pro_vote: { choice: 1 },
  pro_price: { choice: 3 },
  pro_button: { id: "b1" },
  note_seen: { id: "n2" },
  note_clicked: { id: "n2" },
  waitlist_joined: {},
};

/** Things a person could have typed, named or opened. None of it may ever be sent. */
const PRIVATE_TEXT = [
  "Write the Q3 invoice for Sharma Traders",
  "C:\\Users\\Asha\\Documents\\salary-2026.xlsx",
  "asha@example.com",
  "sk-ant-api03-SECRETKEY",
  "My Company Assistant",
  "https://bank.example/login?user=asha",
  "mcp__acme_internal__delete_customer",
  "",
  " ",
];

/** The app's own model list in these tests. */
const KNOWN = (model: string) => ["gpt-5.6-terra", "claude-sonnet-5"].includes(model);

function allowedWords(): Set<string> {
  // "custom" is what any model that is not on the app's own list becomes.
  const words = new Set<string>(["custom"]);
  for (const rules of Object.values(USAGE_EVENT_RULES)) {
    for (const rule of Object.values(rules) as Array<{ kind: string; of?: readonly string[] }>) {
      for (const value of rule.of ?? []) words.add(value);
    }
  }
  return words;
}

describe("usage events: only fixed words and numbers can be sent", () => {
  it("has no field that takes free text", () => {
    for (const [name, rules] of Object.entries(USAGE_EVENT_RULES)) {
      for (const rule of Object.values(rules) as Array<{ kind: string }>) {
        expect(["int", "bool", "version", "word", "model", "slug", "week"]).toContain(rule.kind);
        // A short tag (letters, digits, dashes, 40 at most): the link a person came by, and the
        // sponsor id of our own signed list. Nothing else.
        if (rule.kind === "slug") expect(name).toMatch(/^(install_source|sponsor_\w+)$/);
      }
    }
  });

  it("keeps only a clean link tag, never an address, a key or typed words", () => {
    expect(cleanSlug(" YouTube ")).toBe("youtube");
    expect(cleanSlug("dec-launch-2")).toBe("dec-launch-2");
    expect(cleanSlug("asha@example.com")).toBeNull();
    expect(cleanSlug("My Company Assistant")).toBeNull();
    expect(cleanSlug("https://bank.example/login")).toBeNull();
    expect(cleanSlug("a".repeat(41))).toBeNull();
    expect(cleanSlug("")).toBeNull();
    expect(
      sanitizeUsageEvent("install_source", { via: "link", src: "sk-ant-api03-SECRETKEY" }, NOW),
    ).toBeNull();
    expect(sanitizeUsageEvent("install_source", { via: "store" }, NOW)).toMatchObject({
      via: "store",
      src: null,
      medium: null,
      campaign: null,
      ref: null,
    });
  });

  it("turns counts, days and minutes into bands, never exact numbers", () => {
    expect([0, 1, 3, 7, 30, 99, 500].map(countBand)).toEqual([
      "0",
      "1",
      "2-3",
      "4-10",
      "11-30",
      "31-100",
      "100+",
    ]);
    expect([0, 2, 7, 14, 29, 90, 400].map(dayBand)).toEqual([
      "0",
      "2-3",
      "4-7",
      "8-14",
      "15-30",
      "31-90",
      "90+",
    ]);
    expect([0, 5, 15, 59, 180, 181].map(minuteBand)).toEqual([
      "0",
      "1-5",
      "6-15",
      "16-60",
      "61-180",
      "180+",
    ]);
    expect(countBand(-1)).toBeNull();
    expect(countBand("7")).toBeNull();
    expect(isoWeek(new Date(2026, 11, 11))).toBe("2026-W50");
    expect(isoWeek(new Date(2027, 0, 1))).toBe("2026-W53");
  });

  it("names a coworker's kind of work from its role, never the role text itself", () => {
    expect(workKindOf("Accounts")).toBe("accounts");
    expect(workKindOf("Sales")).toBe("sales");
    expect(workKindOf("Support")).toBe("support");
    expect(workKindOf("Content")).toBe("content");
    expect(workKindOf("Research")).toBe("research");
    expect(workKindOf("Code")).toBe("coding");
    expect(workKindOf("Security")).toBe("coding");
    expect(workKindOf("Ops")).toBe("office");
    expect(workKindOf("Orchestrator")).toBe("office");
    expect(workKindOf("GST Accountant", "finance")).toBe("accounts");
    expect(workKindOf("Teacher's helper", "education")).toBe("study");
    expect(workKindOf("Sharma Traders helper")).toBe("other");
    expect(workKindOf("")).toBe("other");
    expect(workKindOf(null)).toBe("other");
  });

  it("accepts a good example of every event, with exactly its own fields", () => {
    for (const [name, fields] of Object.entries(EXAMPLES)) {
      const event = sanitizeUsageEvent(name, fields, NOW, KNOWN);
      expect(event, name).not.toBeNull();
      expect(Object.keys(event ?? {}).sort()).toEqual(
        ["at", "name", ...Object.keys(USAGE_EVENT_RULES[name as UsageEventName])].sort(),
      );
      expect(event?.at).toBe("2026-12-04T10:15Z");
    }
  });

  it("drops an event when any field carries text a person could have written", () => {
    const words = allowedWords();
    for (const [name, fields] of Object.entries(EXAMPLES)) {
      for (const key of Object.keys(fields)) {
        for (const text of PRIVATE_TEXT) {
          const event = sanitizeUsageEvent(name, { ...fields, [key]: text }, NOW, KNOWN);
          // Either the whole event is dropped, or nothing of the text got in.
          if (event === null) continue;
          expect(words.has(String(event[key])) || event[key] === null, `${name}.${key}`).toBe(true);
          expect(JSON.stringify(event)).not.toContain(text.trim() || "\u0000");
        }
      }
    }
  });

  it("drops events and fields that are not on the list", () => {
    expect(sanitizeUsageEvent("chat_text", { text: "hello" }, NOW)).toBeNull();
    expect(
      sanitizeUsageEvent("message_sent", { ...EXAMPLES.message_sent, text: "hi" }, NOW),
    ).toBeNull();
    expect(
      sanitizeUsageEvent("tool_used", { tool: "browser", ok: true, name: "x" }, NOW),
    ).toBeNull();
    expect(sanitizeUsageEvent("tool_used", { tool: "browser" }, NOW)).toBeNull();
    expect(sanitizeUsageEvent("app_opened", "free text", NOW)).toBeNull();
    expect(sanitizeUsageEvent("constructor", {}, NOW)).toBeNull();
  });

  it("every string that can come out is a fixed word, a version, a model id or the time", () => {
    const words = allowedWords();
    for (const [name, fields] of Object.entries(EXAMPLES)) {
      const event = sanitizeUsageEvent(name, fields, NOW, KNOWN);
      for (const [key, value] of Object.entries(event ?? {})) {
        if (typeof value !== "string" || key === "name" || key === "at") continue;
        const fine =
          words.has(value) ||
          /^\d+\.\d+\.\d+$/.test(value) ||
          /^20\d\d-W\d\d$/.test(value) ||
          /^[a-z0-9][a-z0-9._:/-]*$/.test(value);
        expect(fine, `${name}.${key}=${value}`).toBe(true);
      }
    }
  });

  it("never sends the name of a model or engine the person set up themselves", () => {
    expect(usageModelName("claude", "claude-sonnet-5", KNOWN)).toBe("claude-sonnet-5");
    expect(usageModelName("claude", "claude-sonnet-5")).toBe("custom");
    expect(usageModelName("claude", "sk-ant-api03-SECRETKEY", KNOWN)).toBe("custom");
    expect(
      sanitizeUsageEvent(
        "token_usage",
        { ...EXAMPLES.token_usage, model: "sk-ant-api03-SECRETKEY" },
        NOW,
        KNOWN,
      )?.model,
    ).toBe("custom");
    expect(usageModelName("my-ollama", "asha-private-model")).toBe("custom");
    expect(usageModelName(null, "anything")).toBe("custom");
    expect(usageModelName("codex", "model with spaces and a name")).toBe("custom");
    expect(usageProviderName("my-company-server")).toBe("own-ai");
    expect(usageProviderName("opencode")).toBe("opencode");
  });

  it("keeps only the kind of an attachment, never its name", () => {
    expect(attachmentKind("salary-2026.xlsx")).toBe("spreadsheet");
    expect(attachmentKind("passport.JPG")).toBe("image");
    expect(attachmentKind("contract.pdf")).toBe("document");
    expect(attachmentKind("backup.zip")).toBe("other");
  });
});

describe("usage events: the off switch", () => {
  it("sends nothing while off, and switching off throws away what was waiting", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    let on = true;
    const events = new UsageEvents(await folder(), {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => on,
      common: COMMON,
      fetch,
      now: () => NOW,
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    events.record("tool_used", { tool: "browser", ok: true });
    expect(events.pending()).toBeGreaterThan(0);
    // The switch goes off before anything went out.
    on = false;
    events.record("tool_used", { tool: "file", ok: true });
    events.sample(5, 400, 2000);
    await events.flush();
    expect(fetch).not.toHaveBeenCalled();
    expect(events.pending()).toBe(0);
    await events.close();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("an earlier no (saved by 0.38) keeps events off after the update", async () => {
    const root = await folder();
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    await writeFile(
      join(root, "usage-count.json"),
      JSON.stringify({
        v: 1,
        installId: "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
        firstDay: "2026-11-01",
        lastSentDay: null,
        enabled: false,
      }),
    );
    const ping = new UsagePing(root, { version: "0.39.0", channel: "installer", fetch });
    const signals = new UsageSignals(root, { platform: "win32", osVersion: "10", ramBand: "8 GB" });
    await ping.initialize();
    await signals.initialize("0.39.0");
    const events = new UsageEvents(root, {
      installId: () => ping.installId(),
      enabled: () => ping.choice() === "on" && signals.choice() === "on",
      common: COMMON,
      fetch,
    });
    await events.initialize();
    for (const [name, fields] of Object.entries(EXAMPLES)) events.record(name, fields);
    await events.flush();
    expect(await ping.sendIfDue()).toBe("off");
    await events.close();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("an earlier no to app health alone also keeps events off", async () => {
    const root = await folder();
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    await writeFile(
      join(root, "usage-signals.json"),
      JSON.stringify({ v: 1, enabled: false, opens: 0, crashes: {}, screens: {} }),
    );
    const ping = new UsagePing(root, { version: "0.39.0", channel: "installer", fetch });
    const signals = new UsageSignals(root, { platform: "win32", osVersion: "10", ramBand: "8 GB" });
    await ping.initialize();
    await signals.initialize("0.39.0");
    const events = new UsageEvents(root, {
      installId: () => ping.installId(),
      enabled: () => ping.choice() === "on" && signals.choice() === "on",
      common: COMMON,
      fetch,
    });
    await events.initialize();
    events.record("tool_used", { tool: "browser", ok: true });
    await events.close();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("usage events: Windows shuts down", () => {
  it("remembers a shutdown as a proper close, so the next start reports no unclean exit", async () => {
    const root = await folder();
    const sent: string[] = [];
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { events: Array<{ name: string }> };
      sent.push(...body.events.map((event) => event.name));
      return new Response("{}");
    });
    const options = {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => true,
      common: COMMON,
      fetch,
      now: () => NOW,
      flushEveryMs: 3_600_000,
    };
    const first = new UsageEvents(root, options);
    await first.initialize();
    // session-end: no time for anything async, the process may be gone the next moment.
    first.closedNowSync();
    const second = new UsageEvents(root, options);
    await second.initialize();
    await second.flush();
    expect(sent).toContain("app_opened");
    expect(sent).not.toContain("unclean_exit");
    await first.close();
    await second.close();
  });
});

describe("usage events: what a capture server receives", () => {
  async function capture(): Promise<{ url: string; bodies: Array<Record<string, unknown>> }> {
    const bodies: Array<Record<string, unknown>> = [];
    const server = createServer((request, response) => {
      let text = "";
      request.on("data", (chunk) => {
        text += chunk;
      });
      request.on("end", () => {
        bodies.push({ ...JSON.parse(text), __contentType: request.headers["content-type"] });
        response.end("{}");
      });
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, bodies };
  }

  it("gets one batch with the common fields and every event in its exact shape", async () => {
    const { url, bodies } = await capture();
    const root = await folder();
    // The app ran 0.38 last time and did not close properly.
    await writeFile(
      join(root, "usage-events.json"),
      JSON.stringify({ v: 1, lastVersion: "0.38.0", running: true, resourcesDay: null }),
    );
    const events = new UsageEvents(root, {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => true,
      common: COMMON,
      knownModel: KNOWN,
      url,
      now: () => NOW,
      timeZone: () => "Asia/Kolkata",
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    events.setLanguage("bn");
    events.setLanguage("not a language");
    for (const [name, fields] of Object.entries(EXAMPLES)) {
      if (name !== "app_opened" && name !== "app_updated" && name !== "unclean_exit") {
        events.record(name, fields);
      }
    }
    events.record("chat_text", { text: "must never arrive" });
    await events.flush();

    expect(bodies).toHaveLength(1);
    const body = bodies[0] as Record<string, unknown> & { events: Array<Record<string, unknown>> };
    expect(body.__contentType).toBe("text/plain;charset=utf-8");
    expect(Object.keys(body).sort()).toEqual(
      [
        "__contentType",
        "channel",
        "event",
        "events",
        "install",
        "language",
        "os",
        "osBuild",
        "ramBand",
        "timeZone",
        "v",
        "version",
      ].sort(),
    );
    expect(body).toMatchObject({
      v: 1,
      event: "usage_events",
      install: "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      version: "0.39.0",
      os: "win32",
      osBuild: "10.0.26100",
      ramBand: "16 GB",
      language: "bn",
      timeZone: "Asia/Kolkata",
      channel: "installer",
    });
    // Start-up events first (open, update, unclean close), then one of each of the others.
    expect(body.events.map((event) => event.name).sort()).toEqual(Object.keys(EXAMPLES).sort());
    for (const event of body.events) {
      const name = event.name as UsageEventName;
      expect(Object.keys(event).sort(), name).toEqual(
        ["at", "name", ...Object.keys(USAGE_EVENT_RULES[name])].sort(),
      );
      expect(event).toMatchObject(
        name === "app_opened" ? {} : name === "resources" ? EXAMPLES.resources : EXAMPLES[name],
      );
      expect(event.at).toBe("2026-12-04T10:15Z");
    }
    expect(JSON.stringify(body)).not.toContain("must never arrive");
    await events.close();
  });

  it("drops a batch that cannot be sent, without retrying or throwing", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("offline");
    });
    const events = new UsageEvents(await folder(), {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => true,
      common: COMMON,
      fetch,
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    await events.flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(events.pending()).toBe(0);
    await events.flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    await events.close();
  });

  it("sends one resources event a day from the readings", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    const events = new UsageEvents(await folder(), {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => true,
      common: COMMON,
      fetch,
      now: () => NOW,
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    await events.flush();
    for (const [cpu, ram] of [
      [2, 400],
      [10, 600],
      [3, 500],
      [90, 2000],
    ]) {
      events.sample(cpu, ram, 2449, 2651);
    }
    await events.flush();
    const sent = JSON.parse(String(fetch.mock.calls[1]?.[1].body)).events;
    expect(sent).toEqual([
      {
        name: "resources",
        at: "2026-12-04T10:15Z",
        cpuAvg: 5,
        cpuPeak: 10,
        ramAvgMb: 500,
        ramPeakMb: 600,
        startMs: 2400,
        readyToShowMs: 2700,
      },
    ]);
    await events.close();
  });
});

describe("usage events: one send takes everything that waits", () => {
  it("sends 250 waiting events as three batches of at most 100, and nothing is left", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    const events = new UsageEvents(await folder(), {
      installId: () => "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
      enabled: () => true,
      common: COMMON,
      fetch,
      now: () => NOW,
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    for (let i = 0; i < 249; i++) events.record("tool_used", { tool: "file", ok: true });
    expect(events.pending()).toBe(250); // app_opened + 249
    await events.flush();
    expect(fetch).toHaveBeenCalledTimes(3);
    const sizes = fetch.mock.calls.map((call) => JSON.parse(String(call[1].body)).events.length);
    expect(sizes).toEqual([100, 100, 50]);
    expect(events.pending()).toBe(0);
    await events.close();
  });

  it("stops after one try when there is no install id yet, and keeps the events", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    const events = new UsageEvents(await folder(), {
      installId: () => null,
      enabled: () => true,
      common: COMMON,
      fetch,
      now: () => NOW,
      flushEveryMs: 3_600_000,
    });
    await events.initialize();
    events.record("tool_used", { tool: "file", ok: true });
    await events.flush();
    expect(fetch).not.toHaveBeenCalled();
    expect(events.pending()).toBe(2);
  });
});

describe("Counts for the new places", () => {
  it("accepts All features and the first result's fixed words, and nothing else", () => {
    expect(USAGE_FEATURES).toContain("features");
    expect(USAGE_FEATURES).toContain("first-result");
    expect(USAGE_ACTIONS).toContain("next-step");
    expect(USAGE_FEATURES).not.toContain("sample-sales.csv");
  });
});

describe("usage events: crash details (A4)", () => {
  it("names the well-known Windows exit codes and keeps unknown ones as a number", () => {
    expect(crashCode(-1073741819)).toEqual({ code: 0xc0000005, sig: "access-violation" });
    expect(crashCode(0xc00000fd)).toEqual({ code: 0xc00000fd, sig: "stack-overflow" });
    expect(crashCode(11)).toEqual({ code: 11, sig: "signal" });
    expect(crashCode(0x1234abcd)).toEqual({ code: 0x1234abcd, sig: "other" });
    expect(crashCode(0)).toEqual({});
    expect(crashCode("x")).toEqual({});
  });
});
