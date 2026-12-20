// Public pages only. Never interact, sign in or submit anything.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { out, pause, review } from "./site-browser.mjs";
import { meter } from "./site-metrics.mjs";

const path = out + "/study.json";
const rows = existsSync(path) ? JSON.parse(readFileSync(path)) : [];
function inspect() {
  const els = (q) =>
    [...document.querySelectorAll(q)].filter((e) => e.offsetWidth && e.offsetHeight);
  const above = (e) => e.getBoundingClientRect().top < 667 && e.getBoundingClientRect().bottom > 0;
  const names = (q) =>
    els(q)
      .map((e) => e.innerText.trim().replace(/\s+/g, " ").slice(0, 58))
      .filter(Boolean)
      .slice(0, 45);
  return {
    sections: els("section").length,
    headingCount: names("h1,h2").length,
    top: els("video,canvas,img,iframe")
      .filter(above)
      .map(
        (e) =>
          e.localName +
          "." +
          String(e.className).slice(0, 30) +
          (e.paused === false ? " playing" : ""),
      )
      .slice(0, 16),
    media: els("video,canvas")
      .map((e) => e.localName)
      .slice(0, 16),
    motion: [
      ...new Set(
        document
          .getAnimations()
          .filter((a) => a.effect?.target && above(a.effect.target))
          .map((a) => a.animationName || a.transitionProperty || "WAAPI"),
      ),
    ].slice(0, 8),
  };
}
await review(async (open) => {
  const { start, read, js, send } = await meter(open);
  for (const host of process.argv.slice(2)) {
    try {
      await start("https://" + host);
      await pause(4900);
      const first = await js("(" + inspect + ")()");
      let data = await read();
      if (data.status === 200 && (!data.lcp || !first.headingCount || data.elapsed < 10000)) {
        await pause(Math.max(0, 12000 - data.elapsed));
        data = await read();
      }
      for (let i = 0; i < 5 && !data.lcp && data.status === 200; i++) {
        await pause(4000);
        data = await read();
      }
      const last = await js("(" + inspect + ")()");
      const row = { host, ...data, first, last };
      console.log(host, data.status, data.bytes, data.fcp, data.lcp, last.sections);
      rows.push(row);
    } catch (e) {
      console.log(host, e.message);
      rows.push({ host, error: e.message });
    }
    writeFileSync(path, JSON.stringify(rows, null, 2) + "\n");
    await send("Page.stopLoading").catch(() => {});
  }
}, true);
