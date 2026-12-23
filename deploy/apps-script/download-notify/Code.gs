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
 *        POSTHOG_KEY optional, the analytics project's key; without it no event is forwarded
 *        WAITLIST_SHEET_ID optional, the id of the private Google Sheet that keeps the Pro
 *                    waiting list (0.41+); without it the app's waitlist form gets an error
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
  if (data && data.event === "usage_bundle" && data.v === 1) return out(recordUsageBundle(props, data));
  if (data && data.event === "waitlist" && data.v === 1) return out(recordWaitlist(props, data));
  if (data && data.event === "goodbye" && data.v === 1) return out(recordGoodbye(props, data));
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
  // The Pro waiting list: ONE mail a day with the people who joined in the last 24 hours, read
  // from the Sheet itself (the emails are kept nowhere else). Never one mail per person.
  try {
    var sheetId = props.getProperty("WAITLIST_SHEET_ID");
    var sheet = sheetId ? SpreadsheetApp.openById(sheetId).getSheets()[0] : null;
    var last = sheet ? sheet.getLastRow() : 0;
    if (last > 0) {
      var first = Math.max(1, last - 499);
      var since = Date.now() - 24 * 60 * 60 * 1000;
      var fresh = sheet
        .getRange(first, 1, last - first + 1, 3)
        .getValues()
        .filter(function (row) {
          return new Date(row[0]).getTime() >= since;
        });
      if (fresh.length) {
        MailApp.sendEmail({
          to: recipient,
          subject: "Sahkarmi Pro waiting list: " + fresh.length + " new today",
          body:
            fresh.length +
            (fresh.length === 1 ? " person" : " people") +
            " joined the Sahkarmi Pro waiting list in the last 24 hours:\n\n" +
            fresh
              .map(function (row) {
                return row[1] + (row[2] ? " (" + row[2] + ")" : "");
              })
              .join("\n") +
            "\n\nThe full list: https://docs.google.com/spreadsheets/d/" +
            sheetId,
          name: "Sahkarmi Pro",
        });
      }
    }
  } catch (waitlistError) {
    // The list stays in the Sheet; only today's mail is missed.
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

// The lists below mirror the app's own contract (src/backend/usage-events.ts, USAGE_EVENT_RULES).
// When the app gains an event or a word, add it here too, or the relay drops it.
var USE_EVENTS = {
  app_opened: 1, app_updated: 1, setup_step: 1, provider_connected: 1, message_sent: 1,
  turn_completed: 1, token_usage: 1, feature_used: 1, tool_used: 1, limit_reached: 1,
  unclean_exit: 1, crash: 1, resources: 1,
  // 0.41 and later.
  task_rated: 1, auto_run: 1, thing_changed: 1, approval_decided: 1, update_step: 1,
  sponsor_shown: 1, sponsor_clicked: 1, sponsor_closed: 1,
  install_source: 1, first_task_shown: 1, share_clicked: 1, link_clicked: 1, notification: 1,
  came_back: 1, app_active: 1, app_closed: 1, question_answered: 1, question_skipped: 1,
  pro_interest: 1, pro_vote: 1, pro_price: 1, pro_button: 1, note_seen: 1, note_clicked: 1,
  waitlist_joined: 1,
  // 0.43 and later: Open Dive (the app had these since 0.41; the relay dropped them) and freezes.
  handson_opened: 1, handson_first_action: 1, freeze: 1, first_answer: 1,
};
var USE_HANDSON_VIA = { chat: 1, shortcut: 1 };
var USE_HANDSON_MODES = { local: 1, "own-key": 1 };
var USE_HANDSON_FIRST = { instant: 1, coworker: 1 };
var USE_FREEZE_PROCESSES = { main: 1, window: 1 };
// Mirrors CRASH_SIGNATURES in src/backend/usage-events.ts.
var USE_CRASH_SIGS = {
  "access-violation": 1, "stack-overflow": 1, "heap-corruption": 1, "illegal-instruction": 1,
  "buffer-overrun": 1, "out-of-memory": 1, breakpoint: 1, signal: 1, other: 1,
};
var USE_STEPS = { language: 1, provider: 1, permissions: 1 };
var USE_STEP_STATES = { shown: 1, finished: 1, skipped: 1, abandoned: 1 };
var USE_PLANS = { free: 1, plan: 1, "own-key": 1 };
var USE_FAILS = { failed: 1, interrupted: 1, cancelled: 1 };
// One word for why a task did not finish (app 0.41+, src/shared/turn-failure.ts).
var USE_TURN_REASONS = {
  "stopped-by-you": 1, "stop-all": 1, "new-message": 1, watchdog: 1, "team-run": 1,
  "interrupted-other": 1, "free-limit": 1, "usage-limit": 1, "sign-in": 1, network: 1,
  "ai-silent": 1, "model-gone": 1, "chat-too-long": 1, "plan-too-small": 1, "tool-server": 1,
  "ai-error": 1,
};
var USE_TOOLS = { command: 1, file: 1, browser: 1, web: 1, coworker: 1, approval: 1, tool: 1 };
var USE_LIMITS = { usage: 1, credits: 1 };
var USE_NEXT = { retried: 1, "switched-ai": 1, none: 1 };
var USE_PROCESSES = { app: 1, window: 1, gpu: 1, helper: 1 };
var USE_REASONS = {
  "abnormal-exit": 1, crashed: 1, oom: 1, "launch-failed": 1, "integrity-failure": 1,
  "memory-eviction": 1, "not-closed-properly": 1, other: 1,
};
var USE_FEATURES = {
  home: 1, coworker: 1, tasks: 1, board: 1, orchestrator: 1, memory: 1, knowledge: 1, files: 1,
  approvals: 1, schedules: 1, routines: 1, usage: 1, business: 1, marketplace: 1, activity: 1,
  settings: 1, voice: 1, browser: 1, connectors: 1, workflows: 1, "file-making": 1, office: 1,
  "meeting-notes": 1, share: 1,
};
var USE_ACTIONS = {
  opened: 1, started: 1, finished: 1, pdf: 1, excel: 1, word: 1, pptx: 1, "card-created": 1,
  "card-moved": 1, reviewed: 1,
};
var USE_CHANNELS = { installer: 1, store: 1, scoop: 1, other: 1 };
// The AI engines the app knows (src/shared/ipc.ts AGENT_PROVIDERS) plus the person's own AI.
var USE_PROVIDERS = {
  codex: 1, claude: 1, antigravity: 1, opencode: 1, cursor: 1, copilot: 1, kimi: 1, cline: 1,
  qwen: 1, grok: 1, droid: 1, qoder: 1, goose: 1, vibe: 1, kiro: 1, openmodel: 1, "own-ai": 1,
  other: 1,
};
var USE_CONNECT_PLACES = { setup: 1, settings: 1, limit: 1 };
var USE_CONNECT_STATES = { added: 1, removed: 1, "made-default": 1 };
// Own-AI companies from the app's preset list (src/shared/own-ai-presets.ts); typed ones are "custom".
var USE_COMPANIES = {
  openai: 1, anthropic: 1, gemini: 1, xai: 1, deepseek: 1, "qwen-intl": 1, "qwen-cn": 1,
  "zhipu-cn": 1, zai: 1, kimi: 1, "kimi-cn": 1, siliconflow: 1, "siliconflow-cn": 1, doubao: 1,
  minimax: 1, "minimax-cn": 1, openrouter: 1, groq: 1, mistral: 1, together: 1, custom: 1,
};
var USE_WORK_KINDS = {
  accounts: 1, sales: 1, support: 1, content: 1, research: 1, coding: 1, office: 1, study: 1,
  personal: 1, other: 1,
};
var USE_SOURCES = { user: 1, schedule: 1, routine: 1, workflow: 1, phone: 1, email: 1, team: 1 };
var USE_MESSAGE_STARTS = { starter: 1, typed: 1, suggestion: 1, voice: 1, phone: 1 };
var USE_MODES = { quick: 1, careful: 1, free: 1 };
var USE_COWORKERS = { template: 1, custom: 1, ceo: 1 };
var USE_AUTO_RUNS = { schedule: 1, routine: 1, brief: 1, "phone-message": 1, "email-in": 1 };
var USE_THINGS = {
  coworker: 1, schedule: 1, routine: 1, workflow: 1, skill: 1, "mcp-server": 1, connector: 1,
  "knowledge-file": 1, "marketplace-item": 1, "phone-link": 1, "email-channel": 1,
  "remote-access": 1,
};
var USE_THING_STATES = { added: 1, removed: 1, "switched-off": 1 };
var USE_THING_FROM = { template: 1, custom: 1, offer: 1, paste: 1, marketplace: 1 };
var USE_DECISIONS = { allow: 1, deny: 1, always: 1 };
var USE_APPROVAL_TOOLS = {
  payment: 1, message: 1, submission: 1, data: 1, command: 1, browser: 1, other: 1,
};
var USE_UPDATE_STEPS = {
  found: 1, downloaded: 1, "install-started": 1, installed: 1, "install-failed": 1, failed: 1,
  "rolled-back": 1,
};
// 0.43 and later: one reason read from the raw error, where it failed and the error's class (A15).
var USE_UPDATE_REASONS = {
  "no-internet": 1, timeout: 1, "server-busy": 1, "rate-limit": 1, "not-found": 1, checksum: 1,
  signature: 1, "file-in-use": 1, "disk-full": 1, "install-did-not-start": 1, "installer-code": 1,
  network: 1, "install-failed": 1, cancelled: 1, unsupported: 1, other: 1,
};
var USE_SPONSOR_PLACES = { home: 1, connections: 1, help: 1 };
var USE_UPDATE_WHERE = { check: 1, download: 1, install: 1 };
var USE_UPDATE_KINDS = {
  "http-400": 1, "http-401": 1, "http-403": 1, "http-404": 1, "http-407": 1, "http-408": 1,
  "http-429": 1, "http-500": 1, "http-502": 1, "http-503": 1, "http-504": 1, enotfound: 1,
  "eai-again": 1, econnreset: 1, econnrefused: 1, econnaborted: 1, etimedout: 1, eproto: 1,
  eacces: 1, eperm: 1, ebusy: 1, enoent: 1, enospc: 1, "cert-has-expired": 1,
  "depth-zero-self-signed-cert": 1, "self-signed-cert-in-chain": 1,
  "unable-to-verify-leaf-signature": 1, "unable-to-get-issuer-cert-locally": 1,
  "err-checksum-mismatch": 1, "err-updater-channel-file-not-found": 1,
  "err-updater-invalid-release-feed": 1, "err-updater-invalid-signature": 1,
  "err-updater-invalid-update-info": 1, "err-updater-latest-version-not-found": 1,
  "err-updater-no-checksum": 1, "err-updater-no-published-versions": 1, "other-code": 1,
};
var USE_UPDATE_WAYS = { "on-quit": 1, "on-start": 1, "restart-button": 1 };
var USE_INSTALL_VIA = { link: 1, store: 1, installer: 1, unknown: 1 };
var USE_SHARE_PLACES = { home: 1, settings: 1, about: 1 };
var USE_LINKS = {
  support: 1, sponsor: 1, star: 1, share: 1, help: 1, website: 1, discord: 1, telegram: 1,
  github: 1, agency: 1, privacy: 1,
};
var USE_NOTIFICATION_KINDS = { "task-done": 1, approval: 1, schedule: 1, brief: 1, stuck: 1, update: 1 };
var USE_NOTIFICATION_STATES = { shown: 1, clicked: 1 };
var USE_CAME_BACK_BY = { self: 1, notification: 1, phone: 1, schedule: 1 };
var USE_PRO_FROM = { settings: 1, limit: 1, feature: 1, note: 1 };
var USE_SCREENS = { small: 1, medium: 1, large: 1 };
// Bands, never exact counts, for anything about the person's own things.
var USE_COUNT_BANDS = { "0": 1, "1": 1, "2-3": 1, "4-10": 1, "11-30": 1, "31-100": 1, "100+": 1 };
var USE_DAY_BANDS = { "0": 1, "1": 1, "2-3": 1, "4-7": 1, "8-14": 1, "15-30": 1, "31-90": 1, "90+": 1 };
var USE_MINUTE_BANDS = { "0": 1, "1-5": 1, "6-15": 1, "16-60": 1, "61-180": 1, "180+": 1 };
// The website's questions, notes and Pro buttons are known only by their numbers.
var USE_QUESTION_IDS = {};
var USE_NOTE_IDS = {};
var USE_PRO_BUTTON_IDS = {};
for (var useN = 1; useN <= 30; useN += 1) {
  USE_QUESTION_IDS["q" + useN] = 1;
  USE_NOTE_IDS["n" + useN] = 1;
  if (useN <= 9) USE_PRO_BUTTON_IDS["b" + useN] = 1;
}
// Every app_active field that is a band or a yes/no, with the list it must come from.
var USE_ACTIVE_BANDS = {
  days_since_install: USE_DAY_BANDS, active_minutes: USE_MINUTE_BANDS, sessions: USE_COUNT_BANDS,
  coworkers: USE_COUNT_BANDS, custom_coworkers: USE_COUNT_BANDS, schedules_on: USE_COUNT_BANDS,
  routines: USE_COUNT_BANDS, workflows: USE_COUNT_BANDS, custom_skills: USE_COUNT_BANDS,
  learned_skills: USE_COUNT_BANDS, mcp_servers: USE_COUNT_BANDS, connectors: USE_COUNT_BANDS,
  knowledge_files: USE_COUNT_BANDS, ais_connected: USE_COUNT_BANDS, screen: USE_SCREENS,
  streak_days: USE_DAY_BANDS, tasks_yesterday: USE_COUNT_BANDS, auto_tasks_yesterday: USE_COUNT_BANDS,
};
var USE_ACTIVE_FLAGS = [
  "phone_linked", "email_on", "brief_on", "remote_on", "paid_ai", "own_key", "starts_with_pc",
];
// Why someone uninstalled, from the website's goodbye page.
var USE_GOODBYE_REASONS = {
  "not-needed": 1, "too-slow": 1, confusing: 1, "no-ai": 1, privacy: 1, "other-app": 1, other: 1,
};
/** A link tag the website put in a download link: lower-case letters, digits and dashes, 40 at most. */
var USE_SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** An ISO week such as "2026-W50". */
var USE_WEEK = /^20\d\d-W\d\d$/;

/** The value when it is one word of the list (its own key, not something every object has), else "". */
function useWord(list, value) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(list, value) ? value : "";
}

/** True or false only; anything else (a string, a number, nothing) gives null. */
function useBool(value) {
  return value === true || value === false ? value : null;
}

/** A short id (provider or model): lower case letters, digits, dot, dash, colon, slash only. */
function useId(value) {
  var id = clean(value, 40).toLowerCase();
  // One run of letters and digits after another, each pair joined by one . - : / or _ at most.
  if (!/^[a-z0-9]+([.\-:\/_][a-z0-9]+)*$/.test(id)) return "";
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

// ---- Copies at work right now -----------------------------------------------------------------
// Every batch of usage events marks its copy as seen in this minute. Only a short hash of the
// install ID, the minute and the country are kept, in one script property, for 15 minutes.
// A copy that is open but idle sends no batch, so it is not counted.
var LIVE_KEEP_MINUTES = 15;
var LIVE_MAX_COPIES = 180;

/** Called inside the usage lock. A fault here must never lose the batch. */
function markLive(props, install, country) {
  try {
    install = clean(install, 40).toLowerCase();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(install)) return;
    var hash = Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, install),
    ).slice(0, 10);
    var minute = Math.floor(Date.now() / 60000);
    var seen = JSON.parse(props.getProperty("liveSeen") || "{}");
    seen[hash] = [minute, country || ""];
    var keys = Object.keys(seen)
      .filter(function (key) {
        return minute - seen[key][0] < LIVE_KEEP_MINUTES;
      })
      .sort(function (a, b) {
        return seen[b][0] - seen[a][0];
      })
      .slice(0, LIVE_MAX_COPIES);
    var next = {};
    keys.forEach(function (key) {
      next[key] = seen[key];
    });
    var text = JSON.stringify(next);
    if (text.length <= 8800) props.setProperty("liveSeen", text);
  } catch (error) {
    // The live count is extra; the day's totals matter more.
  }
}

/** For the dashboard: copies that sent a batch in the last 5 and the last 15 minutes. */
function liveNow(all) {
  var out = { five: 0, fifteen: 0, countries: {}, at: new Date().toISOString() };
  var minute = Math.floor(Date.now() / 60000);
  var seen = {};
  try {
    seen = JSON.parse(all["liveSeen"] || "{}");
  } catch (error) {
    seen = {};
  }
  Object.keys(seen).forEach(function (key) {
    var age = minute - seen[key][0];
    if (age >= LIVE_KEEP_MINUTES || age < 0) return;
    out.fifteen += 1;
    if (age < 5) {
      out.five += 1;
      var land = seen[key][1] || "Not known";
      out.countries[land] = (out.countries[land] || 0) + 1;
    }
  });
  return out;
}

function recordUsageEvents(props, data, sink) {
  var events = Array.isArray(data.events) ? data.events.slice(0, 100) : [];
  if (!events.length) return { ok: true, kept: 0 };
  var version = clean(data.version, 20);
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) version = "unknown";
  var day = dayKey(new Date());
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  var kept = 0;
  // Each kept event, with only its checked values, for the analytics service (forwardUsage).
  var forward = [];
  var common = { version: version };
  try {
    var use = JSON.parse(props.getProperty("dauUse:" + day) || "{}");
    use.batches = (use.batches || 0) + 1;
    addCapped(use, "versions", version, 1);
    common.os = data.os === "win32" || data.os === "darwin" || data.os === "linux" ? data.os : "other";
    addCapped(use, "os", common.os, 1);
    if (USE_CHANNELS[data.channel]) addCapped(use, "channels", (common.channel = data.channel), 1);
    if (HEALTH_LANGUAGES[data.language]) addCapped(use, "languages", (common.language = data.language), 1);
    if (HEALTH_RAM[data.ramBand]) addCapped(use, "ram", (common.ram = data.ramBand), 1);
    var country = countryFromTimeZone(clean(data.timeZone, 60));
    if (country) addCapped(use, "countries", (common.country = country), 1);
    markLive(props, data.install, country);

    events.forEach(function (ev) {
      if (!ev || typeof ev !== "object" || !useWord(USE_EVENTS, ev.name)) return;
      kept += 1;
      addCapped(use, "events", ev.name, 1);
      // The engine is one word from the app's own list; a missing one is "none", anything else "other".
      var provider = ev.provider === undefined || ev.provider === null ? "none" : useWord(USE_PROVIDERS, ev.provider) || "other";
      var p = {};
      // set: facts about the copy itself for the analytics service (its "person" record).
      var item = { name: ev.name, at: ev.at, p: p, set: {} };
      forward.push(item);
      var word;
      switch (ev.name) {
        case "app_updated":
          var from = clean(ev.from, 20);
          if (/^[0-9]+\.[0-9]+\.[0-9]+$/.test(from)) addCapped(use, "updates", (p.from_version = from) + " to " + version, 1);
          var to = clean(ev.to, 20);
          if (/^[0-9]+\.[0-9]+\.[0-9]+$/.test(to)) p.to_version = to;
          break;
        case "setup_step":
          if (USE_STEPS[ev.step] && USE_STEP_STATES[ev.state]) {
            addCapped(use, "setup", (p.step = ev.step) + " " + (p.state = ev.state), 1);
          }
          break;
        case "provider_connected":
          addCapped(use, "connected", (p.provider = provider) + (USE_PLANS[ev.plan] ? " " + (p.plan = ev.plan) : ""), 1);
          item.set.provider = provider;
          if (p.plan) item.set.plan = p.plan;
          // 0.41+: where it happened, what changed, and which company for the person's own AI.
          if ((word = useWord(USE_CONNECT_PLACES, ev.place))) p.place = word;
          if ((word = useWord(USE_CONNECT_STATES, ev.state))) p.state = word;
          if (p.place && p.state) addCapped(use, "connectedWhere", p.place + " " + p.state, 1);
          if ((word = useWord(USE_COMPANIES, ev.company))) {
            p.company = item.set.company = word;
            addCapped(use, "connectedCompanies", word, 1);
          }
          break;
        case "message_sent":
          use.messages = (use.messages || 0) + (p.count = healthCount(ev.count, 100) || 1);
          ["image", "document", "spreadsheet", "other"].forEach(function (kind) {
            var files = healthCount(ev[kind], 100);
            addCapped(use, "attachments", kind, files);
            if (files) p["attached_" + kind] = files;
          });
          // 0.41+: how the message began (a ready job, typing, the suggestion, the mic, the phone).
          if ((word = useWord(USE_MESSAGE_STARTS, ev.start))) addCapped(use, "messageStarts", (p.start = word), 1);
          break;
        case "turn_completed":
          var good = ev.outcome === "success";
          addCapped(use, "turns", good ? "success" : "failed", 1);
          if (!good && USE_FAILS[ev.failureCode]) addCapped(use, "turnFails", ev.failureCode, 1);
          addCapped(use, "turnProviders", provider + (good ? " ok" : " failed"), 1);
          var total = healthCount(ev.totalMs, 86400000);
          if (total) addCapped(use, "turnTimes", useBand(total), 1);
          use.turnTools = (use.turnTools || 0) + healthCount(ev.tools, 1000);
          p.outcome = good ? "success" : "failed";
          if (!good && USE_FAILS[ev.failureCode]) p.failure_code = ev.failureCode;
          if (!good && USE_TURN_REASONS[ev.reason]) {
            p.reason = ev.reason;
            addCapped(use, "turnReasons", ev.reason, 1);
          }
          p.provider = provider;
          if (total) {
            p.duration_ms = total;
            p.duration_band = useBand(total);
          }
          var firstOut = healthCount(ev.firstOutputMs, 86400000);
          if (firstOut) p.first_output_ms = firstOut;
          var turnModel = useId(ev.model);
          if (turnModel) p.model = turnModel;
          p.tools = healthCount(ev.tools, 1000);
          // 0.41+: what kind of work, where the message came from, which coworker and mode.
          if ((word = useWord(USE_WORK_KINDS, ev.kind))) addCapped(use, "turnKinds", (p.kind = word), 1);
          if ((word = useWord(USE_SOURCES, ev.source))) addCapped(use, "turnSources", (p.source = word), 1);
          if ((word = useWord(USE_COWORKERS, ev.coworker))) addCapped(use, "turnCoworkers", (p.coworker = word), 1);
          if ((word = useWord(USE_MODES, ev.mode))) addCapped(use, "turnModes", (p.mode = word), 1);
          var made = healthCount(ev.files_made, 1000);
          if (made) use.filesMade = (use.filesMade || 0) + (p.files_made = made);
          var asked = healthCount(ev.approvals, 1000);
          if (asked) use.turnApprovals = (use.turnApprovals || 0) + (p.approvals = asked);
          break;
        case "token_usage":
          var model = useId(ev.model) || "none";
          addCapped(use, "tokensIn", provider, healthCount(ev.input, 2000000000));
          addCapped(use, "tokensOut", provider, healthCount(ev.output, 2000000000));
          addCapped(use, "models", model, 1);
          p.provider = provider;
          p.model = model;
          p.input_tokens = healthCount(ev.input, 2000000000);
          p.output_tokens = healthCount(ev.output, 2000000000);
          var cached = healthCount(ev.cached, 2000000000);
          if (cached) p.cached_tokens = cached;
          break;
        case "feature_used":
          if (USE_FEATURES[ev.feature]) {
            addCapped(use, "features", ev.feature + (USE_ACTIONS[ev.action] && ev.action !== "opened" ? " " + ev.action : ""), 1);
            p.feature = ev.feature;
            p.action = USE_ACTIONS[ev.action] ? ev.action : "opened";
          }
          break;
        case "tool_used":
          if (USE_TOOLS[ev.tool]) {
            addCapped(use, "tools", (p.tool = ev.tool) + (ev.ok === false ? " failed" : " ok"), 1);
            p.ok = ev.ok !== false;
          }
          break;
        case "limit_reached":
          if (USE_LIMITS[ev.limit]) {
            addCapped(use, "limits", (p.limit = ev.limit) + (USE_NEXT[ev.next] ? " " + (p.next = ev.next) : ""), 1);
          }
          break;
        case "unclean_exit":
        case "crash":
          if (USE_PROCESSES[ev.process]) {
            p.process = ev.process;
            p.reason = USE_REASONS[ev.reason] ? ev.reason : "other";
            // 0.43 and later: the exit code and a short name for it (A4).
            var crashCode = healthCount(ev.code, 4294967295);
            if (crashCode) p.code = crashCode;
            var crashSig = useWord(USE_CRASH_SIGS, ev.sig);
            if (crashSig) p.sig = crashSig;
            addCapped(use, ev.name === "crash" ? "crashes" : "uncleanExits", p.process + " " + p.reason + (crashSig ? " " + crashSig : ""), 1);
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
          p.cpu_avg = healthCount(ev.cpuAvg, 100);
          p.cpu_peak = healthCount(ev.cpuPeak, 100);
          p.ram_avg_mb = healthCount(ev.ramAvgMb, 65536);
          p.ram_peak_mb = healthCount(ev.ramPeakMb, 65536);
          p.start_ms = healthCount(ev.startMs, 600000);
          break;
        // ---- 0.41 and later. Every value below is a word from a fixed list, a band or a small number.
        case "task_rated":
          var liked = useBool(ev.good);
          if (liked === null) break;
          p.good = liked;
          addCapped(use, "ratings", liked ? "good" : "bad", 1);
          if ((word = useWord(USE_WORK_KINDS, ev.kind))) addCapped(use, "ratedKinds", (p.kind = word) + (liked ? " good" : " bad"), 1);
          break;
        case "auto_run":
          if ((word = useWord(USE_AUTO_RUNS, ev.what))) {
            p.what = word;
            p.ok = ev.ok !== false;
            addCapped(use, "autoRuns", word + (p.ok ? " ok" : " failed"), 1);
          }
          break;
        case "thing_changed":
          if (useWord(USE_THINGS, ev.thing) && useWord(USE_THING_STATES, ev.state)) {
            addCapped(use, "things", (p.thing = ev.thing) + " " + (p.state = ev.state), 1);
            if ((word = useWord(USE_THING_FROM, ev.from))) p.from = word;
          }
          break;
        case "approval_decided":
          if (useWord(USE_DECISIONS, ev.decision) && useWord(USE_APPROVAL_TOOLS, ev.tool)) {
            addCapped(use, "approvals", (p.decision = ev.decision) + " " + (p.tool = ev.tool), 1);
          }
          break;
        case "update_step":
          if ((word = useWord(USE_UPDATE_STEPS, ev.step))) {
            p.step = word;
            if ((word = useWord(USE_UPDATE_REASONS, ev.reason))) p.reason = word;
            if ((word = useWord(USE_UPDATE_WHERE, ev.where))) p.where = word;
            if ((word = useWord(USE_UPDATE_KINDS, ev.kind))) p.kind = word;
            if ((word = useWord(USE_UPDATE_WAYS, ev.way))) p.way = word;
            if (ev.code) p.code = healthCount(ev.code, 4294967295);
            if (ev.hours !== undefined) p.hours = healthCount(ev.hours, 8760);
            // The day keeps the step, and the reason only when something went wrong.
            var wentWrong = p.step === "failed" || p.step === "install-failed" || p.step === "rolled-back";
            addCapped(use, "updateSteps", p.step + (wentWrong && p.reason ? " " + p.reason : ""), 1);
          }
          break;
        case "install_source":
          // How this copy was found. The tags are the website's own link tags, never typed text.
          if ((word = useWord(USE_INSTALL_VIA, ev.via))) {
            p.via = item.set.via = word;
            addCapped(use, "installVia", word, 1);
          }
          ["src", "medium", "campaign", "ref"].forEach(function (tag) {
            if (typeof ev[tag] === "string" && USE_SLUG.test(ev[tag])) p[tag] = item.set[tag] = ev[tag];
          });
          if (p.src) addCapped(use, "installSrc", p.src + (p.medium ? " " + p.medium : ""), 1);
          break;
        case "share_clicked":
          if ((word = useWord(USE_SHARE_PLACES, ev.place))) addCapped(use, "shares", (p.place = word), 1);
          break;
        case "link_clicked":
          if ((word = useWord(USE_LINKS, ev.which))) addCapped(use, "links", (p.which = word), 1);
          break;
        case "notification":
          if (useWord(USE_NOTIFICATION_KINDS, ev.kind) && useWord(USE_NOTIFICATION_STATES, ev.state)) {
            addCapped(use, "notifications", (p.kind = ev.kind) + " " + (p.state = ev.state), 1);
          }
          break;
        case "came_back":
          if (useWord(USE_DAY_BANDS, ev.after_days) && useWord(USE_CAME_BACK_BY, ev.by)) {
            addCapped(use, "cameBack", (p.after_days = ev.after_days), 1);
            addCapped(use, "cameBackBy", (p.by = ev.by), 1);
          }
          break;
        case "app_active":
          // Once a day per copy: how deep it is in use, all in bands and yes/no. Every checked
          // value also goes on the copy's person record. The day's totals keep only a few of them.
          Object.keys(USE_ACTIVE_BANDS).forEach(function (field) {
            if ((word = useWord(USE_ACTIVE_BANDS[field], ev[field]))) p[field] = item.set[field] = word;
          });
          USE_ACTIVE_FLAGS.forEach(function (field) {
            var flag = useBool(ev[field]);
            if (flag !== null) p[field] = item.set[field] = flag;
          });
          if (typeof ev.install_week === "string" && USE_WEEK.test(ev.install_week)) {
            p.install_week = item.set.install_week = ev.install_week;
          }
          if ((word = useWord(USE_MODES, ev.default_mode))) p.default_mode = item.set.default_mode = word;
          use.activeCopies = (use.activeCopies || 0) + 1;
          if (p.coworkers) addCapped(use, "activeCoworkers", p.coworkers, 1);
          if (p.days_since_install) addCapped(use, "activeDays", p.days_since_install, 1);
          if (p.phone_linked !== undefined) addCapped(use, "activePhone", p.phone_linked ? "yes" : "no", 1);
          break;
        case "app_closed":
          if ((word = useWord(USE_MINUTE_BANDS, ev.minutes))) addCapped(use, "sessionMinutes", (p.minutes = word), 1);
          break;
        case "question_answered":
          // The website's questions: the question number and the choice number only, never text.
          if ((word = useWord(USE_QUESTION_IDS, ev.id)) && healthCount(ev.choice, 9)) {
            p.id = word;
            p.choice = healthCount(ev.choice, 9);
            addCapped(use, "answers", word + " " + p.choice, 1);
            // The first three questions are about the person; keep the answer on the person record.
            if (word === "q1" || word === "q2" || word === "q3") item.set[word] = p.choice;
          }
          break;
        case "question_skipped":
          if ((word = useWord(USE_QUESTION_IDS, ev.id))) addCapped(use, "questionsSkipped", (p.id = word), 1);
          break;
        case "pro_interest":
          if ((word = useWord(USE_PRO_FROM, ev.from))) addCapped(use, "proInterest", (p.from = word), 1);
          break;
        case "pro_vote":
        case "pro_price":
          if (healthCount(ev.choice, 9)) {
            p.choice = healthCount(ev.choice, 9);
            addCapped(use, ev.name === "pro_vote" ? "proVote" : "proPrice", String(p.choice), 1);
          }
          break;
        case "pro_button":
          if ((word = useWord(USE_PRO_BUTTON_IDS, ev.id))) addCapped(use, "proButtons", (p.id = word), 1);
          break;
        case "note_seen":
        case "note_clicked":
          if ((word = useWord(USE_NOTE_IDS, ev.id))) {
            addCapped(use, "notes", (p.id = word) + (ev.name === "note_seen" ? " seen" : " clicked"), 1);
          }
          break;
        // 0.43 and later: the sponsored line. Only the sponsor's id and the place (A14).
        case "sponsor_shown":
        case "sponsor_clicked":
        case "sponsor_closed":
          if (typeof ev.sponsor === "string" && USE_SLUG.test(ev.sponsor) && (word = useWord(USE_SPONSOR_PLACES, ev.place))) {
            p.sponsor = ev.sponsor;
            p.place = word;
            addCapped(use, "sponsors", ev.sponsor + " " + word + " " + ev.name.slice(8), 1);
          }
          break;
        case "handson_opened":
          if ((word = useWord(USE_HANDSON_VIA, ev.via))) {
            p.via = word;
            p.mode = useWord(USE_HANDSON_MODES, ev.mode) || "local";
            addCapped(use, "handson", "opened " + p.via + " " + p.mode, 1);
          }
          break;
        case "handson_first_action":
          if ((word = useWord(USE_HANDSON_FIRST, ev.kind))) {
            addCapped(use, "handson", "first " + (p.kind = word), 1);
          }
          break;
        case "first_answer":
          p.seconds = healthCount(ev.seconds, 86400);
          p.provider = provider;
          addCapped(use, "firstAnswers", provider + " " + (p.seconds <= 15 ? "0-15s" : p.seconds <= 30 ? "16-30s" : p.seconds <= 60 ? "31-60s" : "60s+"), 1);
          break;
        case "freeze":
          if ((word = useWord(USE_FREEZE_PROCESSES, ev.process))) {
            p.process = word;
            p.seconds = healthCount(ev.seconds, 3600);
            p.tasks = healthCount(ev.tasks, 1000);
            addCapped(use, "freezes", word + " " + (p.seconds >= 10 ? "10s+" : p.seconds >= 2 ? "2-9s" : "1s"), 1);
          }
          break;
        // app_opened, first_task_shown and waitlist_joined carry no fields: the "events" tally is enough.
      }
    });
    var text = JSON.stringify(use);
    // A script property holds 9 KB: drop the longest lists first if a busy day grows past that.
    [
      "models", "turnProviders", "connected", "countries", "answers", "installSrc", "notes",
      "connectedCompanies", "things", "features",
    ].forEach(function (field) {
      if (text.length > 8800 && use[field]) {
        delete use[field];
        text = JSON.stringify(use);
      }
    });
    if (text.length <= 8800) props.setProperty("dauUse:" + day, text);
  } finally {
    lock.releaseLock();
  }
  // In a bundle (recordUsageBundle) the events wait in sink and all go out in one call.
  if (sink) sink.push({ install: data.install, common: common, forward: forward });
  else forwardUsage(props, data.install, common, forward);
  return { ok: true, kept: kept };
}

/**
 * Many app batches in one call, from the Cloudflare relay (deploy/cloudflare-relay), which collects
 * the apps' batches and hands them over a few times an hour. Each batch is counted exactly as if the
 * app had sent it here itself, and the kept events of all of them go to the analytics service in ONE
 * call, so the relay's daily limit on outside calls no longer grows with the number of copies.
 */
var BUNDLE_MAX = 300;

function recordUsageBundle(props, data) {
  var batches = Array.isArray(data.batches) ? data.batches.slice(0, BUNDLE_MAX) : [];
  var sink = [];
  var done = 0;
  var kept = 0;
  batches.forEach(function (batch) {
    if (!batch || typeof batch !== "object" || batch.event !== "usage_events" || batch.v !== 1) return;
    try {
      var result = recordUsageEvents(props, batch, sink);
      done += 1;
      kept += result.kept || 0;
    } catch (error) {
      // One bad batch never stops the others.
    }
  });
  var groups = [];
  sink.forEach(function (group) {
    var hash = copyHash(group.install);
    if (hash && group.forward.length) groups.push({ id: hash, common: group.common, forward: group.forward });
  });
  var code = postHogSendMany(props, groups);
  return { ok: true, batches: done, kept: kept, sent: code };
}

/** The short hash that names a copy in the analytics service; null for anything but a real install ID. */
function copyHash(install) {
  var id = clean(install, 40).toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return null;
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, id),
  ).slice(0, 12);
}

// The analytics service (PostHog, EU). It gets every kept event one by one, so questions about
// people can be answered: who came back, who reached a first finished task. It is sent only what
// recordUsageEvents already checked against its fixed lists: no free text, no chat, no file, no key.
// The copy is named by the same short hash the daily count keeps, never by its ID. Nothing is sent
// until the script property POSTHOG_KEY holds the project's key; a failure here never fails the batch.
var POSTHOG_URL = "https://eu.i.posthog.com/batch/";

function forwardUsage(props, install, common, forward) {
  try {
    if (!forward.length) return 0;
    var hash = copyHash(install);
    if (!hash) return 0;
    return postHogSend(props, hash, common, forward);
  } catch (error) {
    return 0;
  }
}

/**
 * One batch call to the analytics service for the events of one copy (or of the website's
 * goodbye page, which has no copy). Each item is {name, at, p, set}: p becomes the event's
 * properties, set (when given) the facts kept on the person record ($set). Only values that
 * recordUsageEvents already checked ever reach this point.
 */
function postHogSend(props, distinctId, common, forward) {
  return postHogSendMany(props, [{ id: distinctId, common: common, forward: forward }]);
}

/** One call to the analytics service for the events of several copies: groups of {id, common, forward}. */
function postHogSendMany(props, groups) {
  try {
    var key = props.getProperty("POSTHOG_KEY");
    if (!key || !groups.length) return 0;
    var now = new Date().toISOString();
    var batch = [];
    groups.forEach(function (group) {
      group.forward.forEach(function (item) {
        batch.push(postHogItem(group.id, group.common, item, now));
      });
    });
    if (!batch.length) return 0;
    var response = UrlFetchApp.fetch(POSTHOG_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ api_key: key, batch: batch }),
      muteHttpExceptions: true,
    });
    return response.getResponseCode();
  } catch (error) {
    return 0;
  }
}

function postHogItem(distinctId, common, item, now) {
  var properties = { $geoip_disable: true, $lib: "sahkarmi-relay", source: "desktop" };
  Object.keys(common).forEach(function (name) {
    properties[name === "version" ? "app_version" : name] = common[name];
  });
  Object.keys(item.p).forEach(function (name) {
    properties[name] = item.p[name];
  });
  if (item.set && Object.keys(item.set).length) properties.$set = item.set;
  // The app gives the minute an event happened; anything else falls back to now.
  var at = typeof item.at === "string" && /^20[0-9]{2}-[01][0-9]-[0-3][0-9]T[0-2][0-9]:[0-5][0-9]Z$/.test(item.at)
    ? item.at.replace("Z", ":00Z")
    : now;
  return { event: item.name, distinct_id: distinctId, timestamp: at, properties: properties };
}

/** Run from the editor: sends one sample event to the analytics service and logs the answer code. */
function postHogSelfTest() {
  var code = forwardUsage(
    PropertiesService.getScriptProperties(),
    "00000000-0000-4000-8000-000000000000",
    { version: "0.0.0", os: "win32", channel: "other" },
    [{ name: "app_opened", at: "", p: { test: true } }],
  );
  Logger.log(code === 200 ? "Sent (200)." : code ? "The service answered " + code + "." : "Not sent: POSTHOG_KEY is not set, or the request failed.");
}

// ---- Waiting list (0.41 and later) ------------------------------------------------------------
// The app's Pro waiting list: {"v":1,"event":"waitlist","email","language","version"}. The address
// goes to one private Google Sheet (script property WAITLIST_SHEET_ID, first tab) and nowhere else:
// never to the analytics service, never into a day's totals, never into a log.

function recordWaitlist(props, data) {
  var sheetId = props.getProperty("WAITLIST_SHEET_ID");
  if (!sheetId) return { ok: false, error: "waitlist not set up" };
  var email = typeof data.email === "string" ? data.email.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "bad email" };
  }
  var language = useWord(HEALTH_LANGUAGES, data.language);
  var version = clean(data.version, 20);
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) version = "";
  var sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
  sheet.appendRow([new Date().toISOString(), email, language, version]);
  return { ok: true };
}

// ---- Goodbye (website uninstall page) ----------------------------------------------------------
// {"v":1,"event":"goodbye","reason":"..."}: one word for why someone uninstalled. Counted in the
// day's totals and sent once to the analytics service under a shared anonymous id, because no copy
// id exists any more at that point. Anything but a listed reason is dropped.

function recordGoodbye(props, data) {
  var reason = useWord(USE_GOODBYE_REASONS, data.reason);
  if (!reason) return { ok: false, error: "unexpected payload" };
  var day = dayKey(new Date());
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var use = JSON.parse(props.getProperty("dauUse:" + day) || "{}");
    addCapped(use, "goodbye", reason, 1);
    var text = JSON.stringify(use);
    if (text.length <= 8800) props.setProperty("dauUse:" + day, text);
  } finally {
    lock.releaseLock();
  }
  postHogSend(props, "anonymous-goodbye", { source: "website" }, [
    { name: "goodbye", at: "", p: { reason: reason } },
  ]);
  return { ok: true };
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
    liveNow: liveNow(all),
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
