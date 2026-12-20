// Run with the site server on port 4267. The baseline overlays changed files from Git in memory.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { out, pages, pause, review } from "./site-browser.mjs";
import { meter } from "./site-metrics.mjs";

const [mode = "after", ...list] = process.argv.slice(2);
const paths = list.length
  ? list
  : [...new Set(["/", "/aira", "/pricing.html", ...pages.map(([url]) => url)])];
const path = out + "/speed-" + mode + ".json";
const results = existsSync(path) ? JSON.parse(readFileSync(path)) : [];
let server;
if (mode === "before") {
  const base = new Map();
  const git = (...args) => execFileSync("git", args, { maxBuffer: 20 * 1024 * 1024 });
  for (const file of git("ls-tree", "-r", "--name-only", "ddaa14cb", "website")
    .toString()
    .split("\n")) {
    if (!file.match(/^website\/(?!app-preview\/).+\.(html|js|css|json)$/) || file.includes("/3d/"))
      continue;
    const key = file.slice(7);
    base.set(key, gzipSync(git("show", "ddaa14cb:" + file)));
  }
  server = createServer(async (req, res) => {
    let key = new URL(req.url, "http://127.0.0.1").pathname;
    if (key.endsWith("/")) key += "index.html";
    if (key === "/aira") key += ".html";
    if (base.has(key)) {
      res.writeHead(200, {
        "content-type":
          { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json" }[
            key.split(".").pop()
          ] + "; charset=utf-8",
        "content-encoding": "gzip",
        "cache-control": "no-store",
      });
      return res.end(base.get(key));
    }
    const r = await fetch("http://127.0.0.1:4267" + req.url);
    res.writeHead(r.status, {
      "content-type": r.headers.get("content-type") || "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((r) => server.listen(4268, "127.0.0.1", r));
}
try {
  await review(async (open) => {
    const queue = paths
      .flatMap((url) => [1, 2, 3].map((run) => ({ url, run })))
      .filter((q) => !results.some((r) => r.url === q.url && r.run === q.run));
    async function group() {
      const { start, js, send, read, network } = await meter(open);
      while (queue.length) {
        const { url, run } = queue.shift();
        await start((server ? "http://127.0.0.1:4268" : "") + url);
        await pause(2450);
        let record = await read();
        if (!record.lcp) {
          await pause(950);
          record = await read();
        }
        const pre = [...network.values()];
        const remote = pre
          .filter((e) => e.url && !e.url.startsWith("http://127.0.0.1:"))
          .map((e) => e.url.split("?")[0]);
        const scriptPaths = pre
          .filter((e) => e.type === "Script")
          .map((e) => e.url.split("/").pop());
        const pos = await js(
          "(()=>{const r=document.querySelector('#menu')?.getBoundingClientRect();return r?.width?{x:r.left+r.width/2,y:r.top+r.height/2}:null})()",
        );
        let tap = null,
          opened = false;
        if (pos) {
          await js(
            "window.tap=null;addEventListener('click',e=>requestAnimationFrame(()=>requestAnimationFrame(()=>window.tap=Math.round(performance.now()-e.timeStamp))),{capture:true,once:true})",
          );
          for (const type of ["mousePressed", "mouseReleased"])
            await send("Input.dispatchMouseEvent", { type, button: "left", clickCount: 1, ...pos });
          await pause(250);
          ({ tap, opened } = await js(
            "({tap:window.tap,opened:document.querySelector('#menu').getAttribute('aria-expanded')==='true'})",
          ));
        }
        results.push({ url, run, ...record, tap, opened, remote, scriptPaths });
        writeFileSync(path, JSON.stringify(results, null, 2) + "\n");
        console.log(url, run, record.fcp, record.lcp, record.cls, tap, opened);
      }
    }
    await Promise.all([group(), group()]);
  });
} finally {
  server?.close();
}
