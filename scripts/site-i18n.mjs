// Home page languages (website/assets/i18n/<code>.json).
//   node scripts/site-i18n.mjs extract <dir>   writes the English source as part files to translate
//   node scripts/site-i18n.mjs merge <dir>     joins <dir>/<code>/part-*.json into the site files
//   node scripts/site-i18n.mjs check           checks every site file against the English source
// Each language file is { "strings": { key: text }, "extra": { key: text } }: "strings" are the
// page's own keys (STRINGS.en in index.html), "extra" are the data-t keys of the newer sections.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const CODES = [
  "hi",
  "bn",
  "es",
  "fr",
  "de",
  "pt",
  "it",
  "nl",
  "pl",
  "tr",
  "ru",
  "ar",
  "he",
  "ja",
  "ko",
  "zh",
];
const PART_SIZE = 190;
const html = readFileSync("website/index.html", "utf8");

function source() {
  const block = readFileSync("website/assets/home-runtime.js", "utf8").match(
    /const STRINGS = (\{[\s\S]*?\n {4}\});/,
  );
  if (!block) throw new Error("STRINGS not found in home-runtime.js");
  const all = vm.runInNewContext(`(${block[1]})`);
  const extra = { noLogin: "No account required" };
  for (const [, key, text] of html.matchAll(/data-t="([a-zA-Z0-9_-]+)">([^<]*)</g))
    extra[key] = text;
  return {
    strings: {
      ...all.en,
      phoneAnnounce:
        "New in 0.37, coworkers can describe what they learned and suggest a next message.",
    },
    hindi: JSON.parse(readFileSync("website/assets/i18n/hi.json")).strings,
    extra,
  };
}

// Things a translation must keep exactly: numbers, {placeholders} and product names.
const KEEP =
  /\{[a-zA-Z]+\}|\d[\d,.]*|Sahkarmi|Windows|Mac\b|GitHub|Telegram|WhatsApp|ChatGPT|Claude|Gemini|GST|MCP/g;
const kept = (text) => (text.match(KEEP) ?? []).sort().join("|");

const [mode, dir] = process.argv.slice(2);
const { strings, extra } = source();

if (mode === "extract") {
  mkdirSync(dir, { recursive: true });
  const entries = [
    ...Object.entries(strings).map(([key, text]) => [`s:${key}`, text]),
    ...Object.entries(extra).map(([key, text]) => [`x:${key}`, text]),
  ];
  let part = 0;
  for (let at = 0; at < entries.length; at += PART_SIZE) {
    part += 1;
    writeFileSync(
      join(dir, `en-part-${part}.json`),
      `${JSON.stringify(Object.fromEntries(entries.slice(at, at + PART_SIZE)), null, 1)}\n`,
    );
  }
  writeFileSync(
    join(dir, "en-extra-only.json"),
    `${JSON.stringify(Object.fromEntries(Object.entries(extra).map(([k, v]) => [`x:${k}`, v])), null, 1)}\n`,
  );
  console.log(
    `${entries.length} lines in ${part} parts (${Object.keys(extra).length} new-section lines)`,
  );
} else if (mode === "merge") {
  mkdirSync("website/assets/i18n", { recursive: true });
  for (const code of CODES) {
    const folder = join(dir, code);
    if (!existsSync(folder)) continue;
    const out = { strings: {}, extra: {} };
    for (const name of readdirSync(folder)
      .filter((file) => file.endsWith(".json"))
      .sort()) {
      const data = JSON.parse(readFileSync(join(folder, name), "utf8"));
      for (const [key, text] of Object.entries(data)) {
        if (typeof text !== "string") continue;
        // Lines the page no longer has are left out.
        if (key.startsWith("s:") && key.slice(2) in strings) out.strings[key.slice(2)] = text;
        else if (key.startsWith("x:") && key.slice(2) in extra) out.extra[key.slice(2)] = text;
      }
    }
    writeFileSync(`website/assets/i18n/${code}.json`, `${JSON.stringify(out)}\n`);
    console.log(
      code,
      Object.keys(out.strings ?? {}).length,
      "page lines,",
      Object.keys(out.extra).length,
      "new-section lines",
    );
  }
} else if (mode === "check") {
  let bad = 0;
  for (const code of CODES) {
    const path = `website/assets/i18n/${code}.json`;
    if (!existsSync(path)) {
      console.log(`${code}: no file`);
      bad += 1;
      continue;
    }
    const file = JSON.parse(readFileSync(path, "utf8"));
    const problems = [];
    const compare = (name, english, translated) => {
      for (const [key, text] of Object.entries(english)) {
        const other = translated?.[key];
        if (other === undefined) problems.push(`missing ${name} ${key}`);
        else if (!other.trim() && text.trim()) problems.push(`empty ${name} ${key}`);
        else if (
          (text.match(/\{[a-zA-Z]+\}/g) ?? []).sort().join() !==
          (other.match(/\{[a-zA-Z]+\}/g) ?? []).sort().join()
        )
          problems.push(`placeholder ${name} ${key}`);
      }
      for (const key of Object.keys(translated ?? {}))
        if (!(key in english)) problems.push(`unknown ${name} ${key}`);
    };
    compare("page", strings, file.strings);
    compare("new", extra, file.extra);
    console.log(
      `${code}: ${problems.length ? `${problems.length} problems, e.g. ${problems.slice(0, 4).join("; ")}` : "ok"}`,
    );
    bad += problems.length ? 1 : 0;
  }
  process.exitCode = bad ? 1 : 0;
} else {
  console.log("usage: node scripts/site-i18n.mjs extract|merge|check [dir]");
  void kept;
}
