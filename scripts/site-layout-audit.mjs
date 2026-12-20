import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { freemem } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { pages } from "./site-answers.mjs";

const [, , folder, mode = "speed", ...args] = process.argv;
if (!folder) throw Error("Pass an output folder and speed, shots or layout");
const out = resolve(folder);
mkdirSync(out, { recursive: true });
const origin = "http://127.0.0.1:4267";
const sitemap = [
  ...readFileSync("website/sitemap.xml", "utf8").matchAll(
    /<loc>https:\/\/sahkarmi.site(.*?)<\/loc>/g,
  ),
].map((m) => m[1]);
const profile = mkdtempSync(join(out, "site-audit-"));
const chrome = spawn(
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  [
    "--headless=new",
    "--disable-gpu",
    "--disable-extensions",
    "--disable-background-networking",
    "--no-first-run",
    "--no-default-browser-check",
    "--no-proxy-server",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "--hide-scrollbars",
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const closed = once(chrome, "exit");
async function connect(wsURL) {
  const ws = new WebSocket(wsURL);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (!pending.has(msg.id)) return;
    const { resolve, reject, timer } = pending.get(msg.id);
    clearTimeout(timer);
    pending.delete(msg.id);
    if (msg.error) reject(Error(msg.error.message));
    else resolve(msg.result);
  };
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Timed out " + method)), 20000);
      pending.set(++id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });
}

function measureLayout() {
  const findings = [];
  const root = document.documentElement;
  const width = root.clientWidth;
  const action =
    'button,[role="button"],a.btn,a.button,a.tm-btn,a.go-section,a.try-open,.header-download,input[type="submit"],input[type="button"]';
  const blocks =
    "h1,h2,h3,h4,h5,h6,p,li,dd,dt,th,td,label,summary,figcaption,blockquote,pre,code,div,span,a,strong,b,small,output";
  const describe = (el) =>
    [el.parentElement, el]
      .map(
        (node) =>
          node.localName +
          (node.id
            ? "#" + node.id
            : node.classList.length
              ? "." + [...node.classList].join(".")
              : ""),
      )
      .join(" > ");
  for (const el of document.querySelectorAll(
    action +
      "," +
      blocks +
      ",main,section,aside,article,nav,header,footer,table,figure,form,fieldset,input,textarea,select",
  )) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || el.closest("[hidden],.screen-reader,.sr-only"))
      continue;
    const button = el.matches(action);
    const css = getComputedStyle(el);
    if (css.visibility === "hidden" || css.display === "none" || r.width < 2) continue;
    const label = (el.innerText || el.value || "").trim().replace(/\s+/g, " ");
    const record = (type, lines) =>
      findings.push({
        type,
        where: describe(el),
        width: Math.round(r.width),
        lines,
        text: label.slice(0, 85),
      });
    if (
      r.width > width + 1 &&
      el.closest("main,header,footer,nav,aside") &&
      !el.closest("[aria-hidden=true]")
    ) {
      let p = el.parentElement;
      while (p && p !== document.body && !/auto|scroll/.test(getComputedStyle(p).overflowX))
        p = p.parentElement;
      if (!p || p === document.body) record("wide");
    }
    if (!label || (!button && (r.width >= 140 || !el.matches(blocks)))) continue;
    if (
      !button &&
      !el.matches("p,li,th,td,dd,dt,h1,h2,h3,h4,h5,h6,label,summary,figcaption,blockquote,pre") &&
      ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    )
      continue;
    const lines = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    // biome-ignore lint/suspicious/noAssignInExpressions: the usual loop over a tree walker
    for (let node; (node = walker.nextNode()); ) {
      if (
        !node.textContent.trim() ||
        node.parentElement.closest(
          "svg,script,style,[hidden],[aria-hidden=true],.sr-only,.screen-reader",
        )
      )
        continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width < 1 || rect.height < 2) continue;
        const center = (rect.top + rect.bottom) / 2;
        if (!lines.some((y) => Math.abs(y - center) < rect.height * 0.58)) lines.push(center);
      }
    }
    if (button && lines.length > 1) record("button", lines.length);
    if (!button && lines.length > 3) record("narrow", lines.length);
    if (button && el.scrollWidth > el.clientWidth + 2 && el.clientWidth)
      record("clipped", lines.length);
  }
  const heading = document.querySelector("h1");
  const nav = document.querySelector("#site-nav");
  return {
    url: location.pathname,
    width,
    scroll: root.scrollWidth,
    heading: heading?.innerText.slice(0, 90),
    bar: nav?.offsetHeight,
    choices: nav?.querySelectorAll("[data-site-lang]").length,
    findings,
  };
}

let browser;
const result = [];
const save = () => writeFileSync(join(out, mode + ".json"), JSON.stringify(result, null, 2) + "\n");
try {
  const active = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 150 && !existsSync(active); i++) await pause(100);
  const [port, route] = readFileSync(active, "utf8").trim().split(/\r?\n/);
  const host = "127.0.0.1:" + port;
  browser = await connect("ws://" + host + route);
  const tab = (await (await fetch("http://" + host + "/json/list")).json()).find(
    (t) => t.type === "page",
  );
  const send = await connect(tab.webSocketDebuggerUrl);
  const evaluate = async (exp) => {
    const r = await send("Runtime.evaluate", {
      expression: exp,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send("Page.enable");
  await send("Network.enable");
  await send("Network.setBlockedURLs", { urls: ["https://*", "http://localhost:*"] });
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source:
      'window.shift=0;window.sources=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput){window.shift+=e.value;window.sources.push(...e.sources.map(s=>[s.node?.nodeName,s.node?.className,Math.round(s.previousRect.top),Math.round(s.currentRect.top)]))}}).observe({type:"layout-shift",buffered:true});',
  });
  async function size(width, height = 900) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
  }
  async function visit(url, wait = true) {
    const r = await send("Page.navigate", { url: origin + url });
    if (r.errorText) throw Error(r.errorText);
    if (wait)
      await evaluate(
        'document.readyState==="complete"?true:new Promise(r=>addEventListener("load",()=>r(true),{once:true}))',
      );
  }
  async function shot(name) {
    const png = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    writeFileSync(join(out, name + ".png"), Buffer.from(png.data, "base64"));
  }
  if (mode === "speed") {
    await size(375, 667);
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 200000,
      uploadThroughput: 75000,
    });
    await send("Emulation.setCPUThrottlingRate", { rate: 4 });
    for (const url of args.length ? args : ["/", ...pages.map(([p]) => p)]) {
      for (let run = 1; run <= 3; run++) {
        while (freemem() < 3 * 2 ** 30) await pause(10000);
        // Let the previous page release its requests before the next cold visit.
        await send("Page.navigate", { url: "about:blank" });
        await pause(350);
        await visit(url, false);
        const data = await evaluate(
          'new Promise(resolve=>new PerformanceObserver(list=>{if(list.getEntries().some(e=>e.name==="first-contentful-paint"))setTimeout(()=>resolve({fcp:performance.getEntriesByName("first-contentful-paint")[0].startTime,cls:window.shift,sources:window.sources,ttfb:Math.round(performance.getEntriesByType("navigation")[0].responseStart),htmlEnd:Math.round(performance.getEntriesByType("navigation")[0].responseEnd),bytes:performance.getEntriesByType("navigation")[0].encodedBodySize,css:performance.getEntriesByType("resource").filter(r=>r.name.endsWith(".css")).map(r=>[r.name.split("/").pop(),Math.round(r.responseEnd)])}),500)}).observe({type:"paint",buffered:true}))',
        );
        result.push({ url, run, ...data });
        save();
      }
      console.log(
        url,
        result
          .slice(-3)
          .map((r) => r.fcp)
          .join(" "),
      );
    }
    if (result.some((r) => !r.fcp || r.fcp >= 2000)) process.exitCode = 1;
  } else if (mode === "nojs") {
    await size(375, 667);
    await send("Emulation.setScriptExecutionDisabled", { value: true });
    for (const [url] of pages) {
      await visit(url, false);
      for (let i = 0; i < 100; i++) {
        if (await evaluate('document.readyState==="complete"')) break;
        await pause(75);
      }
      const data = await evaluate(`(() => {
        const a=document.querySelector(".search-answer");
        const box=a?.getBoundingClientRect();
        const title=document.querySelector("h1");
        return {heading:title?.innerText,answer:a?.innerText,y:box?.y,bottom:box?.bottom,
          visible:!!(box?.height && box?.width && title.offsetHeight && a.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})),
          tables:document.querySelectorAll('table').length,ready:document.readyState,lang:typeof window.applyLanguage};
      })()`);
      result.push({ url, ...data });
      if (!data.visible || !data.answer || data.y >= 667 || data.ready !== "complete")
        process.exitCode = 1;
      save();
      console.log(url, data.visible, data.y, data.bottom);
      if (url === "/" || url === "/download.html") await shot(url === "/" ? "home" : "download");
    }
  } else if (mode === "first") {
    for (const w of [375, 1366]) {
      await size(w, w === 375 ? 667 : 900);
      await send("Network.setCacheDisabled", { cacheDisabled: true });
      await send("Network.setBlockedURLs", { urls: ["https://*", "*/assets/start-home.js"] });
      await visit("/");
      await evaluate("document.fonts.ready.then(()=>true)");
      const metrics = () =>
        evaluate(
          `[...document.querySelectorAll("header .wrap,.crew-sign,h1,.hero .search-answer,.hero .lead,.sky-actions,#hero-download,.small-links")].map(n=>{const r=n.getBoundingClientRect();return [n.className, ...[r.x,r.y,r.width,r.height].map(Math.round)]})`,
        );
      const before = await metrics();
      await shot("early-" + w);
      await send("Network.setBlockedURLs", { urls: ["https://*"] });
      await evaluate(
        'document.body.append(Object.assign(document.createElement("script"),{src:"/assets/start-home.js"}))',
      );
      await pause(1800);
      const after = await metrics();
      await shot("late-" + w);
      result.push({ w, before, after, cls: await evaluate("window.shift") });
      console.log(JSON.stringify(result.at(-1)));
    }
  } else if (mode === "preview") {
    for (const w of [1366, 375]) {
      for (const embedded of [false, true]) {
        const h = w === 375 && embedded ? 667 : 900;
        await size(w, h);
        await visit(embedded ? "/" : "/app-preview/");
        await evaluate("document.fonts.ready.then(()=>true)");
        await pause(1400);
        const start = embedded
          ? await evaluate(
              'Math.round(document.querySelector(".try-view").getBoundingClientRect().top+scrollY)',
            )
          : 0;
        if (embedded) {
          await shot("top-" + w);
          await evaluate(
            "scrollTo({top:Math.min(innerHeight," + start + '-65),behavior:"instant"})',
          );
        }
        const doc = embedded
          ? 'document.querySelector(".try-view iframe").contentDocument'
          : "document";
        let app;
        for (let i = 0; i < 60; i++) {
          app = await evaluate(
            `(()=>{const d=${doc},el=d?.querySelector("#root"); return {chars:el?.innerText.length,controls:el?.querySelectorAll("button").length,sample:el?.innerText.slice(0,140)}})()`,
          );
          if (app.chars > 100 && app.controls > 2) break;
          await pause(350);
        }
        await pause(1400);
        const data = await evaluate(
          '({scrollY,bodyWidth:document.documentElement.scrollWidth,top:document.querySelector(".try-view")?.getBoundingClientRect().top,note:document.querySelector(".try-note")?.innerText})',
        );
        const ok =
          app.chars > 100 && app.controls > 2 && (!embedded || (data.top < h && data.scrollY <= h));
        if (!ok) process.exitCode = 1;
        result.push({ w, h, embedded, start, ok, ...app, ...data });
        save();
        console.log(result.at(-1));
        await shot((embedded ? "embedded" : "app") + "-" + w);
      }
    }
  } else if (mode === "layout") {
    const widths = (process.env.SITE_WIDTHS || "320,375,1366").split(",").map(Number);
    for (const url of args.length ? args : sitemap) {
      const status = (await fetch(origin + url)).status;
      await size(widths[0], heightFor(widths[0]));
      await visit(url);
      await evaluate("document.fonts.ready.then(()=>true)");
      await pause(url === "/" ? 900 : 90);
      await evaluate(
        'document.documentElement.appendChild(Object.assign(document.createElement("style"),{textContent:"main *{content-visibility:visible!important}"}));true',
      );
      for (const width of widths) {
        await size(width, heightFor(width));
        await evaluate(
          "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))",
        );
        const row = await evaluate("(" + measureLayout.toString() + ")()");
        result.push({ ...row, status, requested: width });
        if (
          status !== 200 ||
          !row.bar ||
          row.choices !== 17 ||
          !row.heading ||
          row.width !== width ||
          row.scroll > width + 1 ||
          row.findings.length
        )
          process.exitCode = 1;
      }
      save();
      if (result.length % 15 === 0) console.log(result.length, "sizes checked");
    }
    function heightFor(width) {
      return width === 375 ? 667 : width === 320 ? 640 : 900;
    }
    console.log(
      result.length,
      "combinations",
      result.filter((r) => r.scroll > r.requested + 1).length,
      "overflow",
      result.reduce((n, r) => n + r.findings.length, 0),
      "findings",
    );
  } else if (mode === "anchors") {
    await size(1366);
    const links = [
      "/computer-use.html#skydive",
      "/computer-use.html#sahkarmi-screen-tasks",
      "/compare/#by-job",
      "/use-cases.html#office-automation",
      "/guides/what-is-an-ai-agent.html#agent-harness",
      ...["browser-task-agent", "workflow-automation-specialist", "executive-assistant"].map(
        (n) => "/coworkers/" + n + ".html#worked-example",
      ),
    ];
    for (const link of links) {
      await visit(link);
      await pause(450);
      const data = await evaluate(
        "({hash:location.hash,y:document.querySelector(location.hash)?.getBoundingClientRect().top})",
      );
      const ok =
        data.hash === link.replace("#skydive", "#sahkarmi-screen-tasks").slice(link.indexOf("#")) &&
        data.y >= -5 &&
        data.y < 900;
      result.push({ link, ...data, ok });
      console.log(link, data, ok);
      if (!ok) process.exitCode = 1;
    }
  } else if (mode === "nav") {
    const key = async (key, code) => {
      for (const type of ["keyDown", "keyUp"])
        await send("Input.dispatchKeyEvent", {
          type,
          key,
          code: key,
          windowsVirtualKeyCode: code,
          nativeVirtualKeyCode: code,
          text: type === "keyDown" && key === "Enter" ? "\r" : "",
        });
    };
    const check = async (name, expression) => {
      const value = await evaluate(expression);
      result.push({ name, value });
      if (!value) {
        console.log("FAIL", name);
        process.exitCode = 1;
      }
    };
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    for (const url of ["/", "/download.html", "/coworkers/"]) {
      await size(375, 667);
      await visit(url);
      await pause(1050);
      const tag = url === "/" ? "home" : url.includes("coworkers") ? "roles" : "download";
      await shot(tag);
      await check(
        tag + " language list",
        'document.querySelectorAll("#site-nav [data-site-lang]").length===17',
      );
      await evaluate('document.querySelector("#menu").focus()');
      await key("Enter", 13);
      await check(
        tag + " menu",
        'document.querySelector("#nav").classList.contains("open") && document.querySelector("#nav").offsetHeight>0',
      );
      await evaluate('document.querySelector(".ng-btn").focus()');
      await key("Enter", 13);
      await check(tag + " panel", 'document.querySelector(".ng-panel").offsetHeight>0');
      await key("Escape", 27);
      await key("Escape", 27);
      await check(
        tag + " Escape",
        '!document.querySelector("#nav").classList.contains("open") && document.activeElement.id==="menu"',
      );
      if (url === "/coworkers/") {
        for (const term of ["bookkeeper", "zz-no-role-zz", ""]) {
          await evaluate(
            '(()=>{const q=document.querySelector("#role-query");q.value=' +
              JSON.stringify(term) +
              ';q.dispatchEvent(new Event("input"))})()',
          );
          await check(
            "search " + term,
            'document.querySelectorAll("main>ul.cards>li:not([hidden])").length' +
              (term === "bookkeeper" ? ">0" : term ? "===0" : "===175"),
          );
        }
      }
      if (url === "/")
        await check(
          "reduced motion",
          'getComputedStyle(document.querySelector(".work-flight img")).animationName==="none" && getComputedStyle(document.querySelector(".flight")).display==="none"',
        );
      for (const lang of ["hi", "bn", "ar", "he", "en"]) {
        await evaluate(
          'document.querySelector(".site-lang-btn").click();document.querySelector("[data-site-lang=' +
            lang +
            ']").click()',
        );
        await pause(330);
        await check(
          tag + " " + lang,
          'document.querySelector("#site-lang-code").innerText==="' +
            lang.toUpperCase() +
            '" && document.documentElement.scrollWidth<=innerWidth && ' +
            (url === "/" ? "document.documentElement" : 'document.querySelector("#site-nav")') +
            '.dir==="' +
            (["ar", "he"].includes(lang) ? "rtl" : "ltr") +
            '"',
        );
        if (url === "/" && ["ar", "he", "bn"].includes(lang)) await shot(tag + "-" + lang);
      }
    }
    console.log(result.length, "tests", result.filter((r) => r.value).length, "passed");
  } else if (mode === "copy") {
    await size(375, 667);
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source:
        'Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.lastCopy=text}}})',
    });
    for (const url of ["/download.html", "/"]) {
      await visit(url);
      await pause(1100);
      const count = await evaluate(
        'document.querySelectorAll(".install-line button,.hash-line button").length',
      );
      if (count !== (url === "/" ? 4 : 5)) throw Error("Unexpected command count " + count);
      for (let i = 0; i < count; i++) {
        const wanted = await evaluate(
          `(()=>{window.lastCopy=null;const b=document.querySelectorAll(".install-line button,.hash-line button")[${i}];b.focus();if(document.activeElement!==b)throw Error("No focus");return b.previousElementSibling.textContent})()`,
        );
        for (const type of ["keyDown", "keyUp"])
          await send("Input.dispatchKeyEvent", {
            type,
            key: "Enter",
            code: "Enter",
            windowsVirtualKeyCode: 13,
            nativeVirtualKeyCode: 13,
            text: type === "keyDown" ? "\r" : "",
          });
        await pause(80);
        const actual = await evaluate("window.lastCopy");
        result.push({ url, wanted, actual });
        if (wanted !== actual) process.exitCode = 1;
      }
      console.log(
        url,
        count,
        "commands",
        result.every((r) => r.wanted === r.actual),
      );
    }
  } else if (mode === "shots") {
    for (const item of args) {
      const [url, w, h, selector, label] = item.split(",");
      await size(+w, +h || 900);
      await visit(url);
      await evaluate("document.fonts.ready.then(()=>true)");
      if (selector)
        await evaluate(
          "document.querySelector(" +
            JSON.stringify(selector) +
            ").scrollIntoView({behavior:'instant',block:'start'})",
        );
      await pause(url.includes("preview") || selector === "#try" ? 3500 : 850);
      const data = await evaluate(
        '({url:location.pathname,width:innerWidth,scroll:document.documentElement.scrollWidth,heading:document.querySelector("h1")?.innerText,answer:document.querySelector(".search-answer")?.getBoundingClientRect().toJSON(),cta:document.querySelector("#hero-download")?.getBoundingClientRect().toJSON(),preview:document.querySelector(".try-view")?.getBoundingClientRect().toJSON(),frame:document.querySelector(".try-view iframe")?.contentDocument?.body?.innerText.length})',
      );
      result.push(data);
      await shot((label || url.replace(/\W+/g, "-")) + "-" + w);
      console.log(JSON.stringify(data));
    }
  }
  save();
} finally {
  if (browser) await browser("Browser.close").catch(() => {});
  else chrome.kill();
  await closed;
  if (profile.startsWith(join(out, "site-audit-")))
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
