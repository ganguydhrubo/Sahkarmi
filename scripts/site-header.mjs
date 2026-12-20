import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../website/assets/site-nav.css", import.meta.url), "utf8");
const header = /<header [^>]*id="site-nav"[\s\S]*?<\/header>/;
export function sharedHeader(home, html, isHome) {
  const common = home.match(header)[0];
  const markup = isHome
    ? common
    : common
        .replaceAll('href="#', 'href="/#')
        .replace(/data-download href="[^"]+"/, 'href="/download.html"')
        .replace('aria-label="Language"', 'aria-label="Navigation and home page language"');
  const styles = '<style id="nav-style">\n' + sheet.trim() + "\n</style>";
  if (header.test(html)) html = html.replace(header, markup);
  else {
    html = html.replace(/<header([^>]*)>([\s\S]*?)<\/header>/, (_, attrs, inner) => {
      if (attrs.includes('class="top"') || attrs.includes('class="bar"'))
        return "<div" + attrs + ">" + inner + "</div>";
      return "";
    });
    html = html.replace(/<body[^>]*>/, (m) => m + "\n  " + markup);
  }
  if (html.includes('id="nav-style"'))
    return html
      .replace(/^[ \t]+$/gm, "")
      .replace(/<style id="nav-style">[\s\S]*?<\/style>/, styles);
  const js =
    '<script defer src="/assets/navigation.js"></script>' +
    (isHome ? "" : '\n  <script defer src="/assets/site-lang.js"></script>');
  return html.replace(/^[ \t]+$/gm, "").replace("</head>", styles + "\n  " + js + "\n</head>");
}
