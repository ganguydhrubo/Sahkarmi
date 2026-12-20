// Gives every reading page (guides, comparisons, coworker pages, pricing, download and the like) the
// same footer as the home page: five columns, every install route by name, and the social links.
// The home page's footer is the source. Run after the home footer changes, or after coworker pages
// are generated again: node scripts/site-footer-all.mjs [--dry]   (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dry = process.argv.includes("--dry");
const home = readFileSync("website/index.html", "utf8");
const from = home.indexOf("<footer>");
const mark = home.match(/<symbol id="i-gh"[^>]*>([\s\S]*?)<\/symbol>/)[1];
const footer = home
  .slice(from, home.indexOf("</footer>", from) + 9)
  .replace(/ data-i18n="[^"]*"/g, "") // other pages translate differently; the words stay in English
  .replace(/href="#(card-mac|card-cli|other-ways)"/g, 'href="/#$1"') // these places are on the home page
  .replace('<use href="#i-gh"/>', mark) // the icon sheet lives on the home page only
  .replace("<footer>", '<footer class="site-footer">');

const css = `/* The shared footer (written by scripts/site-footer-all.mjs from the home page's footer). */
body[data-read] footer.site-footer{margin-top:64px;padding:56px 0 40px;border-top:1px solid var(--line);font:450 14px/1.5 var(--studio)}
body[data-read] footer.site-footer .wrap{width:min(1180px,max(90%,min(92%,497px)));margin-inline:auto}
.site-footer .foot-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:32px 24px;padding-bottom:32px}
body[data-read] .site-footer h3{margin:0 0 14px;font:650 13px/1.4 var(--studio);letter-spacing:0;color:var(--text)}
.site-footer ul{display:grid;gap:10px;margin:0;padding:0;list-style:none}
body[data-read] .site-footer li{margin:0;padding:0;font-size:14px}
body[data-read] footer.site-footer .wrap a:not(:hover){color:var(--text-2)}
body[data-read] footer.site-footer .wrap .foot-social a{color:var(--text)}
body[data-read] .site-footer a{margin:0;font-weight:450;text-decoration:none}
body[data-read] .site-footer a:hover{color:var(--saffron-ink)}
.site-footer .foot-icon{display:inline-flex;gap:8px;align-items:center}.site-footer .foot-icon svg{width:17px;height:17px;flex:none}
body[data-read] .site-footer .foot-follow{margin-top:24px}
.site-footer .foot-social{display:flex;flex-wrap:wrap;gap:7px;margin:0}
body[data-read] .site-footer .foot-social a{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:var(--bg-2);color:var(--text)}
.site-footer .foot-social svg{width:18px;height:18px}
.site-footer .foot-base{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 24px;padding-top:22px;border-top:1px solid var(--line);font-size:13px;color:var(--text-2)}
.site-footer .foot-base>span:last-child{display:flex;gap:20px}
body[data-read] .site-footer .foot-base>span:first-child a{text-decoration:underline;text-underline-offset:3px}
@media (max-width:980px){.site-footer .foot-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:620px){.site-footer .foot-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 16px}.site-footer ul{gap:14px}.site-footer .foot-grid>div:last-child{grid-column:1/-1}}
`;
const sheet = "website/assets/studio.css";
const old = readFileSync(sheet, "utf8");
const at = old.indexOf("/* The shared footer");
const next = (at < 0 ? old.replace(/\s*$/, "\n") : old.slice(0, at)) + css;
// A test run works on a disposable copy of the pages and must not touch the real stylesheet.
if (next !== old && !dry && !process.env.SITE_TEST_ROOT) writeFileSync(sheet, next);

let changed = 0;
const walk = (dir) => {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (["app-preview", "aira-preview", "assets"].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) {
      walk(path);
      continue;
    }
    if (!item.name.endsWith(".html")) continue;
    const html = readFileSync(path, "utf8");
    if (
      /(^|[\\/])website[\\/]index\.html$/.test(path) ||
      path === join(process.env.SITE_TEST_ROOT || "website", "index.html")
    )
      continue; // the home page is the source
    const found = html.match(
      /(?:<link rel="stylesheet" href="\/assets\/site-footer\.css" \/>\s*)?<footer\b[^>]*>[\s\S]*?<\/footer>/,
    );
    if (!found) continue;
    // Pages that load studio.css get their footer styles from it. Every other page (Aira, Desko,
    // Teams and the like) gets the same footer with its own small stylesheet, loaded just above it.
    const reading = html.includes("data-read") && html.includes("/assets/studio.css");
    const mine = reading
      ? footer
      : '<link rel="stylesheet" href="/assets/site-footer.css" />\n' +
        footer.replace('class="site-footer"', 'class="site-footer solo"');
    if (found[0] === mine) continue;
    changed++;
    if (!dry)
      writeFileSync(
        path,
        html.replace(found[0], () => mine),
      );
  }
};
walk(process.env.SITE_TEST_ROOT || "website");
console.log(`${changed} pages ${dry ? "would get" : "got"} the shared footer`);
