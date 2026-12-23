// The no-lag gate (A7), on the preview build of the real window: 100 coworkers, 12 of them
// writing at once, a chat of 2,000 messages; real key presses, clicks and scrolling from outside.
// node scripts/no-lag.mjs <address of preview.html> <out folder> [cpu slowdown, 1]
// Reaction within 100 ms, no task of the window's own thread over 50 ms, no letter lost.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const [address, out, slow = "1"] = process.argv.slice(2);
const folder = resolve(out);
mkdirSync(folder, { recursive: true });
const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const port = 9400 + (process.pid % 90);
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
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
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
let current = "";
const step = async (name) => {
  await measure(current);
  current = name;
  if (running) await report();
  await js(`void (gate.step = ${JSON.stringify(name)})`);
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

await step("work starts");
await js("loadTest.start({})");
await sleep(3000);
await step("12 write");
await sleep(4000);

await step("typing");
const box = await middle("document.querySelector('.composer-editor-surface')");
await click(...box);
const text = "Please check কাজটা দেখুন رجاءً this list again and tell me what is missing today";
for (const letter of text) {
  await send("Input.insertText", { text: letter });
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Shift", code: "ShiftLeft" });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Shift", code: "ShiftLeft" });
  await sleep(45);
}
const typed = (await js("document.querySelector('.composer-editor-surface').textContent")) ?? "";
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
for (const name of (await js("badMoments.commands()")).filter((one) => one.startsWith("go:"))) {
  await step(name);
  await js(`badMoments.go(${JSON.stringify(name)})`);
  await sleep(900);
}
await measure(current);
await js("loadTest.stop()");
const gate = await js("gate");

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
  if (row.tasksOver50 || row.reaction > 100 || row.still > 200) bad.push(name);
  console.log(
    `${name.padEnd(20)} tasks >50 ms: ${String(row.tasksOver50).padStart(3)}  longest ${String(row.longest).padStart(4)}  reaction ${String(row.reaction).padStart(4)}  still ${String(row.still).padStart(4)}`,
  );
}
if (typed.trim() !== text) bad.push(`letters lost: ${typed.length} of ${text.length}`);
console.log(bad.length ? `NOT PASSED: ${bad.join(", ")}` : "PASSED");
await send("Browser.close");
stop(bad.length ? 1 : 0);
