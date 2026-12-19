import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const out = resolve(process.argv[2] ?? 'website-layout-audit');
mkdirSync(out, { recursive: true });
const profile = join(out, '.edge-profile');
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 41000 + Math.floor(Math.random() * 10000);
const child = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function endpoint() {
  for (let i = 0; i < 40; i++) {
    try { return await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); }
  }
  throw new Error('Edge debugging endpoint did not start');
}
class CDP {
  constructor(ws) {
    this.ws = new WebSocket(ws); this.id = 0; this.pending = new Map();
    this.ws.addEventListener('message', ({ data }) => {
      const msg = JSON.parse(data);
      if (!msg.id) return;
      const p = this.pending.get(msg.id); if (!p) return;
      this.pending.delete(msg.id);
      msg.error ? p.reject(Error(msg.error.message)) : p.resolve(msg.result);
    });
  }
  async open() { if (this.ws.readyState !== 1) await new Promise((r, j) => { this.ws.addEventListener('open', r, { once: true }); this.ws.addEventListener('error', j, { once: true }); }); }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  close() { this.ws.close(); }
}
const pages = ['/', '/download.html', '/ai-agent-for-windows.html', '/ai-agent-for-mac.html', '/computer-use.html', '/coworkers/browser-task-agent.html', '/coworkers/workflow-automation-specialist.html', '/use-cases.html', '/coworkers/executive-assistant.html', '/guides/what-is-an-ai-agent.html', '/skills-mcp-apps.html', '/compare/chatgpt-agent-alternative.html', '/compare/chatgpt-dots-alternative.html', '/compare/claude-cowork-alternative.html', '/compare/', '/compare/devin-alternative.html', '/guides/chatgpt-codex-ai-coworkers.html', '/compare/manus-alternative.html', '/compare/meta-muse-alternative.html', '/compare/grok-bot-alternative.html', '/compare/openclaw-alternative.html', '/compare/hermes-agent-alternative.html', '/ai-for-small-business.html', '/teams.html'];
const shots = ['/', '/download.html', '/ai-agent-for-windows.html', '/computer-use.html', '/coworkers/browser-task-agent.html', '/compare/meta-muse-alternative.html'];
const widths = [320, 375, 768, 1024, 1366, 1920];
const result = [];
let browserSocket;
try {
  browserSocket = new WebSocket((await endpoint()).webSocketDebuggerUrl);
  await new Promise((resolve) => browserSocket.addEventListener('open', resolve, { once: true }));
  for (const url of [...pages, '/app-preview/']) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const cdp = new CDP(target.webSocketDebuggerUrl); await cdp.open();
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__shift=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__shift+=e.value}).observe({type:"layout-shift",buffered:true})' });
    const testWidths = url === '/' ? widths : shots.includes(url) ? [375, 1366] : [375];
    for (const width of testWidths) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: width === 375 ? 4 : 1 });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: width === 375 ? 150 : 0, downloadThroughput: width === 375 ? 200000 : -1, uploadThroughput: width === 375 ? 75000 : -1 });
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:4267${url}?audit=${Date.now()}-${width}` });
      await sleep(url === '/app-preview/' ? 10000 : width === 375 ? 2600 : 1200);
      let data;
      for (let attempt = 0; attempt < 24; attempt++) {
        const evaluation = await cdp.send('Runtime.evaluate', { expression: `JSON.stringify({width:innerWidth,scroll:document.documentElement.scrollWidth,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,cls:window.__shift??0,title:document.title})`, returnByValue: true });
        data = JSON.parse(evaluation.result.value);
        if (data.fcp !== null) break;
        await sleep(250);
      }
      result.push({ url, requestedWidth: width, ...data });
      if (shots.includes(url) && [375, 1366].includes(width) || url === '/app-preview/' && width === 375) {
        const png = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        const name = (url === '/' ? 'home' : url === '/app-preview/' ? 'app-preview' : url.replace(/^\//, '').replace(/\/$/, '').replace(/\.html$/, '').replaceAll('/', '-')) + `-${width}.png`;
        writeFileSync(join(out, name), Buffer.from(png.data, 'base64'));
      }
    }
    cdp.close();
    await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
  }
  writeFileSync(join(out, 'layout-results.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(`Measured ${result.length} page/width pairs; ${result.filter((r) => r.scroll > r.width).length} horizontal overflows; ${result.filter((r) => r.requestedWidth === 375 && r.fcp > 2000).length} slow first paints.`);
} finally {
  if (browserSocket?.readyState === 1) browserSocket.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
  await sleep(500);
  child.kill();
  try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  await sleep(300);
  if (profile.startsWith(out + '\\')) {
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 }); }
    catch { console.log('Temporary Edge profile remained locked after the audit.'); }
  }
}
