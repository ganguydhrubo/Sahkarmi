import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachmentKind,
  sanitizeUsageEvent,
  USAGE_EVENT_RULES,
  type UsageEventName,
  UsageEvents,
  usageModelName,
  usageProviderName,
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
  crash: { process: "gpu", reason: "crashed" },
  resources: { cpuAvg: 3, cpuPeak: 41, ramAvgMb: 512, ramPeakMb: 901, startMs: 2400 },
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
    for (const rules of Object.values(USAGE_EVENT_RULES)) {
      for (const rule of Object.values(rules) as Array<{ kind: string }>) {
        expect(["int", "bool", "version", "word", "model"]).toContain(rule.kind);
      }
    }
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
      events.sample(cpu, ram, 2449);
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
      },
    ]);
    await events.close();
  });
});
