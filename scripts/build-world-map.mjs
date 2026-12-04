#!/usr/bin/env node
// Builds website/assets/world-map.json for the home page's world map (#world): a dotted land grid (Natural Earth 1:110m
// land via the world-atlas package, public domain) and the places where someone clicked Download
// before the live feed started. Only place names and coordinates are written: no counts, no times,
// no visitor details.
//
//   node scripts/build-world-map.mjs <land-110m.json> <topojson-client dir> <history.json>
//
// history.json rows: [day, "HH:mm", version, os, place] as they appear in the daily download mails.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [landPath, topoDir, historyPath] = process.argv.slice(2);
if (!landPath || !topoDir || !historyPath) {
  console.error("usage: build-world-map.mjs <land-110m.json> <topojson-client dir> <history.json>");
  process.exit(1);
}
const topojson = await import(
  pathToFileURL(join(topoDir, "dist", "topojson-client.js")).href
).catch(() => import(pathToFileURL(join(topoDir, "src", "index.js")).href));
const feature = topojson.feature || topojson.default?.feature;

// Where each place in the mails sits. A mail with only a country or a time zone gets that
// country's capital or that time zone's city.
const PLACES = {
  "Aden, Yemen": ["Aden, Yemen", 12.79, 45.03],
  "Asia/Aden": ["Aden, Yemen", 12.79, 45.03],
  "Coimbatore, Tamil Nadu, India": ["Coimbatore, India", 11.02, 76.96],
  "Istanbul, Türkiye": ["Istanbul, Türkiye", 41.01, 28.98],
  "Indianapolis, Indiana, United States": ["Indianapolis, United States", 39.77, -86.16],
  "Banská Bystrica, Banská Bystrica Region, Slovakia": ["Banská Bystrica, Slovakia", 48.74, 19.15],
  "Bengaluru, Karnataka, India": ["Bengaluru, India", 12.97, 77.59],
  "New Delhi, National Capital Territory of Delhi, India": ["New Delhi, India", 28.61, 77.21],
  India: ["New Delhi, India", 28.61, 77.21],
  "District of Columbia, United States": ["Washington, United States", 38.9, -77.04],
  "United States": ["Washington, United States", 38.9, -77.04],
  "Zagreb, City of Zagreb, Croatia": ["Zagreb, Croatia", 45.81, 15.98],
  "Alfortville, Île-de-France, France": ["Paris, France", 48.8, 2.42],
  France: ["Paris, France", 48.86, 2.35],
  "Riverside, California, United States": ["Riverside, United States", 33.95, -117.4],
  "Houston, Texas, United States": ["Houston, United States", 29.76, -95.37],
  "Las Vegas, Nevada, United States": ["Las Vegas, United States", 36.17, -115.14],
  "Catford, England, United Kingdom": ["London, United Kingdom", 51.44, -0.02],
  "United Kingdom": ["London, United Kingdom", 51.51, -0.13],
  Canada: ["Ottawa, Canada", 45.42, -75.69],
  "Guwahati, Assam, India": ["Guwahati, India", 26.14, 91.74],
  Spain: ["Madrid, Spain", 40.42, -3.7],
  "South Jakarta, Jakarta, Indonesia": ["Jakarta, Indonesia", -6.26, 106.81],
  "Ankara, Türkiye": ["Ankara, Türkiye", 39.93, 32.86],
  Turkey: ["Ankara, Türkiye", 39.93, 32.86],
  "Kolkata, West Bengal, India": ["Kolkata, India", 22.57, 88.36],
  "Cairo, Cairo Governorate, Egypt": ["Cairo, Egypt", 30.04, 31.24],
  Egypt: ["Cairo, Egypt", 30.04, 31.24],
  "Bünde, North Rhine-Westphalia, Germany": ["Bünde, Germany", 52.2, 8.58],
  Germany: ["Berlin, Germany", 52.52, 13.4],
  "Buxton, England, United Kingdom": ["Buxton, United Kingdom", 53.26, -1.91],
  Kenya: ["Nairobi, Kenya", -1.29, 36.82],
  Brazil: ["Brasília, Brazil", -15.79, -47.88],
  Bangladesh: ["Dhaka, Bangladesh", 23.81, 90.41],
  "New Zealand": ["Wellington, New Zealand", -41.29, 174.78],
  China: ["Beijing, China", 39.9, 116.4],
  Japan: ["Tokyo, Japan", 35.68, 139.69],
  "Asia/Yekaterinburg": ["Yekaterinburg, Russia", 56.84, 60.61],
  "Haarlem, North Holland, The Netherlands": ["Haarlem, Netherlands", 52.39, 4.64],
  "Warsaw, Mazovia, Poland": ["Warsaw, Poland", 52.23, 21.01],
  "Nagpur, Maharashtra, India": ["Nagpur, India", 21.15, 79.09],
  Iran: ["Tehran, Iran", 35.69, 51.39],
  Russia: ["Moscow, Russia", 55.76, 37.62],
  Colombia: ["Bogotá, Colombia", 4.71, -74.07],
  "Asia/Krasnoyarsk": ["Krasnoyarsk, Russia", 56.01, 92.89],
  Pakistan: ["Islamabad, Pakistan", 33.68, 73.05],
  Ireland: ["Dublin, Ireland", 53.35, -6.26],
  "Sri Lanka": ["Colombo, Sri Lanka", 6.93, 79.86],
  "Asia/Tashkent": ["Tashkent, Uzbekistan", 41.3, 69.24],
  "America/Buenos_Aires": ["Buenos Aires, Argentina", -34.6, -58.38],
  Iraq: ["Baghdad, Iraq", 33.31, 44.36],
  Ukraine: ["Kyiv, Ukraine", 50.45, 30.52],
  "Saudi Arabia": ["Riyadh, Saudi Arabia", 24.71, 46.68],
  Thailand: ["Bangkok, Thailand", 13.76, 100.5],
  "Asia/Tbilisi": ["Tbilisi, Georgia", 41.72, 44.79],
  Morocco: ["Rabat, Morocco", 34.02, -6.84],
  Kuwait: ["Kuwait City, Kuwait", 29.38, 47.99],
  Mexico: ["Mexico City, Mexico", 19.43, -99.13],
  "Europe/Sofia": ["Sofia, Bulgaria", 42.7, 23.32],
  "Africa/Kampala": ["Kampala, Uganda", 0.35, 32.58],
  Israel: ["Tel Aviv, Israel", 32.08, 34.78],
  Australia: ["Sydney, Australia", -33.87, 151.21],
  Nigeria: ["Lagos, Nigeria", 6.52, 3.38],
  "United Arab Emirates": ["Dubai, United Arab Emirates", 25.2, 55.27],
  "Asia/Novosibirsk": ["Novosibirsk, Russia", 55.01, 82.93],
  Qatar: ["Doha, Qatar", 25.29, 51.53],
  Switzerland: ["Bern, Switzerland", 46.95, 7.45],
  "Asia/Vladivostok": ["Vladivostok, Russia", 43.12, 131.89],
  "South Africa": ["Johannesburg, South Africa", -26.2, 28.05],
};
const UNKNOWN = new Set(["Etc/Unknown", "Etc/GMT-9", ""]);

const history = JSON.parse(readFileSync(historyPath, "utf8"));
const places = new Map();
const missing = new Set();
for (const [, , version, , place] of history) {
  // Aira (the phone app) has its own downloads; this map is for Sahkarmi.
  if (/^(A:|Aira)/.test(String(version))) continue;
  const key = String(place || "")
    .replace(/\s+/g, " ")
    .trim();
  if (UNKNOWN.has(key)) continue;
  const hit = PLACES[key];
  if (!hit) {
    missing.add(key);
    continue;
  }
  places.set(hit[0], [hit[0], hit[1], hit[2]]);
}
if (missing.size) {
  console.error(`No coordinates for: ${[...missing].join(" | ")}`);
  process.exit(1);
}

// Dotted land: one dot every STEP degrees where the 1:110m land polygons cover the point.
const STEP = 2;
const LAT_TOP = 82;
const LAT_BOTTOM = -56;
const land = feature(JSON.parse(readFileSync(landPath, "utf8")), "land");
const rings = [];
for (const geom of land.features ? land.features.map((f) => f.geometry) : [land.geometry]) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys)
    for (const ring of poly) {
      let minX = 180,
        maxX = -180,
        minY = 90,
        maxY = -90;
      for (const [x, y] of ring) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      rings.push({ ring, minX, maxX, minY, maxY });
    }
}
const inside = (x, y) => {
  let hits = 0;
  for (const r of rings) {
    if (x < r.minX || x > r.maxX || y < r.minY || y > r.maxY) continue;
    const p = r.ring;
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i];
      const [xj, yj] = p[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    if (c) hits++;
  }
  return hits % 2 === 1;
};
const rows = [];
for (let lat = LAT_TOP; lat >= LAT_BOTTOM; lat -= STEP) {
  const runs = [];
  let start = -1;
  const cols = 360 / STEP;
  for (let c = 0; c <= cols; c++) {
    const on = c < cols && inside(-180 + STEP / 2 + c * STEP, lat);
    if (on && start < 0) start = c;
    if (!on && start >= 0) {
      runs.push(start, c - start);
      start = -1;
    }
  }
  rows.push(runs);
}

const out = {
  note: "Land: Natural Earth 1:110m (public domain) via world-atlas. Places: where someone clicked Download on sahkarmi.site, as estimated from the network; no counts or visitor details.",
  step: STEP,
  latTop: LAT_TOP,
  lonLeft: -180 + STEP / 2,
  rows,
  places: [...places.values()].sort((a, b) => a[0].localeCompare(b[0])),
};
const target = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "website",
  "assets",
  "world-map.json",
);
writeFileSync(target, `${JSON.stringify(out)}\n`);
console.log(`world-map.json: ${rows.length} rows, ${out.places.length} places`);
