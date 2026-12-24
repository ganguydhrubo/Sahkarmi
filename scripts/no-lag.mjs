// The no-lag gate (A7), on the preview build of the real window: 100 coworkers, 12 of them
// writing at once, a chat of 2,000 messages; real key presses, clicks and scrolling from outside.
// node scripts/no-lag.mjs <address of preview.html, or its folder> <out folder> [cpu slowdown, 1]
// "bun run test:lag" builds that preview and runs this. It needs a quiet PC for about a minute.
// Reaction within 100 ms, no task of the window's own thread over 50 ms, no letter lost.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";

const [preview, out, slow = "1"] = process.argv.slice(2);
/** A folder is served from here, on this PC only and only while this runs. */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const root = resolve(preview);
const server = createServer((request, response) => {
  const file = resolve(root, `.${decodeURIComponent(new URL(request.url, "http://x").pathname)}`);
  if (!file.startsWith(root) || !existsSync(file)) return void response.writeHead(404).end();
  const type = TYPES[extname(file)] ?? (extname(file) === ".svg" ? "image/svg+xml" : "");
  response.writeHead(200, type ? { "content-type": type } : {}).end(readFileSync(file));
});
let address = preview;
if (!/^https?:/.test(preview)) {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  address = `http://127.0.0.1:${server.address().port}/preview.html`;
}
const folder = resolve(out);
mkdirSync(folder, { recursive: true });
const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
// Never 9440: an installed Sahkarmi answers there, and this must not drive it.
const port = 9700 + (process.pid % 90);
const edge = spawn(
  browsers.find((path) => existsSync(path)),
  [
    ...["--headless=new", "--no-first-run", "--window-size=1366,768"],
    ...[`--remote-debugging-port=${port}`, `--user-data-dir=${folder}/profile-${port}`],
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const stop = (code) => {
  edge.kill();
  process.exit(code);
};
setTimeout(() => {
  console.log("TIMEOUT");
  stop(1);
}, 110_000);

let page;
for (let tries = 0; tries < 60 && !page; tries += 1) {
  await sleep(300);
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    page = list.find((one) => one.type === "page");
  } catch {}
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((done) => {
  ws.onopen = done;
});
let id = 0;
const waiting = new Map();
/** NO_LAG_TRACE=1 prints what each task over 50 ms was made of. NO_LAG_ONLY="go:home,go:work" */
const traced = Boolean(process.env.NO_LAG_TRACE);
const only = (process.env.NO_LAG_ONLY ?? "").split(",").filter(Boolean);
const trace = [];
let traceDone;
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.method === "Tracing.dataCollected") trace.push(...message.params.value);
  if (message.method === "Tracing.tracingComplete") traceDone?.();
  waiting.get(message.id)?.(message.result ?? message.error);
  waiting.delete(message.id);
};
const send = (method, params = {}) =>
  new Promise((done) => {
    id += 1;
    waiting.set(id, done);
    ws.send(JSON.stringify({ id, method, params }));
  });
const js = async (expression) => {
  const answer = await send("Runtime.evaluate", {
    ...{ expression, returnByValue: true, awaitPromise: true },
  });
  if (answer.exceptionDetails) console.log("EXC", answer.exceptionDetails.exception?.description);
  return answer.result?.value;
};

await send("Page.enable");
await send("Performance.enable");
await send("Page.navigate", { url: address });
for (let tries = 0; tries < 60; tries += 1) {
  await sleep(200);
  if (await js("!!window.loadTest && !!document.querySelector('[contenteditable=true],textarea')"))
    break;
}
await js("badMoments.open(badMoments.bots[1])");
await sleep(1500);
await js(`(() => {
  window.gate = { step: "start", long: [], events: [], frames: [] };
  new PerformanceObserver((list) => {
    for (const one of list.getEntries()) gate.long.push([gate.step, Math.round(one.duration)]);
  }).observe({ entryTypes: ["longtask"] });
  new PerformanceObserver((list) => {
    for (const one of list.getEntries()) if (one.interactionId || one.name === "keydown")
      gate.events.push([gate.step, one.name, Math.round(one.duration)]);
  }).observe({ type: "event", durationThreshold: 16 });
  let last = performance.now();
  const frame = (now) => { gate.frames.push([gate.step, now - last]); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
})()`);
if (Number(slow) > 1) await send("Emulation.setCPUThrottlingRate", { rate: Number(slow) });
/** NO_LAG_PROFILE="12 write,go:board" prints what took the time in those steps (unminified build). */
const profiled = (process.env.NO_LAG_PROFILE ?? "").split(",").filter(Boolean);
let running = "";
const report = async () => {
  const { profile } = await send("Profiler.stop");
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parent = new Map(profile.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
  const own = new Map();
  const all = new Map();
  for (const [index, id] of profile.samples.entries()) {
    const ms = profile.timeDeltas[index] / 1000;
    const met = new Set();
    for (let at = id; at; at = parent.get(at)) {
      const { functionName, url, lineNumber } = nodes.get(at).callFrame;
      const name = `${functionName || "(anonymous)"} ${url.split("/").at(-1)}:${lineNumber + 1}`;
      if (at === id) own.set(name, (own.get(name) ?? 0) + ms);
      if (!met.has(name)) all.set(name, (all.get(name) ?? 0) + ms);
      met.add(name);
    }
  }
  for (const [title, map, count] of [
    ["OWN", own, 14],
    ["WITH WHAT IT CALLS", all, 45],
  ]) {
    console.log(`--- ${running} ${title}`);
    for (const [name, ms] of [...map].sort((a, b) => b[1] - a[1]).slice(0, count))
      console.log(`${String(Math.round(ms)).padStart(6)} ${name}`);
  }
  running = "";
};
/** Where the window's time went since the last step: style, layout, script, all tasks (ms). */
let before = {};
const costs = [];
const measure = async (name) => {
  const { metrics } = await send("Performance.getMetrics");
  const now = Object.fromEntries(metrics.map((one) => [one.name, one.value]));
  const spent = (key) => Math.round((now[key] - (before[key] ?? 0)) * 1000);
  if (name)
    costs.push(
      `${name.padEnd(20)} style ${spent("RecalcStyleDuration")}  layout ${spent("LayoutDuration")}  script ${spent("ScriptDuration")}  all tasks ${spent("TaskDuration")}  of ${spent("Timestamp")}`,
    );
  before = now;
};
const printTrace = () => {
  const found = trace.find((one) => one.name === "TimeStamp" && one.args.data?.message === "gate");
  const own = trace
    .filter((one) => one.pid === found?.pid && one.tid === found?.tid)
    .sort((a, b) => a.ts - b.ts);
  const steps = own.filter((one) => one.name === "TimeStamp" && one.args.data.message !== "gate");
  for (const task of own.filter((one) => one.name === "RunTask" && one.dur > 50_000)) {
    const at = steps.filter((one) => one.ts <= task.ts).at(-1)?.args.data.message;
    const parts = new Map();
    const callers = new Map();
    for (const one of own) {
      if (one === task || one.ph !== "X" || one.ts < task.ts || one.ts > task.ts + task.dur)
        continue;
      const { functionName, url, lineNumber } =
        one.args.data ?? one.args.beginData?.stackTrace?.[0] ?? {};
      const from = one.args.beginData?.stackTrace?.[0];
      const place = from ?? (one.name === "FunctionCall" && { functionName, url, lineNumber });
      if (place?.url) {
        const name = `${one.name}:${place.functionName || "?"}@${place.url.split("/").at(-1)}:${place.lineNumber}`;
        callers.set(name, (callers.get(name) ?? 0) + one.dur / 1000);
      }
      const count = one.args.elementCount ?? one.args.beginData?.dirtyObjects;
      const [ms, times, most] = parts.get(one.name) ?? [0, 0, 0];
      parts.set(one.name, [ms + one.dur / 1000, times + 1, Math.max(most, count ?? 0)]);
    }
    const who = [...callers].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const list = [...parts].sort((a, b) => b[1][0] - a[1][0]).filter(([, [ms]]) => ms > 4);
    console.log(
      `${at} ${Math.round(task.dur / 1000)} ms: ${list.map(([name, [ms, times, most]]) => `${name} ${Math.round(ms)}/${times}x${most ? ` (${most})` : ""}`).join(", ")}`,
    );
    for (const [name, ms] of who) if (ms > 4) console.log(`     ${Math.round(ms)} ${name}`);
  }
};
if (traced) {
  await send("Tracing.start", {
    ...{
      transferMode: "ReportEvents",
      categories:
        "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.stack",
    },
  });
  await js("console.timeStamp('gate')");
}
let current = "";
const step = async (name) => {
  await measure(current);
  current = name;
  if (running) await report();
  await js(`void (gate.step = ${JSON.stringify(name)})`);
  if (traced) await js(`console.timeStamp(${JSON.stringify(name)})`);
  if (!profiled.includes(name)) return;
  running = name;
  await send("Profiler.enable");
  await send("Profiler.start");
};
const click = async (x, y) => {
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
};
const middle = (find) =>
  js(`(() => { const e = ${find}; if (!e) return null; const r = e.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const wheel = async (x, y, deltaY, times) => {
  for (let index = 0; index < times; index += 1) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
    await sleep(40);
  }
};

// Not something that happens in a day's work, so shown but not judged: 100 coworkers at once.
await step("fill");
await js("loadTest.fill({})");
await sleep(2500);
await step("work starts");
await js("loadTest.start({})");
await sleep(2500);
await step("12 write");
await sleep(4000);

let typed = "";
const text = "Please check কাজটা দেখুন رجاءً this list again and tell me what is missing today";
if (!only.length) {
  await step("typing");
  const box = await middle("document.querySelector('.composer-editor-surface')");
  await click(...box);
  for (const letter of text) {
    await send("Input.insertText", { text: letter });
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Shift", code: "ShiftLeft" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Shift", code: "ShiftLeft" });
    await sleep(45);
  }
  typed = (await js("document.querySelector('.composer-editor-surface').textContent")) ?? "";
  await step("scroll chat");
  await wheel(800, 350, -400, 40);
  await step("earlier messages");
  for (let index = 0; index < 4; index += 1) {
    const more = await middle("document.querySelector('.load-earlier-button')");
    if (more) await click(...more);
    await sleep(500);
    await wheel(800, 350, -900, 6);
  }
  await step("scroll team");
  await wheel(120, 450, 300, 30);
  await wheel(120, 450, -300, 30);
  for (const nth of [2, 3, 4, 5]) {
    await step(`open chat ${nth}`);
    await js(`badMoments.open(badMoments.bots[${nth}])`);
    await sleep(900);
  }
}
for (const name of (await js("badMoments.commands()")).filter((one) => one.startsWith("go:"))) {
  if (only.length && !only.includes(name)) continue;
  await step(name);
  await js(`badMoments.go(${JSON.stringify(name)})`);
  await sleep(900);
}
await measure(current);
if (running) await report();
await js("loadTest.stop()");
const gate = await js("gate");
if (traced) {
  const done = new Promise((resolve) => {
    traceDone = resolve;
  });
  await send("Tracing.end");
  await done;
  printTrace();
}

if (process.env.NO_LAG_COSTS) for (const line of costs) console.log(line);

const names = [...new Set(gate.frames.map(([name]) => name))];
const worst = (list, name) =>
  Math.round(Math.max(0, ...list.filter(([of]) => of === name).map((one) => one.at(-1))));
const bad = [];
for (const name of names) {
  const blocks = gate.long.filter(([of]) => of === name).map(([, ms]) => ms);
  const row = {
    ...{ step: name, tasksOver50: blocks.length, longest: Math.max(0, ...blocks) },
    ...{ reaction: worst(gate.events, name), still: worst(gate.frames, name) },
  };
  if (name !== "fill" && (row.tasksOver50 || row.reaction > 100 || row.still > 200)) bad.push(name);
  console.log(
    `${name.padEnd(20)} tasks >50 ms: ${String(row.tasksOver50).padStart(3)}  longest ${String(row.longest).padStart(4)}  reaction ${String(row.reaction).padStart(4)}  still ${String(row.still).padStart(4)}`,
  );
}
if (!only.length && typed.trim() !== text)
  bad.push(`letters lost: ${typed.length} of ${text.length}`);
console.log(bad.length ? `NOT PASSED: ${bad.join(", ")}` : "PASSED");
await send("Browser.close");
stop(bad.length ? 1 : 0);
