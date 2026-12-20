import { readFileSync } from "node:fs";

const css = (name) =>
  readFileSync(new URL("../website/assets/" + name + ".css", import.meta.url), "utf8");
const select = (name, pattern) =>
  css(name)
    .split("\n")
    .filter((line) => pattern.test(line))
    .join("\n");

// Use the same type and dimensions before and after the rest of the page is styled.
const initial = [
  select(
    "studio",
    /^@font-face|^\[data-edition\]|^body\[data-read\](?:\{| main (?:h1|\.eyebrow|:is\(\.crumbs|p\.lead)| main\.wrap|:not\(\.launch\)>header)/,
  ),
  select("studio", /^body\[data-read\] main \.go-section\{/),
  "body[data-read]:is([data-edition=guide],[data-edition=role],[data-edition=compare]){--text:#f7f9ff;--text-2:#c5d0e2;--muted:#b1bed3;--saffron-ink:#ffa463;--bg:#0b0f18;--bg-2:#131b2a;--line:#303b50;color-scheme:dark}",
  "*{box-sizing:border-box}body{margin:0}a{color:var(--saffron-ink)}p,li{color:var(--text-2)}.wrap{margin-inline:auto}img{max-width:100%}",
  "header .wrap,.brand,header nav{display:flex;align-items:center;gap:14px}.brand{color:inherit;text-decoration:none}.brand svg{width:38px;height:38px}header nav{margin-inline-start:auto}",
  "@media(max-width:600px){header nav .nav-wide{display:none}}",
  select(
    "workbench",
    /^body:not\(\.launch\) main\.wrap|^main\.wrap (?:h1\{|\.lead\{|\.eyebrow\{)|^main\.wrap>\.crumbs/,
  ),
  "@media(max-width:690px){" + select("studio", /^ body\[data-read\] main h1/) + "}",
].join("\n");

export function firstView(html) {
  if (!html.includes("data-read") || !html.includes("/assets/workbench.js")) return html;
  const style = '<style id="reader-view">\n' + initial + "\n</style>";
  if (html.includes('id="reader-view"'))
    return html.replace(/<style id="reader-view">[\s\S]*?<\/style>/, style);
  return html
    .replace(
      /<link rel="stylesheet" href="\/assets\/(?:guide|calm|studio|workbench)\.css" \/>/g,
      (link) =>
        link.replace(" />", ' media="print" class="reader-styles" />') +
        "<noscript>" +
        link +
        "</noscript>",
    )
    .replace('<link rel="stylesheet"', style + '\n  <link rel="stylesheet"');
}
