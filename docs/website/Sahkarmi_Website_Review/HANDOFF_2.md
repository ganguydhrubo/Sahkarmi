# Sahkarmi website · 20 December 2026

All work stays local on site/studio-0.42. This review folder is inside docs/website to respect the worktree boundary. The earlier Desktop records are read-only inputs. Commit references follow each step, with the current tip identified by subject.

## Step 0 · Record the starting site and checks

Clean at ddaa14cb. Read the prior job orders, handoff, review, release checklist and search audit. Inspected the picture inventory and the four handoff shots. Confirmed the two bars and pale Aira heading at both widths. The home app frame is blank in the wide capture. Ran git status, git log --oneline -20, node scripts/check-website.mjs (961 passed, 0 failed) and node scripts/test-savings.mjs (all passed). Next is Aira and the site contrast audit.

Step 0 committed as 43303dc0.

## Step 1 · Restore Aira reading contrast and check rendered text

The shared light background had overridden Aira's dark palette. Android actions now precede cost details and the page links sit in the introduction. Static screenshots at 375 and 1366 show the heading without scripts. Checked https://raw.githubusercontent.com/ganguydhrubo/Aira/main/LICENSE (Apache 2.0). Kept the claim. Removed text fades from guides, Desko and examples. See contrast-step1.json for the 104 URLs and Aira sample at both widths, including targeted reruns. The audit samples rendered text in the initial state after two seconds. It cannot prove every hover, clipped line, pseudo-element, embedded state or point in a gradient. The website check passed with 958 tests after retiring three animated asset references. Next is written product research before redesign.

Step 1 committed as 0208cd42.

## Step 2 · Measure twelve live sites and settle the story

RESEARCH.md records eight product sites and four competitors, method, blocked pages, substitutions, measured transfers and paints. See study.json. Next is the seven-chapter homepage with a quote comparison and a real preview.

Step 2 committed as f1634f73.

## Step 3 · Tell one desktop task story in seven chapters

Built an 11-second quote example with five existing characters, a pause button and still reduced-motion state. The app now has a locally captured WebP cover. Moved the six facts below it and kept the detailed reference sections in disclosures. The home body retained every original word. Extended the palette to guide, role, comparison and team pages. In story/checks.json the example ends at 657.45 px on the 375 × 667 screen and 636.95 px at 1366 × 768. Both frames rendered and the shipping control worked. Reduced motion returned zero running animations. The main sample at 375 used 4× slowdown. A screenshot caught the narrow Copy controls, fixed after capture. Website checks 953 passed, zero failed. Savings and release fixtures passed. Next is speed and first-view weight.

Step 3 committed as 9b4359e4.

## Step 4 · Defer translations and measure cold phone performance

Moved the Hindi dictionary into its own existing locale file, repaired the locale checker and kept two older keys. All 16 locale checks passed. The HTML checker still checks every English and Hindi key and now reads the served Hindi file. Added a smaller local Inter subset, early colours and styles, deferred phone sample and shared vector icons. The first 78-visit sweep and original measurements are in speed-after.json and speed-before.json. The tuned four-page sample is in speed-tuned.json. One pricing visit shifted 0.0947 and the Aira median still missed 1.2 seconds. Raw home is 171,161 bytes, over the 90 KB goal. The compressed transfer met its limit. Final measurements will follow the search edits. Next is a real query map, search pages and owner posting drafts.

Step 4 committed as 18b21fcc. Reviewer follow-up moves the warm glow fully inside the hero and uses Approve until the sample is approved. Scope revised to five search commits, up to six new pages and a single closing check with two widths. Next is the keyword map.

Reviewer fixes committed as 8a190341. Step 5a records 40 queries and six distinct gaps in KEYWORD_MAP.md. Next are existing answers.
Current step commit subject is “Map forty live searches to one destination each”.

Step 5a committed as d123ac61. Step 5b keeps the two-sentence answers, titles, descriptions and single headings already suited to home and the agent definition. Updated 32 other mapped pages, including Aira. Added visible author and date on those pages. Next is plain text and schema.
Current step commit subject is “Answer mapped queries directly on existing pages”.

Step 5b committed as 914bba6e. Step 5c updates crawl rules, structured authors, price and shared release metadata, plus llms.txt and a complete plain answer directory rebuilt by the release injector. No publication took place. Next are the six gaps.
Current step commit subject is “Publish plain answers in the local build and align author data”.

Step 5c committed as 922e690c. Step 5d adds four guides and two comparisons with examples, review tests, metadata, FAQs and breadcrumbs. The sitemap and both text files include all six. Next is the owner posting list.
Current step commit subject is “Add six worked guides and comparisons for uncovered searches”.

Step 5d committed as 74e1cc9d. Step 5e added the one-page list of 15 offsite options. Nothing submitted. Next is the single closing check and two-width pictures.
Current step commit subject is “List fifteen owner posting options”.

Step 5e committed as e56c8494.

## Step 6 · Local closing review complete

All five search parts are committed. The 40 queries have 34 existing targets and six new pages. The offsite plan is a list only. No posts, push, deployment, package installation or changes to the app repository. Public version remains 0.41.0. Preview at http://127.0.0.1:4267/. See [WEBSITE_REPORT.md](WEBSITE_REPORT.md) for per-page changes, word counts, checks and limitations.

The closing run passed 968 file checks plus savings, all 16 locales and release fixtures through rollback. Search initially flagged author order and the generator could not find the home film markers. Restored the markers, corrected author order and refreshed generated initial styles. Repeated only those two failed checks. Search passed across 110 pages with zero problems. Both generators rebuilt 267 files twice with zero differences. All 48 changed pages have pictures at 375 and 1366 in pictures/ with no horizontal overflow. Those shots predate the final author order, inline font and comment fixes. Both requested home corrections are visible.

Outstanding evidence and limits supersede earlier next-step notes. The six topics were chosen from live search results without verified volume. No new speed sweep after search. The raw home size, Aira and pricing timings missed goals and one pricing visit shifted. Contrast evidence predates redesign. No real-device, production, ranking or field speed verification. No extra widths or frame sheets in the shortened closing pass. Full-size picture review and any publication remain with the owner and reviewer. No release authorized.

Step 6 commit subject is “Verify search and regeneration and record the two-width review”.


## Update, 20 December 2026 (evening)

The work after this file is in `HANDOFF_3.md`: home chapters, ending, folded rows, the 37 merged openings, the Aira byline, the speed fixes and the before and after tables.
