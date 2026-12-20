# Sahkarmi website review · 20 December 2026

Local branch `site/studio-0.42` started at `ddaa14cb`. [Preview](http://127.0.0.1:4267/) · [Handoff](HANDOFF_2.md) · [Research](RESEARCH.md) · [Performance](SPEED.md) · [Search map](KEYWORD_MAP.md) · [Offsite options](OFFSITE_PLAN.md)

## What changed

Aira now has one navigation bar, readable text and Android actions near the top. The homepage shows five coworkers comparing two quotes including shipping. The cheaper quote saves $15. The owner can pause the example and approve a sample reply. The 1366 px capture shows the glow fading before the edge. [Desktop](pictures/home-1366.png) · [Phone](pictures/home-375.png)

Each of the 40 searches has one destination. Of 34 existing pages, 32 received new metadata and opening answers. Home and the agent definition already answered in two sentences. The six gaps cover desktop agents, computer use, MCP, Excel reports and two coding tool comparisons. I chose them by relevance and the live results in the map. Search volume and actual positions were unavailable. No listing or outreach was sent.

The sitemap, text directories and author information now include the new pages. Public downloads stay at 0.41.0. The release fixtures exercised 0.42.0, 0.42.1 and rollback. The wildcard crawler rule allows access. Reference checks included [OpenAI](https://developers.openai.com/api/docs/bots), [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler), [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers), [Google](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers), [Bing](https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0) and [Apple](https://support.apple.com/en-ie/119829). Indexing, citations and ranking remain unverified.

## Local checks and limits

- [Closing checks](checks.txt) recorded 968 passes and zero failures for local files. Savings, translations and release fixtures passed. I corrected the author line order and restored both video generator comments after two failed checks. The [search retry](search-recheck.txt) found zero problems across 110 distinct titles and descriptions, 110 headings, canonical URLs and schema blocks, 109 breadcrumb pages, 344 images with size metadata and 2,664 fragment references.
- [Pictures](pictures/) cover all 48 changed HTML pages at 375 and 1366 px. [Width checks](pictures/shots.json) found no horizontal overflow. The pictures preceded the final byline reorder, regenerated initial font styles and video marker fix. The revised scope omitted a second screenshot sweep and additional filmstrips. Earlier [scene checks](story/checks.json) cover pause, motion preferences and five widths.
- [Contrast](contrast-step1.json) covered 210 page and width combinations and 32,018 text runs after the Aira fix. It predates the later design and search changes. Final contrast on every state, device and browser remains unverified.
- [Speed](SPEED.md) covers three cold visits per URL, before search changes. Home transfer fell from 280,352 to 251,647 bytes. Its first paint rose from 1,072 to 1,112 ms. Raw home HTML remained above 90 KB. The smaller follow-up sample measured Aira at 1,336 ms and pricing at 1,220 ms. One earlier pricing visit shifted by 0.0947. There was no further speed run. Field responsiveness, real phones, Safari and production are unverified.

## Page changes from ddaa14cb

Word counts use text in the HTML body with scripts, styles and tags removed. They include navigation and hidden text. A dash marks a new page. Fields describe source differences, including formatting.

| Website file | Words before | Words after | Fields changed | Reason |
|---|---:|---:|---|---|
| ai-agent-for-mac.html | 1611 | 1630 | title, description, schema | Match the mapped question and identify the author |
| ai-agent-for-windows.html | 1455 | 1466 | title, description, schema | Match the mapped question and identify the author |
| ai-agent-with-built-in-browser.html | 1196 | 1250 | title, description, schema | Match the mapped question and identify the author |
| ai-for-small-business.html | 1408 | 1430 | title, description, schema | Match the mapped question and identify the author |
| aira.html | 1634 | 1663 | title, description, schema | Explain Android setup and attribution |
| compare/chatgpt-agent-alternative.html | 1867 | 1884 | title, description, schema | Match the mapped question and identify the author |
| compare/chatgpt-dots-alternative.html | 1560 | 1560 | None | Keep the first view consistent |
| compare/claude-cowork-alternative.html | 1788 | 1804 | title, description, schema | Match the mapped question and identify the author |
| compare/codex-vs-claude-code.html | - | 576 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| compare/cursor-vs-claude-code.html | - | 591 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| compare/devin-alternative.html | 1407 | 1422 | title, description, schema | Match the mapped question and identify the author |
| compare/grok-bot-alternative.html | 1540 | 1540 | None | Keep the first view consistent |
| compare/hermes-agent-alternative.html | 1549 | 1564 | title, description, schema | Match the mapped question and identify the author |
| compare/index.html | 1185 | 1237 | None | Link the new pages |
| compare/manus-alternative.html | 1931 | 1950 | title, description, schema | Match the mapped question and identify the author |
| compare/meta-muse-alternative.html | 1513 | 1513 | None | Keep the first view consistent |
| compare/openclaw-alternative.html | 1803 | 1817 | title, description, schema | Match the mapped question and identify the author |
| computer-use.html | 1705 | 1726 | title, description, schema | Match the mapped question and identify the author |
| coworkers/bookkeeper.html | 1254 | 1307 | title, description, schema | Match the mapped question and identify the author |
| coworkers/browser-task-agent.html | 1257 | 1270 | title, description, schema | Match the mapped question and identify the author |
| coworkers/customer-support.html | 1087 | 1139 | title, description, schema | Match the mapped question and identify the author |
| coworkers/executive-assistant.html | 1131 | 1158 | title, description, schema | Match the mapped question and identify the author |
| coworkers/hr-documentation.html | 1162 | 1215 | title, description, schema | Match the mapped question and identify the author |
| coworkers/lead-researcher.html | 1188 | 1239 | title, description, schema | Match the mapped question and identify the author |
| coworkers/marketplace-seller.html | 1070 | 1123 | title, description, schema | Match the mapped question and identify the author |
| coworkers/payment-reminders.html | 1098 | 1152 | title, description, schema | Match the mapped question and identify the author |
| coworkers/sales-invoicing.html | 1216 | 1269 | title, description, schema | Match the mapped question and identify the author |
| coworkers/web-research-assistant.html | 1078 | 1133 | title, description, schema | Match the mapped question and identify the author |
| coworkers/workflow-automation-specialist.html | 1164 | 1164 | None | Keep the first view consistent |
| download.html | 1535 | 1535 | schema | Match the installer and release details |
| guides/chatgpt-codex-ai-coworkers.html | 1084 | 1092 | title, description, schema | Match the mapped question and identify the author |
| guides/claude-plan-ai-coworkers.html | 1120 | 1165 | title, description, schema | Match the mapped question and identify the author |
| guides/desktop-ai-agent.html | - | 589 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| guides/excel-report.html | - | 552 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| guides/gemini-plan-ai-coworkers.html | 1105 | 1153 | title, description, schema | Match the mapped question and identify the author |
| guides/index.html | 920 | 1046 | None | Link the new pages |
| guides/ollama-lm-studio-ai-agent.html | 1095 | 1141 | title, description, schema | Match the mapped question and identify the author |
| guides/opencode-free-models-app.html | 1067 | 1114 | title, description, schema | Match the mapped question and identify the author |
| guides/what-is-an-ai-agent.html | 1570 | 1570 | None | Keep the first view consistent |
| guides/what-is-computer-use.html | - | 578 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| guides/what-is-mcp.html | - | 567 | title, description, canonical, robots, H1, schema | Answer a gap with a worked example |
| index.html | 6686 | 6870 | schema | Introduce the team and identify the founder |
| open-source-ai-agent.html | 1236 | 1291 | title, description, schema | Match the mapped question and identify the author |
| pricing.html | 1192 | 1247 | title, description, schema | Match the mapped question and identify the author |
| skills-mcp-apps.html | 1277 | 1303 | title, description, schema | Match the mapped question and identify the author |
| teams.html | 1387 | 1413 | title, description | Match the mapped question and identify the author |
| use-cases.html | 1861 | 1861 | None | Keep the first view consistent |
| whatsapp-ai-agent.html | 1109 | 1163 | title, description, schema | Match the mapped question and identify the author |

[Generator retry](regeneration.txt) rebuilt the coworker and video pages twice in an isolated copy. Both passes compared 267 files with zero changes or additions. The earlier logs remain for comparison. The full test suite ran once. Only the two failed checks were repeated.


## Update, 20 December 2026 (evening)

The work after this file is in `HANDOFF_3.md`: home chapters, ending, folded rows, the 37 merged openings, the Aira byline, the speed fixes and the before and after tables.
