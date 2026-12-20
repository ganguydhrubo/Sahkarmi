// Long-text sweep (owner's point 15a): every user-written field shown back becomes one
// 120-character unbroken string (preview ?long=1); every hub and Settings is opened at three
// widths, and the run fails when any part of a page can scroll sideways.
//
//   node scripts/long-text-sweep.mjs <chromeDebugPort> <previewUrl>
//   e.g. node scripts/long-text-sweep.mjs 9400 http://127.0.0.1:8765/preview.html
//
// Needs a Chrome started with --remote-debugging-port and the website preview being served.
// Exit code 0 when nothing scrolls sideways, 1 otherwise (each finding printed).

const [port = "9400", base = "http://127.0.0.1:8765/preview.html", only] = process.argv.slice(2);
const WIDTHS = [
  [1440, 900],
  [1040, 760],
  [768, 700],
];
// Each stop: a name and the buttons pressed from Home (by text, title or aria-label).
const STOPS = [
  ["home", []],
  ["coworkers", ["Coworkers"]],
  ["chat", ["Coworkers", "js:document.querySelector('.team-row, .bot-row')?.click()"]],
  ["board", ["Work", "Board"]],
  ["office", ["Work", "Office"]],
  ["team-project", ["Work", "Team project"]],
  ["workflows", ["Work", "Workflows"]],
  ["tasks", ["Work", "Tasks"]],
  ["schedules", ["Automate", "Schedules"]],
  ["routines", ["Automate", "Routines"]],
  ["approvals", ["Approvals"]],
  ["all-features", ["All features"]],
  ["knowledge", ["All features", "Knowledge"]],
  ["memory", ["All features", "Memory"]],
  [
    "files",
    [
      "All features",
      "js:[...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Shared files'.replace(/'/g, ''))?.querySelector('button, a')?.click() ?? [...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Shared files')?.click()",
    ],
  ],
  [
    "usage",
    [
      "All features",
      "js:[...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Model usage'.replace(/'/g, ''))?.querySelector('button, a')?.click() ?? [...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Model usage')?.click()",
    ],
  ],
  ["activity", ["All features", "Activity"]],
  [
    "business",
    [
      "All features",
      "js:[...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Business'.replace(/'/g, ''))?.querySelector('button, a')?.click() ?? [...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Business')?.click()",
    ],
  ],
  [
    "marketplace",
    [
      "All features",
      "js:[...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Marketplace'.replace(/'/g, ''))?.querySelector('button, a')?.click() ?? [...document.querySelectorAll('.features-item')].find((item) => (item.querySelector('strong')?.textContent ?? '').trim() === 'Marketplace')?.click()",
    ],
  ],
  ["settings", ["Settings"]],
];

const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    const mine = ++id;
    pending.set(mine, resolve);
    ws.send(JSON.stringify({ id: mine, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Anything that can scroll sideways: the page itself, or an element whose content is wider than
// its box and that is not a deliberate sideways strip (a code block, a table wrapper, a tab row
// that says so with data-scroll-x).
const CHECK = `(() => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push("page " + document.documentElement.scrollWidth + ">" + innerWidth);
  for (const el of document.querySelectorAll(".app-frame *")) {
    if (!el.getClientRects().length) continue;
    const style = getComputedStyle(el);
    if (!/(auto|scroll)/.test(style.overflowX)) continue;
    if (el.closest("pre, code, table, .md-table-wrap, [data-scroll-x], .xterm, .monaco-editor, canvas")) continue;
    if (el.scrollWidth > el.clientWidth + 1) {
      const name = (typeof el.className === "string" && el.className.split(" ")[0]) || el.tagName;
      out.push(name + " " + el.scrollWidth + ">" + el.clientWidth);
    }
  }
  return out;
})()`;

let failures = 0;
for (const [width, height] of WIDTHS) {
  // An optional third argument limits the run to one width (e.g. 768) for a quick re-check.
  if (only && String(width) !== only) continue;
  for (const [name, clicks] of STOPS) {
    const { targetId } = (await send("Target.createTarget", { url: "about:blank" })).result;
    const { sessionId } = (await send("Target.attachToTarget", { targetId, flatten: true })).result;
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width, height, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );
    await send("Page.navigate", { url: `${base}?rich=1&long=1` }, sessionId);
    await wait(7000);
    const evaluate = async (expression) =>
      (
        await send(
          "Runtime.evaluate",
          { expression, awaitPromise: true, returnByValue: true },
          sessionId,
        )
      ).result?.result?.value;
    let reached = true;
    for (const step of clicks) {
      if (step.startsWith("js:")) {
        await evaluate(step.slice(3));
      } else {
        const ok = await evaluate(
          `(() => { const want = ${JSON.stringify(step)}; const els = [...document.querySelectorAll("button, a, [role=tab], [role=menuitem]")].filter((e) => e.getClientRects().length); const hit = els.find((e) => (e.textContent || "").trim() === want) || els.find((e) => (e.getAttribute("title") || e.getAttribute("aria-label") || "") === want) || els.find((e) => (e.textContent || "").trim().startsWith(want)); if (!hit) return false; hit.click(); return true; })()`,
        );
        if (!ok) reached = false;
      }
      await wait(1500);
    }
    const found = await evaluate(CHECK);
    const line = `${width}x${height} ${name}: ${reached ? "" : "(not reached) "}${found?.length ? found.join("; ") : "fits"}`;
    if (found?.length) failures += 1;
    console.log(line);
    await send("Target.closeTarget", { targetId });
  }
}
console.log(
  failures ? `FAIL: ${failures} page(s) scroll sideways` : "PASS: nothing scrolls sideways",
);
process.exit(failures ? 1 : 0);
