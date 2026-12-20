import { mkdirSync, writeFileSync } from "node:fs";
import { out, pause, review } from "./site-browser.mjs";

mkdirSync(out + "/story", { recursive: true });
await review(async (open) => {
  const errors = [],
    rows = [];
  const { visit, send, size, shot, js } = await open(({ method, params }) => {
    if (method === "Runtime.exceptionThrown")
      errors.push(params.exceptionDetails.exception?.description);
  });
  await send("Runtime.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source:
      "window.moves=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.moves+=e.value})).observe({type:'layout-shift',buffered:true})",
  });
  for (const w of [375, 1366, 320, 768, 1920]) {
    await send("Emulation.setCPUThrottlingRate", { rate: w === 375 ? 4 : 1 });
    await size(w, w === 768 ? 1024 : w === 1920 ? 1080 : w === 320 ? 640 : w === 375 ? 667 : 768);
    await visit("/");
    await pause(900);
    const row = await js(
      "({w:innerWidth,sw:document.documentElement.scrollWidth,bottom:document.querySelector('.task-window').getBoundingClientRect().bottom,btn:document.querySelector('#hero-download').getBoundingClientRect().bottom,chapters:document.querySelectorAll('main>.chapter').length})",
    );
    const path = "story/" + w + "-";
    await shot(path + "home");
    if (w === 375 || w === 1366) {
      await js("document.querySelector('#scene-toggle').click()");
      row.paused = await js("document.querySelector('.task-timer').getAnimations()[0].playState");
      await js("document.querySelector('#scene-toggle').click()");
      for (const id of ["try", "task-sample", "choose", "control", "away", "download"]) {
        await js("document.getElementById('" + id + "').scrollIntoView({behavior:'instant'})");
        if (id === "try") {
          for (let i = 0; i < 45 && !(await js("!!document.querySelector('.try-view.ready')")); i++)
            await pause(200);
          row.frame = await js(
            "document.querySelector('iframe').contentDocument?.body?.innerText.length",
          );
        }
        await pause(520);
        await shot(path + id);
      }
      row.fee = await js(
        "(()=>{const el=document.querySelector('#ship');el.value=5;el.dispatchEvent(new Event('input'));return document.querySelector('#equation').textContent})()",
      );
      row.languages = await js("document.querySelectorAll('[data-site-lang]').length");
      row.shift = await js("window.moves");
    }
    console.log(row);
    rows.push(row);
  }
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await size(375);
  await visit("/");
  await pause(400);
  rows.push(
    await js(
      "({reduced:document.querySelector('#scene-toggle').hidden,playing:document.getAnimations().filter(e=>e.playState==='running').length})",
    ),
  );
  writeFileSync(out + "/story/checks.json", JSON.stringify({ rows, errors }, null, 2));
  console.log(errors.slice(0, 3));
});
