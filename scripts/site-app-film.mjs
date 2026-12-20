// Records a short film of the real app (the website's own live preview, sample data) doing one
// task, for the home page. Needs: the preview server (node scripts/serve-website.mjs 4267), a
// headless Chrome with --remote-debugging-port, and ffmpeg on the PATH.
// Usage: node scripts/site-app-film.mjs <chrome-port> <work-folder>
// Output: <work-folder>/frames/*.jpg and <work-folder>/frames.txt (for ffmpeg's concat reader).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [port, work] = process.argv.slice(2);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const waiting = new Map();
const frames = [];
let sessionId;
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
    return;
  }
  if (m.method === "Page.screencastFrame") {
    frames.push({ at: m.params.metadata.timestamp, data: m.params.data });
    ws.send(
      JSON.stringify({
        id: ++seq,
        method: "Page.screencastFrameAck",
        params: { sessionId: m.params.sessionId },
        sessionId,
      }),
    );
  }
};
const send = (method, params = {}, session = sessionId) =>
  new Promise((res, rej) => {
    const id = ++seq;
    waiting.set(id, (m) =>
      m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result),
    );
    ws.send(JSON.stringify({ id, method, params, sessionId: session }));
  });
const { targetId } = await send("Target.createTarget", { url: "about:blank" }, undefined);
({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }, undefined));
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1240,
  height: 792,
  deviceScaleFactor: 1,
  mobile: false,
});
await send("Page.navigate", { url: "http://127.0.0.1:4267/app-preview/?theme=light&lang=en" });
await pause(8000);
const run = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result
    .value;

// A pointer the viewer can follow (a headless browser draws none).
await run(`(() => {
  const c = document.createElement("div"); c.id = "film-pointer";
  c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;width:22px;height:22px;margin:-4px 0 0 -4px;pointer-events:none;transition:transform .7s cubic-bezier(.3,.7,.2,1);transform:translate(620px,420px)";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  document.body.append(c);
  window.filmFind = (label) => [...document.querySelectorAll("button,a,[role=button],[role=tab],textarea,input")].find((el) => {
    if (!el.getClientRects().length) return false;
    const text = (el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.textContent || "").trim();
    return text === label || text.startsWith(label);
  });
  window.filmGo = (label) => { const el = window.filmFind(label); if (!el) return "missing " + label; const r = el.getBoundingClientRect();
    c.style.transform = "translate(" + (r.left + Math.min(r.width / 2, 120)) + "px," + (r.top + r.height / 2) + "px)"; return "ok"; };
  window.filmClick = (label) => { const el = window.filmFind(label); if (!el) return "missing " + label;
    c.animate([{ scale: 1 }, { scale: .8 }, { scale: 1 }], { duration: 220 }); el.click(); return "ok"; };
})()`);

await send("Page.startScreencast", { format: "jpeg", quality: 82, everyNthFrame: 1 });
const step = async (label, wait) => {
  console.log(" ", label, await run(`filmGo(${JSON.stringify(label)})`));
  await pause(850);
  await run(`filmClick(${JSON.stringify(label)})`);
  await pause(wait);
};
await pause(1200);
// 1. The owner types a task on Home.
console.log("  prompt", await run(`filmGo("What would you like your team to do?")`));
await pause(900);
await run(`(async () => {
  const box = filmFind("What would you like your team to do?"); box.focus();
  const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value").set;
  const text = "Compare both quotes with delivery.";
  for (let i = 1; i <= text.length; i++) { set.call(box, text.slice(0, i)); box.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 45)); }
})()`);
await pause(900);
// 2. A coworker is waiting for a yes: open Approvals and rest on "Allow once". The film does not
//    press it: in the sample data the allowed job then shows as not finished.
await step("Approvals", 1700);
console.log("  Allow once", await run(`filmGo("Allow once")`));
await pause(2100);
// 3. The team.
await step("Coworkers", 2200);
// 4. Back home.
await step("Home", 1500);
await send("Page.stopScreencast");
await pause(300);

mkdirSync(join(work, "frames"), { recursive: true });
let list = "";
frames.forEach((f, i) => {
  const name = `frames/f${String(i).padStart(4, "0")}.jpg`;
  writeFileSync(join(work, name), Buffer.from(f.data, "base64"));
  const next = frames[i + 1];
  list += `file '${name}'\nduration ${(next ? Math.max(next.at - f.at, 0.016) : 0.6).toFixed(3)}\n`;
});
writeFileSync(join(work, "frames.txt"), list);
console.log(`${frames.length} frames, ${(frames.at(-1).at - frames[0].at).toFixed(1)} s`);
await send("Target.closeTarget", { targetId }, undefined);
ws.close();
