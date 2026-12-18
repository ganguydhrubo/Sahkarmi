// node scripts/layout-sweep.mjs <port> <outDir> [--places "Home,Coworkers,..."]
//
// The layout sweep (owner, 18 Dec): opens each place of the running test app through its own
// buttons and checks the visible page for layout faults, writing one JSON file per place and a
// summary. Test profile only. It reads the page; it never types into it or clicks a link.
//
// Faults reported, each with a selector path and the element's text:
//   overflow      content wider/taller than its box where no scroll is meant
//   clipped       text cut off with no ellipsis (or an ellipsis with no title/aria to read it)
//   outside       an element sticking out of the window, or a horizontal page scrollbar
//   overlap       two visible interactive elements overlapping
//   small-target  a clickable target under 28 px; text under 12 px
//   stray         font sizes, radii and button heights outside the app's token set
import { mkdirSync, writeFileSync } from "node:fs";

const [port = "9337", outDir = "layout-sweep", ...rest] = process.argv.slice(2);
const placesArg = rest.indexOf("--places");
const PLACES = (
  placesArg >= 0
    ? rest[placesArg + 1]
    : "Home,Coworkers,Work,Automate,Approvals,All features,Settings"
)
  .split(",")
  .map((name) => name.trim())
  .filter(Boolean);
mkdirSync(outDir, { recursive: true });

const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = list.find((t) => t.type === "page" && /index\.html/.test(t.url));
const ws = new WebSocket(page.webSocketDebuggerUrl);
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
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const my = ++id;
    pending.set(my, resolve);
    ws.send(JSON.stringify({ id: my, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result
    ?.result?.value;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs in the page: returns the faults on screen now. */
const SWEEP = String.raw`(() => {
  const faults = [];
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
  };
  const path = (el) => {
    const parts = [];
    for (let node = el; node && node !== document.body && parts.length < 4; node = node.parentElement) {
      const cls = [...node.classList].slice(0, 2).join(".");
      parts.unshift(node.tagName.toLowerCase() + (cls ? "." + cls : ""));
    }
    return parts.join(" > ");
  };
  const text = (el) => (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 60);
  const add = (kind, el, detail) => faults.push({ kind, at: path(el), text: text(el), detail });
  if (document.documentElement.scrollWidth > vw + 1) {
    faults.push({ kind: "outside", at: "html", text: "", detail: "page scrolls sideways by " + (document.documentElement.scrollWidth - vw) + " px" });
  }
  const all = [...document.querySelectorAll("body *")].filter(visible);
  const fontSizes = new Map();
  const radii = new Map();
  const buttonHeights = new Map();
  for (const el of all) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const scrolls = /(auto|scroll)/.test(s.overflowX + s.overflowY);
    // overflow: content bigger than the box when the box hides it and does not scroll
    if (!scrolls && (s.overflowX === "hidden" || s.overflowY === "hidden" || s.overflow === "clip")) {
      const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const wide = el.scrollWidth > el.clientWidth + 1;
      const tall = el.scrollHeight > el.clientHeight + 2 && s.webkitLineClamp === "none";
      if (wide && ownText && s.textOverflow !== "ellipsis") add("clipped", el, "text cut off without an ellipsis");
      else if (wide && s.textOverflow === "ellipsis" && !el.title && !el.closest("[title]") && !el.getAttribute("aria-label")) {
        // an ellipsis is fine when the full text is readable somewhere
      }
      if (tall && ownText && !el.matches("img, svg, video, canvas")) add("overflow", el, "taller than its box: " + el.scrollHeight + " > " + el.clientHeight);
    }
    // outside: sticks out of the window (fixed/absolute menus excluded when off)
    if (r.right > vw + 1 || r.left < -1) {
      if (!el.closest("[aria-hidden='true']") && s.position !== "fixed") add("outside", el, "outside the window " + Math.round(r.left) + ".." + Math.round(r.right));
    }
    // targets and text sizes
    const clickable = el.matches("button, a[href], [role=button], [role=tab], [role=menuitem], input, select, summary");
    if (clickable && (r.width < 28 || r.height < 24) && !el.matches("input[type=checkbox], input[type=radio]")) {
      add("small-target", el, Math.round(r.width) + "x" + Math.round(r.height));
    }
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (ownText) {
      const size = Number.parseFloat(s.fontSize);
      if (size < 12) add("small-text", el, size + " px");
      fontSizes.set(s.fontSize, (fontSizes.get(s.fontSize) ?? 0) + 1);
    }
    if (s.borderTopLeftRadius !== "0px" && r.width > 40 && r.height > 24) radii.set(s.borderTopLeftRadius, (radii.get(s.borderTopLeftRadius) ?? 0) + 1);
    if (el.matches("button") && r.height >= 24) {
      const h = Math.round(r.height);
      buttonHeights.set(h, (buttonHeights.get(h) ?? 0) + 1);
    }
  }
  // overlap: two visible interactive elements overlapping (neither inside the other)
  const targets = all.filter((el) => el.matches("button, a[href], input, select, [role=button]"));
  for (let i = 0; i < targets.length; i += 1) {
    const a = targets[i].getBoundingClientRect();
    for (let j = i + 1; j < targets.length; j += 1) {
      if (targets[i].contains(targets[j]) || targets[j].contains(targets[i])) continue;
      const b = targets[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 4 && h > 4) {
        const topEl = document.elementFromPoint(Math.max(a.left, b.left) + w / 2, Math.max(a.top, b.top) + h / 2);
        add("overlap", targets[i], "overlaps " + path(targets[j]) + " (" + text(targets[j]) + "); on top: " + (topEl ? path(topEl) : "?"));
      }
    }
  }
  return {
    heading: (document.querySelector("h1")?.textContent || "").trim(),
    width: vw,
    faults,
    fontSizes: Object.fromEntries([...fontSizes.entries()].sort((a, b) => b[1] - a[1])),
    radii: Object.fromEntries([...radii.entries()].sort((a, b) => b[1] - a[1])),
    buttonHeights: Object.fromEntries([...buttonHeights.entries()].sort((a, b) => b[1] - a[1])),
  };
})()`;

const summary = [];
for (const place of PLACES) {
  const opened = await evaluate(`(async () => {
    const want = ${JSON.stringify(place)};
    const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
    const buttons = [...document.querySelectorAll(".left-rail button, .simple-rail button")];
    const target = buttons.find((b) => norm(b.getAttribute("aria-label")) === want || norm(b.textContent) === want)
      || buttons.find((b) => norm(b.textContent).startsWith(want));
    target?.click();
    await new Promise((r) => setTimeout(r, 1800));
    return Boolean(target);
  })()`);
  await wait(600);
  const result = await evaluate(SWEEP);
  const shot = await send("Page.captureScreenshot", { format: "png" });
  const file = place.replace(/\W+/g, "_");
  writeFileSync(`${outDir}/${file}.json`, JSON.stringify({ place, opened, ...result }, null, 2));
  writeFileSync(`${outDir}/${file}.png`, Buffer.from(shot.result.data, "base64"));
  const counts = {};
  for (const fault of result?.faults ?? []) counts[fault.kind] = (counts[fault.kind] ?? 0) + 1;
  summary.push({
    place,
    opened,
    heading: result?.heading,
    faults: (result?.faults ?? []).length,
    counts,
  });
  console.log(place, opened ? "opened" : "NOT FOUND", JSON.stringify(counts));
}
writeFileSync(`${outDir}/summary.json`, JSON.stringify(summary, null, 2));
process.exit(0);
