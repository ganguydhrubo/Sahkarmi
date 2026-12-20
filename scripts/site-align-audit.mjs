// Alignment audit: on every page of the sitemap, at 1366 and 375 wide, where do the header, the
// first heading and the footer start and end, and does anything stick out sideways?
// Needs the preview server on 4267 and a headless Chrome with --remote-debugging-port.
// Usage: node scripts/site-align-audit.mjs <chrome-port> <out.json> [path ...]
import { readFileSync, writeFileSync } from "node:fs";

const [port, outFile, ...only] = process.argv.slice(2);
const origin = "http://127.0.0.1:4267";
const paths = only.length
  ? only
  : [
      ...readFileSync("website/sitemap.xml", "utf8").matchAll(
        /<loc>https:\/\/sahkarmi\.site([^<]*)<\/loc>/g,
      ),
    ].map((m) => m[1] || "/");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const waiting = new Map();
let loaded = false;
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
  } else if (m.method === "Page.loadEventFired") loaded = true;
};
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++seq;
    waiting.set(id, (m) => (m.error ? rej(new Error(m.error.message)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send(
  "Emulation.setEmulatedMedia",
  { features: [{ name: "prefers-reduced-motion", value: "reduce" }] },
  sessionId,
);
const probe = `(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(innerWidth - r.right)]; };
  const inner = (root) => { if (!root) return null; const w = root.querySelector(".wrap") || root; const kids = [...w.children].filter((k) => k.getClientRects().length); if (!kids.length) return box(w);
    const l = Math.min(...kids.map((k) => k.getBoundingClientRect().left)), r = Math.max(...kids.map((k) => k.getBoundingClientRect().right)); return [Math.round(l), Math.round(innerWidth - r)]; };
  const wide = [...document.querySelectorAll("body *")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 2 && getComputedStyle(el).position !== "fixed" && !el.closest("[aria-hidden=true],.marquee-track,.try-view,svg"); }).slice(0, 3).map((el) => el.tagName + "." + String(el.className.baseVal ?? el.className).slice(0, 30));
  return JSON.stringify({ header: inner(document.querySelector("body>header,header")), h1: box(document.querySelector("main h1,h1")), footer: inner(document.querySelector("footer")), overflow: document.documentElement.scrollWidth - innerWidth, wide });
})()`;
const rows = [];
for (const path of paths) {
  const row = { path };
  for (const width of [1366, 375]) {
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width, height: width === 375 ? 667 : 768, deviceScaleFactor: 1, mobile: width === 375 },
      sessionId,
    );
    loaded = false;
    await send("Page.navigate", { url: origin + path }, sessionId);
    const start = Date.now();
    while (!loaded && Date.now() - start < 15000) await pause(50);
    await pause(700);
    row[width] = JSON.parse(
      (await send("Runtime.evaluate", { expression: probe, returnByValue: true }, sessionId)).result
        .value,
    );
  }
  rows.push(row);
}
writeFileSync(outFile, JSON.stringify(rows, null, 1));
// Summary: the distinct patterns of left edges at 1366, and every page with sideways overflow.
const patterns = new Map();
for (const r of rows) {
  const d = r[1366];
  const key = `header ${d.header?.[0]} | h1 ${d.h1?.[0]} | footer ${d.footer?.[0]}`;
  patterns.set(key, [...(patterns.get(key) ?? []), r.path]);
}
for (const [key, list] of [...patterns].sort((a, b) => b[1].length - a[1].length))
  console.log(String(list.length).padStart(4), key, " e.g.", list.slice(0, 3).join(" "));
for (const r of rows)
  for (const w of [1366, 375])
    if (r[w].overflow > 1) console.log("OVERFLOW", w, r.path, r[w].overflow, r[w].wide.join(" | "));
await send("Target.closeTarget", { targetId });
ws.close();
