// One opening paragraph and one date line on the pages that got a direct answer in front of their
// old first paragraph. The answer stays first, word for word; the old paragraph's sentences follow
// it, except a sentence whose facts the answer already states. Where a page shows both "Updated"
// and "Last checked", the two dates share one line.
// Run from the project folder: node scripts/site-one-opening.mjs [--dry]   (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dry = process.argv.includes("--dry");
const files = [];
const walk = (dir) => {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (["app-preview", "aira-preview", "assets"].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) walk(path);
    else if (item.name.endsWith(".html")) files.push(path);
  }
};
walk("website");

const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
const words = (text) =>
  new Set(
    plain(text)
      .toLowerCase()
      .match(/[a-z0-9][a-z0-9.-]{3,}/g) ?? [],
  );
let pages = 0;
for (const file of files) {
  let html = readFileSync(file, "utf8");
  const found = html.match(
    /(<p class="search-answer">)([\s\S]*?)(<\/p>)(\s*<p class="search-author">[\s\S]*?<\/p>)?\s*<p class="lead">([\s\S]*?)<\/p>/,
  );
  if (!found) continue;
  const [whole, open, answer, close, author = "", lead] = found;
  const said = words(answer);
  const kept = [];
  for (const sentence of lead.split(/(?<=[.?!])\s+(?=[A-Z"“])/)) {
    const mine = [...words(sentence)];
    const share = mine.length ? mine.filter((w) => said.has(w)).length / mine.length : 1;
    if (share >= 0.85)
      console.log(`  dropped (${file.replace(/\\/g, "/")}): ${plain(sentence).trim()}`);
    else kept.push(sentence.trim());
  }
  html = html.replace(
    whole,
    `${open}${answer.trim()}${kept.length ? " " + kept.join(" ") : ""}${close}${author}`,
  );
  const updated = html.match(
    /(<p class="search-author">[\s\S]*?founder of Sahkarmi\.) (Updated [^<]*?\.)<\/p>/,
  );
  if (updated && html.includes('<p class="box">Last checked: ')) {
    html = html
      .replace(updated[0], updated[1] + "</p>")
      .replace('<p class="box">Last checked: ', `<p class="box">${updated[2]} Last checked: `);
  }
  pages++;
  if (!dry) writeFileSync(file, html);
}
console.log(`${pages} pages ${dry ? "would be" : ""} merged`);
