/**
 * Sahkarmi Download Notify — mails the owner when someone clicks a Download button on
 * sahkarmi.site.
 *
 * The website sends one small JSON beacon per click (website/assets/download-notify.js). It
 * carries no IP address, cookie or visitor ID, only what the browser itself reports: the
 * installer file and version, operating system and browser estimated from the user agent,
 * languages, time zone, screen size, referrer, UTM tags and which button was clicked, plus city,
 * state and country that the page looked up from the visitor's IP with GeoJS (the IP itself is
 * not sent here). Country is also estimated from the time zone below. Clicks on the Aira APK
 * (sahkarmi.site/aira) get their own "Aira download" mail with phone / tablet / laptop and the
 * phone model when the browser shows it. A click is not a finished download, because browsers do
 * not report that.
 *
 * Set-up (all in the Google account that should send the mail, e.g. the Sahkarmi sender account):
 *   1. script.google.com → New project → paste this file.
 *   2. Project Settings → Script properties:
 *        MAIL_TO     recipient address (the owner)
 *        DAILY_LIMIT optional, instant mails per day before switching to the digest (default 60)
 *   3. Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone → copy the
 *      /exec URL.
 *   4. Run installDigestTrigger() once from the editor (it adds the daily 23:30 digest).
 *   5. Store the /exec URL as the repository variable DOWNLOAD_NOTIFY_URL; the next website
 *      deploy turns the beacon on. Without the variable the website sends nothing.
 *
 * The /exec URL is public by design (it is in the page). The relay therefore mails only MAIL_TO,
 * accepts only the expected fields, drops repeated clicks and caps instant mails per day; clicks
 * over the cap are counted and reported in the digest instead.
 *
 * Daily active users (Sahkarmi 0.26.0 and later): the app itself sends one "app_active" note a
 * day to this same URL (src/backend/usage-ping.ts): a random ID made for that copy, version, how
 * it was installed, whether it is new and the time zone. Each copy is counted once per day (only
 * a short hash of its ID is kept, for 31 days, so that weekly and monthly users can be counted
 * without counting a copy twice) and one "Daily active users" mail each morning reports
 * yesterday: active, new, returning, versions, install channels, countries and a 14-day trend.
 *
 * Owner's dashboard: GET ?feed=stats&key=<key> returns the daily numbers this relay keeps (clicks
 * per day, active users per day, weekly and monthly users, GitHub download snapshots). Only
 * someone who has the key gets them; this file holds just the key's SHA-256 (STATS_KEY_SHA256),
 * so the public code does not open the feed. The dashboard also posts one "gh_snapshot" a day
 * (GitHub's download totals) and the owner's "store_figures" (typed in from Partner Center).
 *
 * Visits and other buttons (for the dashboard only, no mail): the website also sends one
 * "site_visit" when someone arrives on the site from outside (page, referring site, campaign tag,
 * time zone, phone or computer) and one "channel_click" for the Microsoft Store, GitHub, itch.io
 * and Uptodown links and the winget / Scoop / Homebrew copy buttons. Only per-day totals are
 * kept. No cookie, visitor ID or IP address is involved.
 *
 * Exact downloads (for the dashboard only, no mail): when the "get" Worker runs on sahkarmi.site
 * (deploy/cloudflare/get-worker), every download that starts on the website passes through it and
 * it sends one "download_start" here: the file and the city, region and country Cloudflare
 * estimates, or only the file when the browser asks not to be tracked.
 *
 * Updating an existing relay:
 *   a. Paste this file over the old one and save.
 *   b. Deploy → Manage deployments → edit the existing web app → Version: New version → Deploy.
 *      (Editing keeps the same /exec URL; a brand-new deployment would change it.)
 *   c. Run installDigestTrigger() once again; it adds the 07:00 daily-active report.
 */

var MAX_FIELD = 300;
/** SHA-256 of the dashboard key. The key itself lives only in the dashboard's settings. */
var STATS_KEY_SHA256 = "b9a3c9306b278260b43d5716dea0b31b3327d1f6f1b4ed387cce73d38a3dbc04";
/** Days a copy's short hash is kept, so a month of users can be counted once each. */
var ACTIVE_KEEP_DAYS = 31;

function doPost(e) {
  var out = function (body) {
    return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
      ContentService.MimeType.JSON,
    );
  };
  var props = PropertiesService.getScriptProperties();
  var recipient = props.getProperty("MAIL_TO");
  if (!recipient) return out({ ok: false, error: "relay not configured" });

  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (error) {
    return out({ ok: false, error: "bad json" });
  }
  if (data && data.event === "app_active" && data.v === 1) return out(recordActive(props, data));
  if (data && (data.event === "gh_snapshot" || data.event === "store_figures") && data.v === 1) {
    return out(recordDashboardNote(props, data));
  }
  if (data && (data.event === "site_visit" || data.event === "channel_click") && data.v === 1) {
    return out(recordSiteNote(props, data));
  }
  if (data && data.event === "usage_events" && data.v === 1) return out(recordUsageEvents(props, data));
  if (data && data.event === "download_start" && data.v === 1) {
    return out(recordDownloadStart(props, data));
  }
  if (!data || data.event !== "download_click" || data.v !== 1) {
    return out({ ok: false, error: "unexpected payload" });
  }
  var file = clean(data.file, 120);
  var isAira = /^Aira(-[0-9][0-9A-Za-z.\-]*)?\.apk$/.test(file);
  if (!isAira && !/^Sahkarmi-[0-9][0-9A-Za-z.\-]*\.(exe|dmg|AppImage|zip)$/.test(file)) {
    return out({ ok: false, error: "unexpected file" });
  }

  var click = {
    time: new Date(),
    app: isAira ? "Aira" : "Sahkarmi",
    file: file,
    version: clean(data.version, 40),
    os: clean(data.os, 80),
    browser: clean(data.browser, 80),
    device: clean(data.device, 40),
    model: clean(data.model, 60),
    city: clean(data.city, 80),
    region: clean(data.region, 80),
    ipCountry: clean(data.country, 80),
    pageLanguage: clean(data.pageLang, 20),
    browserLanguages: clean(data.languages, 120),
    timeZone: clean(data.timeZone, 60),
    country: countryFromTimeZone(clean(data.timeZone, 60)),
    screen: clean(data.screen, 40),
    referrer: clean(data.referrer, MAX_FIELD),
    utm: clean(data.utm, MAX_FIELD),
    page: clean(data.page, 120),
    button: clean(data.button, 60),
    userAgent: clean(data.userAgent, MAX_FIELD),
  };
  click.location = locationText(click);

  // The same browser clicking twice within two minutes is one download attempt.
  var cache = CacheService.getScriptCache();
  var fingerprint = Utilities.base64Encode(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      [click.userAgent, click.timeZone, click.browserLanguages, click.screen, click.file].join("|"),
    ),
  );
  if (cache.get("seen:" + fingerprint)) return out({ ok: true, duplicate: true });
  cache.put("seen:" + fingerprint, "1", 120);

  // The public world map on the home page: only the place name and its coordinates are kept.
  // Nothing here may ever stop the mail below.
  if (click.app === "Sahkarmi") {
    try {
      recordMapPlace(props, click);
    } catch (mapError) {
      // The map misses this point; the mail still goes out.
    }
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var day = dayKey(click.time);
    var total = Number(props.getProperty("total:" + day) || 0) + 1;
    props.setProperty("total:" + day, String(total));
    // The dashboard's per-day numbers. Nothing here may ever stop the mail below.
    try {
      recordClickTally(props, day, click);
    } catch (tallyError) {
      // The dashboard misses this click; the mail still goes out.
    }
    var limit = Number(props.getProperty("DAILY_LIMIT") || 60);
    var quota = MailApp.getRemainingDailyQuota();
    if (total > limit || quota < 5) {
      var held = Number(props.getProperty("held:" + day) || 0) + 1;
      props.setProperty("held:" + day, String(held));
      appendDigestLine(props, day, click);
      return out({ ok: true, digest: true });
    }
    appendDigestLine(props, day, click);
    MailApp.sendEmail({
      to: recipient,
      subject:
        click.app +
        " download: " +
        (click.version || click.file) +
        " · " +
        (click.app === "Aira" ? click.device || click.os || "unknown device" : click.os || "unknown OS") +
        " · " +
        (click.location || click.timeZone || "unknown place"),
      body: renderText(click, total),
      htmlBody: renderHtml(click, total),
      name: click.app + " Downloads",
    });
    return out({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/**
 * GET shows that the relay is alive without sending anything. With ?feed=map it returns what the
 * home page's world map needs: place names with coordinates, the last few new places with their
 * time. No counts and no visitor details.
 */
function doGet(e) {
  var body = { ok: true, service: "sahkarmi-download-notify", method: "POST only" };
  if (e && e.parameter && e.parameter.feed === "stats") {
    try {
      body = statsKeyOk(e.parameter.key)
        ? statsFeed(PropertiesService.getScriptProperties())
        : { ok: false, error: "key" };
    } catch (statsError) {
      body = { ok: false, error: "stats" };
    }
  } else if (e && e.parameter && e.parameter.feed === "map") {
    try {
      body = mapFeed(PropertiesService.getScriptProperties());
    } catch (error) {
      body = { ok: true, places: [], recent: [] };
    }
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/** Stores the click's city as a map point ("mp:<label>" -> "lat,lon") and in the recent list. */
function recordMapPlace(props, click) {
  var country = click.ipCountry || click.country;
  var zoneCity = click.timeZone ? click.timeZone.split("/").pop().replace(/_/g, " ") : "";
  var label = placeLabel(click);
  var query = click.city
    ? [click.city, click.region, country]
        .filter(function (part) {
          return part;
        })
        .join(", ")
    : country || zoneCity;
  if (!label || !query || /unknown/i.test(label)) return;

  var spot = props.getProperty("geo:" + query);
  if (!spot) {
    var found = Maps.newGeocoder().geocode(query);
    if (!found || found.status !== "OK" || !found.results.length) return;
    var at = found.results[0].geometry.location;
    spot = at.lat.toFixed(2) + "," + at.lng.toFixed(2);
    props.setProperty("geo:" + query, spot);
  }
  props.setProperty("mp:" + label, spot);

  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var recent = JSON.parse(props.getProperty("map:recent") || "[]");
    var parts = spot.split(",");
    recent.push([click.time.getTime(), label, Number(parts[0]), Number(parts[1])]);
    props.setProperty("map:recent", JSON.stringify(recent.slice(-20)));
  } finally {
    lock.releaseLock();
  }
}

/** "City, Country" as the map shows it; the country or the time-zone city when no city is known. */
function placeLabel(click) {
  var country = click.ipCountry || click.country;
  var zoneCity = click.timeZone ? click.timeZone.split("/").pop().replace(/_/g, " ") : "";
  return click.city && country ? click.city + ", " + country : click.city || country || zoneCity;
}

function mapFeed(props) {
  var all = props.getProperties();
  var places = [];
  Object.keys(all).forEach(function (key) {
    if (key.indexOf("mp:") !== 0) return;
    var parts = all[key].split(",");
    places.push([key.slice(3), Number(parts[0]), Number(parts[1])]);
  });
  var feed = { ok: true, places: places, recent: JSON.parse(all["map:recent"] || "[]") };
  return feed;
}

/**
 * Run this once from the editor before deploying a new version: it shows that the map service
 * works for this account (and lets Google ask for permission here, not on a live download).
 */
function mapSelfTest() {
  var found = Maps.newGeocoder().geocode("Kolkata, West Bengal, India");
  var at = found.results[0].geometry.location;
  Logger.log("map ok: " + at.lat.toFixed(2) + "," + at.lng.toFixed(2));
}

/** Daily summary: total clicks, clicks that were over the instant-mail cap, and a short table. */
function sendDailyDigest() {
  var props = PropertiesService.getScriptProperties();
  var recipient = props.getProperty("MAIL_TO");
  if (!recipient) return;
  var day = dayKey(new Date());
  var total = Number(props.getProperty("total:" + day) || 0);
  var held = Number(props.getProperty("held:" + day) || 0);
  var lines = props.getProperty("lines:" + day) || "";
  if (total > 0) {
    MailApp.sendEmail({
      to: recipient,
      subject: "Sahkarmi downloads today: " + total + " click" + (total === 1 ? "" : "s"),
      body:
        "Download button clicks on sahkarmi.site on " +
        day +
        ": " +
        total +
        (held ? " (" + held + " over the instant-mail limit, listed only here)" : "") +
        "\n\nTime | Version | OS | Browser | Country | Source\n" +
        lines +
        "\nA click starts the download; browsers do not report whether it finished. " +
        "GitHub's per-file download counts on the Releases page are the reference total.",
      name: "Sahkarmi Downloads",
    });
  }
  // Drop keys older than today so the property store stays small.
  var keys = props.getKeys();
  for (var i = 0; i < keys.length; i += 1) {
    var match = /^(total|held|lines):(\d{4}-\d{2}-\d{2})$/.exec(keys[i]);
    if (match && match[2] <= day) props.deleteProperty(keys[i]);
  }
}

/**
 * Run once from the editor: schedules sendDailyDigest every day around 23:30 and
 * sendDailyActiveReport (yesterday's active users) every morning around 07:00.
 */
function installDigestTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i += 1) {
    var handler = triggers[i].getHandlerFunction();
    if (handler === "sendDailyDigest" || handler === "sendDailyActiveReport") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("sendDailyDigest").timeBased().everyDays(1).atHour(23).nearMinute(30).create();
  ScriptApp.newTrigger("sendDailyActiveReport").timeBased().everyDays(1).atHour(7).nearMinute(0).create();
}

// ---- Daily active users -------------------------------------------------------------------

var ACTIVE_CHANNELS = { installer: 1, store: 1, scoop: 1, other: 1 };

/** Counts one copy of the app once per day (the relay's day). Sends no mail. */
function recordActive(props, data) {
  var install = clean(data.install, 40).toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(install)) {
    return { ok: false, error: "unexpected install" };
  }
  var version = clean(data.version, 40);
  if (!/^[0-9][0-9A-Za-z.\-]*$/.test(version)) return { ok: false, error: "unexpected version" };
  var channel = ACTIVE_CHANNELS[data.channel] ? data.channel : "other";
  var zone = clean(data.timeZone, 60);
  // Only a short hash is kept, never the ID itself; 12 characters keep collisions negligible.
  var hash = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, install),
  ).slice(0, 12);
  var day = dayKey(new Date());
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (activeSeen(props, day, hash)) return { ok: true, duplicate: true };
    var known = false;
    try {
      known = activeHashesBefore(props.getProperties(), day)[hash] === 1;
    } catch (knownError) {
      known = true;
    }
    activeRemember(props, day, hash);
    var tally = JSON.parse(props.getProperty("dauTally:" + day) || "{}");
    if (!known) {
      // Only copies whose owner said yes ever send a note, so this is also the count of "yes".
      tally.first = (tally.first || 0) + 1;
      props.setProperty("yesTotal", String(Number(props.getProperty("yesTotal") || 0) + 1));
      if (!props.getProperty("yesSince")) props.setProperty("yesSince", day);
    }
    tally.active = (tally.active || 0) + 1;
    if (data.newInstall === true) {
      tally.fresh = (tally.fresh || 0) + 1;
      bump(tally, "freshChannels", channel);
      // The day's new copies, so the dashboard can show how many of them come back.
      var fresh = props.getProperty("dauNewIds:" + day) || "";
      if (fresh.length < 8000) props.setProperty("dauNewIds:" + day, fresh + hash + ",");
    }
    bump(tally, "versions", version);
    bump(tally, "channels", channel);
    bump(tally, "countries", countryFromTimeZone(zone) || zone || "unknown");
    props.setProperty("dauTally:" + day, JSON.stringify(tally));
    // App health (Sahkarmi 0.38.0 and later): present only when the owner said yes to that too.
    if (data.signals && typeof data.signals === "object") {
      try {
        recordHealth(props, day, version, data.signals);
      } catch (healthError) {
        // App health is an extra: the daily count above is already saved.
      }
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

var HEALTH_SCREENS = {
  home: 1, coworker: 1, tasks: 1, orchestrator: 1, memory: 1, knowledge: 1, files: 1,
  approvals: 1, schedules: 1, routines: 1, usage: 1, business: 1, marketplace: 1, activity: 1,
  settings: 1,
};
var HEALTH_CRASHES = { window: 1, gpu: 1, helper: 1, update: 1 };
var HEALTH_LANGUAGES = {
  en: 1, hi: 1, bn: 1, ar: 1, de: 1, es: 1, fr: 1, he: 1, it: 1, ja: 1, ko: 1, nl: 1, pl: 1,
  pt: 1, ru: 1, tr: 1, zh: 1,
};
var HEALTH_RAM = {
  "4 GB or less": 1, "8 GB": 1, "16 GB": 1, "32 GB": 1, "more than 32 GB": 1, unknown: 1,
};

/** A whole number from 0 to most; anything else counts as 0. */
function healthCount(value, most) {
  var number = Number(value);
  if (!isFinite(number) || number <= 0) return 0;
  return Math.min(Math.floor(number), most);
}

function addCapped(tally, field, key, amount) {
  if (!amount) return;
  tally[field] = tally[field] || {};
  var name = String(key || "unknown").slice(0, 60);
  if (!tally[field][name] && Object.keys(tally[field]).length >= 40) name = "other";
  tally[field][name] = (tally[field][name] || 0) + amount;
}

/**
 * App health for the dashboard ("dauHealth:<day>"): totals only, never tied to a copy. Every
 * value is checked against a fixed list or turned into a small number, so nothing a copy sends
 * can put free text here. Called inside recordActive's lock, once per copy per day.
 */
function recordHealth(props, day, version, signals) {
  var health = JSON.parse(props.getProperty("dauHealth:" + day) || "{}");
  health.copies = (health.copies || 0) + 1;
  health.opens = (health.opens || 0) + healthCount(signals.opens, 200);
  addCapped(health, "versions", version, 1);
  var crashes = signals.crashes && typeof signals.crashes === "object" ? signals.crashes : {};
  var crashed = false;
  Object.keys(HEALTH_CRASHES).forEach(function (kind) {
    var count = healthCount(crashes[kind], 500);
    if (!count) return;
    crashed = true;
    addCapped(health, "crashes", version + " " + kind, count);
  });
  if (crashed) addCapped(health, "crashedCopies", version, 1);
  var screens = signals.screens && typeof signals.screens === "object" ? signals.screens : {};
  Object.keys(HEALTH_SCREENS).forEach(function (screen) {
    var count = healthCount(screens[screen], 9999);
    if (!count) return;
    addCapped(health, "screens", screen, count);
    // How many copies opened it at all: the screens nobody opens show up as missing here.
    addCapped(health, "screenCopies", screen, 1);
  });
  var start = healthCount(signals.startMs, 600000);
  if (start) {
    addCapped(
      health,
      "starts",
      start < 2000 ? "under 2 s" : start < 5000 ? "2 to 5 s" : start < 10000 ? "5 to 10 s" : "over 10 s",
      1,
    );
  }
  if (HEALTH_LANGUAGES[signals.language]) addCapped(health, "languages", signals.language, 1);
  if (HEALTH_RAM[signals.ramBand]) addCapped(health, "ram", signals.ramBand, 1);
  var os = clean(signals.osVersion, 20);
  if (/^[0-9]+(\.[0-9]+){1,3}$/.test(os)) addCapped(health, "os", os, 1);
  var from = clean(signals.updatedFrom, 20);
  if (/^[0-9]+\.[0-9]+\.[0-9]+$/.test(from)) addCapped(health, "updates", from + " to " + version, 1);
  props.setProperty("dauHealth:" + day, JSON.stringify(health));
}

function bump(tally, field, key) {
  tally[field] = tally[field] || {};
  tally[field][key] = (tally[field][key] || 0) + 1;
}

// The day's hashes live in chunks of up to 8 KB (a script property holds 9 KB).
function activeSeen(props, day, hash) {
  var chunks = Number(props.getProperty("dauChunks:" + day) || 0);
  for (var i = 0; i < chunks; i += 1) {
    if ((props.getProperty("dauIds:" + day + ":" + i) || "").indexOf(hash + ",") !== -1) return true;
  }
  return false;
}

function activeRemember(props, day, hash) {
  var chunks = Number(props.getProperty("dauChunks:" + day) || 0);
  var last = chunks > 0 ? props.getProperty("dauIds:" + day + ":" + (chunks - 1)) || "" : "";
  if (chunks === 0 || last.length > 8000) {
    props.setProperty("dauIds:" + day + ":" + chunks, hash + ",");
    props.setProperty("dauChunks:" + day, String(chunks + 1));
  } else {
    props.setProperty("dauIds:" + day + ":" + (chunks - 1), last + hash + ",");
  }
}

/** Mails yesterday's daily active users with a 14-day trend, then forgets yesterday's hashes. */
function sendDailyActiveReport() {
  var props = PropertiesService.getScriptProperties();
  var recipient = props.getProperty("MAIL_TO");
  if (!recipient) return;
  var yesterday = dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  var tally = JSON.parse(props.getProperty("dauTally:" + yesterday) || "{}");
  var active = tally.active || 0;
  var fresh = tally.fresh || 0;
  var history = JSON.parse(props.getProperty("dauHistory") || "[]").filter(function (row) {
    return row.day !== yesterday;
  });
  history.push({ day: yesterday, active: active, fresh: fresh });
  history.sort(function (a, b) {
    return a.day < b.day ? -1 : 1;
  });
  history = history.slice(-60);
  props.setProperty("dauHistory", JSON.stringify(history));
  // The dashboard's row for the day: the tally plus weekly and monthly users up to that day.
  try {
    var kept = props.getProperties();
    tally.wau = countActive(kept, yesterday, 7);
    tally.mau = countActive(kept, yesterday, 30);
    tally.back = countCameBack(kept, yesterday);
    props.setProperty("dauDay:" + yesterday, JSON.stringify(tally).slice(0, 8500));
  } catch (rowError) {
    // The dashboard misses this row; the mail still goes out.
  }

  var recent = history.slice(-14);
  var before = history.length > 1 ? history[history.length - 2] : null;
  var week = history.slice(-7);
  var weekAverage = week.reduce(function (sum, row) { return sum + row.active; }, 0) / week.length;
  var change = before ? active - before.active : null;
  var lines = [
    "Sahkarmi daily active users for " + yesterday,
    "",
    "Active installations: " + active,
    "New installations: " + fresh,
    "Returning installations: " + (active - fresh),
    "Change from the day before: " +
      (change === null ? "no earlier day yet" : (change >= 0 ? "+" : "") + change),
    "7-day average: " + weekAverage.toFixed(1),
    "",
    "Versions: " + describeCounts(tally.versions),
    "How installed: " + describeCounts(tally.channels),
    "Countries (estimate from time zone): " + describeCounts(tally.countries),
    "",
    "Trend (day | active | new | returning):",
  ];
  for (var i = 0; i < recent.length; i += 1) {
    lines.push(
      recent[i].day + " | " + recent[i].active + " | " + recent[i].fresh + " | " +
        (recent[i].active - recent[i].fresh),
    );
  }
  lines.push(
    "",
    "Each copy of Sahkarmi that was opened that day counts once, wherever it was downloaded " +
      "(website, GitHub, winget, Scoop, Microsoft Store). Copies whose owner switched the count off " +
      "in Settings > About, and versions before 0.26.0, are not included. No name, IP address, " +
      "chat or file is collected; only a short hash of a random per-copy ID is kept, for 31 days.",
  );
  MailApp.sendEmail({
    to: recipient,
    subject:
      "Sahkarmi daily active users " + yesterday + ": " + active + " (" + fresh + " new, " +
      (active - fresh) + " returning)",
    body: lines.join("\n"),
    htmlBody: renderActiveHtml(yesterday, active, fresh, change, weekAverage, tally, recent),
    name: "Sahkarmi Downloads",
  });

  // Forget the reported day's tally; the short hashes stay ACTIVE_KEEP_DAYS for the weekly and
  // monthly count and are then forgotten too.
  var oldest = dayKey(new Date(Date.now() - ACTIVE_KEEP_DAYS * 24 * 60 * 60 * 1000));
  var keys = props.getKeys();
  for (var k = 0; k < keys.length; k += 1) {
    var match = /^dau(Ids|Chunks|Tally|NewIds|Health|Use):(\d{4}-\d{2}-\d{2})/.exec(keys[k]);
    if (!match) continue;
    if (match[1] === "Tally" ? match[2] <= yesterday : match[2] < oldest) {
      props.deleteProperty(keys[k]);
    }
  }
}

// ---- Usage events (0.39 and later) -----------------------------------------------------------
// One batch from one copy: {"v":1,"event":"usage_events","version","os","channel",...,"events":[...]}.
// Only totals per day are kept ("dauUse:<day>"); every value is checked against a fixed list or made
// a capped whole number, so no free text and no copy id is stored.

var USE_EVENTS = {
  app_opened: 1, app_updated: 1, setup_step: 1, provider_connected: 1, message_sent: 1,
  turn_completed: 1, token_usage: 1, feature_used: 1, tool_used: 1, limit_reached: 1,
  unclean_exit: 1, crash: 1, resources: 1,
};
var USE_STEPS = { language: 1, provider: 1, permissions: 1 };
var USE_STEP_STATES = { shown: 1, finished: 1, skipped: 1, abandoned: 1 };
var USE_PLANS = { free: 1, plan: 1, "own-key": 1 };
var USE_FAILS = { failed: 1, interrupted: 1, cancelled: 1 };
var USE_TOOLS = { command: 1, file: 1, browser: 1, web: 1, coworker: 1, approval: 1, tool: 1 };
var USE_LIMITS = { usage: 1, credits: 1 };
var USE_NEXT = { retried: 1, "switched-ai": 1, none: 1 };
var USE_PROCESSES = { app: 1, window: 1, gpu: 1, helper: 1 };
var USE_REASONS = {
  "abnormal-exit": 1, crashed: 1, oom: 1, "launch-failed": 1, "integrity-failure": 1,
  "memory-eviction": 1, "not-closed-properly": 1, other: 1,
};
var USE_FEATURES = {
  home: 1, coworker: 1, tasks: 1, orchestrator: 1, memory: 1, knowledge: 1, files: 1, approvals: 1,
  schedules: 1, routines: 1, usage: 1, business: 1, marketplace: 1, activity: 1, settings: 1,
  voice: 1, browser: 1, connectors: 1, workflows: 1, "file-making": 1,
};
var USE_ACTIONS = { opened: 1, started: 1, finished: 1, pdf: 1, excel: 1, word: 1, pptx: 1 };
var USE_CHANNELS = { installer: 1, store: 1, scoop: 1, other: 1 };

/** A short id (provider or model): lower case letters, digits, dot, dash, colon, slash only. */
function useId(value) {
  var id = clean(value, 40).toLowerCase();
  if (!/^[a-z0-9][a-z0-9.\-:\/_]*$/.test(id)) return "";
  // Anything that looks like a key (sk-..., a long unbroken run of letters and digits) is never kept.
  if (/^(sk|key|api)[-_]/.test(id) || /[a-z0-9]{24,}/.test(id)) return "custom";
  return id;
}

function useBand(ms) {
  if (ms < 10000) return "under 10 s";
  if (ms < 60000) return "10 to 60 s";
  if (ms < 300000) return "1 to 5 min";
  return "over 5 min";
}

function recordUsageEvents(props, data) {
  var events = Array.isArray(data.events) ? data.events.slice(0, 100) : [];
  if (!events.length) return { ok: true, kept: 0 };
  var version = clean(data.version, 20);
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) version = "unknown";
  var day = dayKey(new Date());
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  var kept = 0;
  try {
    var use = JSON.parse(props.getProperty("dauUse:" + day) || "{}");
    use.batches = (use.batches || 0) + 1;
    addCapped(use, "versions", version, 1);
    addCapped(use, "os", data.os === "win32" || data.os === "darwin" || data.os === "linux" ? data.os : "other", 1);
    if (USE_CHANNELS[data.channel]) addCapped(use, "channels", data.channel, 1);
    if (HEALTH_LANGUAGES[data.language]) addCapped(use, "languages", data.language, 1);
    if (HEALTH_RAM[data.ramBand]) addCapped(use, "ram", data.ramBand, 1);
    var country = countryFromTimeZone(clean(data.timeZone, 60));
    if (country) addCapped(use, "countries", country, 1);

    events.forEach(function (ev) {
      if (!ev || typeof ev !== "object" || !USE_EVENTS[ev.name]) return;
      kept += 1;
      addCapped(use, "events", ev.name, 1);
      var provider = useId(ev.provider) || "none";
      switch (ev.name) {
        case "app_updated":
          var from = clean(ev.from, 20);
          if (/^[0-9]+\.[0-9]+\.[0-9]+$/.test(from)) addCapped(use, "updates", from + " to " + version, 1);
          break;
        case "setup_step":
          if (USE_STEPS[ev.step] && USE_STEP_STATES[ev.state]) addCapped(use, "setup", ev.step + " " + ev.state, 1);
          break;
        case "provider_connected":
          addCapped(use, "connected", provider + (USE_PLANS[ev.plan] ? " " + ev.plan : ""), 1);
          break;
        case "message_sent":
          use.messages = (use.messages || 0) + (healthCount(ev.count, 100) || 1);
          ["image", "document", "spreadsheet", "other"].forEach(function (kind) {
            addCapped(use, "attachments", kind, healthCount(ev[kind], 100));
          });
          break;
        case "turn_completed":
          var good = ev.outcome === "success";
          addCapped(use, "turns", good ? "success" : "failed", 1);
          if (!good && USE_FAILS[ev.failureCode]) addCapped(use, "turnFails", ev.failureCode, 1);
          addCapped(use, "turnProviders", provider + (good ? " ok" : " failed"), 1);
          var total = healthCount(ev.totalMs, 86400000);
          if (total) addCapped(use, "turnTimes", useBand(total), 1);
          use.turnTools = (use.turnTools || 0) + healthCount(ev.tools, 1000);
          break;
        case "token_usage":
          var model = useId(ev.model) || "none";
          addCapped(use, "tokensIn", provider, healthCount(ev.input, 2000000000));
          addCapped(use, "tokensOut", provider, healthCount(ev.output, 2000000000));
          addCapped(use, "models", model, 1);
          break;
        case "feature_used":
          if (USE_FEATURES[ev.feature]) {
            addCapped(use, "features", ev.feature + (USE_ACTIONS[ev.action] && ev.action !== "opened" ? " " + ev.action : ""), 1);
          }
          break;
        case "tool_used":
          if (USE_TOOLS[ev.tool]) addCapped(use, "tools", ev.tool + (ev.ok === false ? " failed" : " ok"), 1);
          break;
        case "limit_reached":
          if (USE_LIMITS[ev.limit]) addCapped(use, "limits", ev.limit + (USE_NEXT[ev.next] ? " " + ev.next : ""), 1);
          break;
        case "unclean_exit":
        case "crash":
          if (USE_PROCESSES[ev.process]) {
            addCapped(use, ev.name === "crash" ? "crashes" : "uncleanExits", ev.process + " " + (USE_REASONS[ev.reason] ? ev.reason : "other"), 1);
          }
          break;
        case "resources":
          var res = use.resources || { n: 0, cpuAvg: 0, cpuPeak: 0, ramAvgMb: 0, ramPeakMb: 0, startMs: 0 };
          res.n += 1;
          res.cpuAvg += healthCount(ev.cpuAvg, 100);
          res.cpuPeak = Math.max(res.cpuPeak, healthCount(ev.cpuPeak, 100));
          res.ramAvgMb += healthCount(ev.ramAvgMb, 65536);
          res.ramPeakMb = Math.max(res.ramPeakMb, healthCount(ev.ramPeakMb, 65536));
          res.startMs += healthCount(ev.startMs, 600000);
          use.resources = res;
          break;
      }
    });
    var text = JSON.stringify(use);
    // A script property holds 9 KB: drop the longest lists first if a busy day grows past that.
    ["models", "turnProviders", "connected", "countries"].forEach(function (field) {
      if (text.length > 8800 && use[field]) {
        delete use[field];
        text = JSON.stringify(use);
      }
    });
    if (text.length <= 8800) props.setProperty("dauUse:" + day, text);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, kept: kept };
}

/** Run from the editor: feeds one sample batch through the handler and logs the stored day. */
function usageSelfTest() {
  var props = PropertiesService.getScriptProperties();
  var day = dayKey(new Date());
  var before = props.getProperty("dauUse:" + day);
  var result = recordUsageEvents(props, {
    v: 1, event: "usage_events", version: "0.39.0", os: "win32", channel: "installer",
    language: "en", ramBand: "16 GB", timeZone: "Asia/Kolkata",
    events: [{ name: "app_opened", at: "2026-12-04T10:15Z" }, { name: "bogus" }],
  });
  Logger.log(JSON.stringify(result) + " " + props.getProperty("dauUse:" + day));
  // Put the day back as it was so the test leaves no count behind.
  if (before === null) props.deleteProperty("dauUse:" + day);
  else props.setProperty("dauUse:" + day, before);
}

// ---- Owner's dashboard ----------------------------------------------------------------------

function statsKeyOk(key) {
  if (!key || String(key).length > 200) return false;
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(key));
  var hex = "";
  for (var i = 0; i < bytes.length; i += 1) {
    hex += ("0" + ((bytes[i] + 256) % 256).toString(16)).slice(-2);
  }
  return hex === STATS_KEY_SHA256;
}

/** The short hashes of the copies seen on one day, as an object used as a set. */
function activeHashes(all, day, into) {
  var chunks = Number(all["dauChunks:" + day] || 0);
  for (var i = 0; i < chunks; i += 1) {
    var parts = (all["dauIds:" + day + ":" + i] || "").split(",");
    for (var p = 0; p < parts.length; p += 1) if (parts[p]) into[parts[p]] = 1;
  }
  return into;
}

/** Every copy seen in the remembered days before `day`. */
function activeHashesBefore(all, day) {
  var seen = {};
  for (var back = 1; back <= ACTIVE_KEEP_DAYS; back += 1) activeHashes(all, dayBefore(day, back), seen);
  return seen;
}

function dayBefore(day, back) {
  var at = new Date(day + "T12:00:00Z");
  at.setUTCDate(at.getUTCDate() - back);
  return at.toISOString().slice(0, 10);
}

/** Different copies seen in the `days` days ending on `endDay`. */
function countActive(all, endDay, days) {
  var seen = {};
  for (var back = 0; back < days; back += 1) activeHashes(all, dayBefore(endDay, back), seen);
  return Object.keys(seen).length;
}

/** Copies seen on `day` that were also seen the day before. */
function countCameBack(all, day) {
  var before = activeHashes(all, dayBefore(day, 1), {});
  return Object.keys(activeHashes(all, day, {})).filter(function (hash) {
    return before[hash];
  }).length;
}

function osFamily(click) {
  var text = (click.os || "") + " " + (click.device || "");
  if (/Windows/i.test(text)) return "Windows";
  if (/Android/i.test(text)) return "Android";
  if (/iOS|iPhone|iPad/i.test(text)) return "iOS";
  if (/mac/i.test(text)) return "macOS";
  if (/Linux|ChromeOS/i.test(text)) return "Linux";
  return "other";
}

/** One more key in a small counter; past 40 different keys the rest go under "other". */
function bumpCapped(tally, field, key) {
  tally[field] = tally[field] || {};
  var name = String(key || "unknown").slice(0, 60);
  if (!tally[field][name] && Object.keys(tally[field]).length >= 40) name = "other";
  tally[field][name] = (tally[field][name] || 0) + 1;
}

/** Per-day click numbers for the dashboard ("clk:<day>"). Called inside doPost's lock. */
function recordClickTally(props, day, click) {
  var tally = JSON.parse(props.getProperty("clk:" + day) || "{}");
  tally.n = (tally.n || 0) + 1;
  bumpCapped(tally, "app", click.app);
  bumpCapped(tally, "os", osFamily(click));
  bumpCapped(tally, "file", (/\.([A-Za-z]+)$/.exec(click.file) || ["", "other"])[1]);
  bumpCapped(tally, "src", shortSource(click));
  bumpCapped(tally, "country", click.ipCountry || click.country);
  bumpCapped(tally, "place", placeLabel(click));
  bumpCapped(tally, "version", click.version);
  bumpCapped(tally, "hour", Utilities.formatDate(click.time, Session.getScriptTimeZone(), "HH"));
  var text = JSON.stringify(tally);
  if (text.length < 8500) props.setProperty("clk:" + day, text);
}

var SITE_CHANNELS = {
  store: 1, github: 1, winget: 1, scoop: 1, brew: 1, itch: 1, uptodown: 1, obtainium: 1,
  // Money signals for the owner's dashboard: Support section, GitHub Sponsors, WhatsApp help, share.
  support: 1, sponsor: 1, whatsapp: 1, share: 1,
};

/** A visit to the site or a click on a store / GitHub / copy button: per-day totals, no mail. */
function recordSiteNote(props, data) {
  var visit = data.event === "site_visit";
  var channel = String(data.channel || "");
  if (!visit && !SITE_CHANNELS[channel]) return { ok: false, error: "unexpected channel" };
  var page = clean(data.page, 80);
  if (!/^\/[\w\-./]*$/.test(page)) return { ok: false, error: "unexpected page" };
  var source = shortSource({ utm: clean(data.utm, MAX_FIELD), referrer: clean(data.referrer, MAX_FIELD) });
  var zone = clean(data.timeZone, 60);
  var day = dayKey(new Date());
  var key = (visit ? "vis:" : "chn:") + day;
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tally = JSON.parse(props.getProperty(key) || "{}");
    tally.n = (tally.n || 0) + 1;
    bumpCapped(tally, "src", source);
    if (visit) {
      bumpCapped(tally, "page", page);
      bumpCapped(tally, "country", countryFromTimeZone(zone) || "other");
      bumpCapped(tally, "device", data.device === "phone" ? "phone" : "computer");
    } else {
      bumpCapped(tally, "ch", channel);
      // Which source led to which button, e.g. "store|www.google.com".
      bumpCapped(tally, "chSrc", channel + "|" + source);
    }
    var text = JSON.stringify(tally);
    if (text.length < 8500) props.setProperty(key, text);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** One download that started on the website, counted by the "get" Worker. Totals only, no mail. */
function recordDownloadStart(props, data) {
  var file = clean(data.file, 120);
  var isAira = /^Aira(-[0-9][0-9A-Za-z.\-]*)?\.apk$/.test(file);
  if (!isAira && !/^Sahkarmi-[0-9][0-9A-Za-z.\-]*\.(exe|dmg)$/.test(file)) {
    return { ok: false, error: "unexpected file" };
  }
  var city = clean(data.city, 80);
  var country = clean(data.country, 80);
  // Cloudflare gives a two-letter country code; the dashboard turns it into a name.
  var label = city && country ? city + ", " + country : country;
  var lat = Number(data.lat);
  var lon = Number(data.lon);
  var day = dayKey(new Date());
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tally = JSON.parse(props.getProperty("dls:" + day) || "{}");
    tally.n = (tally.n || 0) + 1;
    bumpCapped(tally, "app", isAira ? "Aira" : "Sahkarmi");
    bumpCapped(tally, "file", isAira ? "apk" : /\.dmg$/.test(file) ? "dmg" : "exe");
    if (label) {
      bumpCapped(tally, "country", country);
      bumpCapped(tally, "place", label);
      if (isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) {
        props.setProperty("dp:" + label, lat.toFixed(1) + "," + lon.toFixed(1));
      }
    } else {
      tally.noPlace = (tally.noPlace || 0) + 1;
    }
    var text = JSON.stringify(tally);
    if (text.length < 8500) props.setProperty("dls:" + day, text);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** For each remembered day: its new copies, and how many were seen again the next day and week. */
function newCopyReturns(all, today) {
  var rows = {};
  Object.keys(all).forEach(function (key) {
    if (key.indexOf("dauNewIds:") !== 0) return;
    var day = key.slice(10);
    var fresh = all[key].split(",").filter(function (hash) {
      return hash;
    });
    var next = activeHashes(all, dayBefore(day, -1), {});
    var week = {};
    for (var ahead = 1; ahead <= 7; ahead += 1) activeHashes(all, dayBefore(day, -ahead), week);
    rows[day] = {
      n: fresh.length,
      nextDay: fresh.filter(function (hash) { return next[hash]; }).length,
      week: fresh.filter(function (hash) { return week[hash]; }).length,
      age: Math.round((new Date(today + "T12:00:00Z") - new Date(day + "T12:00:00Z")) / 86400000),
    };
  });
  return rows;
}

/** Small objects of whole numbers only, e.g. { windows: 961, mac: 172 }. */
function numbersOnly(value) {
  var result = {};
  if (!value || typeof value !== "object") return result;
  Object.keys(value)
    .slice(0, 20)
    .forEach(function (key) {
      var number = Number(value[key]);
      if (/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(key) && isFinite(number) && number >= 0) {
        result[key] = Math.round(number);
      }
    });
  return result;
}

/** Notes from the owner's dashboard: today's GitHub totals, or the owner's Store numbers. */
function recordDashboardNote(props, data) {
  if (!statsKeyOk(data.key)) return { ok: false, error: "key" };
  var numbers = numbersOnly(data.numbers);
  if (!Object.keys(numbers).length) return { ok: false, error: "no numbers" };
  var day = dayKey(new Date());
  props.setProperty((data.event === "gh_snapshot" ? "gh:" : "store:") + day, JSON.stringify(numbers));
  return { ok: true, day: day };
}

/** Everything the dashboard shows. Totals only; no visitor or copy can be told apart. */
function statsFeed(props) {
  var all = props.getProperties();
  var today = dayKey(new Date());
  var feed = {
    ok: true,
    v: 1,
    today: today,
    zone: Session.getScriptTimeZone(),
    keepDays: ACTIVE_KEEP_DAYS,
    activeDays: {},
    clickDays: {},
    github: {},
    store: {},
    places: {},
    visitDays: {},
    channelDays: {},
    startDays: {},
    startPlaces: {},
    healthDays: {},
    useDays: {},
    returns: newCopyReturns(all, today),
    yesTotal: Number(all["yesTotal"] || 0),
    yesSince: all["yesSince"] || "",
    activeHistory: JSON.parse(all["dauHistory"] || "[]"),
    activeToday: JSON.parse(all["dauTally:" + today] || "{}"),
    clicksToday: Number(all["total:" + today] || 0),
  };
  feed.activeToday.wau = countActive(all, today, 7);
  feed.activeToday.mau = countActive(all, today, 30);
  feed.activeToday.back = countCameBack(all, today);
  var hashDays = {};
  Object.keys(all).forEach(function (key) {
    if (key.indexOf("dp:") === 0) {
      var point = all[key].split(",");
      feed.startPlaces[key.slice(3)] = [Number(point[0]), Number(point[1])];
      return;
    }
    if (key.indexOf("mp:") === 0) {
      var spot = all[key].split(",");
      feed.places[key.slice(3)] = [Number(spot[0]), Number(spot[1])];
      return;
    }
    var match = /^(dauDay|clk|gh|store|dauChunks|vis|chn|dls|dauHealth|dauUse):(\d{4}-\d{2}-\d{2})$/.exec(
      key,
    );
    if (!match) return;
    if (match[1] === "dauChunks") {
      hashDays[match[2]] = 1;
      return;
    }
    var target = {
      dauDay: feed.activeDays,
      clk: feed.clickDays,
      gh: feed.github,
      store: feed.store,
      vis: feed.visitDays,
      chn: feed.channelDays,
      dls: feed.startDays,
      dauHealth: feed.healthDays,
      dauUse: feed.useDays,
    }[match[1]];
    try {
      target[match[2]] = JSON.parse(all[key]);
    } catch (error) {
      // A damaged row is left out.
    }
  });
  feed.hashDays = Object.keys(hashDays).sort();
  return feed;
}

function describeCounts(counts) {
  if (!counts) return "none";
  return Object.keys(counts)
    .sort(function (a, b) { return counts[b] - counts[a]; })
    .map(function (key) { return key + " " + counts[key]; })
    .join(", ");
}

function renderActiveHtml(day, active, fresh, change, weekAverage, tally, recent) {
  var max = recent.reduce(function (top, row) { return Math.max(top, row.active); }, 1);
  var row = function (label, value) {
    return '<tr><td style="padding:6px 10px;border-bottom:1px solid #eee;color:#666">' +
      escapeHtml(label) + '</td><td style="padding:6px 10px;border-bottom:1px solid #eee">' +
      escapeHtml(String(value)) + "</td></tr>";
  };
  var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d1d1f">' +
    "<p><b>Sahkarmi daily active users for " + escapeHtml(day) + "</b></p>" +
    '<table cellpadding="0" style="border-collapse:collapse;margin-bottom:12px">' +
    row("Active installations", active) +
    row("New", fresh) +
    row("Returning", active - fresh) +
    row("Change from the day before",
      change === null ? "no earlier day yet" : (change >= 0 ? "+" : "") + change) +
    row("7-day average", weekAverage.toFixed(1)) +
    row("Versions", describeCounts(tally.versions)) +
    row("How installed", describeCounts(tally.channels)) +
    row("Countries (estimate)", describeCounts(tally.countries)) +
    "</table><p><b>Last 14 days</b> (bar = active, darker part = new)</p>" +
    '<table cellpadding="0" style="border-collapse:collapse">';
  for (var i = 0; i < recent.length; i += 1) {
    var day14 = recent[i];
    var width = Math.max(Math.round((day14.active / max) * 220), 1);
    var freshWidth = day14.active ? Math.round((day14.fresh / day14.active) * width) : 0;
    html += '<tr><td style="padding:3px 10px 3px 0;color:#666">' + escapeHtml(day14.day) + "</td>" +
      '<td style="padding:3px 0"><span style="display:inline-block;height:12px;width:' + freshWidth +
      'px;background:#c2561a"></span><span style="display:inline-block;height:12px;width:' +
      (width - freshWidth) + 'px;background:#f0a46b"></span></td>' +
      '<td style="padding:3px 0 3px 8px">' + day14.active + " (" + day14.fresh + " new)</td></tr>";
  }
  return html + "</table>" +
    '<p style="color:#666;font-size:12px">Each copy of Sahkarmi opened that day counts once, ' +
    "wherever it was downloaded. Copies with the count switched off in Settings &gt; About and " +
    "versions before 0.26.0 are not included. No name, IP address, chat or file is collected.</p></div>";
}

function appendDigestLine(props, day, click) {
  var key = "lines:" + day;
  var lines = props.getProperty(key) || "";
  // Script properties hold up to 9 KB per value; keep the newest lines within that.
  var line =
    [
      Utilities.formatDate(click.time, Session.getScriptTimeZone(), "HH:mm"),
      (click.app === "Aira" ? "Aira " : "") + click.version,
      click.app === "Aira" ? click.device : click.os,
      click.browser,
      click.location || click.timeZone,
      shortSource(click),
    ].join(" | ") + "\n";
  lines = (lines + line).slice(-8000);
  props.setProperty(key, lines);
}

function shortSource(click) {
  if (click.utm) return click.utm;
  if (!click.referrer) return "direct";
  return click.referrer.replace(/^https?:\/\//, "").split("/")[0];
}

/** "City, State, Country" from the IP estimate; falls back to the time-zone country. */
function locationText(click) {
  var parts = [click.city, click.region, click.ipCountry || click.country].filter(function (part) {
    return part;
  });
  var seen = {};
  return parts
    .filter(function (part) {
      if (seen[part]) return false;
      seen[part] = true;
      return true;
    })
    .join(", ");
}

function headline(click) {
  return click.app === "Aira"
    ? "Someone clicked Download for Aira (Android) on sahkarmi.site."
    : "Someone clicked Download on sahkarmi.site.";
}

function renderText(click, total) {
  return [
    headline(click),
    "",
    "Time: " + click.time.toISOString() + " (" + Session.getScriptTimeZone() + " " +
      Utilities.formatDate(click.time, Session.getScriptTimeZone(), "dd MMM yyyy HH:mm:ss") + ")",
    "Location (city, state, country; estimate from IP): " + (click.location || "unknown"),
    "Installer: " + click.file,
    "App version: " + click.version,
    "Operating system (estimate): " + click.os,
    "Browser (estimate): " + click.browser,
    "Device: " + click.device,
    "Phone model: " + (click.model || "not shown by the browser"),
    "Country (estimate from time zone): " + (click.country || "unknown"),
    "Time zone: " + click.timeZone,
    "Page language: " + click.pageLanguage,
    "Browser languages: " + click.browserLanguages,
    "Screen: " + click.screen,
    "Came from: " + (click.referrer || "direct / unknown"),
    "Campaign (UTM): " + (click.utm || "none"),
    "Page and button: " + click.page + " · " + click.button,
    "User agent: " + click.userAgent,
    "",
    "Clicks today: " + total,
    "Status: download started from the website. Browsers do not report whether a download " +
      "finished; GitHub's per-file counts on the Releases page are the reference total.",
    "No IP address, cookie or visitor ID is stored; the city is an estimate.",
  ].join("\n");
}

function renderHtml(click, total) {
  var rows = [
    ["Time", Utilities.formatDate(click.time, Session.getScriptTimeZone(), "dd MMM yyyy HH:mm:ss") +
      " (" + Session.getScriptTimeZone() + ")"],
    ["Location", (click.location || "unknown") + " (city, state, country; estimate from IP)"],
    ["Installer", click.file],
    ["App version", click.version],
    ["Operating system", click.os + " (estimate)"],
    ["Browser", click.browser + " (estimate)"],
    ["Device", click.device],
    ["Phone model", click.model || "not shown by the browser"],
    ["Country", (click.country || "unknown") + " (estimate from time zone)"],
    ["Time zone", click.timeZone],
    ["Page language", click.pageLanguage],
    ["Browser languages", click.browserLanguages],
    ["Screen", click.screen],
    ["Came from", click.referrer || "direct / unknown"],
    ["Campaign (UTM)", click.utm || "none"],
    ["Page and button", click.page + " · " + click.button],
    ["User agent", click.userAgent],
    ["Clicks today", String(total)],
  ];
  var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d1d1f">' +
    "<p><b>" + escapeHtml(headline(click)) + "</b></p>" +
    '<table cellpadding="6" style="border-collapse:collapse">';
  for (var i = 0; i < rows.length; i += 1) {
    html += '<tr><td style="color:#666;vertical-align:top">' + escapeHtml(rows[i][0]) +
      '</td><td style="word-break:break-word">' + escapeHtml(rows[i][1]) + "</td></tr>";
  }
  return html + "</table>" +
    '<p style="color:#666;font-size:12px">Status: download started from the website. Browsers ' +
    "do not report whether a download finished; GitHub's per-file counts on the Releases page are " +
    "the reference total. No IP address, cookie or visitor ID is stored; the city is an " +
    "estimate.</p></div>";
}

function clean(value, max) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dayKey(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

/** Country estimate from the browser's IANA time zone. Unknown zones return "". */
function countryFromTimeZone(zone) {
  var map = {
    "Asia/Kolkata": "India", "Asia/Calcutta": "India",
    "Asia/Dhaka": "Bangladesh", "Asia/Kathmandu": "Nepal", "Asia/Katmandu": "Nepal",
    "Asia/Colombo": "Sri Lanka", "Asia/Karachi": "Pakistan", "Asia/Thimphu": "Bhutan",
    "Indian/Maldives": "Maldives", "Asia/Kabul": "Afghanistan", "Asia/Yangon": "Myanmar",
    "Asia/Dubai": "United Arab Emirates", "Asia/Muscat": "Oman", "Asia/Qatar": "Qatar",
    "Asia/Riyadh": "Saudi Arabia", "Asia/Kuwait": "Kuwait", "Asia/Bahrain": "Bahrain",
    "Asia/Tehran": "Iran", "Asia/Baghdad": "Iraq", "Asia/Jerusalem": "Israel",
    "Asia/Singapore": "Singapore", "Asia/Kuala_Lumpur": "Malaysia", "Asia/Bangkok": "Thailand",
    "Asia/Jakarta": "Indonesia", "Asia/Manila": "Philippines", "Asia/Ho_Chi_Minh": "Vietnam",
    "Asia/Saigon": "Vietnam", "Asia/Hong_Kong": "Hong Kong", "Asia/Shanghai": "China",
    "Asia/Taipei": "Taiwan", "Asia/Tokyo": "Japan", "Asia/Seoul": "South Korea",
    "Australia/Sydney": "Australia", "Australia/Melbourne": "Australia",
    "Australia/Brisbane": "Australia", "Australia/Perth": "Australia",
    "Australia/Adelaide": "Australia", "Pacific/Auckland": "New Zealand",
    "Europe/London": "United Kingdom", "Europe/Dublin": "Ireland", "Europe/Paris": "France",
    "Europe/Berlin": "Germany", "Europe/Madrid": "Spain", "Europe/Rome": "Italy",
    "Europe/Amsterdam": "Netherlands", "Europe/Brussels": "Belgium", "Europe/Zurich": "Switzerland",
    "Europe/Vienna": "Austria", "Europe/Stockholm": "Sweden", "Europe/Oslo": "Norway",
    "Europe/Copenhagen": "Denmark", "Europe/Helsinki": "Finland", "Europe/Warsaw": "Poland",
    "Europe/Prague": "Czechia", "Europe/Lisbon": "Portugal", "Europe/Athens": "Greece",
    "Europe/Istanbul": "Turkey", "Europe/Kiev": "Ukraine", "Europe/Kyiv": "Ukraine",
    "Europe/Moscow": "Russia", "Europe/Bucharest": "Romania", "Europe/Budapest": "Hungary",
    "Africa/Cairo": "Egypt", "Africa/Lagos": "Nigeria", "Africa/Nairobi": "Kenya",
    "Africa/Johannesburg": "South Africa", "Africa/Casablanca": "Morocco",
    "America/New_York": "United States", "America/Chicago": "United States",
    "America/Denver": "United States", "America/Phoenix": "United States",
    "America/Los_Angeles": "United States", "America/Anchorage": "United States",
    "Pacific/Honolulu": "United States", "America/Detroit": "United States",
    "America/Toronto": "Canada", "America/Vancouver": "Canada", "America/Edmonton": "Canada",
    "America/Winnipeg": "Canada", "America/Halifax": "Canada", "America/Mexico_City": "Mexico",
    "America/Sao_Paulo": "Brazil", "America/Argentina/Buenos_Aires": "Argentina",
    "America/Bogota": "Colombia", "America/Lima": "Peru", "America/Santiago": "Chile",
  };
  return map[zone] || "";
}
