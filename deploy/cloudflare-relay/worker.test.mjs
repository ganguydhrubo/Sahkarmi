// Tests for the relay Worker, run with plain Node (22.5 or later, for node:sqlite):
//
//   node --test deploy/cloudflare-relay/worker.test.mjs
//
// The D1 database is stood in for by Node's own SQLite with D1's small API, so the real SQL runs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

// worker.js exports only its default handler (the dashboard wants nothing else); the tests reach
// the parts by loading the same text with one extra export line.
const source = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
const { drain, handle, RELAY, VERSION } = await import(
  `data:text/javascript,${encodeURIComponent(`${source}\nexport { drain, handle, RELAY, VERSION };`)}`
);

/** D1's prepare().bind().run()/all()/first() over an in-memory SQLite. */
function d1() {
  const sqlite = new DatabaseSync(":memory:");
  let writes = 0;
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    async run() {
      const info = sqlite.prepare(sql).run(...args);
      // SQLite repeats the last count after CREATE TABLE; D1 counts only rows really written.
      if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)) writes += Number(info.changes || 0);
      return { success: true };
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...args) };
    },
    async first() {
      return sqlite.prepare(sql).get(...args) ?? null;
    },
  });
  return {
    prepare: (sql) => statement(sql),
    count: () => {
      try {
        return sqlite.prepare("SELECT COUNT(*) AS n FROM batches").get().n;
      } catch {
        return 0; // the table is made on first use
      }
    },
    writes: () => writes,
  };
}

/** A stand-in for the Apps Script relay that records every call. */
function relay(answer = { ok: true }) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method, headers: init.headers || {}, body: init.body });
    return new Response(JSON.stringify(typeof answer === "function" ? answer(init) : answer), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, fetcher };
}

const batch = (n = 1) =>
  JSON.stringify({
    v: 1,
    event: "usage_events",
    install: "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e",
    version: "0.41.0",
    events: Array.from({ length: n }, () => ({ name: "app_opened" })),
  });

const post = (body, headers = {}) =>
  new Request("https://relay.sahkarmi.site/", { method: "POST", body, headers });

test("ping answers with the Worker's version", async () => {
  const res = await handle(new Request("https://relay.sahkarmi.site/ping"), {});
  assert.equal(await res.text(), VERSION);
});

test("a usage batch is queued and answered at once, with no call to Google", async () => {
  const db = d1();
  const r = relay();
  const res = await handle(post(batch()), { DB: db }, r.fetcher);
  assert.deepEqual(await res.json(), { ok: true, queued: true });
  assert.equal(r.calls.length, 0);
  assert.equal(db.count(), 1);
});

test("every other note goes straight through with only its body, and the answer comes back", async () => {
  const db = d1();
  const r = relay({ ok: true, digest: true });
  const body = JSON.stringify({ v: 1, event: "app_active", install: "x" });
  const res = await handle(
    post(body, {
      "cf-connecting-ip": "203.0.113.9",
      cookie: "a=b",
      "x-forwarded-for": "203.0.113.9",
    }),
    { DB: db },
    r.fetcher,
  );
  assert.deepEqual(await res.json(), { ok: true, digest: true });
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].url, RELAY);
  assert.equal(r.calls[0].body, body);
  assert.ok(!JSON.stringify(r.calls).includes("203.0.113.9"));
  assert.ok(!JSON.stringify(r.calls).includes("a=b"));
  assert.equal(db.count(), 0);
});

test("GET feeds pass through with their query", async () => {
  const r = relay({ places: {} });
  await handle(new Request("https://relay.sahkarmi.site/?feed=map"), {}, r.fetcher);
  assert.equal(r.calls[0].url, `${RELAY}?feed=map`);
  assert.equal(r.calls[0].method, "GET");
});

test("without a queue a usage batch goes straight through, as before 0.41", async () => {
  const r = relay();
  await handle(post(batch()), {}, r.fetcher);
  assert.equal(r.calls.length, 1);
});

test("a bundle sent from outside is refused", async () => {
  const r = relay();
  const res = await handle(
    post(JSON.stringify({ v: 1, event: "usage_bundle", batches: [] })),
    { DB: d1() },
    r.fetcher,
  );
  assert.equal((await res.json()).ok, false);
  assert.equal(r.calls.length, 0);
});

test("bad JSON and oversized bodies are refused without a call", async () => {
  const r = relay();
  assert.equal(
    (await (await handle(post("{nope"), { DB: d1() }, r.fetcher)).json()).error,
    "bad json",
  );
  assert.equal((await handle(post("x".repeat(300 * 1024)), { DB: d1() }, r.fetcher)).status, 413);
  assert.equal(r.calls.length, 0);
});

test("the timer hands 400 waiting batches over in 3 calls and empties the queue", async () => {
  const db = d1();
  const r = relay();
  for (let i = 0; i < 400; i++) await handle(post(batch()), { DB: db }, r.fetcher);
  const result = await drain({ DB: db }, r.fetcher);
  assert.equal(result.sent, 400);
  assert.equal(r.calls.length, 3);
  const sizes = r.calls.map((c) => JSON.parse(c.body).batches.length);
  assert.deepEqual(sizes, [150, 150, 100]);
  assert.equal(JSON.parse(r.calls[0].body).event, "usage_bundle");
  assert.equal(db.count(), 0);
});

test("when the relay fails, nothing is lost: the batches wait for the next run", async () => {
  const db = d1();
  for (let i = 0; i < 5; i++) await handle(post(batch()), { DB: db });
  const down = relay({ ok: false, error: "relay not configured" });
  assert.equal((await drain({ DB: db }, down.fetcher)).sent, 0);
  assert.equal(db.count(), 5);
  const thrown = async () => {
    throw new Error("network");
  };
  assert.equal((await drain({ DB: db }, thrown)).sent, 0);
  assert.equal(db.count(), 5);
  assert.equal((await drain({ DB: db }, relay().fetcher)).sent, 5);
  assert.equal(db.count(), 0);
});

test("two timer runs at once never send the same batches twice", async () => {
  const db = d1();
  for (let i = 0; i < 3; i++) await handle(post(batch()), { DB: db });
  const now = Date.now();
  await db
    .prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL)")
    .run();
  await db
    .prepare("INSERT INTO meta (k, v) VALUES ('lease', ?)")
    .bind(now - 60_000)
    .run();
  const r = relay();
  assert.equal((await drain({ DB: db }, r.fetcher, now)).busy, true);
  assert.equal(r.calls.length, 0);
  // An old lease (a run that died) does not block for ever.
  assert.equal((await drain({ DB: db }, r.fetcher, now + 10 * 60_000)).sent, 3);
});

test("an empty queue costs no call; each batch costs two row writes in all", async () => {
  const db = d1();
  const r = relay();
  assert.equal((await drain({ DB: db }, r.fetcher)).sent, 0);
  assert.equal(r.calls.length, 0);
  const before = db.writes();
  for (let i = 0; i < 10; i++) await handle(post(batch()), { DB: db });
  await drain({ DB: db }, r.fetcher);
  // 10 in + 10 out + the lease (in and out) = 22
  assert.equal(db.writes() - before, 22);
});
