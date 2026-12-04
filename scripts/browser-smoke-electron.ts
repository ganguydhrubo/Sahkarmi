import { mkdtempSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, BrowserWindow, clipboard, session, type WebContents, webContents } from "electron";
import { BrowserHost, type BrowserSnapshot, browserPartition } from "../src/backend/browser-host";

type DynamicCall = Parameters<BrowserHost["handleDynamicTool"]>[0];

const SHARED_PARTITION = "persist:sahkarmi-browser";
const OVERALL_LIMIT_MS = 90_000;
const WAIT_LIMIT_MS = 5_000;
const STATE_CHANGE_TIMEOUT = "Timed out waiting for a browser state change.";
const DOWNLOAD_TIMEOUT = "Timed out waiting for a browser download.";

// ---------------------------------------------------------------------------------------------
// Small helpers

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function step(message: string): void {
  console.log(`BrowserHost: ${message}`);
}

async function waitFor<T>(
  probe: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  message = STATE_CHANGE_TIMEOUT,
): Promise<T> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (Date.now() < deadline) {
    try {
      const value = await probe();
      if (value) return value;
    } catch {
      // Not ready yet; try again.
    }
    await delay(100);
  }
  throw new Error(message);
}

async function rejects(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    return false;
  } catch {
    return true;
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function refNamed(snapshot: BrowserSnapshot, name: string): string {
  const found = snapshot.elements.find((element) => element.name === name);
  if (!found) throw new Error(`The page has no element named "${name}".`);
  return found.ref;
}

/** The live page showing exactly this address. */
function pageAt(url: string): WebContents | undefined {
  return webContents
    .getAllWebContents()
    .find((contents) => !contents.isDestroyed() && contents.getURL() === url);
}

async function evaluate<T>(url: string, script: string): Promise<T> {
  const page = pageAt(url);
  if (!page) throw new Error(`No live page at ${url}.`);
  return (await page.executeJavaScript(script, true)) as T;
}

async function fileText(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// The local test web server

interface SiteState {
  cachedVersion: number;
  savedDraft: string;
  loads: Map<string, number>;
}

const site: SiteState = { cachedVersion: 1, savedDraft: "", loads: new Map() };

function page(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`;
}

const HOME_PAGE = page(
  "Smoke home",
  `<input id="task" aria-label="Task">
<button id="save">Save</button>
<output id="out"></output>
<a href="/child" target="_blank">Child</a>
<a href="/download">Download</a>
<script>
  let inputTrusted = false;
  document.getElementById('task').addEventListener('input', (event) => { inputTrusted = event.isTrusted; });
  document.getElementById('save').addEventListener('click', (event) => {
    const value = document.getElementById('task').value;
    document.getElementById('out').textContent = value + '|input:' + inputTrusted + '|click:' + event.isTrusted;
  });
</script>`,
);

function headersPage(request: IncomingMessage): string {
  const headers = JSON.stringify(request.headers).replaceAll("<", "\\u003c");
  return page(
    "Smoke headers",
    `<pre id="out"></pre>
<script>
  const headers = ${headers};
  const brands = navigator.userAgentData ? navigator.userAgentData.brands : [];
  window.report = { headers, userAgent: navigator.userAgent, brands };
  document.getElementById('out').textContent = JSON.stringify(window.report);
</script>`,
  );
}

const UPLOAD_PAGE = page(
  "Smoke upload",
  `<button id="add">Add photo</button>
<input id="attach" type="file" multiple aria-label="Attach file">
<button id="nothing">Nothing</button>
<p id="out"></p>
<script>
  const out = document.getElementById('out');
  document.getElementById('add').addEventListener('click', () => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.style.display = 'none';
    document.body.appendChild(picker);
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      if (file) out.textContent = file.name + ':' + (await file.text());
    });
    picker.click();
  });
  const attach = document.getElementById('attach');
  attach.addEventListener('change', () => {
    out.textContent = [...attach.files].map((file) => file.name).join(',');
  });
</script>`,
);

function draftPage(): string {
  return page(
    "Smoke draft",
    `<p>draft:${escapeHtml(site.savedDraft)}</p>
<input id="draft" aria-label="Draft">
<button id="keep">Save draft</button>
<script>
  document.getElementById('keep').addEventListener('click', () => {
    fetch('/draft?save=' + encodeURIComponent(document.getElementById('draft').value));
  });
</script>`,
  );
}

const NOTES_BODY = `<p>notes</p><input id="notes" aria-label="Notes">`;

const SHEET_PAGE = page(
  "Smoke sheet",
  `<style>td { border: 1px solid #999; width: 80px; height: 24px; }</style>
<div id="editor" contenteditable="true" aria-label="Sheet input"
  style="position: fixed; left: 0; top: 0; width: 4px; height: 4px; opacity: 0; overflow: hidden; white-space: pre;"></div>
<table><tbody id="grid"></tbody></table>
<svg id="menu" role="button" aria-label="Menu" width="24" height="24"><rect width="24" height="24" fill="#333"></rect></svg>
<pre id="out">{}</pre>
<script>
  const columns = ['A', 'B', 'C', 'D'];
  const editor = document.getElementById('editor');
  const out = document.getElementById('out');
  window.cells = {};
  let row = 0;
  let column = 0;
  let runStart = 0;
  let editing = false;
  const show = () => { out.textContent = JSON.stringify(window.cells); };
  const nameOf = (r, c) => columns[c] + (r + 1);
  const select = (r, c) => {
    row = r; column = c; runStart = c; editing = false;
    editor.textContent = '';
    editor.focus();
  };
  const commit = () => {
    if (editing) {
      window.cells[nameOf(row, column)] = editor.textContent.replace(/\\n$/, '');
      show();
    }
    editing = false;
    editor.textContent = '';
  };
  const grid = document.getElementById('grid');
  for (let r = 0; r < 6; r += 1) {
    const line = document.createElement('tr');
    for (let c = 0; c < 4; c += 1) {
      const cell = document.createElement('td');
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', 'Cell ' + nameOf(r, c));
      cell.addEventListener('mousedown', (event) => event.preventDefault());
      cell.addEventListener('click', () => select(r, c));
      line.appendChild(cell);
    }
    grid.appendChild(line);
  }
  editor.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      commit();
      column = event.shiftKey ? Math.max(0, column - 1) : column + 1;
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
      row += 1;
      column = runStart;
      return;
    }
    // Only a real key press starts editing a cell.
    if (event.isTrusted && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      editing = true;
    }
  });
  editor.addEventListener('beforeinput', (event) => {
    if (event.isTrusted && event.inputType === 'insertText') editing = true;
  });
  editor.addEventListener('paste', (event) => {
    event.preventDefault();
    const text = (event.clipboardData ? event.clipboardData.getData('text/plain') : '').replace(/\\r/g, '');
    const lines = text.split('\\n');
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    lines.forEach((lineText, down) => {
      lineText.split('\\t').forEach((value, across) => {
        if (value !== '') window.cells[nameOf(row + down, column + across)] = value;
      });
    });
    editing = false;
    editor.textContent = '';
    show();
  });
  document.getElementById('menu').addEventListener('click', () => {
    window.cells.MENU = 'open';
    show();
  });
</script>`,
);

function countLoad(key: string): void {
  site.loads.set(key, (site.loads.get(key) ?? 0) + 1);
}

function handleRequest(request: IncomingMessage, response: ServerResponse): void {
  const address = new URL(request.url ?? "/", "http://127.0.0.1");
  const key = `${address.pathname}${address.search}`;
  const html = (body: string, status = 200, extra: Record<string, string> = {}) => {
    response.writeHead(status, { "content-type": "text/html; charset=utf-8", ...extra });
    response.end(body);
  };

  switch (address.pathname) {
    case "/download":
      response.writeHead(200, {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'attachment; filename="sahkarmi-smoke.txt"',
      });
      response.end("local download");
      return;
    case "/cookie": {
      const extra: Record<string, string> =
        address.searchParams.get("set") === "1" ? { "set-cookie": "sahkarmi=shared; Path=/" } : {};
      html(
        page("Smoke cookie", `<p>cookie:${escapeHtml(request.headers.cookie ?? "none")}</p>`),
        200,
        extra,
      );
      return;
    }
    case "/headers":
      html(headersPage(request));
      return;
    case "/cached":
      html(page("Smoke cache", `<p>version:${site.cachedVersion}</p>`), 200, {
        "cache-control": "public, max-age=3600",
      });
      return;
    case "/upload":
      html(UPLOAD_PAGE);
      return;
    case "/draft":
      if (address.searchParams.has("save")) {
        site.savedDraft = address.searchParams.get("save") ?? "";
        response.writeHead(200, { "content-type": "text/plain" });
        response.end("saved");
        return;
      }
      html(draftPage());
      return;
    case "/gone":
      countLoad(key);
      html(page("Smoke gone", NOTES_BODY), 404);
      return;
    case "/notes":
      countLoad(key);
      html(page("Smoke notes", NOTES_BODY));
      return;
    case "/abort":
      request.socket.destroy();
      return;
    case "/sheet":
      html(SHEET_PAGE);
      return;
    default:
      html(HOME_PAGE);
  }
}

function startServer(): Promise<{ server: Server; origin: string }> {
  return new Promise((resolve, reject) => {
    const server = createServer(handleRequest);
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

// ---------------------------------------------------------------------------------------------
// The smoke test

interface Workspace {
  root: string;
  isolation: string;
  downloads: string;
  stateFile: string;
  origin: string;
}

const liveHosts = new Set<BrowserHost>();

function makeHost(window: BrowserWindow, downloads: string, stateFile: string): BrowserHost {
  const host = new BrowserHost(window, downloads, stateFile);
  liveHosts.add(host);
  return host;
}

async function destroyHost(host: BrowserHost): Promise<void> {
  liveHosts.delete(host);
  await host.destroy();
}

async function textOf(host: BrowserHost, tabId: string): Promise<string> {
  return (await host.snapshot(tabId)).text;
}

function toolCall(tool: string, args: unknown, extra: Partial<DynamicCall> = {}): DynamicCall {
  return {
    threadId: "smoke-thread",
    turnId: "browser-smoke-turn",
    callId: `call-${tool}-${Date.now()}`,
    namespace: "sahkarmi_browser",
    tool,
    arguments: args,
    ...extra,
  } as DynamicCall;
}

async function runSmoke(ws: Workspace): Promise<void> {
  const { origin } = ws;
  const window = new BrowserWindow({ show: false, width: 1200, height: 800 });
  let host = makeHost(window, ws.downloads, ws.stateFile);
  step("Electron ready.");

  // 1. Local tab and trusted input.
  const home = await host.open(`${origin}/`, "smoke-thread", "smoke-bot");
  let snap = await host.snapshot(home.id);
  check(
    snap.elements.some((element) => element.name === "Task") &&
      snap.elements.some((element) => element.name === "Save"),
    "Snapshot did not expose local controls.",
  );
  step("local tab opened.");
  snap = await host.act(home.id, snap.revision, {
    type: "type",
    ref: refNamed(snap, "Task"),
    text: "runs locally",
  });
  snap = await host.act(home.id, snap.revision, { type: "click", ref: refNamed(snap, "Save") });
  const homeText = await waitFor(async () => {
    const text = await textOf(host, home.id);
    return text.includes("runs locally|") ? text : null;
  }).catch(() => snap.text);
  check(
    homeText.includes("runs locally|input:true|click:true"),
    `Browser input was not native: ${homeText}`,
  );

  // 2. Browser identity.
  const headersTab = await host.open(`${origin}/headers`, "smoke-thread", "smoke-bot");
  const headersText = await textOf(host, headersTab.id);
  const report = await waitFor(() =>
    evaluate<{
      headers: Record<string, string>;
      userAgent: string;
      brands: Array<{ brand: string; version: string }>;
    } | null>(`${origin}/headers`, "window.report || null"),
  );
  const identityProblems: string[] = [];
  if (headersText.includes("Electron/") || headersText.includes("Sahkarmi/")) {
    identityProblems.push("the page sees an app token in the user agent");
  }
  if (report.headers["user-agent"] !== report.userAgent) {
    identityProblems.push("the request user agent differs from navigator.userAgent");
  }
  const hints = report.headers["sec-ch-ua"];
  if (hints) {
    for (const brand of report.brands) {
      if (!hints.includes(`"${brand.brand}";v="${brand.version}"`)) {
        identityProblems.push(`sec-ch-ua lacks ${brand.brand}`);
      }
    }
  }
  check(
    identityProblems.length === 0,
    `Browser identity headers are invalid: ${identityProblems.join("; ")}`,
  );
  step("browser identity passed.");

  // 3. Stale revisions are refused.
  snap = await host.snapshot(home.id);
  const oldRevision = snap.revision - 1;
  check(
    await rejects(() =>
      host.act(home.id, oldRevision, { type: "click", ref: refNamed(snap, "Save") }),
    ),
    "An action with an old snapshot revision was accepted.",
  );
  step("snapshot and actions passed.");

  // 4. A target=_blank link opens an owned tab, and the click says so.
  snap = await host.snapshot(home.id);
  const tabsBefore = new Set(host.listTabs().map((tab) => tab.id));
  const childClick = await host.act(home.id, snap.revision, {
    type: "click",
    ref: refNamed(snap, "Child"),
  });
  const child = await waitFor(() =>
    host.listTabs().find((tab) => !tabsBefore.has(tab.id) && tab.url.includes("/child")),
  ).catch(() => undefined);
  check(
    child && child.ownerThreadId === "smoke-thread" && child.ownerBotId === "smoke-bot",
    "A target=_blank tab did not preserve agent ownership.",
  );
  check(
    childClick.notice?.includes(child.id),
    `A click that opened a tab did not say so: ${childClick.notice ?? "no notice"}`,
  );
  step("new-tab ownership passed.");

  // 5. Screenshot.
  const shot = await host.screenshot(home.id);
  check(shot.startsWith("data:image/jpeg;base64,"), "Screenshot failed.");
  step("screenshot passed.");

  // 6. Cookies are shared between threads of the owner's browser.
  const setter = await host.open(`${origin}/cookie?set=1`, "cookie-thread-a", null);
  await textOf(host, setter.id);
  const signedIn = await host.open(`${origin}/cookie?view=shared`, "cookie-thread-b", null);
  check(
    (await textOf(host, signedIn.id)).includes("cookie:sahkarmi=shared"),
    "Cookies were not shared.",
  );
  step("shared cookies passed.");

  // 7. A new top-level navigation does not reuse stale cache.
  const firstCached = await host.open(`${origin}/cached`, "cache-thread-a", "smoke-bot");
  check((await textOf(host, firstCached.id)).includes("version:1"), "The cache page did not load.");
  site.cachedVersion = 2;
  const secondCached = await host.open(`${origin}/cached`, "cache-thread-b", "smoke-bot");
  check(
    (await textOf(host, secondCached.id)).includes("version:2"),
    "A new top-level navigation reused stale cached content.",
  );
  step("cache freshness passed.");

  // 8. Failed navigations.
  check(
    await rejects(() => host.open("file:///C:/", "smoke-thread", "smoke-bot")),
    "A file: address was opened.",
  );
  const countBeforeAbort = host.listTabs().length;
  check(
    await rejects(() => host.open(`${origin}/abort`, "smoke-thread", "smoke-bot")),
    "A dropped connection was reported as a page.",
  );
  check(host.listTabs().length === countBeforeAbort, "A failed navigation leaked a browser tab.");
  step("failed navigations passed.");

  // 9. Downloads, with a numbered second copy.
  const firstDownload = join(ws.downloads, "sahkarmi-smoke.txt");
  const secondDownload = join(ws.downloads, "sahkarmi-smoke (2).txt");
  snap = await host.snapshot(home.id);
  snap = await host.act(home.id, snap.revision, { type: "click", ref: refNamed(snap, "Download") });
  await waitFor(async () => (await fileText(firstDownload)) === "local download", DOWNLOAD_TIMEOUT);
  snap = await host.snapshot(home.id);
  await host.act(home.id, snap.revision, { type: "click", ref: refNamed(snap, "Download") });
  await waitFor(
    async () => (await fileText(secondDownload)) === "local download",
    DOWNLOAD_TIMEOUT,
  );
  step("downloads passed.");

  // 10. Uploads.
  const photo = join(ws.root, "smoke-photo.txt");
  const second = join(ws.root, "smoke-second.txt");
  await writeFile(photo, "photo bytes");
  await writeFile(second, "second bytes");
  const uploadTab = await host.open(`${origin}/upload`, "smoke-thread", "smoke-bot");
  snap = await host.snapshot(uploadTab.id);
  const pickerClick = await host.act(uploadTab.id, snap.revision, {
    type: "click",
    ref: refNamed(snap, "Add photo"),
  });
  check(
    pickerClick.notice?.includes('"type":"upload"'),
    "A click that opens the file picker gave no upload notice.",
  );
  snap = await host.snapshot(uploadTab.id);
  await host.act(uploadTab.id, snap.revision, {
    type: "upload",
    ref: refNamed(snap, "Add photo"),
    paths: [photo],
  });
  await waitFor(async () =>
    (await textOf(host, uploadTab.id)).includes("smoke-photo.txt:photo bytes"),
  );
  snap = await host.snapshot(uploadTab.id);
  await host.act(uploadTab.id, snap.revision, {
    type: "upload",
    ref: refNamed(snap, "Attach file"),
    paths: [photo, second],
  });
  await waitFor(async () =>
    (await textOf(host, uploadTab.id)).includes("smoke-photo.txt,smoke-second.txt"),
  );
  snap = await host.snapshot(uploadTab.id);
  const nothingRef = refNamed(snap, "Nothing");
  check(
    await rejects(() =>
      host.act(uploadTab.id, snap.revision, { type: "upload", ref: nothingRef, paths: [photo] }),
    ),
    "An upload to a plain button was accepted.",
  );
  step("uploads passed.");

  // 11. Same-site refresh of the shown tab, without reloading over anyone's typing.
  BrowserHost.STALE_REFRESH_MS = 1_500;
  BrowserHost.STALE_MIN_GAP_MS = 0;
  await host.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } });
  const ownerUrl = `${origin}/draft?who=owner`;
  // Only the acting coworker's own tabs go stale, so the owner's tab belongs to it too.
  const ownerDraft = await host.open(ownerUrl, null, "smoke-bot");
  const workerDraft = await host.open(`${origin}/draft?who=coworker`, "draft-thread", "smoke-bot");
  await host.activate(ownerDraft.id);
  await waitFor(() => evaluate<boolean>(ownerUrl, "document.readyState === 'complete'"));
  await evaluate(ownerUrl, "window.__smokeMark = 1; true");

  const coworkerSaves = async (text: string): Promise<void> => {
    let draftSnap = await host.snapshot(workerDraft.id);
    draftSnap = await host.act(workerDraft.id, draftSnap.revision, {
      type: "type",
      ref: refNamed(draftSnap, "Draft"),
      text,
    });
    await host.act(workerDraft.id, draftSnap.revision, {
      type: "click",
      ref: refNamed(draftSnap, "Save draft"),
    });
    await waitFor(() => site.savedDraft === text);
  };

  await coworkerSaves("first");
  await waitFor(() =>
    evaluate<boolean>(ownerUrl, "document.body.innerText.includes('draft:first')"),
  );

  const ownerPage = pageAt(ownerUrl);
  check(ownerPage, "The owner's draft page is not live.");
  await ownerPage.executeJavaScript(
    "window.__smokeMark = 1; document.getElementById('draft').focus(); true",
    true,
  );
  for (const keyCode of ["m", "i", "n", "e"]) {
    ownerPage.sendInputEvent({ type: "keyDown", keyCode });
    ownerPage.sendInputEvent({ type: "char", keyCode });
    ownerPage.sendInputEvent({ type: "keyUp", keyCode });
  }
  await coworkerSaves("second");
  await delay(2_500);
  const ownerState = await evaluate<{ mark: unknown; value: string } | null>(
    ownerUrl,
    "({ mark: window.__smokeMark, value: document.getElementById('draft').value })",
  ).catch(() => null);
  check(
    ownerState?.mark === 1,
    `The owner's tab was reloaded over their typing: ${ownerState?.value ?? "page replaced"}`,
  );

  const gone = await host.open(`${origin}/gone`, null, "smoke-bot");
  await host.activate(gone.id);
  await coworkerSaves("third");
  await delay(2_500);
  check(site.loads.get("/gone") === 1, "An error page was reloaded.");

  const typerKey = "/notes?who=typer";
  const typer = await host.open(`${origin}${typerKey}`, "notes-thread", "smoke-bot");
  snap = await host.snapshot(typer.id);
  await host.act(typer.id, snap.revision, {
    type: "type",
    ref: refNamed(snap, "Notes"),
    text: "coworker notes",
  });
  await host.activate(typer.id);
  await coworkerSaves("fourth");
  await delay(2_500);
  check(site.loads.get(typerKey) === 1, "A coworker's typing was reloaded away.");

  BrowserHost.STALE_REFRESH_MS = 5_000;
  BrowserHost.STALE_MIN_GAP_MS = 30_000;
  await host.setVisible({ visible: false });
  for (const tab of [ownerDraft, workerDraft, gone, typer]) await host.close(tab.id);
  step("same-site refresh passed.");

  // 12. A Sheets-like grid on a hidden panel.
  const sheetUrl = `${origin}/sheet`;
  const sheet = await host.open(sheetUrl, "smoke-thread", "smoke-bot");
  const cells = () =>
    evaluate<Record<string, string>>(sheetUrl, "JSON.parse(JSON.stringify(window.cells))");
  snap = await host.snapshot(sheet.id);
  snap = await host.act(sheet.id, snap.revision, { type: "click", ref: refNamed(snap, "Cell A1") });
  snap = await host.act(sheet.id, snap.revision, {
    type: "type",
    text: "17-Oct\tFri\n19-Oct\tSun",
    submit: true,
  });
  const typed = await waitFor(async () => {
    const values = await cells();
    return values.B2 ? values : null;
  }).catch(() => cells());
  check(
    typed.A1 === "17-Oct" && typed.B1 === "Fri" && typed.A2 === "19-Oct" && typed.B2 === "Sun",
    `Typing into the sheet did not fill the cells: ${JSON.stringify(typed)}`,
  );

  clipboard.writeText("owner clipboard");
  snap = await host.snapshot(sheet.id);
  snap = await host.act(sheet.id, snap.revision, { type: "click", ref: refNamed(snap, "Cell A3") });
  snap = await host.act(sheet.id, snap.revision, {
    type: "paste",
    text: "Status\t\tपूरा\nNext\t\tकल",
  });
  const pasted = await waitFor(async () => {
    const values = await cells();
    return values.C4 ? values : null;
  }).catch(() => cells());
  check(
    pasted.A3 === "Status" && pasted.C3 === "पूरा" && pasted.C4 === "कल",
    `Pasting did not fill the sheet: ${JSON.stringify(pasted)}`,
  );
  check(
    clipboard.readText() === "owner clipboard",
    "Pasting did not give the owner's clipboard back.",
  );

  snap = await host.snapshot(sheet.id);
  snap = await host.act(sheet.id, snap.revision, { type: "click", ref: refNamed(snap, "Cell D1") });
  snap = await host.act(sheet.id, snap.revision, { type: "type", text: "x" });
  snap = await host.act(sheet.id, snap.revision, { type: "key", key: "Shift+Tab" });
  const combo = await waitFor(async () => {
    const values = await cells();
    return values.D1 === "x" ? values : null;
  }).catch(() => null);
  check(combo, "A key combo did not reach the sheet.");

  const sheetFocused = webContents
    .getAllWebContents()
    .some(
      (contents) =>
        !contents.isDestroyed() && contents.getURL().startsWith(sheetUrl) && contents.isFocused(),
    );
  check(
    !sheetFocused,
    "A coworker's browser action took keyboard focus from the owner's chat box.",
  );

  snap = await host.snapshot(sheet.id);
  await host.act(sheet.id, snap.revision, { type: "click", ref: refNamed(snap, "Menu") });
  const menu = await waitFor(async () => (await cells()).MENU === "open").catch(() => false);
  check(menu, "An SVG icon button could not be clicked.");

  const hiddenShot = await host.screenshot(sheet.id);
  check(
    hiddenShot.startsWith("data:image/jpeg;base64,") && hiddenShot.length >= 1_000,
    "A hidden tab could not be captured.",
  );
  step("sheet editing passed.");

  // 13. The agent-control indicator.
  const seenPhases = new Set<string>();
  let seenTabId = "";
  let sawSessions = false;
  let sawEnd = false;
  const stopWatching = host.onControlChanged((state) => {
    if (state.sessions.length > 0) sawSessions = true;
    else if (sawSessions) sawEnd = true;
    for (const controlSession of state.sessions) {
      seenPhases.add(`${controlSession.action}:${controlSession.phase}`);
      if (controlSession.tabId) seenTabId = controlSession.tabId;
    }
  });
  const opened = await host.handleDynamicTool(toolCall("open", { url: `${origin}/?agent=1` }));
  check(opened.success, "The browser open tool failed.");
  check(
    seenPhases.has("open:acting") && seenPhases.has("open:waiting") && seenTabId !== "",
    `Browser control indicator did not follow the action: ${[...seenPhases].join(", ")}`,
  );
  await delay(BrowserHost.CONTROL_IDLE_GRACE_MS + 100);
  check(
    host.getControlState().sessions.length === 0 && sawEnd,
    "Browser control indicator did not clear after the idle grace period.",
  );
  stopWatching();
  step("control indicator passed.");

  // 14. Restart with lazy restore.
  const persistedUrl = `${origin}/cookie`;
  const persisted = await host.open(persistedUrl, "persisted-thread", "persisted-bot");
  await host.activate(persisted.id);
  const savedCount = host.listTabs().length;
  await destroyHost(host);

  BrowserHost.IDLE_SLEEP_MS = 2_000;
  BrowserHost.SLEEP_CHECK_MS = 250;
  host = makeHost(window, ws.downloads, ws.stateFile);
  await host.restore();
  const restoredPersisted = host.listTabs().find((tab) => tab.id === persisted.id);
  const restoredActive = host.activeTabId;
  const restoredCount = host.listTabs().length;
  const liveAtStart = host.liveTabCount;
  check(
    restoredCount === savedCount && liveAtStart === 0,
    `Restore loaded ${liveAtStart} of ${restoredCount} tabs at start-up.`,
  );
  check(
    (await textOf(host, signedIn.id)).includes("cookie:sahkarmi=shared"),
    "A restored tab lost its sign-in.",
  );
  check(host.liveTabCount === 1, "Waking one restored tab woke others.");
  const again = await host.open(`${origin}/cookie?view=shared`, "cookie-thread-b", null);
  check(
    again.id === signedIn.id && host.listTabs().length === restoredCount,
    "Opening a restored page again made a duplicate tab.",
  );
  await waitFor(() => host.liveTabCount === 0);
  const sleeper = host.listTabs().find((tab) => tab.id === signedIn.id);
  check(
    sleeper?.url.includes("/cookie?view=shared") && !sleeper.loading,
    "A sleeping tab lost its address.",
  );
  check(
    (await textOf(host, signedIn.id)).includes("cookie:sahkarmi=shared"),
    "A woken tab lost its sign-in.",
  );
  BrowserHost.IDLE_SLEEP_MS = 15 * 60_000;
  step("lazy restore and sleep passed.");

  // 15. Each coworker has a browser of its own.
  const isolationState = join(ws.isolation, "browser-state.json");
  await writeFile(
    isolationState,
    JSON.stringify({
      version: 1,
      activeTabId: "old-tab",
      tabs: [
        { id: "old-tab", url: `${origin}/cookie`, ownerThreadId: "thread-a", ownerBotId: null },
      ],
    }),
  );
  const restoreOptions = {
    botOfThread: (threadId: string) => (threadId === "thread-a" ? "bot-a" : null),
    botIds: ["bot-a", "bot-b"],
  };
  const isolationWindow = new BrowserWindow({ show: false, width: 1000, height: 700 });
  let isolated = makeHost(isolationWindow, join(ws.isolation, "downloads"), isolationState);
  await isolated.restore(restoreOptions);
  check(
    isolated.listTabs().find((tab) => tab.id === "old-tab")?.ownerBotId === "bot-a",
    "An old tab did not find its coworker.",
  );
  check(
    (await textOf(isolated, "old-tab")).includes("sahkarmi=shared"),
    "An old tab did not find its coworker.",
  );
  const botBFirst = await isolated.open(`${origin}/cookie?who=b`, "thread-b", "bot-b");
  check(
    (await textOf(isolated, botBFirst.id)).includes("cookie:none"),
    "A coworker inherited a sign-in it never used.",
  );
  check(isolated.activeTabId === "old-tab", "A coworker's new tab replaced the active tab.");
  const sharedCookies = await session
    .fromPartition(SHARED_PARTITION)
    .cookies.get({ name: "sahkarmi" });
  check(sharedCookies.length > 0, "The shared browser lost its sign-in.");

  await session
    .fromPartition(browserPartition("bot-b"))
    .cookies.set({ url: origin, name: "botb", value: "only", path: "/" });
  const botBSecond = await isolated.open(`${origin}/cookie?who=b2`, "thread-b", "bot-b");
  const botASecond = await isolated.open(`${origin}/cookie?who=a2`, "thread-a", "bot-a");
  check(
    (await textOf(isolated, botBSecond.id)).includes("botb=only") &&
      !(await textOf(isolated, botASecond.id)).includes("botb=only"),
    "Sign-ins leaked between coworkers' browsers.",
  );

  await session.fromPartition(browserPartition("bot-a")).cookies.set({
    url: "https://www.facebook.com",
    name: "c_user",
    value: "1001",
    secure: true,
  });
  await session.fromPartition(browserPartition("bot-b")).cookies.set({
    url: "https://www.instagram.com",
    name: "ds_user_id",
    value: "2002",
    secure: true,
  });
  check(
    (await isolated.signedInAccount("old-tab", "facebook")) === "1001" &&
      (await isolated.signedInAccount(botBSecond.id, "facebook")) === null &&
      (await isolated.signedInAccount(botBSecond.id, "instagram")) === "2002" &&
      (await isolated.signedInAccount("old-tab", "instagram")) === null,
    "A tab read another coworker's account.",
  );

  const reach = await isolated
    .handleDynamicTool(
      toolCall("snapshot", { tabId: botBSecond.id }, { threadId: "thread-a", botId: "bot-a" }),
    )
    .catch(() => null);
  const listing = await isolated.handleDynamicTool(
    toolCall("list_tabs", {}, { threadId: "thread-a", botId: "bot-a" }),
  );
  check(
    !reach?.success && !JSON.stringify(listing).includes(botBSecond.id),
    "A coworker reached a colleague's page.",
  );

  const botBTabIds = [botBFirst.id, botBSecond.id];
  await destroyHost(isolated);
  isolated = makeHost(isolationWindow, join(ws.isolation, "downloads"), isolationState);
  await isolated.restore(restoreOptions);
  const survivors = isolated.listTabs().filter((tab) => tab.ownerBotId === "bot-b");
  check(
    botBTabIds.every((id) => survivors.some((tab) => tab.id === id)) &&
      (await textOf(isolated, botBSecond.id)).includes("botb=only"),
    "A coworker's browser did not survive a restart.",
  );
  step("per-coworker browsers passed.");

  // 16. Bursts of changes are coalesced.
  BrowserHost.IDLE_SLEEP_MS = 60_000;
  const burstUrl = `${origin}/?burst=1`;
  const burst = await host.open(burstUrl, "burst-thread", null);
  await waitFor(() => evaluate<boolean>(burstUrl, "document.readyState === 'complete'"));
  let announcements = 0;
  const stopCounting = host.onChanged(() => {
    announcements += 1;
  });
  await evaluate(
    burstUrl,
    `(async () => {
      for (let index = 0; index < 300; index += 1) {
        document.title = 'b' + index;
        await new Promise((resolve) => setTimeout(resolve, 2));
      }
      return true;
    })()`,
  );
  await waitFor(() =>
    host.listTabs().find((tab) => tab.id === burst.id && tab.title.startsWith("b29")),
  );
  await delay(1_000);
  stopCounting();
  check(
    announcements >= 1 && announcements <= 30,
    `A burst of page changes was announced ${announcements} times.`,
  );
  step("change bursts passed.");

  // 17. The awake-page limit.
  BrowserHost.MAX_AWAKE_TABS = 2;
  BrowserHost.AWAKE_LIMIT_IDLE_MS = 0;
  const awake = [];
  for (const index of [1, 2, 3]) {
    awake.push(await host.open(`${origin}/cookie?awake=${index}`, `awake-thread-${index}`, null));
  }
  await waitFor(() => host.liveTabCount <= 2);
  check(
    awake.every((tab) => host.listTabs().some((listed) => listed.id === tab.id)),
    "A sleeping tab disappeared from the list.",
  );
  check(
    (await textOf(host, awake[0].id)).includes("cookie:sahkarmi=shared"),
    "A woken tab lost its sign-in.",
  );
  BrowserHost.MAX_AWAKE_TABS = 1_000;
  step("awake limit passed.");

  // 18. Releasing a coworker deletes its browser.
  await isolated.releaseBot("bot-b");
  const leftover = await session.fromPartition(browserPartition("bot-b")).cookies.get({});
  check(
    !isolated.listTabs().some((tab) => tab.ownerBotId === "bot-b") && leftover.length === 0,
    "A released coworker's browser was kept.",
  );
  await destroyHost(isolated);
  step("coworker release passed.");

  // 19. Tabs survive restarts, even an immediate shutdown.
  check(
    restoredPersisted?.ownerThreadId === "persisted-thread" &&
      restoredPersisted.ownerBotId === "persisted-bot" &&
      restoredActive === persisted.id,
    "Browser tabs did not survive a BrowserHost restart.",
  );
  await destroyHost(host);
  host = makeHost(window, ws.downloads, ws.stateFile);
  await host.restore();
  await destroyHost(host);
  const stored = JSON.parse(await readFile(ws.stateFile, "utf8")) as {
    tabs?: Array<{ id?: string; url?: string }>;
  };
  check(
    stored.tabs?.some((tab) => tab.id === persisted.id && tab.url === persistedUrl),
    "An immediate shutdown lost a restored tab URL.",
  );
  step("restart persistence passed.");
}

// ---------------------------------------------------------------------------------------------
// Start-up and shutdown

// Set before Electron is ready, so the real app profile is never touched.
const smokeRoot = mkdtempSync(join(tmpdir(), "sahkarmi-browser-smoke-"));
app.setPath("userData", join(smokeRoot, "user-data"));

const watchdog = setTimeout(() => {
  console.error("BrowserHost smoke test timed out.");
  app.exit(1);
}, OVERALL_LIMIT_MS);

async function main(): Promise<boolean> {
  await app.whenReady();
  const { server, origin } = await startServer();
  const isolation = await mkdtemp(join(tmpdir(), "sahkarmi-isolation-"));
  try {
    const downloads = join(smokeRoot, "downloads");
    await runSmoke({
      root: smokeRoot,
      isolation,
      downloads,
      stateFile: join(smokeRoot, "browser-state.json"),
      origin,
    });
    console.log("BrowserHost smoke test passed.");
    return true;
  } catch (error) {
    console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
    return false;
  } finally {
    for (const host of [...liveHosts]) await destroyHost(host).catch(() => undefined);
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(isolation, { recursive: true, force: true }).catch(() => undefined);
  }
}

// Keep the app alive while windows come and go.
app.on("window-all-closed", () => undefined);

// No top-level await: Electron only emits "ready" once the main module has finished loading.
void main().then(async (passed) => {
  clearTimeout(watchdog);
  await rm(smokeRoot, { recursive: true, force: true }).catch(() => undefined);
  if (passed) app.quit();
  else app.exit(1);
});
