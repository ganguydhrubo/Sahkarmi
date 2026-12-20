// Home page structure: grouped menu, "on this page" bar, live app preview, teamwork picture.
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Same test the page uses for its button text: a Mac visitor gets the Apple logo first.
  if (/Mac/i.test(navigator.userAgent) && !/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    document.documentElement.classList.add("is-mac");
  }

  // ---------- Grouped menu ----------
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
    frame.addEventListener("load", () => {
      const doc=frame.contentDocument;
      if(!doc || doc.URL==="about:blank")return;
      const ready=()=>{
        if(doc.body?.innerText.trim().length<100)return false;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{if(frame.contentDocument===doc)view.classList.add("ready")}));
        return true;
      };
      if(!ready()){
        const mounted=new MutationObserver(()=>{if(ready())mounted.disconnect()});
        mounted.observe(doc.documentElement,{subtree:true,childList:true});
      }
    });
    const load=()=>{if(!frame.src){view.classList.add("loading");frame.src=address()}};
    // The page language menu also sets the preview language.
    document.addEventListener("sahkarmi:language", (event) => {
      previewLang = event.detail;
      for (const other of document.querySelectorAll("[data-try-lang]")) {
        other.setAttribute("aria-pressed", String(other.dataset.tryLang === previewLang));
      }
      // Only when the language really changed: the same address again would load the app twice.
      if (frame.src && frame.src !== new URL(address(), location.href).href) {view.classList.remove("ready");frame.src = address();}
    });
    // Language chips: the preview opens again in the chosen language.
    const langButtons = [...document.querySelectorAll("[data-try-lang]")];
    for (const button of langButtons) {
      button.addEventListener("click", () => {
        previewLang = button.dataset.tryLang;
        for (const other of langButtons) other.setAttribute("aria-pressed", String(other === button));
        {view.classList.remove("ready");frame.src = address();}
        view.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      });
    }
    if ("IntersectionObserver" in window) {
      const near = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            near.disconnect();
            // A short film of the app plays on the cover. The app itself (a large download) opens
            // when the visitor asks for it: a click or tap on the screen, or a link to #try.
            const film = view.querySelector("video");
            const start = () => { if (!frame.src) { view.classList.add("loading"); load(); } };
            view.addEventListener("click", start, {once:true});
            if (location.hash === "#try") start();
            if (film && !reduceMotion) {
              new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting && !view.classList.contains("ready")) film.play().catch(() => {});
                else film.pause();
              }, { threshold: 0.35 }).observe(view);
              frame.addEventListener("load", () => film.pause());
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


})();
