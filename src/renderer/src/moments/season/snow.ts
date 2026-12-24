// One backing store. A short high-rate opening gives way to a sleeping timer
// between calm paints. Time is accumulated only while the picture is visible.
/** How long the snow lets a new screen paint first. */
export const SETTLE_MS = 250;

export function snow(root: HTMLElement, lite: boolean, still: boolean, party: boolean) {
  const canvas = root.querySelector("canvas");
  const sleigh = root.querySelector<SVGSVGElement>(".sb-sleigh");
  if (!canvas || !sleigh) throw new Error("Winter scene missing");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Read with the first size, when the page is laid out: asked for earlier, the colours of a
  // banner whose size decides its style cost a layout of the whole new Home (A7).
  let palette: string[] = [];
  const readPalette = () => {
    const theme = getComputedStyle(root);
    palette = [
      ["--surface-1", "#ffffff"],
      ["--brand-turmeric", "#f2b33d"],
      ["--brand-saffron", "#e8772e"],
      ["--paper-active", "#fbe5d0"],
      ["--brand-leaf", "#2e8b57"],
    ].map(([key, fallback]) => theme.getPropertyValue(key).trim() || fallback);
  };
  let clear = { left: 0, top: 0, right: 0, bottom: 0 };
  const flakes = Array.from({ length: lite ? 26 : 54 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    z: i % 3,
    offset: Math.random() * 6.28,
  }));
  let w = 0,
    h = 0,
    elapsed = 0,
    last = 0,
    frame = 0,
    timer = 0,
    active = false,
    burst = -2000;
  let visitAt = 60000,
    winkAt = 14200;
  let fpsAt = 0,
    frames = 0;
  const count = () => (elapsed < 9000 && !still ? flakes.length : lite ? 15 : 24);
  function dot(x: number, y: number, r: number) {
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function sparkle(x: number, y: number, r: number) {
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x - r * 0.21, y - r * 0.21);
    ctx.lineTo(x, y - r * 1.45);
    ctx.lineTo(x + r * 0.21, y - r * 0.21);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x + r * 0.21, y + r * 0.21);
    ctx.lineTo(x, y + r * 1.45);
    ctx.lineTo(x - r * 0.21, y + r * 0.21);
    ctx.fill();
  }
  // Both layers of a firework reuse the same unit-sized starburst.
  // Construct it only in the moving, full New Year scene.
  let rays: Path2D | undefined;
  function fireworkShape() {
    const shape = new Path2D();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        u = Math.cos(a),
        v = Math.sin(a);
      shape.moveTo(100 * u + 2.6, 100 * v);
      shape.arc(100 * u, 100 * v, 2.6, 0, Math.PI * 2);
      shape.moveTo(52 * u, 52 * v);
      shape.lineTo(91 * u - 1.7 * v, 91 * v + 1.7 * u);
      shape.lineTo(91 * u + 1.7 * v, 91 * v - 1.7 * u);
      shape.closePath();
    }
    return shape;
  }
  function fireworks() {
    if (!ctx) return;
    if (!lite)
      for (let k = 0; k < 3; k++) {
        const t = (elapsed - 350 - k * 540) / 2150;
        if (t <= 0 || t >= 1) continue;
        const radius = (1 - (1 - t) ** 3) * Math.min(h * 0.41, w * 0.116);
        const x = w * (0.63 + 0.123 * k),
          y = h * (k === 1 ? 0.34 : 0.46) + h * 0.23 * t * t;
        ctx.globalAlpha = Math.sin(t * Math.PI) ** 0.7;
        rays ??= fireworkShape();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(k);
        ctx.scale(radius / 100, radius / 100);
        ctx.fillStyle = palette[k + 1];
        ctx.fill(rays);
        ctx.rotate(Math.PI / 12);
        ctx.scale(0.69, 0.69);
        ctx.fillStyle = palette[(k + 2) % 4];
        ctx.fill(rays);
        ctx.restore();
      }
    const fall = (elapsed - 700) / 5600;
    if (fall > 0 && fall < 1) {
      ctx.globalAlpha = Math.min(1, fall * 8, (1 - fall) * 5);
      for (let i = 0; i < (lite ? 9 : 22); i++) {
        ctx.fillStyle = palette[1 + (i % 4)];
        ctx.save();
        ctx.translate(
          w * (0.52 + (0.47 * ((i * 19) % 37)) / 37) + Math.sin(fall * 8 + i) * 14,
          h * (fall * 1.9 - (i % 8) * 0.12),
        );
        ctx.rotate(i + fall * 9);
        ctx.fillRect(-2, -4, 4 * Math.cos(i + fall * 10), 8);
        ctx.restore();
      }
    }
  }
  function draw() {
    if (!ctx || !sleigh || !w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const s = elapsed / 1000;
    const breeze = Math.min(s, 9) + Math.max(0, s - 9) * 0.045;
    const wind = 11 * Math.sin(breeze * 0.56) + 7 * Math.sin(breeze * 0.93);
    ctx.fillStyle = palette[0];
    // Glints share the snow clock. Animating each repeated SVG light would
    // invalidate every instance of the wire at the display refresh rate.
    for (let group = -34; group < w; group += 200) {
      for (let i = ((group + 34) / 200) % 2; i < 7; i += 2) {
        const x = 15 + i * 28;
        const y = 0.0018 * x * (200 - x) + (w <= 740 ? 0 : 5);
        const wave = 0.5 + 0.5 * Math.cos((x + group) * 0.7 + breeze * (1.2 + (i % 3) * 0.25));
        ctx.globalAlpha = 0.42 * wave;
        dot(x + group, y, 3.6);
      }
    }
    const n = count();
    // Day snow is white with a soft pale-blue edge, so it reads as snow on the light sky.
    const day = root.dataset.night !== "true";
    ctx.fillStyle = "#ffffff";
    if (day) {
      ctx.shadowColor = "rgba(96, 130, 190, 0.5)";
      ctx.shadowBlur = 2.5;
    }
    for (let i = 0; i < n; i++) {
      const f = flakes[i],
        z = f.z;
      const x = f.x * w + (wind + 7 * Math.sin(breeze + f.offset)) * (0.62 + z * 0.34);
      const y =
        ((f.y * (h + 10) + (Math.min(s, 9) + Math.max(0, s - 9) * 0.052) * (11 + z * 10)) %
          (h + 10)) -
        5;
      const r = 0.95 + z * 0.82;
      // Never over the text, never at the banner's bottom edge.
      if (x > clear.left && x < clear.right && y > clear.top && y < clear.bottom) continue;
      if (y > h - r - 2) continue;
      ctx.globalAlpha = day ? 0.9 : 0.48 + z * 0.21;
      dot(x, y, r);
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    // Two cut-paper snow crystals beyond the type column.
    if (!lite && w > 740)
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.translate(w * (i ? 0.923 : 0.588), h * (i ? 0.36 : 0.48) + 3 * Math.sin(breeze + i));
        ctx.rotate((i ? 1 : -1) * breeze * 0.095);
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = palette[0];
        ctx.lineWidth = 1.65;
        ctx.lineCap = "round";
        const r = h * (i ? 0.074 : 0.098);
        for (let arm = 0; arm < 6; arm++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, r);
          ctx.moveTo(-r * 0.25, r * 0.7);
          ctx.lineTo(0, r * 0.5);
          ctx.lineTo(r * 0.25, r * 0.7);
          ctx.moveTo(-r * 0.17, r * 0.9);
          ctx.lineTo(0, r * 0.74);
          ctx.lineTo(r * 0.17, r * 0.9);
          ctx.stroke();
          ctx.rotate(Math.PI / 3);
        }
        ctx.restore();
      }
    for (let i = 0; i < 11; i++) {
      const x = w * (0.48 + ((i * 0.1733) % 0.48));
      const y = h * (0.2 + ((i * 0.275) % 0.54));
      // In right-to-left the text sits on this side: sparkles keep 12 px plus their own size
      // clear of the text box, at every width.
      const reach = 12 + (2.2 + (i % 4)) * 1.45;
      if (
        x > clear.left - reach &&
        x < clear.right + reach &&
        y > clear.top - reach &&
        y < clear.bottom + reach
      )
        continue;
      ctx.globalAlpha = 0.64 + 0.35 * Math.sin(i + breeze * 1.4);
      ctx.fillStyle = palette[i % 3 === 0 ? 1 : 0];
      sparkle(x, y, 2.2 + (i % 4));
    }
    if (!still && s <= 4.2) {
      const p = Math.min(1, s / 4);
      // Keep the sleigh in the high part of the sky until it clears the text.
      const width = Math.min(
          h * (0.38 + 0.17 * Math.max(0, Math.sin((p - 0.46) * Math.PI * 1.8))),
          w * 0.101,
        ),
        x = (w + width * 2) * p - width;
      const y = h * (0.16 + 0.32 * Math.max(0, Math.sin((p - 0.52) * Math.PI * 2.2)) ** 2);
      sleigh.style.transform = `translate(${x - 52}px,${y - 31.33}px) rotate(${-11 * Math.cos(p * 7)}deg) scale(${width / 104})`;
      for (let j = 0; j < 16; j++) {
        ctx.fillStyle = palette[j % 2];
        ctx.globalAlpha = 1 - j / 16;
        sparkle(
          x - width * (0.45 + j * 0.079),
          y + width * (0.16 + 0.065 * Math.sin(j + s * 4)),
          1 + (j % 4),
        );
      }
    }
    const jump = (elapsed - burst) / 680;
    if (jump < 1) {
      ctx.fillStyle = palette[0];
      ctx.globalAlpha = 1 - jump;
      for (let i = 0; i < 14; i++)
        dot(
          w * 0.818 + (i % 2 ? -1 : 1) * h * (0.08 + i * 0.017) * jump,
          h * (0.89 - (0.21 + (i % 4) * 0.06) * Math.sin(Math.PI * jump)),
          2 + (i % 4),
        );
    }
    if (party && !still && s < 6.4) fireworks();
    if (root.dataset.flakes !== String(n)) root.dataset.flakes = String(n);
  }
  function size() {
    if (!canvas || !ctx) return;
    if (palette.length === 0) readPalette();
    w = root.clientWidth;
    h = root.clientHeight;
    const copy = root.querySelector(".sb-copy")?.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    clear = copy
      ? {
          left: copy.left - box.left - 8,
          top: copy.top - box.top - 8,
          right: copy.right - box.left + 8,
          bottom: copy.bottom - box.top + 8,
        }
      : { left: 0, top: 0, right: 0, bottom: 0 };
    const ratio = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  function tick(time: number) {
    if (!active) return;
    // The first frame can come before the observer brought the size.
    if (w === 0) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const show = elapsed < 9000;
    const animated = show || elapsed - burst < 700;
    const delay = animated ? 1000 / (show ? (lite ? 20 : 30) : 15) : lite ? 1250 : 1000;
    if (time - last >= delay - 0.5) {
      elapsed += time - last;
      last = time;
      if (elapsed >= 9000) {
        root.classList.toggle("sb-quiet", true);
        if (elapsed >= visitAt) {
          root.classList.add("sb-visit");
          visitAt = elapsed + 64000;
        } else if (elapsed > visitAt - 60000 && root.classList.contains("sb-visit"))
          root.classList.remove("sb-visit");
        if (elapsed >= winkAt) {
          root.classList.add("sb-wink");
          winkAt = elapsed + 11500;
        } else if (root.classList.contains("sb-wink")) root.classList.remove("sb-wink");
      }
      draw();
      frames++;
      if (time - fpsAt >= 1000) {
        const reading = ((frames * 1000) / (time - fpsAt)).toFixed(1);
        if (root.dataset.fps !== reading) root.dataset.fps = reading;
        fpsAt = time;
        frames = 0;
      }
    }
    if (animated) frame = requestAnimationFrame(tick);
    else timer = window.setTimeout(() => tick(performance.now()), delay);
  }
  let settle: number | undefined;
  const observer = new ResizeObserver(size);
  function pause() {
    active = false;
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    window.clearTimeout(settle);
    observer.disconnect();
    root.dataset.fps = "0";
  }
  return {
    pause,
    start() {
      if (elapsed === 0) {
        root.classList.remove("sb-quiet", "sb-visit", "sb-wink");
        sleigh.style.removeProperty("transform");
      }
      last = fpsAt = performance.now();
      frames = 0;
      active = !still;
      // The snow comes in just after the new screen is painted: asked for in the same moment, the
      // first stroke on the canvas waited up to 100 ms for that painting (A7).
      settle = window.setTimeout(() => {
        observer.observe(root);
        if (!active) return;
        // A tap on the banner may have started the clock already: one loop, never two.
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
        last = fpsAt = performance.now();
        frame = requestAnimationFrame(tick);
      }, SETTLE_MS);
    },
    puff() {
      if (active) {
        burst = elapsed;
        if (elapsed >= 9000) {
          window.clearTimeout(timer);
          cancelAnimationFrame(frame);
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      }
    },
  };
}
