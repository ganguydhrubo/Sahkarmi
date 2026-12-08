// Desko download counting (this page only; Sahkarmi's own counting in /assets is separate and untouched).
// 1. Click mail: one small beacon per Download click to the Desko relay named in
//    <meta name="desko-download-notify">: file, version, system, browser, languages, time zone, screen,
//    where the visitor came from, and city / state / country estimated by GeoJS from the IP (the IP itself
//    is not sent). Nothing is sent when the meta is empty or the browser asks not to be tracked.
// 2. Exact count: the buttons point at sahkarmi.site/get/desko-download/..., which counts each download on the
//    server and hands over the file at once (script.js).
// A download never waits for either.
(function () {
  var FILE = /\/releases\/(?:download\/[^/]+|latest\/download)\/(Desko-[\w.-]+\.(?:exe|dmg))$/;

  function estimateOs(ua) {
    if (/Windows NT 10/.test(ua)) return "Windows 10/11";
    if (/Windows/.test(ua)) return "Windows (older)";
    if (/iPhone|iPad/.test(ua)) return "iOS";
    if (/Mac OS X/.test(ua)) return "macOS";
    if (/Android/.test(ua)) return "Android";
    if (/Linux/.test(ua)) return "Linux";
    return "unknown";
  }
  function estimateBrowser(ua) {
    if (/Edg\//.test(ua)) return "Edge";
    if (/OPR\//.test(ua)) return "Opera";
    if (/Firefox\//.test(ua)) return "Firefox";
    if (/Chrome\//.test(ua)) return "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "other";
  }
  function place() {
    return Promise.race([
      fetch("https://get.geojs.io/v1/ip/geo.json", { credentials: "omit" }).then(function (r) {
        return r.ok ? r.json() : null;
      }),
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 1500); }),
    ]).catch(function () { return null; });
  }
  function utm() {
    var params = new URLSearchParams(location.search);
    var parts = [];
    ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach(function (key) {
      if (params.get(key)) parts.push(key + "=" + params.get(key).slice(0, 60));
    });
    return parts.join("&");
  }

  // 1. click mail
  try {
    var meta = document.querySelector('meta[name="desko-download-notify"]');
    var endpoint = meta && meta.getAttribute("content");
    var quiet = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
    if (endpoint && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint) && !quiet && navigator.sendBeacon) {
      document.addEventListener("click", function (event) {
        var link = event.target instanceof Element && event.target.closest("a[href]");
        if (!link) return;
        var found = FILE.exec(link.getAttribute("href") || "");
        if (!found) return;
        try {
          var file = found[1];
          var ua = navigator.userAgent || "";
          var zone = "";
          try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { /* old browser */ }
          var payload = {
            v: 1,
            event: "download_click",
            file: file,
            version: (/(\d+\.\d+\.\d+[\w.-]*?)(?:-mac-|\.exe$)/.exec(file) || [])[1] || "",
            os: estimateOs(ua),
            browser: estimateBrowser(ua),
            device: /Mobi|Android|iPhone/.test(ua) ? "phone" : "computer",
            pageLang: document.documentElement.lang || "",
            languages: (navigator.languages || [navigator.language || ""]).slice(0, 4).join(", "),
            timeZone: zone,
            screen: screen.width + "x" + screen.height,
            referrer: document.referrer && document.referrer.indexOf(location.origin) !== 0 ? document.referrer.slice(0, 200) : "",
            utm: utm(),
            page: location.pathname,
            button: link.dataset.link || "link",
            userAgent: ua.slice(0, 300),
          };
          place().then(function (geo) {
            if (geo) {
              payload.city = String(geo.city || "");
              payload.region = String(geo.region || "");
              payload.country = String(geo.country || "");
            }
            navigator.sendBeacon(endpoint, new Blob([JSON.stringify(payload)], { type: "text/plain" }));
          });
        } catch (_) { /* counting never gets in the way of the download */ }
      }, true);
    }
  } catch (_) { /* nothing */ }

})();

// 3. Visits: one note to the same Desko relay when someone arrives on the Desko pages from outside
//    (page, referring site, campaign tag, time zone, phone or computer). Moving between Desko pages
//    is one visit. No cookie or visitor ID; nothing when the browser asks not to be tracked.
(function () {
  try {
    var meta = document.querySelector('meta[name="desko-download-notify"]');
    var endpoint = meta && meta.getAttribute("content");
    if (!endpoint || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) return;
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
    if (!navigator.sendBeacon || navigator.webdriver) return;
    var ua = navigator.userAgent || "";
    if (/bot|crawl|spider|headless|lighthouse|preview/i.test(ua)) return;
    var outside = "";
    if (document.referrer) {
      var from = new URL(document.referrer);
      if (from.hostname === location.hostname && from.pathname.indexOf("/desko") === 0) return;
      if (from.hostname !== location.hostname) outside = from.origin + from.pathname;
    }
    var tags = [];
    var params = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach(function (key) {
      if (params.get(key)) tags.push(key + "=" + params.get(key).slice(0, 60));
    });
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { /* old browser */ }
    navigator.sendBeacon(endpoint, new Blob([JSON.stringify({
      v: 1,
      event: "site_visit",
      page: location.pathname,
      referrer: outside.slice(0, 300),
      utm: tags.join("&"),
      timeZone: zone,
      device: /Mobi|Android|iPhone|iPad/i.test(ua) ? "phone" : "computer",
    })], { type: "text/plain" }));
  } catch (_) { /* counting never gets in the way */ }
})();
