// node scripts/site-contrast-audit.mjs [URL ...] with the local server on 4267.
// Sample the browser's composited background under rendered lines, including images,
// gradients and translucent containers. Suppress glyph paint without changing layout.

import { writeFileSync } from "node:fs";
import { freemem } from "node:os";
import { out, pause, review, sitemap } from "./site-browser.mjs";

function collect() {
  const rows = [],
    range = document.createRange(),
    walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const css = document.createElement("style");
  css.textContent =
    "*{animation-play-state:paused!important} section,article{content-visibility:visible!important}";
  document.head.append(css);
  const cache = new Map(),
    ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  function rgb(value) {
    if (!cache.has(value)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      cache.set(value, [r, g, b, a / 255]);
    }
    return cache.get(value);
  }
  const label = (n) =>
    n.localName + (n.id ? "#" + n.id : n.classList.length ? "." + [...n.classList].join(".") : "");
  function record(el, text, rects, s = getComputedStyle(el)) {
    if (
      !rects.length ||
      s.visibility !== "visible" ||
      el.closest("[hidden],.sr-only,.screen-reader")
    )
      return;
    let layers = [],
      image = false,
      opaque = false,
      alpha = 1,
      clip = [0, 0, innerWidth, document.documentElement.scrollHeight];
    for (let n = el; n; n = n.parentElement) {
      const c = getComputedStyle(n);
      alpha *= +c.opacity;
      if (!opaque) {
        if (
          n.classList.contains("hero") &&
          getComputedStyle(n, "::before").backgroundImage !== "none"
        )
          image = true;
        if (c.backgroundImage !== "none" && c.backgroundClip !== "text") image = true;
        const [red, green, blue, a = 1] = rgb(c.backgroundColor);
        if (a) layers.push({ rgb: [red, green, blue], a });
        opaque = a === 1;
      }
      if (n !== document.body && n !== document.documentElement) {
        const b = n.getBoundingClientRect();
        if (c.overflowX === "hidden" || c.overflowX === "clip") {
          clip[0] = Math.max(clip[0], b.left);
          clip[2] = Math.min(clip[2], b.right);
        }
        if (c.overflowY === "hidden" || c.overflowY === "clip") {
          clip[1] = Math.max(clip[1], b.top);
          clip[3] = Math.min(clip[3], b.bottom);
        }
      }
    }
    const points = [];
    for (const r of rects) {
      const x = Math.max(r.left, clip[0]),
        w = Math.min(r.right, clip[2]) - x,
        y = Math.max(r.top, clip[1]),
        h = Math.min(r.bottom, clip[3]) - y;
      if (w < 1 || h < 2) continue;
      for (const f of [0.18, 0.5, 0.82])
        points.push([Math.floor(x + w * f), Math.floor(y + h * 0.5)]);
    }
    if (!points.length) return;
    const gradient = s.backgroundClip === "text" && s.backgroundImage !== "none";
    const colors = gradient
      ? s.backgroundImage.match(/rgba?\([^)]+\)/g)
      : [s.webkitTextFillColor || s.color];
    const solid = layers
      .reverse()
      .reduce((b, { rgb, a }) => b.map((v, i) => v + (rgb[i] - v) * a), [255, 255, 255]);
    rows.push({
      image,
      solid,
      where: [el.parentElement, el].map(label).join(" > "),
      text: text.trim().slice(0, 100),
      size: parseFloat(s.fontSize),
      alpha,
      colors: (colors || [s.color]).map((c) => rgb(c).join(",")),
      points,
    });
    if (gradient) el.setAttribute("data-audit-fill", "");
  }
  // biome-ignore lint/suspicious/noAssignInExpressions: the usual loop over a tree walker
  for (let n; (n = walker.nextNode()); ) {
    if (!n.data.trim() || n.parentElement.closest("script,style,noscript,template,option"))
      continue;
    range.selectNodeContents(n);
    record(n.parentElement, n.data, [...range.getClientRects()]);
  }
  for (const el of document.querySelectorAll("input,textarea,select")) {
    const t = el.value || el.placeholder;
    if (t && el.type !== "hidden" && !["checkbox", "radio", "range"].includes(el.type))
      record(
        el,
        t,
        [el.getBoundingClientRect()],
        getComputedStyle(el, el.value ? null : "::placeholder"),
      );
  }
  css.textContent +=
    "*{transition:none!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important} :is(#fake#fake#fake, [data-audit-fill]){background-image:none!important}::placeholder{color:transparent!important}";
  return { rows, height: document.documentElement.scrollHeight };
}
async function pixels(data, points) {
  const bitmap = await createImageBitmap(
    await (await fetch("data:image/png;base64," + data)).blob(),
  );
  const { width, height } = bitmap,
    c = new OffscreenCanvas(width, height).getContext("2d");
  c.drawImage(bitmap, 0, 0);
  bitmap.close();
  const rgba = c.getImageData(0, 0, width, height).data;
  return points.map(([x, y]) => {
    const k = 4 * (Math.floor(y / 2) * width + Math.floor(x / 2));
    return [...rgba.slice(k, k + 3)];
  });
}
const light = (rgb) =>
  rgb.reduce(
    (sum, n, i) =>
      sum +
      [0.2126, 0.7152, 0.0722][i] * (n <= 10.314 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4),
    0,
  );
const paths = process.argv.slice(2);
const queue = (paths.length ? paths : [...sitemap, "/aira-preview/"]).flatMap((url) =>
  [375, 1366].map((width) => ({ url, width })),
);
const results = [];
await review(async (open) => {
  const worker = async () => {
    const { send, size, visit, js } = await open();
    const decoder = await open();
    while (queue.length) {
      const { url, width } = queue.shift();
      await size(width);
      await visit(url);
      await pause(2000);
      await js("document.fonts.ready.then(()=>true)");
      const { rows, height } = await js("(" + collect + ")()");
      for (let top = 0; top < height; top += 6000) {
        const targets = rows
          .filter((r) => r.image)
          .flatMap((r) =>
            r.points
              .filter(([, y]) => y >= top && y < top + 6000)
              .map(([x, y]) => [r, [x, y - top]]),
          );
        if (!targets.length && top) continue;
        let bg = [];
        if (targets.length) {
          const { data } = await send("Page.captureScreenshot", {
            format: "png",
            captureBeyondViewport: true,
            clip: { x: 0, y: top, width, height: Math.min(6000, height - top), scale: 0.5 },
          });
          bg = await decoder.js(
            "(" + pixels + ")('" + data + "'," + JSON.stringify(targets.map((t) => t[1])) + ")",
          );
        }
        if (!top)
          for (const r of rows)
            if (!r.image) {
              targets.push([r]);
              bg.push(r.solid.map(Math.round));
            }
        for (let i = 0; i < targets.length; i++) {
          const [r] = targets[i],
            b = bg[i];
          if (b.length !== 3) throw Error("Missing pixel");
          for (const color of r.colors) {
            const [red, green, blue, a = 1] = color.match(/[\d.]+/g).map(Number);
            const fg = [red, green, blue].map((v, j) => b[j] + (v - b[j]) * a * r.alpha);
            const q = (0.05 + light(fg)) / (0.05 + light(b)),
              ratio = Math.max(q, 1 / q);
            if (!r.ratio || r.ratio > ratio)
              Object.assign(r, { ratio, background: b, foreground: color });
          }
        }
      }
      const findings = rows
        .filter((r) => r.alpha < 1 || r.ratio < (r.size >= 24 ? 3 : 4.5))
        .map(({ points, colors, solid, ...r }) => ({ ...r, ratio: +r.ratio.toFixed(3) }));
      results.push({ url, width, checked: rows.length, findings });
      console.log(url, width, rows.length, findings.length);
      writeFileSync(
        out + "/" + (process.env.CONTRAST_NAME || "contrast") + ".json",
        JSON.stringify(results, null, 2) + "\n",
      );
    }
  };
  await Promise.all(Array.from({ length: freemem() > 3.55 * 2 ** 30 ? 4 : 2 }, worker));
});
