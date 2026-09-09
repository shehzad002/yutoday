# YuToday V2 — third dry-run report

**Date:** 2026-09-07  
**Mode:** `V2_DRY_RUN=true`, `V2_AUTO_PUBLISH=false`, desk-compile off  
**Prior artifacts:** archived under `growth/v2/dry-run-archive/`

## Funnel

| Metric | Value |
|--------|------:|
| Discovered (capped) | 1600 |
| discovered US / UK / CA / AU | 720 / 1283 / 898 / 816 |
| Country rejected | 669 |
| Opinion rejected | 11 |
| Research attempts | 13 |
| Source searches (RSS hits pooled) | 1015 |
| Two-source research OK | **12** |
| AI drafts | 12 |
| Validation / originality holds | 12 |
| **READY** | **0** |
| **Published** | **0** |
| AI calls | 12 |
| Est. AI cost | **~$0.0075** |

## Vs second pass

| | Second | Third |
|--|-------:|------:|
| Two-source research successes | ~0–2 | **12** |
| Hormuz geography | wrongly UK | **INTL** |
| READY | 0 | 0 |
| Avg quality on drafts | ~69 | 64.3 (caps working) |

## Cost

Cheap filters still first. Event RSS searches are HTTP-only (not LLM).  
AI only after successful multi-source extraction (~$0.0075 this run).  
Cost per READY article: n/a (0 READY).

## Activation

Nothing published.
