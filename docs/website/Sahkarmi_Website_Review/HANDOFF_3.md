# Sahkarmi website: handoff 3 (20 December 2026, evening)

Branch `site/studio-0.42`, on top of `afa932c1` (C1). Local only: nothing pushed, nothing deployed.
Preview: `node scripts/serve-website.mjs 4267`, then http://127.0.0.1:4267/

## What changed, one commit per item

| Commit | What |
|---|---|
| `45c0f6c9` | First screen: Download for Windows (Windows mark), Download for Mac (Apple mark) and GitHub (GitHub mark) as three real buttons. On a Mac the first two swap before the first paint (class set in `<head>`, labels and links swapped by an inline script right after the buttons). "Try the demo" and "GitHub Releases" are the small links under them. Downloads stay on 0.41.0. |
| `fb2e3309` | Live preview on home refreshed from the new app build (the menu row now shows every icon), with a new cover picture. |
| `38b0f499` | Permissions chapter: a switch unlocks the Quotes folder, Maya answers, Personal stays locked. |
| `bbd0118e` | Phone chapter: tap Approve on the phone, it turns to "Sent ✓" and the PC side shows the reply sent. "Also on Android: Aira →" sits under the text and in the Product menu, never in the first screen's buttons. |
| `d4d13ae4` | Ready-made team is now a chapter of its own (`#team`): nine coworkers you can tap, each shows what it does. The old folded copy of the same nine was removed (same names and words). |
| `dea3c812` | Ending: one big download button for the visitor's system with its mark, GitHub beside it, "Free. No account." under it; every other route is inside "Other ways to install". Copy buttons stay on one line at 1366 and 375. |
| `bdd74fbe` | W2: folded rows have no numbers and one line each that says what is inside. |
| `3c66a289` | W6: home HTML slimmed (indentation, 352 class names nothing refers to). `scripts/site-slim-home.mjs`. |
| `17f88dc9` | W6: pricing's layout shift fixed at the cause (see Speed). `scripts/site-font-fallback.mjs`. |
| `7e958157` | W4: Aira byline is 13 px, quiet, 16 px under the buttons. |
| `c2ebbd8d` | W5: one opening paragraph and one date line on 37 pages; pricing H1 is "Sahkarmi pricing". `scripts/site-one-opening.mjs`. |
| `b34911c5` | W6: 198 guide and coworker pages no longer wait for four stylesheets before the first paint. `scripts/site-first-view-apply.mjs`. |
| `35ed752f` | Found on the way: 188 coworker pages and 10 older guides had a white header with pale, unreadable text on a dark page. Now readable. |

Every chapter moment is HTML and CSS; its state lives in a checkbox or radio, so it works with scripts
off and every word is in the HTML. `start-home.js` plays each card once when it comes into view
(`data-play`) and stops at the first tap; nothing plays under reduced motion. Only opacity and
transform are animated (selected-state colours change at once, without animation).

Real app pictures (WebP, fixed size, lazy, true alt text) in `website/assets/app-042/`:
`ask-each-step.webp`, `needs-you.webp`, `coworker-cards.webp`, and the preview cover.

## Speed (slow-phone profile of SPEED.md, three cold visits, middle value)

Measured with `scripts/site-speed-quick.mjs` (375 x 667, CPU 4x slower, 150 ms latency, 200,000 bytes/s
down, cache off), one Chrome window. Before = `afa932c1`, after = this head. Numbers move by about
15% from run to run on this shared laptop. Raw files: `speed-4-before.json`, `speed-4-after.json`.

| Page | First content ms | Largest paint ms | Layout shift | Bytes | Script bytes |
|---|---|---|---|---|---|
| / | 824 → 628 | 824 → 628 | 0.0025 → 0.0019 | 235,833 → 218,305 | 33,553 → 33,748 |
| /aira | 884 → 756 | 884 → 756 | 0.0001 → 0.0000 | 190,551 → 190,807 | 10,726 → 10,726 |
| /pricing.html | 708 → 672 | 708 → 672 | 0.0000 → 0.0000 | 89,591 → 89,881 | 9,382 → 9,382 |
| /download.html | 1108 → 864 | 1108 → 864 | 0.0000 → 0.0000 | 153,755 → 154,061 | 9,382 → 9,382 |
| /ai-agent-for-windows.html | 872 → 740 | 872 → 740 | 0 → 0 | 138,694 → 90,519 | 9,382 → 9,382 |
| /guides/what-is-an-ai-agent.html | 724 → 660 | 724 → 660 | 0 → 0 | 90,547 → 90,844 | 9,382 → 9,382 |
| /guides/claude-plan-ai-coworkers.html | 1148 → 652 | 1148 → 652 | 0 → 0 | 87,741 → 89,535 | 9,382 → 9,382 |
| /compare/manus-alternative.html | 776 → 648 | 776 → 648 | 0 → 0 | 139,694 → 91,524 | 9,382 → 9,382 |
| /coworkers/account-manager.html | 1052 → 612 | 1052 → 612 | 0 → 0 | 80,487 → 82,533 | 6,345 → 6,345 |
| /alternatives.html | 1196 → 672 | 1196 → 672 | 0 → 0 | 90,090 → 92,011 | 9,382 → 9,382 |

Targets: first content under 1,200 ms: met on every page measured. Largest paint under 1,800 ms: met.
Layout shift under 0.02: met. First-view script under 100 KB: met (home 34 KB).

**Missed: home HTML of 90 KB or less.** It is 170,059 bytes before compression (174,056 at the
start; 42 KB as sent, compressed). About 42 KB of it is the words people and search engines read,
12 KB is structured data for search, 10 KB is the translation keys for 17 languages, and the rest is
markup around those words. Getting to 90 KB means moving words out of the first response, which the
search rule forbids. This target cannot be met without breaking that rule.

- **Aira's first paint:** 756 ms here. The earlier 1,360 ms was measured with two Chrome windows
  running at once; with one window the starting version already measured 884 ms. No Aira speed
  change was needed or made beyond the font fallback.
- **Pricing's 0.0947 shift:** it did not happen in 15 visits, so it was found another way. With the
  web font blocked, everything below the first screen sat up to 135 px higher than with the font:
  when the font arrived after the first paint, the page moved. A fallback face with the web font's
  measurements now stands in (Arial, resized). With and without the font the layout is now the same
  to the pixel on pricing and on home. 31 pages and `studio.css` carry it.
- **"Twenty ordinary pages 40 to 110 ms slower and 1.7 KB heavier":** the 1.7 KB is the search
  work's direct answer, byline and extra structured data in each page. The time is within run-to-run
  noise on this laptop; those pages now measure 650 to 740 ms.
- **198 pages** (188 coworker pages, 10 guides) had four stylesheets blocking the first paint; they
  now paint at about 650 ms, down from about 1,100 to 1,200 ms.

## Search: before and after

`node scripts/site-search-counts.mjs` at the start and the end: identical
(`search-counts-start-4.txt`, `search-counts-end-4.txt`). Sitemap 110 addresses; indexable pages 111;
with structured data 110 (the one without is Yandex's ownership file, which must stay as it is);
FAQ data 76; author link 47; llms.txt and llms-full.txt present; robots.txt names Googlebot, bingbot,
GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot; KEYWORD_MAP rows 40.
`node scripts/site-seo-audit.mjs`: 110 pages, titles 110, descriptions 110, schema 110, breadcrumb 109,
**problems 0**; images with alt text 354 of 354 (346 at the start).
`node scripts/check-website.mjs`: **973 passed, 0 failed** (968 at the start).
No page was added or renamed. Home's title, description and H1 are unchanged from C1.

## Contrast

`node scripts/site-contrast-audit.mjs` on five pages (home, Aira, pricing, one coworker page, one
guide) at 375 and 1366; output in `contrast.json`. Not run on all 110 pages (memory on this laptop).
Home lists 6 lines: three are the dimmed "Personal · Not shared · Locked" row (ratios 4.97 to 7.33,
above 4.5) and three are states that are hidden on purpose (the tick before approval, the two
waiting example lines). Aira lists one line at 375 ("Free to download, free every month…"); looked
at full size it is readable: the tool sampled the orange glow behind it.

## Pictures

`final/`: home full page at 1366 and 375, first views of home, Aira, pricing, download and two
guides at 1366 and 375.

## Not done, or to know

1. **Home HTML is 170 KB, not 90 KB** (see Speed).
2. **Card words are English only.** The new text inside the Permissions, Phone, Team and ending cards
   is not in the 16 language files, except lines that reuse an existing key. Same known gap as C1.
3. **The app pictures and the live preview show the new build; downloads give 0.41.0.** The page's
   words claim nothing new, but a visitor on 0.41.0 will see screens that look different.
4. **Aira links go to `/aira`, not `/aira.html`.** `/aira` is the page's canonical address, so links
   to it are better for search. It is the same page.
5. **App bug, for the app's builder (not fixed here):** in the new build, with reduced motion on, the
   Home screen is blank: the seasonal banner gets a runaway `min-height` (about 40 million px). The
   website preview has a one-line guard in `website/app-preview/index.html` (also written by
   `scripts/build-app-preview.mjs`). The installed app has no such guard.
6. The live preview was copied from the app builder's built copy of 20 December, 12:20. The app
   folder was not touched.
7. The Mac swap was tested with a Mac browser identity in Chrome, not on a real Mac.
8. 60 fps was not measured with an instrument.
9. If the coworker pages are generated again, run `node scripts/site-first-view-apply.mjs` and
   `node scripts/site-font-fallback.mjs` afterwards, or they lose the fast first paint.
10. The team chapter keeps the old sentence about Indian business context (INR, IST, GST) as a small
    note, because no word of substance may be lost. It reads oddly on an international page; the
    owner decides.
11. On pricing, the merged opening says "no subscription" twice (once from each old paragraph).
12. The full 26-page table of `site-speed-table.mjs` was not rerun; the table above has 10 pages.

## Later on 20 December (after this file was written)

Head aa1c2652. Added: one five-column footer on every page with install routes and social links (scripts/site-footer-all.mjs, website/assets/site-footer.css); the music button removed; the new card text in all 17 languages; only the Store winget command on the install page; every repository link on ganguydhrubo/Sahkarmi; a 15-second film of the real app in the home preview frame (scripts/site-app-film.mjs), with the live app opening on a tap. Site check 985 passed, 0 failed; search audit 0 problems. Two site checks were adjusted: social links may appear twice on home (community section and footer), and icon references on Aira are checked by file. Not confirmed by picture: the footer on the Desko pages. Downloads still give 0.41.0.
