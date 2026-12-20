// Home page in 17 languages. English is in the HTML. Each other language is one
// small file in /assets/i18n/ that loads only when a visitor picks it. Search engines read the
// English page as before: nothing here changes the page until a person chooses a language.
(() => {
  const home = document.body.matches(".launch");
  const scope = home ? document.documentElement : document.querySelector("#site-nav");
  if (!scope) return;
  const labels = [...scope.querySelectorAll("[data-i18n]")];
  const originals = new Map(labels.map(el=>[el,el.textContent]));
  const translations = {};
  const CODES = ["en", "hi", "bn", "es", "fr", "de", "pt", "it", "nl", "pl", "tr", "ru", "ar", "he", "ja", "ko", "zh"];
  const RTL = new Set(["ar", "he"]);
  const KEY = "sahkarmi-site-lang";
  const box = document.getElementById("site-lang");
  if (!box) return;
  const button = box.querySelector(".site-lang-btn");
  const list = document.getElementById("site-lang-list");
  const label = document.getElementById("site-lang-code");
  const choices = [...list.querySelectorAll("[data-site-lang]")];

  // The new sections keep their English words here, so English can always be put back.
  const tagged = [...scope.querySelectorAll("[data-t]")];
  const english = new Map(tagged.map((el) => [el, el.textContent]));
  const extras = { en: null };

  const load = async (code) => {
    if (code in extras) return;
    const response = await fetch(`/assets/i18n/${code}.json`);
    if (!response.ok) throw new Error(`language file ${code}: ${response.status}`);
    const file = await response.json();
    extras[code] = file.extra ?? {};
    // English fills any line a language file does not have.
    translations[code] = file.strings ?? {};
    if (home && file.strings) STRINGS[code] = Object.assign({}, STRINGS.en, file.strings);
  };

  const show = (code) => {
    if (home) applyLanguage(code);
    else for (const el of labels) el.textContent = translations[code]?.[el.dataset.i18n] ?? originals.get(el);
    const words = extras[code];
    for (const el of tagged) {
      const text = words?.[el.dataset.t];
      el.textContent = text ?? english.get(el);
    }
    scope.lang = code;
    scope.dir = RTL.has(code) ? "rtl" : "ltr";
    label.textContent = code.toUpperCase();
    for (const item of choices) {
      if (item.dataset.siteLang === code) item.setAttribute("aria-current", "true");
      else item.removeAttribute("aria-current");
    }
    try {
      localStorage.setItem(KEY, code);
    } catch (_) {
      /* private mode */
    }
    // The live app preview follows the page language.
    document.dispatchEvent(new CustomEvent("sahkarmi:language", { detail: code }));
  };

  const choose = async (code) => {
    if (!CODES.includes(code)) return;
    box.classList.add("busy");
    try {
      await load(code);
      show(code);
    } catch (_) {
      // The file could not be read: the page stays in the language it had.
    } finally {
      box.classList.remove("busy");
    }
  };

  const open = (state) => {
    list.hidden = !state;
    button.setAttribute("aria-expanded", String(state));
  };
  button.addEventListener("click", () => open(list.hidden));
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#site-lang")) open(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !list.hidden) {
      open(false);
      button.focus();
    }
  });
  for (const item of choices) {
    item.addEventListener("click", () => {
      open(false);
      void choose(item.dataset.siteLang);
    });
  }

  // First paint: the language the visitor picked before, or ?lang= in the address.
  let wanted = new URLSearchParams(location.search).get("lang");
  if (!wanted) {
    try {
      wanted = localStorage.getItem(KEY) || localStorage.getItem("sahkarmi-lang");
    } catch (_) {
      /* private mode */
    }
  }
  if (!wanted && home && navigator.language.startsWith("hi")) wanted="hi";
  const current = scope.lang || "en";
  if (wanted && CODES.includes(wanted)) void choose(wanted);
  else {
    label.textContent = current.toUpperCase();
    for (const item of choices) {
      if (item.dataset.siteLang === current) item.setAttribute("aria-current", "true");
    }
  }
})();
