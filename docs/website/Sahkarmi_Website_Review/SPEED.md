# Slow phone checks

Three cold visits per URL. Left is ddaa14cb, right is the reviewed site. The table reports the middle of each metric separately. Two Chrome windows ran together on the same laptop. The local profile uses 375 × 667, CPU at 4× slowdown, 150 ms latency, 200,000 bytes/s down and 75,000 up. The collection window runs until a sample at least 2.45 seconds after navigation returned. Late paints can fall outside it. For the menu click, the test measures event timestamp to the second animation frame, a conservative local proxy for response time. This cannot establish field INP. Network bytes include headers and unfinished requests. Script bytes include all scripts observed in the window.

| Page | FCP ms | LCP ms | CLS | Click ms | Bytes | Script bytes | Worst new CLS |
|---|---|---|---|---|---|---|---|
| / | 1072 → 1112 | 1072 → 1112 | 0.0022 → 0.0031 | 75 → 20 | 280352 → 251647 | 66338 → 33223 | 0.0084 |
| /aira | 1660 → 1360 | 1660 → 1360 | 0.0000 → 0.0000 | 47 → 29 | 256723 → 213097 | 14808 → 15137 | 0.0001 |
| /pricing.html | 1232 → 828 | 1232 → 828 | 0.0000 → 0.0000 | 46 → 39 | 86479 → 138089 | 9069 → 9382 | 0.0947 |
| /download.html | 1108 → 736 | 1108 → 736 | 0.0000 → 0.0000 | 24 → 28 | 169278 → 153786 | 9069 → 9382 | 0.0000 |
| /ai-agent-for-windows.html | 496 → 516 | 496 → 516 | 0.0000 → 0.0000 | 32 → 40 | 88520 → 90289 | 9069 → 9382 | 0.0000 |
| /ai-agent-for-mac.html | 464 → 472 | 464 → 472 | 0.0000 → 0.0000 | 32 → 30 | 89006 → 90776 | 9069 → 9382 | 0.0000 |
| /computer-use.html | 508 → 464 | 508 → 464 | 0.0000 → 0.0000 | 35 → 46 | 89750 → 91527 | 9579 → 9900 | 0.0000 |
| /coworkers/browser-task-agent.html | 468 → 500 | 468 → 500 | 0.0000 → 0.0000 | 23 → 31 | 88049 → 89810 | 9069 → 9382 | 0.0000 |
| /coworkers/workflow-automation-specialist.html | 456 → 504 | 456 → 504 | 0.0000 → 0.0000 | 32 → 35 | 87852 → 89612 | 9069 → 9382 | 0.0000 |
| /use-cases.html | 504 → 512 | 504 → 512 | 0.0000 → 0.0000 | 53 → 45 | 455810 → 450552 | 9069 → 9382 | 0.0044 |
| /coworkers/executive-assistant.html | 468 → 480 | 468 → 480 | 0.0000 → 0.0000 | 26 → 37 | 87888 → 89649 | 9069 → 9382 | 0.0000 |
| /guides/what-is-an-ai-agent.html | 420 → 496 | 420 → 496 | 0.0000 → 0.0000 | 25 → 53 | 88955 → 90720 | 9069 → 9382 | 0.0000 |
| /skills-mcp-apps.html | 416 → 464 | 416 → 464 | 0.0000 → 0.0000 | 25 → 60 | 87847 → 89612 | 9069 → 9382 | 0.0000 |
| /compare/chatgpt-agent-alternative.html | 432 → 544 | 432 → 544 | 0.0000 → 0.0000 | 25 → 58 | 89388 → 91151 | 9069 → 9382 | 0.0000 |
| /compare/chatgpt-dots-alternative.html | 408 → 468 | 408 → 468 | 0.0000 → 0.0000 | 25 → 49 | 88793 → 90554 | 9069 → 9382 | 0.0000 |
| /compare/claude-cowork-alternative.html | 404 → 476 | 404 → 476 | 0.0000 → 0.0000 | 34 → 46 | 89237 → 91001 | 9069 → 9382 | 0.0000 |
| /compare/ | 500 → 612 | 500 → 612 | 0.0000 → 0.0000 | 32 → 46 | 88306 → 90070 | 9069 → 9382 | 0.0000 |
| /compare/devin-alternative.html | 412 → 456 | 412 → 456 | 0.0000 → 0.0000 | 30 → 30 | 88504 → 90266 | 9069 → 9382 | 0.0000 |
| /guides/chatgpt-codex-ai-coworkers.html | 460 → 408 | 460 → 408 | 0.0000 → 0.0000 | 40 → 37 | 87514 → 89277 | 9069 → 9382 | 0.0000 |
| /compare/manus-alternative.html | 460 → 516 | 460 → 516 | 0.0000 → 0.0000 | 30 → 67 | 89605 → 91369 | 9069 → 9382 | 0.0000 |
| /compare/meta-muse-alternative.html | 424 → 488 | 424 → 488 | 0.0000 → 0.0000 | 38 → 46 | 88616 → 90409 | 9069 → 9382 | 0.0000 |
| /compare/grok-bot-alternative.html | 436 → 500 | 436 → 500 | 0.0000 → 0.0000 | 30 → 60 | 88690 → 90484 | 9069 → 9382 | 0.0000 |
| /compare/openclaw-alternative.html | 416 → 512 | 416 → 512 | 0.0000 → 0.0000 | 24 → 55 | 89361 → 91156 | 9069 → 9382 | 0.0000 |
| /compare/hermes-agent-alternative.html | 412 → 480 | 412 → 480 | 0.0000 → 0.0000 | 35 → 51 | 88922 → 90718 | 9069 → 9382 | 0.0000 |
| /ai-for-small-business.html | 528 → 536 | 528 → 536 | 0.0000 → 0.0000 | 30 → 43 | 452558 → 451352 | 9069 → 9382 | 0.0000 |
| /teams.html | 1368 → 672 | 1368 → 672 | 0.0000 → 0.0000 | 35 → 26 | 139573 → 142708 | 5251 → 5564 | 0.0000 |

Home HTML is 171161 bytes before compression.

Menu opened in 78 of 78 new visits. Off-origin attempts in 0 new visits. Missed median targets /aira fcp 1360.


## Update, 20 December 2026 (evening)

The work after this file is in `HANDOFF_3.md`: home chapters, ending, folded rows, the 37 merged openings, the Aira byline, the speed fixes and the before and after tables.
