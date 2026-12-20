import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { freemem } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { pages } from "./site-answers.mjs";

export { pages, pause };
export const out = resolve("docs/website/Sahkarmi_Website_Review");
export const origin = "http://127.0.0.1:4267";
export const sitemap = [
  ...readFileSync("website/sitemap.xml", "utf8").matchAll(
    /<loc>https:\/\/sahkarmi.site(.*?)<\/loc>/g,
  ),
].map((m) => m[1]);
export async function room() {
  if (freemem() < 3 * 2 ** 30) console.log("Waiting for 3 GiB free");
  while (freemem() < 3 * 2 ** 30) await pause(8000);
  console.log("Free GiB", (freemem() / 2 ** 30).toFixed(2));
}
export async function review(run, external = false) {
  await room();
  const profile = mkdtempSync(join(out, "site-audit-"));
  const chrome = spawn(
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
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
  async function connect(wsURL, event = () => {}) {
    const ws = new WebSocket(wsURL);
    await new Promise((r, j) => {
      ws.onopen = r;
      ws.onerror = j;
    });
    let id = 0;
    const pending = new Map();
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (!msg.id) return event(msg);
      if (!pending.has(msg.id)) return;
      const { resolve, reject, timer } = pending.get(msg.id);
      clearTimeout(timer);
      pending.delete(msg.id);
      if (msg.error) reject(Error(msg.error.message));
      else resolve(msg.result);
    };
    return (method, params = {}) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("Timed out " + method)), 45000);
        pending.set(++id, { resolve, reject, timer });
        ws.send(JSON.stringify({ id, method, params }));
      });
  }

  let browser;
  try {
    const active = join(profile, "DevToolsActivePort");
    for (let i = 0; i < 150 && !existsSync(active); i++) await pause(100);
    const [port, route] = readFileSync(active, "utf8").trim().split(/\r?\n/);
    const host = "127.0.0.1:" + port;
    browser = await connect("ws://" + host + route);

    async function open(event) {
      const { targetId } = await browser("Target.createTarget", {
        url: "about:blank",
        newWindow: true,
      });
      const send = await connect("ws://" + host + "/devtools/page/" + targetId, event);
      const js = async (expression) => {
        const r = await send("Runtime.evaluate", {
          expression,
          returnByValue: true,
          awaitPromise: true,
        });
        if (r.exceptionDetails)
          throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      };
      const size = (width, height = width < 768 ? 667 : 768) =>
        send("Emulation.setDeviceMetricsOverride", {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
      const slow = async () => {
        await size(375);
        await send("Network.setCacheDisabled", { cacheDisabled: true });
        await send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 150,
          downloadThroughput: 200000,
          uploadThroughput: 75000,
        });
        await send("Emulation.setCPUThrottlingRate", { rate: 4 });
      };
      const visit = async (url, wait = true) => {
        const r = await send("Page.navigate", { url: url.startsWith("/") ? origin + url : url });
        if (r.errorText) throw Error(r.errorText);
        if (wait)
          for (let i = 0; i < 160; i++) {
            if (await js('document.readyState==="complete"').catch(() => false)) return;
            await pause(50);
          }
      };
      const shot = async (name, options = {}) => {
        const { data } = await send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
          ...options,
        });
        writeFileSync(join(out, name + ".png"), Buffer.from(data, "base64"));
      };
      await send("Page.enable");
      await send("Network.enable");
      if (!external)
        await send("Network.setBlockedURLs", { urls: ["https://*", "http://localhost:*"] });
      return { send, size, js, visit, slow, shot };
    }
    await run(open);
  } finally {
    if (browser) await browser("Browser.close").catch(() => {});
    else chrome.kill();
    await closed;
    if (profile.startsWith(join(out, "site-audit-")))
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
