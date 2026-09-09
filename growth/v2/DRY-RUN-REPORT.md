# YuToday V2 — dry-run report

**Date:** 2026-09-07  
**Mode:** `V2_DRY_RUN=true`, `V2_AUTO_PUBLISH=false`  
**Published:** **0** (publish gate blocked every READY draft)

---

## Latest full-day simulation (run B)

Discovery capped ~882 items (Google News 736 + Publisher RSS 196 after merge/dedupe).

| Funnel stage | Count |
|--------------|------:|
| Discovered | 882 |
| Country rejected | 87 |
| Duplicate/clustered away | 228 |
| Low importance rejected | 230 |
| Poor source rejected | 276 |
| Insufficient facts | 11 |
| Keeper conflicts | 0 |
| Research queue | 61 |
| Successfully researched | 27 |
| Drafts written | 26 |
| Validation failures | 13 |
| **READY** | **13** |
| **Published** | **0** |
| Held (research/AI/etc.) | 24 |
| Avg quality (scored drafts) | 92 |
| AI calls | 27 |
| Est. AI cost | ~$0.011 |

Artifacts: `growth/v2/dry-run/{ready,hold,rejected,clusters,reports}/`

---

## Earlier run (run A, after research fixes)

| Metric | Value |
|--------|------:|
| Discovered | 882 |
| READY | 11 |
| Published | 0 |
| Avg quality | 91.1 |

---

## What worked

- Cheap filters ran **before** AI (country → cluster → source → importance → facts).
- Clustering reduced ~882 items to dozens of active clusters.
- Publish path never wrote to the public catalog (`publish_blocked:DRY_RUN=true`).
- Keeper conflict check: 0 collisions this run; 67 keepers flagged as protected in notes.
- Gate unit suite: **17/17 PASS** (`scripts/v2-audit-gates.ts`).

---

## What failed / weak

1. **READY volume & geography** — only 13 READY; **12 US / 1 CA / 0 UK / 0 AU**. Not a balanced four-country day.
2. **Research fragility** — ~40% of research queue held on scrape failure (paywalls, Axios-style blocks, Google unwrap miss).
3. **Desk-compile / scrape chrome in “READY” bodies** — several high-scoring drafts still contained publisher UI junk (“Save this story”, bylines, illustration credits). Automated quality score did **not** catch this until filler list was expanded after the run.
4. **Opinion / commentary leakage** — New Yorker / Nation essay headlines entered READY as if they were hard-news briefings.
5. **Single-source synthesis** — many READY drafts cite one outlet; independent confirmation gate is weak in practice.
6. **Quality threshold drift** — code default `V2_QUALITY_MIN=78` (design target 85).
7. **Could not produce ≥20 READY drafts** for the requested 20-piece manual content sample.

---

## Observability sample (target shape)

```
882 discovered
87 country rejected
228 duplicate/clustered
230 low importance
276 poor source
11 insufficient facts
27 researched
26 drafts
13 passed validation (READY)
0 published
```

---

## Activation

**Do not enable production publishing based on this dry-run.**
