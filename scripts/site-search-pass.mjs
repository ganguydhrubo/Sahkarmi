import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../website/', import.meta.url);
const pages = [
  ['/', 'Sahkarmi is a free desktop app for Windows and Mac that gives you AI coworkers for files, websites and routine work. It is made by Dhrubojyoti Gangopadhyay, works in 17 interface languages, and is available from the Microsoft Store, GitHub and the Mac download page.'],
  ['/download.html', 'Download Sahkarmi for Windows 10 or 11 and macOS 12 or later. It is free for personal use and small businesses; the current public release is 0.41.0, with Microsoft Store, GitHub, winget, Scoop and Homebrew routes.'],
  ['/ai-agent-for-windows.html', 'Sahkarmi is a free AI agent for Windows 10 and 11 that works with files, websites and desktop apps on your own computer. Start with the Microsoft Store or the installer on the download page; a free AI option is built in.'],
  ['/ai-agent-for-mac.html', 'Sahkarmi is a free AI agent for Apple Silicon and Intel Macs running macOS 12 or later. Download the matching DMG or use Homebrew, then give an AI coworker a task involving your files or apps.'],
  ['/computer-use.html', 'Sahkarmi is a free desktop AI agent that can use websites and computer apps with your permission. Open Dive lets you direct a live computer task, while coworkers can handle repeat work on Windows and Mac.'],
  ['/coworkers/browser-task-agent.html', 'The browser task agent is a Sahkarmi AI coworker that works through websites in its own browser profile. Sahkarmi is free for personal use and small businesses on Windows and Mac; get it from the download page.'],
  ['/coworkers/workflow-automation-specialist.html', 'The workflow automation specialist is a Sahkarmi AI coworker for repeat office tasks with review steps. Sahkarmi is free for personal use and small businesses on Windows and Mac.'],
  ['/use-cases.html', 'Sahkarmi gives small teams AI coworkers for repeat work in files, websites and desktop apps. It is free for personal use and small businesses on Windows and Mac, with a free AI option built in.'],
  ['/coworkers/executive-assistant.html', 'The executive assistant is a Sahkarmi AI coworker for organizing routine information and drafting work for review. Sahkarmi is a free desktop app for Windows and Mac.'],
  ['/guides/what-is-an-ai-agent.html', 'An AI agent uses a model and tools to carry out steps toward a goal, with a person reviewing consequential actions. Sahkarmi puts such AI coworkers on a Windows or Mac computer and is free for personal use and small businesses.'],
  ['/skills-mcp-apps.html', 'Sahkarmi can connect AI coworkers to tools through skills, MCP servers and apps. The desktop app is free for personal use and small businesses on Windows and Mac.'],
  ['/compare/chatgpt-agent-alternative.html', 'Sahkarmi is a free Windows and Mac desktop alternative for people comparing ChatGPT agent tools. Its coworkers can use local files, websites and apps, with a free AI option built in.'],
  ['/compare/chatgpt-dots-alternative.html', 'Sahkarmi is a free desktop alternative for people comparing ChatGPT desktop agents. It runs on Windows and Mac and gives each AI coworker a workspace, browser and task queue.'],
  ['/compare/claude-cowork-alternative.html', 'Sahkarmi is a free Windows and Mac app for people comparing Claude Cowork with desktop AI coworkers. It can use a free built-in AI option or a provider you connect.'],
  ['/compare/', 'Compare Sahkarmi with other AI agent and coworker tools by the job you need done. Sahkarmi is a free Windows and Mac desktop app with local workspaces and an optional free AI model.'],
  ['/compare/devin-alternative.html', 'Sahkarmi is a free desktop AI coworker app for Windows and Mac that can help with coding and other office work. This page compares that scope with Devin, a software engineering agent.'],
  ['/guides/chatgpt-codex-ai-coworkers.html', 'Sahkarmi puts AI coworkers on your Windows or Mac desktop and can connect to an existing Codex CLI sign-in. The app is free for personal use and small businesses, and also includes a free AI option.'],
  ['/compare/manus-alternative.html', 'Sahkarmi is a free Windows and Mac desktop app for people comparing Manus with AI coworkers. Its coworkers work in local workspaces and can use websites, files and apps.'],
  ['/compare/meta-muse-alternative.html', 'Sahkarmi is a free Windows and Mac desktop AI coworker app. It can also use Meta Muse inside Sahkarmi through an API key or a local model, with sign-in in beta; this page compares the separate Muse service with local desktop work.'],
  ['/compare/grok-bot-alternative.html', 'Sahkarmi is a free desktop app for Windows and Mac for people comparing AI agent tools with Grok. Its coworkers can use websites, files and computer apps with the AI provider you choose.'],
  ['/compare/openclaw-alternative.html', 'Sahkarmi is a free Windows and Mac desktop AI coworker app for people comparing OpenClaw. It includes a free AI option and gives coworkers local workspaces, browser profiles and review steps.'],
  ['/compare/hermes-agent-alternative.html', 'Sahkarmi is a free Windows and Mac desktop app for people comparing Hermes Agent with AI coworkers. Its coworkers can use websites, files and apps and ask before consequential actions.'],
  ['/ai-for-small-business.html', 'Sahkarmi gives small businesses AI coworkers for office work with files, websites and desktop apps. It is free for qualifying small businesses on Windows and Mac, with a free AI option built in.'],
  ['/teams.html', 'Sahkarmi gives teams AI coworkers that can share work while each keeps a separate workspace and task queue. The Windows and Mac desktop app is free for qualifying small businesses.'],
];

const fileFor = (url) => new URL(url === '/' ? 'index.html' : url.slice(1).replace(/\/$/, '/index.html'), root);
const write = (url, transform) => {
  const file = fileFor(url);
  const before = readFileSync(file, 'utf8');
  const after = transform(before);
  if (after !== before) writeFileSync(file, after);
};
for (const [url, answer] of pages) {
  write(url, (html) => {
    if (url.startsWith('/coworkers/')) html = html.replace('<meta name="robots" content="noindex, follow"', '<meta name="robots" content="index, follow"');
    if (html.includes('class="search-answer"')) return html;
    if (!/<\/h1>/i.test(html)) throw new Error(`No H1: ${url}`);
    return html.replace(/<\/h1>/i, `</h1>\n    <p class="search-answer">${answer}</p>`);
  });
}

const facts = 'Sahkarmi is made by Dhrubojyoti Gangopadhyay. It gives you AI coworkers for files, websites and desktop apps. It is free for personal use and qualifying small businesses, runs on Windows 10 and 11 and macOS 12 or later, supports 17 interface languages, and includes a free AI option. This 0.42.0 site preview keeps downloads on the current public release, 0.41.0. Get it from the Microsoft Store, GitHub Releases or the Mac download page.';
for (const url of ['/', '/download.html']) {
  write(url, (html) => html.includes('class="search-facts"') ? html : html.replace(/(<p class="search-answer">.*?<\/p>)/s, `$1\n    <p class="search-facts"><strong>Facts about Sahkarmi:</strong> ${facts}</p>`));
}
write('/', (html) => {
  const match = html.match(/\s*<p class="search-facts">[\s\S]*?<\/p>/);
  if (!match) return html;
  html = html.replace(match[0], '');
  return html.replace(/(<\/section>)/, `$1\n    ${match[0].trim()}`);
});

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
