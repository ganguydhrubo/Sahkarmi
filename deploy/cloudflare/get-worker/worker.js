/**
 * Sahkarmi "get" Worker — counts every download that starts on sahkarmi.site, on the server.
 *
 * The website's Download buttons point straight at the installer file on GitHub. When this
 * Worker is running, the page (website/assets/download-notify.js) sends those clicks through
 *   https://sahkarmi.site/get/<Repo>/releases/...   instead,
 * and this Worker adds one to the day's count and passes the visitor on to the same GitHub file.
 * If the Worker is switched off or broken, the page notices (its /get/ping check fails) and the
 * buttons go straight to GitHub as before, so a download can never depend on this Worker.
 *
 * What is counted (totals only, sent to the download relay, deploy/apps-script/download-notify):
 * the file, and the city, region and country that Cloudflare estimates for the request. No IP
 * address, cookie or visitor ID is read or kept. When the browser asks not to be tracked (Global
 * Privacy Control or Do Not Track) only the file is counted, with no place.
 *
 * Set-up (Cloudflare dashboard, the account that holds sahkarmi.site):
 *   1. Workers & Pages → Create → Worker → name it "sahkarmi-get" → Deploy.
 *   2. Edit code → paste this file over the sample → Deploy.
 *   3. The Worker → Settings → Domains & Routes → Add → Route →
 *        Zone: sahkarmi.site     Route: sahkarmi.site/get/*
 *      (add www.sahkarmi.site/get/* too if the site is also served on www).
 *   4. Open https://sahkarmi.site/get/ping — it must answer  sahkarmi-get-1
 */

const RELAY =
  "https://script.google.com/macros/s/AKfycbxEy-lV3Zztk-uh50lldAfo7xVQfK8lEKLsXwf-Y8QjYlteH1mtHtfHGChMQQ9db5s0yA/exec";

// Only the two apps' own release files; anything else is refused, so this is not an open redirect.
const TARGET =
  /^\/get\/(Sahkarmi|sahakarmi|Aira)\/releases\/(download\/v?[0-9][0-9A-Za-z.-]*|latest\/download)\/((?:Sahkarmi-[0-9][0-9A-Za-z.-]*\.(?:exe|dmg))|(?:Aira(?:-[0-9][0-9A-Za-z.-]*)?\.apk))$/;

function text(body, status) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/get/ping") return text("sahkarmi-get-1", 200);
    const match = TARGET.exec(url.pathname);
    if (!match || (request.method !== "GET" && request.method !== "HEAD")) {
      return text("Not found", 404);
    }
    const target = `https://github.com/ganguydhrubo/${match[1]}/releases/${match[2]}/${match[3]}`;
    const agent = request.headers.get("user-agent") || "";
    const robot = /bot|crawl|spider|headless|lighthouse|preview|curl|wget|python|monitor/i.test(
      agent,
    );
    if (request.method === "GET" && !robot) {
      const quiet = request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1";
      const place = request.cf || {};
      const note = { v: 1, event: "download_start", file: match[3] };
      if (!quiet) {
        note.city = String(place.city || "");
        note.region = String(place.region || "");
        note.country = String(place.country || "");
        // About 11 km: enough for a point on a world map, not for a street.
        if (place.latitude && place.longitude) {
          note.lat = Math.round(Number(place.latitude) * 10) / 10;
          note.lon = Math.round(Number(place.longitude) * 10) / 10;
        }
      }
      // The count is sent after the visitor is already on the way; a relay problem never delays it.
      ctx.waitUntil(
        fetch(RELAY, {
          method: "POST",
          headers: { "content-type": "text/plain;charset=utf-8" },
          body: JSON.stringify(note),
        }).catch(() => undefined),
      );
    }
    return new Response(null, {
      status: 302,
      headers: { location: target, "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  },
};
