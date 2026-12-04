// Counts clicks on Download links (Sahkarmi installers and the Aira APK): one small beacon per
// click to the owner's mail relay (deploy/apps-script/download-notify). City, state and country
// are an estimate looked up from the visitor's IP address by GeoJS (get.geojs.io); the IP address
// itself is not sent to the relay. No cookie or visitor ID is used, the download is never delayed,
// and nothing is sent when the relay URL is not configured or the browser asks not to be tracked
// (Global Privacy Control / Do Not Track).
(function () {
  var meta = document.querySelector('meta[name="sahkarmi-download-notify"]');
  var endpoint = meta && meta.getAttribute("content");
  if (!endpoint || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) return;
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
  if (!navigator.sendBeacon) return;

  function estimateOs(ua) {
    var win = /Windows NT (\d+\.\d+)/.exec(ua);
    if (win) {
      var names = { "10.0": "Windows 10/11", "6.3": "Windows 8.1", "6.2": "Windows 8", "6.1": "Windows 7" };
      return names[win[1]] || "Windows NT " + win[1];
    }
    var android = /Android ([\d.]+)/.exec(ua);
    if (android) return "Android " + android[1];
    if (/Android/i.test(ua)) return "Android";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS / iPadOS";
    if (/Mac OS X/i.test(ua)) return "macOS";
    if (/CrOS/i.test(ua)) return "ChromeOS";
    if (/Linux|X11/i.test(ua)) return "Linux";
    return "unknown";
  }

  function estimateBrowser(ua) {
    var checks = [
      ["Edge", /Edg\/(\d+)/], ["Opera", /OPR\/(\d+)/], ["Samsung Internet", /SamsungBrowser\/(\d+)/],
      ["Firefox", /Firefox\/(\d+)/], ["Chrome", /Chrome\/(\d+)/], ["Safari", /Version\/(\d+).*Safari/],
    ];
    for (var i = 0; i < checks.length; i += 1) {
      var match = checks[i][1].exec(ua);
      if (match) return checks[i][0] + " " + match[1];
    }
    return "unknown";
  }

  // Phone, tablet or laptop/desktop. Android phones carry "Mobile" in the user agent, tablets not.
  function estimateDevice(ua) {
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "Android phone" : "Android tablet";
    if (/iPhone|iPod/i.test(ua)) return "iPhone";
    if (/iPad/i.test(ua)) return "iPad";
    if (/Mobi/i.test(ua)) return "mobile phone";
    return "laptop / desktop";
  }

  // Phone model as the user agent shows it (older browsers), e.g. "SM-S918B"; "" when hidden.
  function modelFromUa(ua) {
    var match = /Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build\/[^;)]*)?\)/i.exec(ua);
    var model = match ? match[1].trim() : "";
    return model === "K" || /^wv$/i.test(model) ? "" : model;
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, ms); }),
    ]).catch(function () { return null; });
  }

  // Newer Chrome hides the phone model in the user agent; it gives it on request instead.
  function highEntropy() {
    var data = navigator.userAgentData;
    if (!data || !data.getHighEntropyValues) return Promise.resolve(null);
    return withTimeout(data.getHighEntropyValues(["model", "platformVersion"]), 1500);
  }

  function place() {
    if (!window.fetch) return Promise.resolve(null);
    return withTimeout(
      fetch("https://get.geojs.io/v1/ip/geo.json", { credentials: "omit", cache: "no-store" }).then(
        function (response) { return response.ok ? response.json() : null; },
      ),
      2500,
    );
  }

  // The Aira buttons point at "latest"; ask GitHub which version that is right now.
  function airaVersion() {
    if (!window.fetch) return Promise.resolve(null);
    return withTimeout(
      fetch("https://api.github.com/repos/ganguydhrubo/Aira/releases/latest", { credentials: "omit" }).then(
        function (response) { return response.ok ? response.json() : null; },
      ),
      2500,
    );
  }

  function utmTags() {
    var params = new URLSearchParams(location.search);
    var parts = [];
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"].forEach(function (key) {
      var value = params.get(key);
      if (value) parts.push(key + "=" + value.slice(0, 60));
    });
    return parts.join("&");
  }

  function referrer() {
    if (!document.referrer) return "";
    try {
      var url = new URL(document.referrer);
      if (url.hostname === location.hostname) return "";
      return url.origin + url.pathname;
    } catch (_) {
      return "";
    }
  }

  function buttonName(link) {
    if (link.id) return link.id;
    if (link.classList.contains("header-download") || link.classList.contains("get")) return "header";
    if (link.hasAttribute("data-platform-tile")) return "platform-card";
    if (link.hasAttribute("data-platform")) return "installer-list";
    if (link.closest(".sticky-cta, [class*='sticky']")) return "sticky-bar";
    if (link.closest(".cta")) return "page-cta";
    if (link.closest("footer")) return "footer";
    if (link.closest("section")) return "section:" + (link.closest("section").id || "unnamed");
    return "link";
  }

  document.addEventListener(
    "click",
    function (event) {
      var link =
        event.target instanceof Element &&
        event.target.closest('a[href*="/releases/download/"], a[href*="/releases/latest/download/"]');
      if (!link) return;
      try {
        var file = decodeURIComponent(link.href.split("/").pop() || "");
        var isAira = /^Aira[\w.-]*\.apk$/.test(file);
        var version = isAira
          ? (/^Aira-(\d+\.\d+\.\d+[\w.-]*)\.apk$/.exec(file) || [])[1] || ""
          : (/-(\d+\.\d+\.\d+[\w.-]*?)-(?:x64|arm64)/.exec(file) || [])[1] || "";
        var ua = navigator.userAgent || "";
        var zone = "";
        try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { /* old browser */ }
        var payload = {
          v: 1,
          event: "download_click",
          app: isAira ? "Aira" : "Sahkarmi",
          file: file,
          version: version,
          os: estimateOs(ua),
          browser: estimateBrowser(ua),
          device: estimateDevice(ua),
          model: modelFromUa(ua),
          pageLang: document.documentElement.lang || "",
          languages: (navigator.languages || [navigator.language || ""]).slice(0, 4).join(", "),
          timeZone: zone,
          screen: screen.width + "x" + screen.height,
          referrer: referrer(),
          utm: utmTags(),
          page: location.pathname,
          button: buttonName(link),
          userAgent: ua.slice(0, 300),
        };
        Promise.all([place(), highEntropy(), isAira && !version ? airaVersion() : null])
          .then(function (found) {
            var geo = found[0];
            var hints = found[1];
            if (found[2] && found[2].tag_name) payload.version = String(found[2].tag_name).replace(/^v/, "");
            if (geo) {
              payload.city = String(geo.city || "");
              payload.region = String(geo.region || "");
              payload.country = String(geo.country || "");
            }
            if (hints) {
              if (hints.model) payload.model = String(hints.model);
              if (hints.platformVersion && /Android/i.test(ua)) {
                payload.os = "Android " + String(hints.platformVersion).replace(/\.0\.0$/, "");
              }
            }
          })
          .catch(function () { /* send what we have */ })
          .then(function () {
            // text/plain keeps this a simple request (no CORS preflight) and Apps Script reads it.
            navigator.sendBeacon(endpoint, new Blob([JSON.stringify(payload)], { type: "text/plain" }));
          });
      } catch (_) {
        /* counting must never get in the way of the download */
      }
    },
    true,
  );
})();

// Counts visits and the other ways to get the apps, for the owner's totals only (no mail): one
// note when someone arrives on the site from outside (page, referring site, campaign tag, time
// zone, phone or computer), and one for a click on the Microsoft Store, GitHub, itch.io or
// Uptodown links or on a winget / Scoop / Homebrew copy button. No cookie or visitor ID is used,
// nothing is looked up from the IP address, and nothing is sent when the browser asks not to be
// tracked. This block is separate from the download counting above and cannot affect it.
(function () {
  try {
    var meta = document.querySelector('meta[name="sahkarmi-download-notify"]');
    var endpoint = meta && meta.getAttribute("content");
    if (!endpoint || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) return;
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
    if (!navigator.sendBeacon || navigator.webdriver) return;
    var ua = navigator.userAgent || "";
    if (/bot|crawl|spider|headless|lighthouse|preview/i.test(ua)) return;

    var outside = "";
    var arrived = true;
    if (document.referrer) {
      try {
        var from = new URL(document.referrer);
        if (from.hostname === location.hostname) arrived = false;
        else outside = from.origin + from.pathname;
      } catch (_) { /* treat as direct */ }
    }
    var tags = [];
    try {
      var params = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach(function (key) {
        var value = params.get(key);
        if (value) tags.push(key + "=" + value.slice(0, 60));
      });
    } catch (_) { /* old browser */ }
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { /* old browser */ }

    function note(event, channel) {
      var body = {
        v: 1,
        event: event,
        page: location.pathname,
        referrer: outside.slice(0, 300),
        utm: tags.join("&"),
        timeZone: zone,
        device: /Mobi|Android|iPhone|iPad/i.test(ua) ? "phone" : "computer",
      };
      if (channel) body.channel = channel;
      navigator.sendBeacon(endpoint, new Blob([JSON.stringify(body)], { type: "text/plain" }));
    }

    // Moving between pages of the site is one visit, counted where it began.
    if (arrived) note("site_visit");

    document.addEventListener(
      "click",
      function (event) {
        try {
          if (!(event.target instanceof Element)) return;
          var copy = event.target.closest("button[data-copy]");
          var link = event.target.closest("a[href]");
          var channel = "";
          if (copy) {
            var line = copy.getAttribute("data-copy") || "";
            channel = /^winget /.test(line) ? "winget" : /^scoop /.test(line) ? "scoop" : /^brew /.test(line) ? "brew" : "";
          } else if (link) {
            var href = link.getAttribute("href") || "";
            if (/\/releases\/(latest\/)?download\//.test(href)) return;
            channel = /apps\.microsoft\.com|ms-windows-store:/.test(href) ? "store"
              : /itch\.io/.test(href) ? "itch"
              : /uptodown\.com/.test(href) ? "uptodown"
              : /obtainium/.test(href) ? "obtainium"
              : /github\.com\/sponsors\//i.test(href) ? "sponsor"
              : /wa\.me\/\?text=/i.test(href) ? "share"
              : /wa\.me\/[0-9]/i.test(href) ? "whatsapp"
              : /(^|\/)#support$/.test(href) ? "support"
              : /github\.com\/ganguydhrubo\//i.test(href) ? "github"
              : "";
          }
          if (channel) note("channel_click", channel);
        } catch (_) { /* counting must never get in the way of the click */ }
      },
      true,
    );
  } catch (_) {
    /* counting must never break the page */
  }
})();

// Exact download counting: when the site's "get" Worker is running (deploy/cloudflare/get-worker),
// the Download buttons go through https://sahkarmi.site/get/... , which counts the download on the
// server and passes the visitor straight on to the same GitHub file. The page first asks the
// Worker whether it is there; if it is not, or the check fails, every button keeps its direct
// GitHub link, so a download never depends on the Worker. The links in the page's own HTML are
// not changed (search engines and people without JavaScript see the direct links).
(function () {
  try {
    if (!window.fetch || navigator.webdriver) return;
    if (/bot|crawl|spider|headless|lighthouse|preview/i.test(navigator.userAgent || "")) return;
    var direct = /^https:\/\/github\.com\/ganguydhrubo\/((?:Sahkarmi|sahakarmi|Aira)\/releases\/(?:download\/[^/]+|latest\/download)\/[^/?#]+\.(?:exe|dmg|apk))$/;
    var timer = setTimeout(function () { timer = 0; }, 2500);
    fetch("/get/ping", { cache: "no-store", credentials: "omit" })
      .then(function (response) { return response.ok ? response.text() : ""; })
      .then(function (answer) {
        if (!timer || answer !== "sahkarmi-get-1") return;
        clearTimeout(timer);
        var links = document.querySelectorAll('a[href^="https://github.com/ganguydhrubo/"]');
        for (var i = 0; i < links.length; i += 1) {
          var found = direct.exec(links[i].getAttribute("href") || "");
          if (found) links[i].setAttribute("href", "/get/" + found[1]);
        }
      })
      .catch(function () { /* the direct links stay */ });
  } catch (_) {
    /* the direct links stay */
  }
})();
