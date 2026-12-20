import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
export function fullText(root) {
  const read = (f) => readFileSync(join(root, f), "utf8");
  const clean = (t) =>
    t
      .replace(/<[^>]*>/g, " ")
      .replaceAll("&amp;", "&")
      .replaceAll("&#39;", "'")
      .replace(/\s+/g, " ")
      .replace(/\s+([.,])/g, "$1")
      .trim();
  const rows = [];
  for (const [, url] of read("sitemap.xml").matchAll(
    /<loc>https:\/\/sahkarmi.site([^<]+)<\/loc>/g,
  )) {
    let file = url.slice(1);
    if (url.endsWith("/")) file += "index.html";
    if (!existsSync(join(root, file))) file += ".html";
    const h = read(file);
    const heading = clean(h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] || "");
    const answer = clean(
      h.match(/<p class="(?:search-answer|sub)"[^>]*>(.*?)<\/p>/)?.[1] ||
        h.match(/<meta name="description" content="([^"]+)"/)?.[1] ||
        "",
    );
    rows.push("### [" + heading + "](https://sahkarmi.site" + url + ")\n\n" + answer);
  }
  writeFileSync(
    join(root, "llms-full.txt"),
    read("llms.txt").trim() + "\n\n## Public page directory\n\n" + rows.join("\n\n") + "\n",
  );
}
