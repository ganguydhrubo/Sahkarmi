// Home page globe (#world): a slowly turning dotted globe with one glowing light per city where
// someone downloaded Sahkarmi, and arcs of light travelling between the cities. Plain canvas, no
// library. The old places come from /assets/world-map.json; new ones come from the download
// relay's public feed (?feed=map), which holds only place names and coordinates: no visitor
// details. Nothing runs until the section is near the screen.
(() => {
  const section = document.getElementById("world");
  const canvas = section?.querySelector("canvas");
  if (!section || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const tip = section.querySelector(".world-tip");
  const live = section.querySelector(".world-live");
  const liveCity = section.querySelector(".world-live-city");
  const controls = section.querySelector(".earth-controls");
  const spin = section.querySelector("[data-spin]");
  const badge = section.querySelector(".world-on");
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const saver = !!navigator.connection?.saveData;
  let still = quiet.matches || saver;
  let pollAt = 0;
  let loading = false;
  let lastRefresh = 0;
  let staleTimer = 0;
  const endpoint = (
    document.querySelector('meta[name="sahkarmi-download-notify"]')?.getAttribute("content") || ""
  ).trim();

  const RAD = Math.PI / 180;
  const SAFFRON = "232, 119, 46";
  const GOLD = "255, 205, 120";
  const LAND = ["190, 205, 255, 0.13", "190, 205, 255, 0.24", "200, 214, 255, 0.36", "214, 224, 255, 0.5"];
  const points = []; // { label, v, lon, phase, speed, ringAt, flashAt, sx, sy, sz }
  const known = new Set();
  let land = null; // unit vectors of the land dots: x, y, z, x, y, z ...
  let arcs = []; // { from, to, angle, lift, start, length }
  let width = 0;
  let cx = 0;
  let cy = 0;
  let radius = 0;
  let turn = 36 * RAD; // the longitude facing the visitor
  let tilt = 20 * RAD;
  let turnTo = null;
  let dragging = false;
  let hovering = false;
  let dragX = 0;
  let dragY = 0;
  let restUntil = 0;
  let nextArcAt = 0;
  let lastTime = 0;
  let onScreen = false;
  let frame = 0;
  let lastSeen = 0;
  let firstFeed = true;
  let liveTimer = 0;
  let sinTurn = 0;
  let cosTurn = 1;
  let sinTilt = 0;
  let cosTilt = 1;

  const unit = (lat, lon) => {
    const c = Math.cos(lat * RAD);
    return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
  };

  const addPoint = (label, lat, lon) => {
    if (!label || label.length > 120 || Math.abs(lat) > 90 || Math.abs(lon) > 180 || known.has(label) || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    known.add(label);
    const point = {
      label,
      v: unit(lat, lon),
      lon: lon * RAD,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 0.9,
      ringAt: -1,
      flashAt: -9,
      sx: 0,
      sy: 0,
      sz: -1,
    };
    points.push(point);
    return point;
  };

  // The 2-degree land grid becomes dots on the sphere; near the poles columns are thinned so the
  // dots stay evenly spaced.
  const buildLand = (map) => {
    const list = [];
    map.rows.forEach((runs, row) => {
      const lat = map.latTop - row * map.step;
      const every = Math.max(1, Math.round(1 / Math.max(0.12, Math.cos(lat * RAD))));
      for (let i = 0; i < runs.length; i += 2) {
        for (let c = runs[i]; c < runs[i] + runs[i + 1]; c += 1) {
          if (c % every) continue;
          const v = unit(lat, map.lonLeft + c * map.step);
          list.push(v[0], v[1], v[2]);
        }
      }
    });
    land = new Float32Array(list);
  };

  const size = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width;
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cx = box.width / 2;
    cy = box.height / 2;
    radius = Math.min(box.width, box.height) * 0.41;
  };

  const shortest = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

  const startArc = (seconds) => {
    const front = points.filter((point) => point.sz > 0.15);
    if (front.length < 1 || points.length < 2) return;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const from = front[Math.floor(Math.random() * front.length)];
      const to = points[Math.floor(Math.random() * points.length)];
      if (from === to) continue;
      const dot = from.v[0] * to.v[0] + from.v[1] * to.v[1] + from.v[2] * to.v[2];
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      if (angle < 0.22 || angle > 2.1) continue;
      arcs.push({ from, to, angle, lift: 0.1 + angle * 0.16, start: seconds, length: 1.1 + angle * 0.7 });
      return;
    }
  };

  const drawArc = (arc, seconds) => {
    const progress = (seconds - arc.start) / arc.length;
    if (progress >= 1.45) return false;
    const head = Math.min(1, progress);
    const tail = Math.max(0, progress - 0.45);
    if (progress >= 1 && arc.to.flashAt < arc.start) arc.to.flashAt = seconds;
    const sinAngle = Math.sin(arc.angle);
    const steps = 22;
    let lastX = 0;
    let lastY = 0;
    let lastSeen = false;
    ctx.lineCap = "round";
    for (let step = 0; step <= steps; step += 1) {
      const t = tail + ((head - tail) * step) / steps;
      const a = Math.sin((1 - t) * arc.angle) / sinAngle;
      const b = Math.sin(t * arc.angle) / sinAngle;
      const scale = 1 + arc.lift * Math.sin(Math.PI * t);
      const vx = a * arc.from.v[0] + b * arc.to.v[0];
      const vy = a * arc.from.v[1] + b * arc.to.v[1];
      const vz = a * arc.from.v[2] + b * arc.to.v[2];
      const x = (vx * cosTurn - vz * sinTurn) * scale;
      const z = vx * sinTurn + vz * cosTurn;
      const y = (vy * cosTilt - z * sinTilt) * scale;
      const depth = vy * sinTilt + z * cosTilt;
      const seen = depth > 0 || Math.hypot(x, y) > 1;
      const sx = cx + radius * x;
      const sy = cy - radius * y;
      if (step && seen && lastSeen) {
        const strength = step / steps;
        ctx.strokeStyle = `rgba(${GOLD}, ${strength * 0.95})`;
        ctx.lineWidth = 0.6 + strength * 1.5;
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      if (step === steps && seen && progress < 1) {
        const spark = ctx.createRadialGradient(sx, sy, 0, sx, sy, 7);
        spark.addColorStop(0, "rgba(255, 244, 220, 0.95)");
        spark.addColorStop(1, `rgba(${GOLD}, 0)`);
        ctx.fillStyle = spark;
        ctx.beginPath();
        ctx.arc(sx, sy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      lastX = sx;
      lastY = sy;
      lastSeen = seen;
    }
    return true;
  };

  const draw = (seconds) => {
    if (!land || !width) return;
    sinTurn = Math.sin(turn);
    cosTurn = Math.cos(turn);
    sinTilt = Math.sin(tilt);
    cosTilt = Math.cos(tilt);
    ctx.clearRect(0, 0, width, width * 2);

    // The air around the globe, then the globe itself.
    const air = ctx.createRadialGradient(cx, cy, radius * 0.9, cx, cy, radius * 1.22);
    air.addColorStop(0, "rgba(96, 140, 255, 0.34)");
    air.addColorStop(0.4, "rgba(96, 140, 255, 0.1)");
    air.addColorStop(1, "rgba(96, 140, 255, 0)");
    ctx.fillStyle = air;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.22, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(
      cx - radius * 0.38,
      cy - radius * 0.42,
      radius * 0.05,
      cx,
      cy,
      radius * 1.05,
    );
    body.addColorStop(0, "#33599c");
    body.addColorStop(0.5, "#152d5a");
    body.addColorStop(1, "#06132f");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(162, 207, 255, 0.69)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw fine latitude and longitude curves with hidden-line removal.
    ctx.save();
    ctx.strokeStyle = "rgba(172,208,255,0.13)";
    ctx.lineWidth = 0.72;
    const grid = (parallel, fixed) => {
      ctx.beginPath();
      let pen = false;
      for (let a = parallel ? -180 : -90; a <= (parallel ? 180 : 90); a += 3) {
        const [vx, vy, vz] = parallel ? unit(fixed, a) : unit(a, fixed);
        const z = vx * sinTurn + vz * cosTurn;
        if (vy * sinTilt + z * cosTilt < 0.02) { pen = false; continue; }
        const x = cx + radius * (vx * cosTurn - vz * sinTurn);
        const y = cy - radius * (vy * cosTilt - z * sinTilt);
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
      ctx.stroke();
    };
    for (let lat = -60; lat <= 60; lat += 30) grid(true, lat);
    for (let lon = -180; lon < 180; lon += 30) grid(false, lon);
    ctx.restore();

    // Land dots, in four brightness steps from the edge to the middle.
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const dot = Math.max(0.75, radius * 0.0086);
    for (let i = 0; i < land.length; i += 3) {
      const z = land[i] * sinTurn + land[i + 2] * cosTurn;
      const depth = land[i + 1] * sinTilt + z * cosTilt;
      if (depth <= 0.03) continue;
      const x = cx + radius * (land[i] * cosTurn - land[i + 2] * sinTurn);
      const y = cy - radius * (land[i + 1] * cosTilt - z * sinTilt);
      const r = dot * (0.5 + 0.5 * depth);
      const path = paths[depth < 0.25 ? 0 : depth < 0.5 ? 1 : depth < 0.75 ? 2 : 3];
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, Math.PI * 2);
    }
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = `rgba(${LAND[i]})`;
      ctx.fill(paths[i]);
    }

    // Where each city is on the screen now.
    for (const point of points) {
      const z = point.v[0] * sinTurn + point.v[2] * cosTurn;
      point.sz = point.v[1] * sinTilt + z * cosTilt;
      point.sx = cx + radius * (point.v[0] * cosTurn - point.v[2] * sinTurn);
      point.sy = cy - radius * (point.v[1] * cosTilt - z * sinTilt);
    }

    if (!still) {
      if (seconds >= nextArcAt && arcs.length < 1) {
        startArc(seconds);
        nextArcAt = seconds + 4 + Math.random() * 2;
      }
      arcs = arcs.filter((arc) => drawArc(arc, seconds));
    }

    const core = Math.max(1.7, radius * 0.011);
    for (const point of points) {
      if (point.sz <= 0.03) continue;
      const fade = Math.min(1, point.sz * 3.2);
      const { sx: x, sy: y } = point;
      const flash = Math.max(0, 1 - (seconds - point.flashAt) / 0.7);
      const twinkle = still
        ? 0.75
        : Math.min(1, 0.5 + 0.5 * Math.sin(seconds * point.speed + point.phase) + flash);

      // A new download: one brief ring.
      if (point.ringAt >= 0) {
        const age = seconds - point.ringAt;
        if (age > 2.2) point.ringAt = -1;
        else if (still) {
          ctx.strokeStyle = `rgba(${SAFFRON}, 0.9)`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, core * 4, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          for (let ring = 0; ring < 1; ring += 1) {
            const t = (age - ring * 0.7) / 2.2;
            if (t <= 0 || t >= 1) continue;
            ctx.strokeStyle = `rgba(${GOLD}, ${(1 - t) * 0.95 * fade})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(x, y, core + t * core * 11, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      const reach = core * (3.4 + twinkle * 2.6 + flash * 3);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, reach);
      glow.addColorStop(0, `rgba(${SAFFRON}, ${(0.36 + twinkle * 0.34) * fade})`);
      glow.addColorStop(1, `rgba(${SAFFRON}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, reach, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, ${Math.round(196 + twinkle * 44)}, ${Math.round(138 + twinkle * 80)}, ${fade})`;
      ctx.beginPath();
      ctx.arc(x, y, core * (0.78 + twinkle * 0.34), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (now) => {
    frame = 0;
    if (!onScreen || document.hidden) { lastTime = 0; return; }
    const seconds = now / 1000;
    if (!still && !dragging && lastTime && seconds - lastTime < 0.032) {
      frame = requestAnimationFrame(loop);
      return;
    }
    const passed = Math.min(0.05, lastTime ? seconds - lastTime : 0);
    lastTime = seconds;
    if (turnTo !== null) {
      const gap = shortest(turnTo - turn);
      turn += gap * (1 - Math.exp(-3.2 * passed));
      if (Math.abs(gap) < 0.01) {
        turnTo = null;
        restUntil = seconds + 3;
      }
    } else if (!still && !dragging && !hovering && seconds > restUntil) {
      turn -= passed * 0.058;
    }
    draw(seconds);
    const busy = dragging || turnTo !== null;
    if (onScreen && !document.hidden && (!still || busy)) frame = requestAnimationFrame(loop);
    else lastTime = 0;
  };
  const wake = () => {
    if (onScreen && !document.hidden && !frame) frame = requestAnimationFrame(loop);
  };

  const announce = (label) => {
    if (!live || !liveCity) return;
    liveCity.textContent = label;
    live.classList.add("on");
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => live.classList.remove("on"), 7000);
  };

  const readFeed = async () => {
    if (!endpoint || loading || !onScreen || document.hidden || !land || Date.now() < pollAt) return;
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || saver) return;
    pollAt = Date.now() + 30000;
    loading = true;
    const signal = new AbortController();
    const limit = setTimeout(() => signal.abort(), 9500);
    try {
      const url = new URL(endpoint);
      url.searchParams.set("feed", "map");
      const response = await fetch(url.href, { signal: signal.signal, credentials: "omit", cache: "no-store" });
      if (!response.ok) throw Error();
      const feed = await response.json();
      if (feed?.ok !== true || !Array.isArray(feed.places) || !Array.isArray(feed.recent)) throw Error();
      if (!onScreen || document.hidden) return;
      const valid = row => Array.isArray(row) && typeof row[0] === "string" && row[0].length > 0 &&
        row[0].length <= 120 && Number.isFinite(+row[1]) && Number.isFinite(+row[2]) &&
        Math.abs(+row[1]) <= 90 && Math.abs(+row[2]) <= 180;
      if (!feed.places.every(valid) || !feed.recent.every(r => Array.isArray(r) && Number.isFinite(+r[0]) && valid(r.slice(1)))) throw Error();
      for (const [name, lat, lon] of feed.places) addPoint(name, +lat, +lon);
      const now = Date.now();
      const recent = feed.recent.filter(r => +r[0] > lastSeen && +r[0] <= now + 5000)
        .sort((a,b) => +b[0] - +a[0])[0];
      if (recent) {
        const [time, name, lat, lon] = recent;
        lastSeen = +time;
        const hit = addPoint(name, +lat, +lon) || points.find(p => p.label === name);
        if (!firstFeed && hit && !still && !dragging && !hovering && now - time < 45000 &&
            now - lastRefresh < 75000 && performance.now()/1000 >= restUntil) {
          hit.ringAt = performance.now()/1000 + 0.9;
          turnTo = hit.lon;
          announce(name);
        }
      }
      firstFeed = false;
      lastRefresh = now;
      badge.hidden = !points.length || !feed.places.length;
      clearTimeout(staleTimer);
      staleTimer = setTimeout(() => { badge.hidden = true; }, 45000);
      wake();
    } catch {
      badge.hidden = true;
    } finally {
      clearTimeout(limit);
      loading = false;
    }
  };

  const pause = (value) => {
    still = value;
    spin.setAttribute("aria-pressed", String(!value));
    turnTo = null;
    arcs = [];
    for (const point of points) point.ringAt = -1;
    lastTime = 0;
    wake();
  };
  spin.addEventListener("click", () => pause(!still));
  quiet.addEventListener?.("change", e => { if (e.matches) pause(true); });
  controls.querySelectorAll("[data-turn]").forEach(button => {
    button.addEventListener("click", () => {
      turnTo = null;
      turn += +button.dataset.turn * Math.PI/6;
      restUntil = performance.now()/1000 + 3;
      tip.hidden = true;
      wake();
    });
  });

  // Hover or tap shows only the city name. Dragging turns the globe.
  const nearest = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = null;
    let bestDistance = Math.max(16, width / 28);
    for (const point of points) {
      if (point.sz <= 0.05) continue;
      const distance = Math.hypot(point.sx - x, point.sy - y);
      if (distance < bestDistance) {
        best = point;
        bestDistance = distance;
      }
    }
    return best;
  };
  const showTip = (event) => {
    if (!tip || !land) return;
    const hit = dragging ? null : nearest(event);
    hovering = Boolean(hit);
    if (!hit) {
      tip.hidden = true;
      return;
    }
    tip.textContent = hit.label;
    tip.hidden = false;
    // Keep the whole name inside the picture: slide it in from the edges, drop it below near the top.
    const half = tip.offsetWidth / 2 + 4;
    const x = Math.min(Math.max(hit.sx, half), Math.max(half, width - half));
    tip.style.left = `${x}px`;
    tip.style.top = `${hit.sy}px`;
    tip.classList.toggle("below", hit.sy < tip.offsetHeight + 16);
  };
  canvas.addEventListener("pointerdown", (event) => {
    showTip(event);
    dragging = true;
    turnTo = null;
    dragX = event.clientX;
    dragY = event.clientY;
    canvas.classList.add("turning");
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Dragging still works while the pointer stays over the globe.
    }
    wake();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) {
      showTip(event);
      return;
    }
    const dx = event.clientX - dragX;
    const dy = event.clientY - dragY;
    if (Math.abs(dx) + Math.abs(dy) > 3 && tip) tip.hidden = true;
    dragX = event.clientX;
    dragY = event.clientY;
    if (!radius) return;
    turn -= dx / radius;
    if (event.pointerType === "mouse") tilt = Math.max(-0.9, Math.min(0.9, tilt + dy / radius));
    wake();
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    hovering = false;
    restUntil = performance.now() / 1000 + 2.5;
    canvas.classList.remove("turning");
    wake();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => {
    hovering = false;
    if (tip && !dragging) tip.hidden = true;
  });

  const start = async () => {
    let map;
    try {
      const response = await fetch("/assets/world-map.json");
      if (!response.ok) return;
      map = await response.json();
    } catch {
      return;
    }
    if (!Array.isArray(map?.rows) || !Array.isArray(map.places)) return;
    buildLand(map);
    for (const [label, lat, lon] of map.places) addPoint(label, lat, lon);
    section.classList.add("ready");
    controls.hidden = false;
    pause(still);
    size();
    wake();
    readFeed();
    if (endpoint && !saver) setInterval(readFeed, 30000);
  };

  let started = false;
  if (!("IntersectionObserver" in window)) {
    onScreen = started = true;
    still = true;
    start();
  } else new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((entry) => entry.isIntersecting);
      if (!onScreen) { lastTime = 0; badge.hidden = true; return; }
      if (!started) {
        started = true;
        start();
      } else {
        wake();
        readFeed();
      }
    },
    { rootMargin: "0px" },
  ).observe(section);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) badge.hidden = true;
    if (!document.hidden && onScreen && started) {
      wake();
      readFeed();
    }
  });
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!land) return;
      size();
      wake();
      wake();
    }, 120);
  });
})();
