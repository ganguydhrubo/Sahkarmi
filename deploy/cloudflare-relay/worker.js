/**
 * Sahkarmi relay Worker — https://relay.sahkarmi.site/ (Sahkarmi 0.41 and later send here).
 *
 * Why it exists: the Apps Script relay (deploy/apps-script/download-notify) counts usage and hands
 * the events to the analytics service with one outside call per app batch. Google allows about
 * 20,000 such calls a day, which ran out at about 200 copies of the app. This Worker sits in front:
 *
 *   - "usage_events" batches from the app are put in a small queue (a D1 database) and answered at
 *     once. Every 10 minutes the timer hands everything waiting to the Apps Script relay as ONE
 *     "usage_bundle"; the relay counts each batch as before and makes ONE analytics call for all
 *     of them. So Google's limits no longer grow with the number of copies.
 *   - Every other note (daily count, download clicks, site notes, waiting list, goodbye, GET feeds)
 *     goes straight through to the Apps Script relay, unchanged, and its answer comes straight back.
 *   - If the queue is missing or fails, a usage batch also goes straight through, as before 0.41.
 *
 * Nothing is added: the visitor's IP address, headers and cookies are never passed on (the relay
 * gets only the body), and nothing here reads or keeps them.
 *
 * Free-plan room (Cloudflare docs, Dec 2026): 100,000 requests and 100,000 database rows written a
 * day. Each app batch costs one request and two rows (in, then out), so with the app sending once an
 * hour this lasts for about 4,000 copies a day; the paid plan ($5 a month) takes it far beyond.
 *
 * Set-up (Cloudflare dashboard, the account that holds sahkarmi.site) — see README.md.
 */

const RELAY =
  "https://script.google.com/macros/s/AKfycbxEy-lV3Zztk-uh50lldAfo7xVQfK8lEKLsXwf-Y8QjYlteH1mtHtfHGChMQQ9db5s0yA/exec";

const VERSION = "sahkarmi-relay-1";
const MAX_BODY = 256 * 1024; // an app batch is at most 100 small events, far below this
const BUNDLE = 150; // batches handed over in one call
const BUNDLES_PER_RUN = 4; // at most this many calls each 10 minutes
const KEEP_AT_MOST = 60000; // if the relay is down for days, the oldest batches go first
const LEASE_MS = 8 * 60 * 1000; // a second timer run never sends the same batches twice

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS batches (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL)",
];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });
}

/** Passes a body (or a GET with its query) to the Apps Script relay and returns its answer. */
async function passOn(fetcher, method, search, text) {
  try {
    const response = await fetcher(RELAY + (search || ""), {
      method,
      headers: method === "POST" ? { "content-type": "text/plain;charset=utf-8" } : {},
      body: method === "POST" ? text : undefined,
      redirect: "follow",
    });
    const answer = await response.text();
    return new Response(answer, {
      status: response.status,
      headers: {
        "content-type": response.headers.get("content-type") || "application/json",
        "access-control-allow-origin": "*",
      },
    });
  } catch {
    return json({ ok: false, error: "relay unreachable" }, 502);
  }
}

async function ensureSchema(db) {
  for (const sql of SCHEMA) await db.prepare(sql).run();
}

async function queue(db, text) {
  try {
    await db.prepare("INSERT INTO batches (body) VALUES (?)").bind(text).run();
  } catch (error) {
    if (!/no such table/i.test(String(error && error.message))) throw error;
    await ensureSchema(db);
    await db.prepare("INSERT INTO batches (body) VALUES (?)").bind(text).run();
  }
}

async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST",
        "access-control-allow-headers": "content-type",
      },
    });
  }
  if (url.pathname === "/ping") return new Response(VERSION);
  if (request.method === "GET") return passOn(fetcher, "GET", url.search, null);
  if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);

  const text = await request.text();
  if (text.length > MAX_BODY) return json({ ok: false, error: "too large" }, 413);
  let data;
  try {
    data = JSON.parse(text || "{}");
  } catch {
    return json({ ok: false, error: "bad json" });
  }
  // A bundle is made only by this Worker; one from outside is refused so the queue cannot be skipped.
  if (data && data.event === "usage_bundle")
    return json({ ok: false, error: "unexpected payload" });
  if (data && data.event === "usage_events" && data.v === 1 && env && env.DB) {
    try {
      await queue(env.DB, text);
      return json({ ok: true, queued: true });
    } catch {
      // The queue failed: send it straight on, as before 0.41.
    }
  }
  return passOn(fetcher, "POST", "", text);
}

/** The timer: hands what waits to the Apps Script relay, BUNDLE batches per call. */
async function drain(env, fetcher = fetch, now = Date.now()) {
  const db = env && env.DB;
  if (!db) return { sent: 0 };
  await ensureSchema(db);
  const lease = await db.prepare("SELECT v FROM meta WHERE k = 'lease'").first();
  if (lease && now - Number(lease.v) < LEASE_MS) return { sent: 0, busy: true };
  await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('lease', ?)").bind(now).run();
  let sent = 0;
  try {
    // A long outage: keep only the newest KEEP_AT_MOST batches (reads two rows, not the table).
    const span = await db.prepare("SELECT MIN(id) AS lo, MAX(id) AS hi FROM batches").first();
    if (span && span.hi !== null && span.hi - span.lo + 1 > KEEP_AT_MOST) {
      await db
        .prepare("DELETE FROM batches WHERE id <= ?")
        .bind(span.hi - KEEP_AT_MOST)
        .run();
    }
    for (let round = 0; round < BUNDLES_PER_RUN; round++) {
      const { results } = await db
        .prepare("SELECT id, body FROM batches ORDER BY id LIMIT ?")
        .bind(BUNDLE)
        .all();
      if (!results || results.length === 0) break;
      const body = `{"v":1,"event":"usage_bundle","batches":[${results.map((r) => r.body).join(",")}]}`;
      let ok = false;
      try {
        const response = await fetcher(RELAY, {
          method: "POST",
          headers: { "content-type": "text/plain;charset=utf-8" },
          body,
          redirect: "follow",
        });
        const answer = await response.json().catch(() => null);
        ok = response.ok && answer !== null && answer.ok === true;
      } catch {
        ok = false;
      }
      if (!ok) break; // kept for the next run
      const last = results[results.length - 1].id;
      await db.prepare("DELETE FROM batches WHERE id <= ?").bind(last).run();
      sent += results.length;
      if (results.length < BUNDLE) break;
    }
  } finally {
    await db.prepare("DELETE FROM meta WHERE k = 'lease'").run();
  }
  return { sent };
}

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (_event, env, ctx) => ctx.waitUntil(drain(env)),
};
