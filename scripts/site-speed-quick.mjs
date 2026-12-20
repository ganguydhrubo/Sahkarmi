// Slow-phone first-view measurement (same profile as SPEED.md): 375 x 667, CPU 4x slower, 150 ms latency,
// 200,000 bytes/s down, 75,000 up, cache off, three cold visits per page, middle value reported.
// Usage: node measure.mjs <chrome-port> <origin> <out.json> <path> [<path> ...]
import { writeFileSync } from "node:fs";

const [port, origin, outFile, ...paths] = process.argv.slice(2);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const waiting = new Map();
const listeners = new Set();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
  } else for (const l of listeners) l(m);
};
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++seq;
    waiting.set(id, (m) =>
      m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result),
    );
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
const probe = `(() => { const s = (window.__m = { fcp: null, lcp: null, cls: 0, shifts: [] });
 new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') s.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
 new PerformanceObserver((l) => { for (const e of l.getEntries()) s.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
 new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { s.cls += e.value; s.shifts.push({ v: e.value, t: Math.round(e.startTime), n: (e.sources || []).map((x) => x.node && (x.node.nodeName + '.' + (x.node.className || '') + '#' + (x.node.id || ''))).slice(0, 3) }); } }).observe({ type: 'layout-shift', buffered: true }); })()`;
async function visit(path) {
  const { browserContextId } = await send("Target.createBrowserContext");
  const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const net = new Map();
  let loaded = false;
  const listen = (m) => {
    if (m.sessionId !== sessionId) return;
    const p = m.params;
    if (m.method === "Network.requestWillBeSent")
      net.set(p.requestId, { url: p.request.url, type: p.type, size: 0 });
    if (m.method === "Network.dataReceived" && net.has(p.requestId))
      net.get(p.requestId).size += p.encodedDataLength;
    if (m.method === "Network.loadingFinished" && net.has(p.requestId))
      net.get(p.requestId).size = p.encodedDataLength;
    if (m.method === "Page.loadEventFired") loaded = true;
  };
  listeners.add(listen);
  await send("Page.enable", {}, sessionId);
  await send("Network.enable", {}, sessionId);
  await send("Network.setCacheDisabled", { cacheDisabled: true }, sessionId);
  await send(
    "Emulation.setDeviceMetricsOverride",
    { width: 375, height: 667, deviceScaleFactor: 2, mobile: true },
    sessionId,
  );
  await send("Emulation.setCPUThrottlingRate", { rate: 4 }, sessionId);
  await send(
    "Network.emulateNetworkConditions",
    { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 75000 },
    sessionId,
  );
  if (process.env.UA)
    await send(
      "Emulation.setUserAgentOverride",
      { userAgent: process.env.UA, platform: "MacIntel" },
      sessionId,
    );
  if (process.env.BLOCK)
    await send("Network.setBlockedURLs", { urls: [process.env.BLOCK] }, sessionId);
  await send("Page.addScriptToEvaluateOnNewDocument", { source: probe }, sessionId);
  await send("Page.navigate", { url: origin + path }, sessionId);
  const start = Date.now();
  while (!loaded && Date.now() - start < 20000) await pause(100);
  await pause(2500);
  const { result } = await send(
    "Runtime.evaluate",
    { expression: "JSON.stringify(window.__m)", returnByValue: true },
    sessionId,
  );
  const m = JSON.parse(result.value);
  const all = [...net.values()];
  const row = {
    url: path,
    fcp: m.fcp,
    lcp: m.lcp,
    cls: m.cls,
    shifts: m.shifts.filter((s) => s.v > 0.005),
    bytes: all.reduce((a, r) => a + r.size, 0),
    scripts: all.filter((r) => r.type === "Script").reduce((a, r) => a + r.size, 0),
    html: all.find((r) => r.type === "Document")?.size,
    requests: all.length,
  };
  if (process.env.PROBE)
    console.log(
      "   probe",
      (
        await send(
          "Runtime.evaluate",
          { expression: process.env.PROBE, returnByValue: true },
          sessionId,
        )
      ).result.value,
    );
  if (process.env.LIST)
    console.log(
      all
        .map(
          (r) =>
            `   ${String(r.size).padStart(7)} ${r.type.padEnd(10)} ${r.url.replace(origin, "")}`,
        )
        .join("\n"),
    );
  listeners.delete(listen);
  await send("Target.closeTarget", { targetId });
  await send("Target.disposeBrowserContext", { browserContextId });
  return row;
}
const rows = [];
const mid = (list, k) => list.map((r) => r[k]).sort((a, b) => a - b)[1];
for (const path of paths) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await visit(path));
  rows.push(...runs);
  console.log(
    path.padEnd(44),
    "FCP",
    Math.round(mid(runs, "fcp")),
    "LCP",
    Math.round(mid(runs, "lcp")),
    "CLS",
    mid(runs, "cls").toFixed(4),
    "worst",
    Math.max(...runs.map((r) => r.cls)).toFixed(4),
    "bytes",
    mid(runs, "bytes"),
    "script",
    mid(runs, "scripts"),
    "html",
    mid(runs, "html"),
  );
  for (const r of runs)
    for (const s of r.shifts) console.log("   shift", s.v.toFixed(4), s.t + "ms", s.n.join(" | "));
}
writeFileSync(outFile, JSON.stringify(rows, null, 1));
ws.close();
