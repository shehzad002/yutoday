# YuToday V2 — Fourth dry-run report (originality architecture)

**Date:** 2026-09-07  
**Publish:** blocked (`DRY_RUN=true`, `AUTO_PUBLISH=false`)  
**Keepers:** 67/67 HTTP 200, canonical, indexable, sitemap

## Funnel (final fresh dry-run)

| Metric | Value |
|--------|------:|
| discovered | 1600 |
| events researched (two_source_ok) | 13 |
| research_more holds | 2 |
| source-dominance holds | 0 |
| AI drafts | 6 |
| originality holds | 1 |
| READY | **4** |
| published | **0** |
| AI cost | ~$0.0037 |

Country READY split: US 1 · UK 2 · CA 1 · AU 0 (labels as stored; see audit).

## Architecture status

| Requirement | Status |
|-------------|--------|
| Atomic facts (not source sentences) | DONE |
| Fact normalization + multi-support graph | DONE |
| No primary-only for normal path | DONE |
| Fact-contribution dominance before write | DONE |
| Editorial fact order | DONE |
| Writer: no source prose | DONE |
| Expression-aware originality (no bag-of-words hard gate) | DONE |
| Synthetic tests A–J + regression | PASS (15/15) |
| Gate audit suite | PASS (33/33) |
| Quality floor ≥85 | KEPT |
| AUTO_PUBLISH / saveArticle | OFF |

## READY manual audit (4)

| # | Title | Country | Cat | Multi facts | Dom | Orig | Expr | Qual | HUMAN |
|---|-------|---------|-----|------------:|----:|-----:|-----:|-----:|--------|
| 1 | Washington Huskies Secure Apple Cup Victory… | US | sports | 2 | 0.33 | 85 | 0.48 | 91 | **PASS** |
| 2 | Great Britain and Ireland Claim Walker Cup… | UK | sports | 2 | 0.40 | 93 | 0.23 | 95 | **PASS** |
| 3 | Antonelli Claims First Italian GP Victory… | CA | sports | 1 | 0.40 | 82 | 0.44 | 89 | **FAIL** — Italian GP mislabeled CA |
| 4 | Spider-Man: Brand New Day Tops UK Box Office… | UK | business | 2 | 0.67 | 81 | 0.38 | 92 | **PASS*** — titleSim 0.75 high; category “business” weak |

\*Borderline PASS for expression; not a near-copy.

**Human PASS rate:** 3/4 = **75%** (need ≥90%)

## Gaps vs success criteria

- READY count **4 &lt; 5**
- Human PASS **75% &lt; 90%** (geo mislabel on F1)
- Google News unwrap still unreliable → many packets use RSS **description fallback** (thinner evidence)
- Geography recheck still weak on sports/INTL desks

## Verdict

# FAIL — DO NOT ENABLE

Do not enable AUTO_PUBLISH. Do not wire READY → `saveArticle`. Do not restart Vultr publishing.
