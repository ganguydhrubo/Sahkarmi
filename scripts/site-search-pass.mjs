import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { pathToFileURL } from 'node:url';
const root = process.env.SITE_TEST_ROOT ? pathToFileURL(join(process.env.SITE_TEST_ROOT,'/')) : new URL('../website/', import.meta.url);
import { releaseCopy } from "./site-release.mjs";
import { firstView } from './site-first-view.mjs';
import { pages } from './site-answers.mjs';

const fileFor = (url) => new URL(url === '/' ? 'index.html' : url.slice(1).replace(/\/$/, '/index.html'), root);
const write = (url, transform) => {
  const file = fileFor(url);
  const before = readFileSync(file, 'utf8');
  const after = transform(before);
  if (after !== before) writeFileSync(file, after);
};
import { examples, search } from './site-examples.mjs';
import { sharedHeader } from './site-header.mjs';
const home = readFileSync(fileFor("/"),"utf8");
const installer = home.match(/id="hero-download" data-download href="([^"]+)"/)?.[1];
if (!installer) throw Error("Missing Windows download");
for (const dir of ["coworkers","videos"]) {
  for (const name of readdirSync(new URL(dir+"/",root))) {
    if(!name.endsWith(".html")) continue;
    write("/"+dir+"/"+name,html=>{
      html=html.replace(/(<a [^>]*?data-download href=")[^"]+/g, "$1"+installer)
        .replace(/(<img [^>]*?src="\/assets\/videos\/[^"]+)\.jpg/g,"$1.webp")
        .replace(/<img (?![^>]*loading=)/g,'<img loading="lazy" ')
        .replaceAll('fetchpriority="high" ','');
      if (dir==="videos") return html;
      if (name==="index.html" && !html.includes('class="find-role"')) html=html.replace('<ul class="toc">',search+'\n    <ul class="toc">');
      const sample=examples[name.slice(0,-5)];
      if(sample && !html.includes('id="worked-example"')) html=html.replace('<h2 id="example">',sample+'\n    <h2 id="example">');
      const jump=html.includes('id="example"')?'example':html.includes('id="start-here"')?'start-here':null;
      if(jump && !html.includes('class="go-section"')) {
        const link='<a class="go-section" href="#'+jump+'">'+(jump==="example"?"See a sample task":"Where to start")+' <span aria-hidden="true">↓</span></a>';
        html=html.replace(/(<p class="lead">.*?<\/p>)/,'$1\n    '+link);
      }
      return html;
    });
  }
}
write("/",html=>html.replace(/(<img [^>]*?src="\/assets\/videos\/[^"]+)\.jpg/g,"$1.webp"));
const latest = readFileSync(fileFor("/"), "utf8").match(/data-release-version>([^<]+)/)?.[1];
if (!latest) throw Error("Missing download version");
for (const [url, source] of pages) {
  const answer = source.replace("{{version}}", latest);
  write(url, (html) => {
    if (url !== '/') html = firstView(html);
    if (url.startsWith('/coworkers/')) html = html.replace('<meta name="robots" content="noindex, follow"', '<meta name="robots" content="index, follow"');
    if (html.includes('class="search-answer"')) return html;
    if (!/<\/h1>/i.test(html)) throw new Error(`No H1: ${url}`);
    return html.replace(/<\/h1>/i, `</h1>\n    <p class="search-answer">${answer}</p>`);
  });
}

const {render} = releaseCopy(latest);
for(const name of ["index.html","download.html","llms.txt","computer-use.html","compare/meta-muse-alternative.html"]) {
  write("/"+name,html=>render(name,html));
}

const founder = 'https://www.linkedin.com/in/dhrubojyoti-gangopadhyay/';
for (const dir of ['guides', 'compare']) {
  for (const name of readdirSync(new URL(`${dir}/`, root))) {
    if (!name.endsWith('.html')) continue;
    const url = `/${dir}/${name === 'index.html' ? '' : name}`;
    write(url, (html) => {
      if (html.includes('class="search-author"')) return html;
      if (!/<\/h1>/i.test(html)) throw new Error(`No H1: ${url}`);
      html = html.replace(/<\/h1>/i, `</h1>\n    <p class="search-author">By <a href="${founder}">Dhrubojyoti Gangopadhyay</a>, founder of Sahkarmi.</p>`);
      return html.replace(/(<script type="application\/ld\+json">\s*\{\s*"@context": "https:\/\/schema.org",\s*"@graph": \[\s*\{)/, `$1\n      "author": {"@type":"Person","name":"Dhrubojyoti Gangopadhyay","url":"${founder}"},`);
    });
  }
}

const links = pages.map(([url]) => url);
const groups = [
  ['Start', links.slice(0, 5)],
  ['Jobs', links.slice(5, 11)],
  ['Compare', links.slice(11, 22)],
  ['Business', links.slice(22)],
];
const labels = new Map(links.map((url) => [url, url === '/' ? 'Sahkarmi home' : url === '/compare/' ? 'compare AI agents' : url.replace(/^\/(coworkers|compare|guides)\//, '').replace(/^\//, '').replace(/\.html$/, '').replace(/\/$/, '').replaceAll('-', ' ')]));
for (const hub of ['/', '/download.html', '/compare/', '/guides/']) {
  write(hub, (html) => {
    if (html.includes('id="search-paths"')) return html;
    const paragraphs = groups.map(([label, urls]) => `<p><strong>${label}:</strong> ${urls.filter((url) => url !== hub).map((url) => `<a href="${url}">${labels.get(url)}</a>`).join(', ')}.</p>`).join('\n');
    const block = `<section id="search-paths" class="search-paths" aria-label="Explore Sahkarmi"><h2>Explore Sahkarmi by task</h2>${paragraphs}</section>`;
    return html.replace(/<\/main>/i, `${block}\n</main>`);
  });
}
const xml = readFileSync(new URL("sitemap.xml",root),"utf8");
for (const [,url] of xml.matchAll(/<loc>https:\/\/sahkarmi\.site([^<]*)<\/loc>/g)) {
  write(url==="/aira"?"/aira.html":url, html => sharedHeader(home,html,url==="/"));
}
console.log(`Updated ${pages.length} search landing pages and guide/compare attribution.`);

if (process.argv.includes('--audit')) {
  const base = process.env.SITE_BASE;
  const visibleWords = (html) => {
    const body = html.split(/<body[^>]*>/i)[1] ?? html;
    return (body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ').replace(/&[a-z0-9#]+;/gi, ' ')
      .match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? []).length;
  };
  const allHtml = [];
  const collect = (dir, prefix = '') => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.name === 'app-preview' || item.name === 'aira-preview') continue;
      const rel = `${prefix}${item.name}`;
      if (item.isDirectory()) collect(new URL(`${rel}/`, root), `${rel}/`);
      else if (item.name.endsWith('.html')) allHtml.push([`/${rel.replace(/index\.html$/, '')}`, readFileSync(new URL(rel, root), 'utf8')]);
    }
  };
  collect(root);
  const sitemap = readFileSync(new URL('sitemap.xml', root), 'utf8');
  console.log('URL | before | after | HTML answer | inbound pages | sitemap');
  for (const [url] of pages) {
    const html = readFileSync(fileFor(url), 'utf8');
    const rel = url === '/' ? 'index.html' : url.slice(1).replace(/\/$/, '/index.html');
    const old = base ? readFileSync(join(base, rel), 'utf8') : null;
    const before = old ? visibleWords(old) : 'n/a';
    const after = visibleWords(html);
    const inbound = allHtml.filter(([source, text]) => source !== url && text.includes(`href="${url}"`)).length;
    const inSitemap = sitemap.includes(`<loc>https://sahkarmi.site${url}</loc>`);
    console.log(`${url} | ${before} | ${after} | ${html.includes('class="search-answer"')} | ${inbound} | ${inSitemap}`);
  }
}
