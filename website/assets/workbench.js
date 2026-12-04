// Karigar Workbench — Sahkarmi's shared design layer (see workbench.css).
// Adds decoration only: a cutting-mat grid and measurement guides around the page's hero,
// a chapter rail, card spotlight, magnetic buttons, scroll reveals and a ticked logo ring.
// Never edits text, headings, links or metadata; every element it adds is aria-hidden.
// Performance: only the page class is set synchronously; everything else runs after the first
// paint, and nothing forces a synchronous layout (reveals use
// IntersectionObserver).
(() => {
  const doc = document.documentElement;
  if (doc.classList.contains("wb-on")) return;
  doc.classList.add("wb-on");

  const home = !!document.querySelector("header.site-header");
  const calm = !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const big = window.matchMedia("(min-width: 901px)").matches;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  const afterPaint = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));
  const deco = (tag, cls, html) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.setAttribute("aria-hidden", "true");
    if (html) el.innerHTML = html;
    return el;
  };

  // Home page keeps its own cinematic system; inner pages get the full workbench.
  doc.classList.add(home ? "wb-home" : "wb-page");
  if (!calm) doc.classList.add("wb-anim");

  // Headings that already carry their own number ("1. Install") get a plain section mark.
  // Text check only, so it can run before the first paint without a layout.
  document.querySelectorAll("main h2").forEach((h) => { if (/^\s*\d/.test(h.textContent)) h.classList.add("wb-num"); });

  afterPaint(() => {
    if (!home && fine && big) document.body.appendChild(deco("div", "wb-grain"));

    // ---------------------------------------------------------- hero: mat + measurement guides
    const findHero = () => {
      if (home) return document.querySelector(".hero-shot");
      const h1 = document.querySelector("main h1") || document.querySelector("h1");
      if (!h1) return null;
      const vw = doc.clientWidth;
      const narrow = (el) => { const w = el.getBoundingClientRect().width; return w > 0 && w < vw - 24; };
      for (const sel of [".dl-hero", ".hero-grid", ".tm-hero-grid", ".tm-hero .wrap", "section .wrap", "section"]) {
        const box = h1.closest(sel);
        if (box && narrow(box)) return box;
      }
      // Hero is loose inside <main>: group the eyebrow/crumbs, the h1 and its lead paragraphs.
      const parent = h1.parentElement;
      if (!parent || !narrow(parent)) return null;
      const group = [h1];
      let p = h1.previousElementSibling;
      while (p && p.matches("p.eyebrow, p.crumbs, nav.crumbs")) { group.unshift(p); p = p.previousElementSibling; }
      let n = h1.nextElementSibling;
      while (n && group.length < 6 && n.matches("p, .lead, .toc, ul.toc, .facts")) { group.push(n); n = n.nextElementSibling; }
      const wrap = document.createElement("div");
      wrap.className = "wb-hero";
      group[0].before(wrap);
      group.forEach((el) => wrap.appendChild(el));
      return wrap;
    };

    const hero = findHero();
    if (hero) {
      hero.classList.add(home ? "wb-rel" : "wb-mat");
      if (!home) hero.prepend(deco("div", "wb-matbg"));
      const spec = deco("div", "wb-spec",
        '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>' +
        '<i class="hx"></i><i class="vy"></i><i class="dot d1"></i>');
      hero.appendChild(spec);
      if (calm) hero.classList.add("wb-drawn");
      else requestAnimationFrame(() => hero.classList.add("wb-drawn"));
    }

    // ---------------------------------------------------------- logo tick-ring
    const mark = document.querySelector("header .brand svg, header .brand img, .site-header .brand svg, .site-header .brand img, .top .brand svg");
    if (mark && !mark.closest(".wb-ring")) {
      const ring = document.createElement("span");
      ring.className = "wb-ring";
      mark.before(ring);
      ring.appendChild(mark);
      let ticks = "";
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, r1 = i % 6 ? 45 : 41;
        ticks += `<line x1="${(50 + r1 * Math.cos(a)).toFixed(2)}" y1="${(50 + r1 * Math.sin(a)).toFixed(2)}" x2="${(50 + 48 * Math.cos(a)).toFixed(2)}" y2="${(50 + 48 * Math.sin(a)).toFixed(2)}"/>`;
      }
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("class", "wb-ticks");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = `<g stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${ticks}</g>`;
      ring.appendChild(svg);
    }

    // ---------------------------------------------------------- chapter rail + progress bar
    const prog = deco("div", "wb-prog");
    document.body.appendChild(prog);
    const heads = big ? [...document.querySelectorAll("main h2")].filter((h) => h.getClientRects().length) : [];
    let rail = null, knob = null, lbl = null, ticks = [], tops = [], max = 1, cur = -2;
    if (heads.length >= 3) {
      rail = deco("div", "wb-rail");
      knob = deco("i", "k");
      lbl = deco("span", "lbl");
      rail.append(knob, lbl);
      ticks = heads.map((h) => {
        const t = document.createElement("i");
        t.className = "t";
        t.addEventListener("click", () => h.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
        rail.appendChild(t);
        return t;
      });
      document.body.appendChild(rail);
    }
    const layout = () => {
      max = Math.max(1, doc.scrollHeight - window.innerHeight);
      if (!rail) return;
      tops = heads.map((h) => h.getBoundingClientRect().top + window.scrollY - 120);
      ticks.forEach((t, i) => { t.style.top = `${Math.min(100, (tops[i] / max) * 100)}%`; });
    };
    let queued = false;
    const update = () => {
      queued = false;
      const y = window.scrollY, f = Math.min(1, y / max);
      prog.style.transform = `scaleX(${f})`;
      if (!rail) return;
      rail.classList.toggle("on", y > window.innerHeight * 0.4);
      knob.style.top = lbl.style.top = `${f * 100}%`;
      let c = -1;
      const end = y >= max - 2;
      tops.forEach((t, i) => { const past = end || y >= t; if (past) c = i; ticks[i].classList.toggle("past", past); });
      if (c !== cur) {
        cur = c;
        lbl.textContent = c >= 0 ? `${String(c + 1).padStart(2, "0")} — ${heads[c].textContent.trim()}` : "";
        lbl.style.display = c >= 0 ? "" : "none";
      }
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    idle(() => { layout(); update(); });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { layout(); onScroll(); }, { passive: true });
    window.addEventListener("load", () => idle(() => { layout(); onScroll(); }));

    // ---------------------------------------------------------- reveal on scroll (inner pages, desktop)
    if (!home && !calm && big && "IntersectionObserver" in window) idle(() => {
      const items = [...document.querySelectorAll("main h2, main .cards > li, main .card, main figure, main table, main pre, main section > .wrap > p")]
        .filter((el) => !el.closest(".wb-hero, .wb-mat")).slice(0, 80);
      const first = new WeakSet();
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          const el = en.target;
          if (!first.has(el)) {
            // First report: only elements still below the fold get the hidden start state.
            first.add(el);
            if (en.isIntersecting || en.boundingClientRect.top < 0) { io.unobserve(el); return; }
            el.classList.add("wb-rv");
            return;
          }
          if (en.isIntersecting) { el.classList.add("wb-in"); io.unobserve(el); }
        });
      }, { rootMargin: "0px 0px -8% 0px" });
      const seen = new Map();
      items.forEach((el) => {
        const sib = seen.get(el.parentElement) || 0;
        seen.set(el.parentElement, sib + 1);
        if (sib) el.style.setProperty("--wb-d", `${Math.min(sib, 5) * 70}ms`);
        io.observe(el);
      });
      // Safety net: never leave content hidden (print, find-in-page, anchor jumps).
      const showAll = () => items.forEach((el) => el.classList.add("wb-in"));
      window.addEventListener("hashchange", showAll);
      window.addEventListener("beforeprint", showAll);
    });
  });

  if (!fine) return;

  // ------------------------------------------------------------ card spotlight + lift (lazy, on first hover)
  const cardSel = home
    ? ".card, .feature, .feat, .tile, .new-card, .kb-card"
    : ".cards > li, .card, .box, .cta, .uc, .sec .wrap > article, .tm-card, .tm-band article, details, .plan, .step, ol.steps > li, .steps > li, .fact, .grid > *";
  let rect = null, rectOf = null;
  document.addEventListener("pointerover", (e) => {
    const c = e.target.closest && e.target.closest(cardSel);
    if (!c || c.closest(".wb-hero, header, footer, nav")) return;
    if (!c.classList.contains("wb-spot")) c.classList.add("wb-spot");
    rect = null; rectOf = c;
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest && e.target.closest(".wb-spot");
    if (!c) return;
    if (rectOf !== c || !rect) { rect = c.getBoundingClientRect(); rectOf = c; }
    c.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    c.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }, { passive: true });
  window.addEventListener("scroll", () => { rect = null; }, { passive: true });

  // ------------------------------------------------------------ magnetic primary buttons
  if (calm) return;
  const magSel = home ? ".btn-primary, .hero-cta .btn" : "main .btn, .final .btn";
  let mag = null, magRect = null;
  document.addEventListener("pointerover", (e) => {
    const b = e.target.closest && e.target.closest(magSel);
    if (b === mag) return;
    if (mag) mag.style.transform = "";
    mag = b; magRect = null;
    if (b) b.classList.add("wb-mag");
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (!mag) return;
    if (!magRect) magRect = mag.getBoundingClientRect();
    const x = (e.clientX - magRect.left - magRect.width / 2) / magRect.width, y = (e.clientY - magRect.top - magRect.height / 2) / magRect.height;
    if (Math.abs(x) > 0.9 || Math.abs(y) > 0.9) { mag.style.transform = ""; mag = null; return; }
    mag.style.transform = `translate(${(x * 8).toFixed(1)}px, ${(y * 6).toFixed(1)}px)`;
  }, { passive: true });
})();
