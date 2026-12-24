// Tests for the usage part of the Apps Script relay (Code.gs), run with plain Node:
//
//   node --test deploy/apps-script/download-notify/usage-relay.test.mjs
//
// Code.gs is loaded into a sandbox with stand-ins for the Google services it calls. Every fetch
// the relay makes, every row it appends to a Sheet, every script property it writes and every log
// line is recorded, so the tests can prove what leaves the relay and what never does.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const CODE = readFileSync(join(here, "Code.gs"), "utf8");

/** A fresh relay with its own in-memory properties, fetch log, sheet rows and logger. */
function relay(properties = {}) {
  const store = new Map(
    Object.entries({ MAIL_TO: "owner@example.test", POSTHOG_KEY: "phc_test", ...properties }),
  );
  const fetches = [];
  const rows = [];
  const logs = [];
  const sheets = [];
  const props = {
    getProperty: (key) => (store.has(key) ? store.get(key) : null),
    setProperty: (key, value) => {
      store.set(key, String(value));
    },
    deleteProperty: (key) => {
      store.delete(key);
    },
    getProperties: () => Object.fromEntries(store),
    getKeys: () => [...store.keys()],
  };
  const digest = (value) => [...createHash("sha256").update(String(value), "utf8").digest()];
  const sandbox = {
    PropertiesService: { getScriptProperties: () => props },
    LockService: {
      getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }),
    },
    UrlFetchApp: {
      fetch(url, options) {
        fetches.push({ url, options, body: JSON.parse(options.payload) });
        return { getResponseCode: () => 200, getContentText: () => "{}" };
      },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "SHA_256" },
      computeDigest: (_algorithm, value) => digest(value),
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes.map((b) => b & 255)).toString("base64url"),
      base64Encode: (bytes) => Buffer.from(bytes.map((b) => b & 255)).toString("base64"),
      formatDate: (date) => date.toISOString().slice(0, 10),
    },
    Session: { getScriptTimeZone: () => "Asia/Kolkata" },
    SpreadsheetApp: {
      openById(id) {
        sheets.push(id);
        return { getSheets: () => [{ appendRow: (row) => rows.push(row) }] };
      },
    },
    Logger: { log: (line) => logs.push(String(line)) },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (text) => ({
        text,
        setMimeType() {
          return this;
        },
      }),
    },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail() {} },
    Date,
    JSON,
    Math,
    Number,
    String,
    Object,
    Array,
    RegExp,
    isFinite,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(CODE, context, { filename: "Code.gs" });
  return {
    context,
    store,
    fetches,
    rows,
    sheets,
    logs,
    /** Posts one JSON body as the web app would receive it and returns the parsed answer. */
    post(body) {
      const out = context.doPost({ postData: { contents: JSON.stringify(body) } });
      return JSON.parse(out.text);
    },
    /** Everything the relay wrote anywhere, as one string, for "never appears" checks. */
    everythingStored() {
      return JSON.stringify([...store.entries()]) + JSON.stringify(logs);
    },
    everythingSent() {
      return JSON.stringify(fetches);
    },
  };
}

const INSTALL = "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e";

/** One batch from one copy, as src/backend/usage-events.ts sends it. */
function batch(events, extra = {}) {
  return {
    v: 1,
    event: "usage_events",
    install: INSTALL,
    version: "0.41.0",
    os: "win32",
    osBuild: "10.0.26100",
    ramBand: "16 GB",
    language: "bn",
    timeZone: "Asia/Kolkata",
    channel: "installer",
    events: events.map((event) => ({ at: "2026-12-04T10:15Z", ...event })),
    ...extra,
  };
}

/**
 * One good example of every event, copied from src/backend/usage-events.test.ts (EXAMPLES) in the
 * app repository. Keep the two in step when the contract changes.
 */
const EXAMPLES = {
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
  handson_opened: { via: "shortcut", mode: "local" },
  handson_first_action: { kind: "instant" },
  resources: { cpuAvg: 3, cpuPeak: 41, ramAvgMb: 512, ramPeakMb: 901, startMs: 2400 },
  first_answer: { seconds: 12, provider: "claude" },
  task_rated: { good: true, kind: "content" },
  auto_run: { what: "schedule", ok: true },
  thing_changed: { thing: "schedule", state: "added", from: "offer" },
  approval_decided: { decision: "allow", tool: "payment" },
  update_step: {
    step: "install-failed",
    reason: "installer-code",
    where: "install",
    code: 7,
    way: "on-quit",
    hours: 3,
  },
  install_source: {
    via: "link",
    src: "youtube",
    medium: "video",
    campaign: "dec-launch",
    ref: "k7x2p9q1",
  },
  sponsor_shown: { sponsor: "example-one", place: "home" },
  sponsor_clicked: { sponsor: "example-one", place: "help" },
  sponsor_closed: { sponsor: "example-one", place: "connections" },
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

/** The same events with every optional 0.41 field filled as well. */
const EXAMPLES_041 = {
  provider_connected: {
    provider: "own-ai",
    plan: "own-key",
    place: "settings",
    state: "added",
    company: "openrouter",
  },
  message_sent: { count: 1, image: 0, document: 1, spreadsheet: 0, other: 0, start: "voice" },
  turn_completed: {
    outcome: "success",
    totalMs: 12_000,
    firstOutputMs: 700,
    tools: 3,
    provider: "claude",
    model: "claude-sonnet-5",
    kind: "accounts",
    source: "schedule",
    coworker: "template",
    mode: "careful",
    files_made: 2,
    approvals: 1,
  },
  feature_used: { feature: "board", action: "card-moved" },
  question_answered: { id: "q2", choice: 3 },
};

/** Things a person could have typed, named or opened. None of it may ever leave the relay. */
const PRIVATE_TEXT = [
  "Write the Q3 invoice for Sharma Traders",
  "C:\\Users\\Asha\\Documents\\salary-2026.xlsx",
  "asha@example.com",
  "sk-ant-api03-SECRETKEY",
  "My Company Assistant",
  "https://bank.example/login?user=asha",
  "mcp__acme_internal__delete_customer",
];

/** The property name the relay uses for an event field (snake_case; a few carry a unit). */
function propertyName(name, field) {
  const special = {
    "app_updated.from": "from_version",
    "app_updated.to": "to_version",
    "message_sent.image": "attached_image",
    "message_sent.document": "attached_document",
    "message_sent.spreadsheet": "attached_spreadsheet",
    "message_sent.other": "attached_other",
    "turn_completed.totalMs": "duration_ms",
    "token_usage.input": "input_tokens",
    "token_usage.cached": "cached_tokens",
    "token_usage.output": "output_tokens",
  };
  return special[`${name}.${field}`] ?? field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

function keptEvent(r, name, fields) {
  const answer = r.post(batch([{ name, ...fields }]));
  assert.deepEqual(answer, { ok: true, kept: 1 }, `${name} is kept`);
  assert.equal(r.fetches.length, 1, `${name}: one analytics call per batch`);
  const sent = r.fetches[0].body;
  assert.equal(sent.api_key, "phc_test");
  assert.equal(sent.batch.length, 1);
  const event = sent.batch[0];
  assert.equal(event.event, name);
  assert.equal(event.timestamp, "2026-12-04T10:15:00Z");
  assert.notEqual(event.distinct_id, INSTALL, "the install id itself is never sent");
  assert.match(event.distinct_id, /^[A-Za-z0-9_-]{12}$/);
  return event;
}

test("(a) every example event is kept and forwarded with each of its fields", () => {
  for (const [name, fields] of Object.entries(EXAMPLES)) {
    const r = relay();
    const event = keptEvent(r, name, fields);
    for (const [field, value] of Object.entries(fields)) {
      const got = event.properties[propertyName(name, field)];
      if (typeof value === "number") assert.equal(got ?? 0, value, `${name}.${field}`);
      else assert.equal(got, value, `${name}.${field}`);
    }
    assert.deepEqual(event.properties, {
      ...event.properties,
      app_version: "0.41.0",
      os: "win32",
      channel: "installer",
      language: "bn",
      ram: "16 GB",
      country: "India",
      source: "desktop",
    });
    // The day's totals count the event under its name and hold no copy id.
    const day = new Date().toISOString().slice(0, 10);
    const use = JSON.parse(r.store.get(`dauUse:${day}`));
    assert.equal(use.events[name], 1, `${name} counted for the day`);
    assert.equal(r.everythingStored().includes(INSTALL), false);
    assert.equal(r.everythingSent().includes(INSTALL), false);
  }
});

test("(a) the 0.41 fields are forwarded too, and the person record is set", () => {
  for (const [name, fields] of Object.entries(EXAMPLES_041)) {
    const r = relay();
    const event = keptEvent(r, name, fields);
    for (const [field, value] of Object.entries(fields)) {
      const got = event.properties[propertyName(name, field)];
      if (typeof value === "number") assert.equal(got ?? 0, value, `${name}.${field}`);
      else assert.equal(got, value, `${name}.${field}`);
    }
  }
  // $set: provider_connected, install_source, app_active and the first three questions.
  let r = relay();
  assert.deepEqual(
    keptEvent(r, "provider_connected", EXAMPLES_041.provider_connected).properties.$set,
    {
      provider: "own-ai",
      plan: "own-key",
      company: "openrouter",
    },
  );
  r = relay();
  assert.deepEqual(keptEvent(r, "install_source", EXAMPLES.install_source).properties.$set, {
    via: "link",
    src: "youtube",
    medium: "video",
    campaign: "dec-launch",
    ref: "k7x2p9q1",
  });
  r = relay();
  assert.deepEqual(
    keptEvent(r, "app_active", EXAMPLES.app_active).properties.$set,
    EXAMPLES.app_active,
  );
  r = relay();
  assert.deepEqual(keptEvent(r, "question_answered", { id: "q2", choice: 3 }).properties.$set, {
    q2: 3,
  });
  r = relay();
  assert.equal(
    keptEvent(r, "question_answered", { id: "q4", choice: 2 }).properties.$set,
    undefined,
  );
  r = relay();
  assert.equal(keptEvent(r, "tool_used", EXAMPLES.tool_used).properties.$set, undefined);
});

test("(a) the day's totals stay compact for app_active (a few bands only)", () => {
  const r = relay();
  r.post(batch([{ name: "app_active", ...EXAMPLES.app_active }]));
  const day = new Date().toISOString().slice(0, 10);
  const use = JSON.parse(r.store.get(`dauUse:${day}`));
  assert.equal(use.activeCopies, 1);
  assert.deepEqual(use.activeCoworkers, { "4-10": 1 });
  assert.deepEqual(use.activePhone, { yes: 1 });
  assert.deepEqual(use.activeDays, { "8-14": 1 });
  assert.equal(use.sessions, undefined);
  assert.ok(JSON.stringify(use).length < 1500);
});

test("(b) free text in any field never reaches the analytics service or a stored property", () => {
  const all = {
    ...EXAMPLES,
    ...Object.fromEntries(Object.entries(EXAMPLES_041).map(([k, v]) => [`${k}`, v])),
  };
  let checks = 0;
  for (const [name, fields] of Object.entries(all)) {
    for (const key of [...Object.keys(fields), "text", "at"]) {
      for (const text of PRIVATE_TEXT) {
        const r = relay();
        const answer = r.post(batch([{ name, ...fields, [key]: text }]));
        assert.equal(answer.ok, true);
        const needle = text.trim();
        assert.equal(
          r.everythingSent().includes(needle),
          false,
          `${name}.${key} = ${text} was sent`,
        );
        assert.equal(
          r.everythingStored().includes(needle),
          false,
          `${name}.${key} = ${text} was stored`,
        );
        // An event with a lower-cased key as model must come out as "custom", never the key.
        assert.equal(r.everythingSent().toLowerCase().includes("secretkey"), false);
        checks += 1;
      }
    }
  }
  assert.ok(checks > 500, `ran ${checks} checks`);
});

test("(b) free text in the event name or in the batch's common fields is dropped", () => {
  for (const text of PRIVATE_TEXT) {
    let r = relay();
    assert.deepEqual(r.post(batch([{ name: text, count: 1 }])), { ok: true, kept: 0 });
    assert.equal(r.fetches.length, 0);
    assert.equal(r.everythingStored().includes(text.trim()), false);
    r = relay();
    r.post(
      batch([{ name: "app_opened" }], {
        version: text,
        os: text,
        osBuild: text,
        ramBand: text,
        language: text,
        timeZone: text,
        channel: text,
        install: text,
      }),
    );
    assert.equal(
      r.everythingSent().includes(text.trim()),
      false,
      `common field = ${text} was sent`,
    );
    assert.equal(
      r.everythingStored().includes(text.trim()),
      false,
      `common field = ${text} was stored`,
    );
  }
  // Names that every object has are not events either.
  const r = relay();
  assert.deepEqual(r.post(batch([{ name: "constructor" }, { name: "toString" }])), {
    ok: true,
    kept: 0,
  });
  assert.equal(r.fetches.length, 0);
});

test("(c) the waiting list email goes to the Sheet only", () => {
  const email = "asha.sharma+pro@example.com";
  let r = relay({ WAITLIST_SHEET_ID: "sheet-1" });
  assert.deepEqual(r.post({ v: 1, event: "waitlist", email, language: "hi", version: "0.41.0" }), {
    ok: true,
  });
  assert.equal(r.rows.length, 1);
  assert.deepEqual(r.sheets, ["sheet-1"]);
  assert.match(r.rows[0][0], /^20\d\d-\d\d-\d\dT/);
  // Rows come from the sandbox realm, so they are copied before comparing.
  assert.deepEqual(Array.from(r.rows[0]).slice(1), [email, "hi", "0.41.0"]);
  assert.equal(r.fetches.length, 0, "nothing goes to the analytics service");
  assert.equal(
    r.everythingStored().includes(email),
    false,
    "the email is in no script property or log",
  );
  assert.equal(r.everythingStored().includes("asha"), false);

  // Unknown language and odd version are blanked, the row is still kept.
  r = relay({ WAITLIST_SHEET_ID: "sheet-1" });
  assert.deepEqual(r.post({ v: 1, event: "waitlist", email, language: "xx", version: "latest" }), {
    ok: true,
  });
  assert.deepEqual(Array.from(r.rows[0]).slice(1), [email, "", ""]);

  // Bad addresses are refused and nothing is written anywhere.
  for (const bad of [
    "",
    "asha",
    "asha@",
    "@example.com",
    "a b@example.com",
    `${"a".repeat(250)}@example.com`,
    42,
  ]) {
    r = relay({ WAITLIST_SHEET_ID: "sheet-1" });
    assert.deepEqual(r.post({ v: 1, event: "waitlist", email: bad }), {
      ok: false,
      error: "bad email",
    });
    assert.equal(r.rows.length, 0);
    assert.equal(r.fetches.length, 0);
  }

  // Without the Sheet id the relay says so and keeps nothing.
  r = relay();
  assert.deepEqual(r.post({ v: 1, event: "waitlist", email }), {
    ok: false,
    error: "waitlist not set up",
  });
  assert.equal(r.rows.length, 0);
  assert.equal(r.everythingStored().includes(email), false);
});

test("(d) goodbye: a listed reason is counted and forwarded, anything else is dropped", () => {
  let r = relay();
  assert.deepEqual(r.post({ v: 1, event: "goodbye", reason: "too-slow" }), { ok: true });
  assert.equal(r.fetches.length, 1);
  const sent = r.fetches[0].body.batch;
  assert.equal(sent.length, 1);
  assert.equal(sent[0].event, "goodbye");
  assert.equal(sent[0].distinct_id, "anonymous-goodbye");
  assert.equal(sent[0].properties.reason, "too-slow");
  assert.equal(sent[0].properties.source, "website");
  const day = new Date().toISOString().slice(0, 10);
  assert.deepEqual(JSON.parse(r.store.get(`dauUse:${day}`)).goodbye, { "too-slow": 1 });

  for (const bad of [
    "I hated it",
    "",
    "constructor",
    7,
    null,
    undefined,
    "Too-Slow",
    PRIVATE_TEXT[0],
  ]) {
    r = relay();
    assert.deepEqual(r.post({ v: 1, event: "goodbye", reason: bad }), {
      ok: false,
      error: "unexpected payload",
    });
    assert.equal(r.fetches.length, 0);
    assert.equal(r.store.has(`dauUse:${day}`), false);
  }
});

test("(e) a batch with only the old 0.40 fields still works", () => {
  const r = relay();
  const old = [
    "app_opened",
    "app_updated",
    "setup_step",
    "provider_connected",
    "message_sent",
    "turn_completed",
    "token_usage",
    "feature_used",
    "tool_used",
    "limit_reached",
    "unclean_exit",
    "crash",
    "resources",
  ];
  const answer = r.post(
    batch(
      old.map((name) => ({ name, ...EXAMPLES[name] })),
      { version: "0.40.0" },
    ),
  );
  assert.deepEqual(answer, { ok: true, kept: old.length });
  assert.equal(r.fetches.length, 1, "one analytics call for the whole batch");
  assert.deepEqual(
    r.fetches[0].body.batch.map((e) => e.event),
    old,
  );
  for (const event of r.fetches[0].body.batch) {
    assert.equal(event.properties.app_version, "0.40.0");
    // Only the engine choice goes on the person record from an old batch.
    if (event.event === "provider_connected") {
      assert.deepEqual(event.properties.$set, { provider: "claude", plan: "plan" });
    } else {
      assert.equal(event.properties.$set, undefined, `${event.event} sets nothing on the person`);
    }
  }
  // Old 0.40 feature words are still fine.
  assert.equal(r.fetches[0].body.batch[7].properties.feature, "knowledge");
});

test("(f) one analytics call per app batch, whatever the batch holds", () => {
  const r = relay();
  const events = Object.entries({ ...EXAMPLES, ...EXAMPLES_041 }).map(([name, fields]) => ({
    name,
    ...fields,
  }));
  const answer = r.post(batch(events));
  assert.equal(answer.kept, events.length);
  assert.equal(r.fetches.length, 1);
  assert.equal(r.fetches[0].url, "https://eu.i.posthog.com/batch/");
  assert.equal(r.fetches[0].body.batch.length, events.length);
  // And none at all without the analytics key.
  const quiet = relay({ POSTHOG_KEY: null });
  quiet.store.delete("POSTHOG_KEY");
  assert.equal(quiet.post(batch(events)).kept, events.length);
  assert.equal(quiet.fetches.length, 0);
});

test("(g) a bundle from the Cloudflare relay counts every batch and makes ONE analytics call", () => {
  const r = relay();
  const other = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
  const answer = r.post({
    v: 1,
    event: "usage_bundle",
    batches: [
      batch([{ name: "app_opened" }]),
      batch([{ name: "app_opened" }, { name: "app_closed" }], { install: other }),
      { v: 1, event: "waitlist", email: "someone@example.test" }, // not a usage batch: skipped
      batch([{ name: "app_opened" }], { install: "not-an-id" }), // counted, never forwarded
    ],
  });
  assert.equal(answer.ok, true);
  assert.equal(answer.batches, 3);
  assert.equal(r.fetches.length, 1);
  const sent = r.fetches[0].body.batch;
  assert.equal(new Set(sent.map((e) => e.distinct_id)).size, 2);
  assert.equal(r.rows.length, 0); // the waiting list entry inside a bundle never reaches the Sheet
  assert.ok(!r.everythingSent().includes(other));
  // The day's totals saw all three batches, as if each copy had sent its own.
  const day = [...r.store.keys()].find((k) => k.startsWith("dauUse:"));
  assert.equal(JSON.parse(r.store.get(day)).batches, 3);
});

test("(g) an empty or oversized bundle is safe", () => {
  const r = relay();
  assert.equal(r.post({ v: 1, event: "usage_bundle", batches: [] }).batches, 0);
  assert.equal(r.fetches.length, 0);
  const many = Array.from({ length: 400 }, () => batch([{ name: "app_opened" }]));
  assert.equal(r.post({ v: 1, event: "usage_bundle", batches: many }).batches, 300);
  assert.equal(r.fetches.length, 1);
});

test("(h) the daily mail lists the waiting list of the last 24 hours, read from the Sheet", () => {
  const mails = [];
  const now = Date.now();
  const rows = [
    [new Date(now - 30 * 3600e3).toISOString(), "old@example.com", "en"],
    [new Date(now - 2 * 3600e3).toISOString(), "new1@example.com", "hi"],
    [new Date(now - 1 * 3600e3).toISOString(), "new2@example.com", ""],
  ];
  const r = relay({ WAITLIST_SHEET_ID: "sheet-9" });
  r.context.MailApp = { getRemainingDailyQuota: () => 100, sendEmail: (m) => mails.push(m) };
  r.context.SpreadsheetApp = {
    openById: () => ({
      getSheets: () => [
        {
          getLastRow: () => rows.length,
          getRange: (a, _b, n) => ({ getValues: () => rows.slice(a - 1, a - 1 + n) }),
        },
      ],
    }),
  };
  r.context.sendDailyDigest();
  assert.equal(mails.length, 1);
  assert.match(mails[0].subject, /2 new today/);
  assert.ok(mails[0].body.includes("new1@example.com (hi)"));
  assert.ok(mails[0].body.includes("new2@example.com"));
  assert.ok(!mails[0].body.includes("old@example.com"));
  assert.equal(
    r.everythingStored().includes("new1@example.com"),
    false,
    "the emails stay only in the Sheet",
  );
});
