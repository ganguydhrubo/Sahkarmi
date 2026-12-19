// Home page structure: grouped menu, "on this page" bar, live app preview, teamwork picture.
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Same test the page uses for its button text: a Mac visitor gets the Apple logo first.
  if (/Mac/i.test(navigator.userAgent) && !/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    document.documentElement.classList.add("is-mac");
  }

  // ---------- Grouped menu ----------
  const groups = [...document.querySelectorAll(".ng")];
  const hoverMenu = matchMedia("(hover: hover) and (min-width: 901px)");
  const setOpen = (group, open) => {
    group.classList.toggle("open", open);
    group.querySelector(".ng-btn").setAttribute("aria-expanded", String(open));
  };
  const closeAll = (except) => {
    for (const group of groups) if (group !== except) setOpen(group, false);
  };
  for (const group of groups) {
    let timer = 0;
    group.querySelector(".ng-btn").addEventListener("click", () => {
      const open = !group.classList.contains("open");
      closeAll(group);
      setOpen(group, open);
    });
    group.addEventListener("mouseenter", () => {
      if (!hoverMenu.matches) return;
      clearTimeout(timer);
      closeAll(group);
      setOpen(group, true);
    });
    group.addEventListener("mouseleave", () => {
      if (!hoverMenu.matches) return;
      timer = setTimeout(() => setOpen(group, false), 160);
    });
    group.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeAll();
    });
  }
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".ng")) closeAll();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const open = groups.find((group) => group.classList.contains("open"));
    if (!open) return;
    setOpen(open, false);
    open.querySelector(".ng-btn").focus();
  });

  // ---------- "On this page" bar ----------
  const chapterLinks = [...document.querySelectorAll(".chapters a[data-sections]")];
  if (chapterLinks.length && "IntersectionObserver" in window) {
    const owner = new Map();
    for (const link of chapterLinks) {
      for (const id of link.dataset.sections.split(" ")) {
        const section = document.getElementById(id);
        if (section) owner.set(section, link);
      }
    }
    const visible = new Set();
    const mark = () => {
      let current = null;
      let best = Infinity;
      for (const section of visible) {
        const top = Math.abs(section.getBoundingClientRect().top - 130);
        if (top < best) {
          best = top;
          current = owner.get(section);
        }
      }
      if (!current) return;
      for (const link of chapterLinks) {
        if (link === current) {
          if (link.getAttribute("aria-current") !== "true") {
            link.setAttribute("aria-current", "true");
            const bar = link.parentElement;
            bar.scrollTo({ left: link.offsetLeft - 60, behavior: reduceMotion ? "auto" : "smooth" });
          }
        } else link.removeAttribute("aria-current");
      }
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        mark();
      },
      { rootMargin: "-120px 0px -45% 0px" },
    );
    for (const section of owner.keys()) watcher.observe(section);
  }

  // ---------- Live app preview ----------
  const view = document.querySelector(".try-view");
  if (view) {
    const frame = view.querySelector("iframe");
    const WIDTH = 1240;
    const fit = () => {
      frame.style.transform = `scale(${view.clientWidth / WIDTH})`;
    };
    fit();
    addEventListener("resize", fit);
    // The box can get its width after this script runs; a scale of 0 would leave the app invisible.
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(view);
    let previewLang = "en";
    const address = () => {
      const dark = matchMedia("(prefers-color-scheme: dark)").matches;
      return `${frame.dataset.src}?theme=${dark ? "dark" : "light"}&lang=${previewLang}`;
    };
    const load = () => {
      if (frame.src) return;
      frame.addEventListener("load", () => setTimeout(() => view.classList.add("ready"), 500), {
        once: true,
      });
      frame.src = address();
    };
    // The page language menu also sets the preview language.
    document.addEventListener("sahkarmi:language", (event) => {
      previewLang = event.detail;
      for (const other of document.querySelectorAll("[data-try-lang]")) {
        other.setAttribute("aria-pressed", String(other.dataset.tryLang === previewLang));
      }
      // Only when the language really changed: the same address again would load the app twice.
      if (frame.src && frame.src !== new URL(address(), location.href).href) frame.src = address();
    });
    // Language chips: the preview opens again in the chosen language.
    const langButtons = [...document.querySelectorAll("[data-try-lang]")];
    for (const button of langButtons) {
      button.addEventListener("click", () => {
        previewLang = button.dataset.tryLang;
        for (const other of langButtons) other.setAttribute("aria-pressed", String(other === button));
        frame.src = address();
        view.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      });
    }
    if ("IntersectionObserver" in window) {
      const near = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            near.disconnect();
            if (location.hash === "#try" || scrollY > 40) load();
            else {
              const start = () => { if (!frame.src) load(); };
              view.addEventListener("pointerenter", start, {once:true});
              view.addEventListener("focusin", start, {once:true});
              addEventListener("scroll", start, {once:true, passive:true});
              setTimeout(start, 1250);
            }
          }
        },
        { rootMargin: "140px 0px" },
      );
      near.observe(view);
    } else load();

// Navigate only documented sample screens. Never click an action inside a job.
    const routes = {
      Team: ["work", "orchestrator"],
      Schedules: ["automate", "schedules"],
      Marketplace: ["library", "marketplace"],
      Knowledge: ["library", "knowledge"],
    };
    const settingsTitles = new Set(["Settings", "सेटिंग्स", "সেটিংস", "Einstellungen", "Ajustes", "Paramètres", "Impostazioni", "Configurações", "Instellingen", "Ustawienia", "Ayarlar", "Настройки", "الإعدادات", "הגדרות", "設定", "설정", "设置"]);
    let retry;
    const cancelPreviewJump = () => clearTimeout(retry);
    document.addEventListener("sahkarmi:language", cancelPreviewJump);
    langButtons.forEach((control) => control.addEventListener("click", cancelPreviewJump));
    for (const button of document.querySelectorAll("[data-try]")) {
      button.addEventListener("click", () => {
        cancelPreviewJump();
        load();
        view.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
        const name = button.dataset.try;
        let attempts = 0;
        let entered = false;
        const run = () => {
          const doc = frame.contentDocument;
          if (doc && doc.URL === frame.src) {
            const route = routes[name];
            const rail = doc.querySelector("button.simple-rail-place");
            let target;
            if (rail && route) {
              const [hub, tab] = route;
              target = doc.querySelector('button[data-hub-tab="' + tab + '"]');
              if (!target && !entered) {
                const parent = doc.querySelector('button[data-hub="' + hub + '"]');
                if (parent) {
                  entered = true;
                  parent.click();
                }
              }
            } else if (rail && name === "Approvals") {
              target = doc.querySelector('button.simple-rail-place[data-tour="approvals"]');
            } else if (rail && name === "Settings") {
              target = [...doc.querySelectorAll("button.simple-rail-place")].find(item => settingsTitles.has(item.title));
            } else if (!rail && (route || name === "Approvals" || name === "Settings")) {
              target = doc.querySelector('button[aria-label="' + name + '"]');
            }
            if (target) {
              if (target.getAttribute("aria-current") !== "page") target.click();
              return;
            }
          }
          if (++attempts < 48) retry = setTimeout(run, attempts < 5 ? 65 : 200);
          else {
            const fallback = document.querySelector(".try-open");
            fallback?.focus({ preventScroll: true });
            fallback?.scrollIntoView({block: "center"});
          }
        };
        run();
      });
    }
  }

  // ---------- Teamwork: the business as one living network ----------
  const brain = document.querySelector("[data-brain]");
  if (brain) {
    const canvas = brain.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const get = (name) => brain.querySelector(`[data-node="${name}"]`);
    const you = get("you");
    const cust = get("cust");
    const core = get("core");
    const bots = [...brain.querySelectorAll(".bn-bot")];
    const apps = [...brain.querySelectorAll(".bn-app")];
    const facts = [...brain.querySelectorAll("[data-fact]")];
    const steps = [...document.querySelectorAll(".brain-steps li")];
    const lead = bots[0];
    const at = new Map(); // element -> { x, y }
    let width = 0;
    let height = 0;
    let tall = false;
    let step = 0;
    let stepStart = 0;
    let running = false;
    let spin = 0;
    let last = 0;
    const STEP_MS = 3000;

    const size = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      width = brain.clientWidth;
      height = brain.clientHeight;
      tall = width < 700;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const put = (el, x, y) => {
      at.set(el, { x, y });
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    };
    const layout = () => {
      const cx = width / 2;
      const cy = height / 2;
      put(core, cx, cy);
      if (tall) {
        put(you, cx, 40);
        put(cust, cx, height - 44);
      } else {
        put(you, Math.max(60, width * 0.07), cy);
        put(cust, Math.min(width - 70, width * 0.93), cy);
      }
      const botR = tall ? Math.min(width * 0.27, 118) : Math.min(width * 0.15, height * 0.3);
      bots.forEach((bot, index) => {
        const angle = spin + (index / bots.length) * Math.PI * 2 - Math.PI / 2;
        put(bot, cx + Math.cos(angle) * botR, cy + Math.sin(angle) * botR * (tall ? 1 : 0.92));
      });
      const rx = tall ? width * 0.41 : Math.min(width * 0.33, 400);
      const ry = tall ? height * 0.33 : height * 0.42;
      apps.forEach((item, index) => {
        const angle = -spin * 0.6 + (index / apps.length) * Math.PI * 2 + 0.3;
        put(item, cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry);
      });
      facts.forEach((fact, index) => {
        const angle = (index / facts.length) * Math.PI * 2 - 0.6 + spin * 0.4;
        const r = tall ? 64 : 84;
        fact.style.left = `${cx + Math.cos(angle) * r * 1.5}px`;
        fact.style.top = `${cy + Math.sin(angle) * r * 0.62}px`;
      });
    };
    const nearestApps = (bot, count) => {
      const p = at.get(bot);
      return [...apps]
        .sort((a, b) => {
          const pa = at.get(a);
          const pb = at.get(b);
          return Math.hypot(pa.x - p.x, pa.y - p.y) - Math.hypot(pb.x - p.x, pb.y - p.y);
        })
        .slice(0, count);
    };
    // Which links carry the job in each step.
    const linksFor = (index) => {
      if (index === 0) return [[you, lead]];
      if (index === 1) return bots.slice(1).map((bot) => [lead, bot]);
      if (index === 2) return bots.flatMap((bot) => nearestApps(bot, 2).map((item) => [bot, item]));
      if (index === 3) return bots.map((bot) => [bot, core]);
      if (index === 4) return bots.map((bot) => [core, bot]);
      return [
        [lead, you],
        [you, cust],
      ];
    };
    const colourOf = (el) => el.style.getPropertyValue("--halo") || "#e8772e";
    const line = (a, b, bend) => {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      return { cx: mx - (b.y - a.y) * bend, cy: my + (b.x - a.x) * bend };
    };
    const pointOn = (a, b, c, t) => ({
      x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.cx + t * t * b.x,
      y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.cy + t * t * b.y,
    });
    const draw = (time) => {
      const ink = getComputedStyle(brain).color;
      ctx.clearRect(0, 0, width, height);
      // The quiet web: every coworker is joined to the memory and to its nearest apps.
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 7]);
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.2;
      for (const bot of bots) {
        const p = at.get(bot);
        const c = at.get(core);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
        for (const item of nearestApps(bot, 2)) {
          const q = at.get(item);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      // The live part: this step's links, with the job travelling along them.
      const active = linksFor(step);
      const phase = ((time - stepStart) % 1300) / 1300;
      active.forEach(([from, to], index) => {
        const a = at.get(from);
        const b = at.get(to);
        const c = line(a, b, from === you && to === cust ? 0.42 : 0.12);
        const colour = from === core || from === you ? "#e8772e" : colourOf(from);
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(c.cx, c.cy, b.x, b.y);
        ctx.stroke();
        for (let k = 0; k < 2; k += 1) {
          const t = (phase + k * 0.5 + index * 0.13) % 1;
          for (let tail = 0; tail < 4; tail += 1) {
            const p = pointOn(a, b, c, Math.max(0, t - tail * 0.035));
            ctx.globalAlpha = (1 - tail * 0.24) * Math.sin(Math.PI * t) ** 0.5;
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.6 - tail * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      ctx.globalAlpha = 1;
    };
    const mark = () => {
      const active = new Set(linksFor(step).flat());
      for (const el of [you, cust, core, ...bots, ...apps]) el.classList.toggle("on", active.has(el));
      brain.classList.toggle("remembering", step === 3 || step === 4);
      steps.forEach((item, index) => item.classList.toggle("on", index === step));
    };
    const frame = (time) => {
      if (!running) return;
      spin += Math.min(time - last, 60) * 0.00006;
      last = time;
      if (time - stepStart > STEP_MS) {
        step = (step + 1) % 6;
        stepStart = time;
        mark();
      }
      layout();
      draw(time);
      requestAnimationFrame(frame);
    };

    size();
    layout();
    mark();
    draw(0);
    let resizeTimer = 0;
    addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        size();
        layout();
        draw(performance.now());
      }, 150);
    });
    // A click on a step shows that step (also the way to read it with motion turned off).
    steps.forEach((item, index) => {
      item.addEventListener("click", () => {
        step = index;
        stepStart = performance.now();
        mark();
        layout();
        draw(stepStart + 400);
      });
    });
    if (!reduceMotion && "IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          const seen = entries.some((entry) => entry.isIntersecting);
          if (seen && !running) {
            for (const image of brain.querySelectorAll("img[data-idle]")) {
              image.src = image.dataset.idle;
              image.removeAttribute("data-idle");
            }
            running = true;
            last = performance.now();
            stepStart = last;
            requestAnimationFrame(frame);
          } else if (!seen) running = false;
        },
        { threshold: 0.2 },
      ).observe(brain);
    }
  }
})();
