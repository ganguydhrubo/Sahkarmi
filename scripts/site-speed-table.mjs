import { readFileSync, statSync, writeFileSync } from "node:fs";
import { out, pages } from "./site-browser.mjs";

const read = (name) => JSON.parse(readFileSync(out + "/speed-" + name + ".json"));
const before = read("before"),
  after = read(process.argv[2] || "after");
const paths = [...new Set(["/", "/aira", "/pricing.html", ...pages.map(([u]) => u)])];
const metric = (r, k) => r.map((o) => o[k]).sort((a, b) => a - b)[1];
const rows = [],
  failed = [];
for (const url of paths) {
  const a = before.filter((x) => x.url === url),
    b = after.filter((x) => x.url === url);
  if (a.length !== 3 || b.length !== 3) throw Error("Missing samples " + url);
  const values = ["fcp", "lcp", "cls", "tap", "bytes", "scripts"].map((k, i) => {
    const prev = metric(a, k),
      now = metric(b, k);
    if (now == null || now >= [1200, 1800, 0.02, 200, url === "/" ? 300001 : Infinity, 100001][i])
      failed.push([url, k, now]);
    return k === "cls"
      ? prev.toFixed(4) + " → " + now.toFixed(4)
      : Math.round(prev) + " → " + Math.round(now);
  });
  rows.push(
    "| " +
      url +
      " | " +
      values.join(" | ") +
      " | " +
      Math.max(...b.map((r) => r.cls)).toFixed(4) +
      " |",
  );
}
const doc =
  "# Slow phone checks\n\nThree cold visits per URL. Left is ddaa14cb, right is the reviewed site. The table reports the middle of each metric separately. Two Chrome windows ran together on the same laptop. The local profile uses 375 × 667, CPU at 4× slowdown, 150 ms latency, 200,000 bytes/s down and 75,000 up. The collection window runs until a sample at least 2.45 seconds after navigation returned. Late paints can fall outside it. For the menu click, the test measures event timestamp to the second animation frame, a conservative local proxy for response time. This cannot establish field INP. Network bytes include headers and unfinished requests. Script bytes include all scripts observed in the window.\n\n| Page | FCP ms | LCP ms | CLS | Click ms | Bytes | Script bytes | Worst new CLS |\n|---|---|---|---|---|---|---|---|\n" +
  rows.join("\n") +
  "\n\nHome HTML is " +
  statSync("website/index.html").size +
  " bytes before compression.\n\nMenu opened in " +
  after.filter((x) => x.opened).length +
  " of " +
  after.length +
  " new visits. Off-origin attempts in " +
  after.filter((x) => x.remote.length).length +
  " new visits. Missed median targets " +
  (failed.length ? failed.map((r) => r.join(" ")).join(", ") : "none") +
  ".\n";
writeFileSync(out + "/SPEED.md", doc);
console.log(doc.split("\n").slice(-4), failed);
