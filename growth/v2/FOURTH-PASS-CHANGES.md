# YuToday V2 — Fourth pass (originality architecture)

**Date:** 2026-09-07  
**Scope:** Implement atomic facts + expression-aware originality + research dominance gates.  
**Publishing:** OFF (`V2_DRY_RUN=true`, `V2_AUTO_PUBLISH=false`). Keepers untouched.

## Architecture changes

1. **Atomic facts** (`src/lib/v2/facts.ts`) — scrape → candidate sentences → SPO-style atomic facts → merge/normalize → support graph. Writer no longer receives source sentences.
2. **Editorial fact order** — core → detail → status → context → uncertainty (not scrape order).
3. **Fact dominance gate** — before write: require multi-supported core / multi facts; `RESEARCH_MORE` / `HOLD_SOURCE_DOMINANT` on exclusive dominance.
4. **Research** — removed primary-only shortcut; require ≥2 independent families; same-event relevance filter; RSS description fallback when Google News unwrap fails; prioritize real publisher URLs.
5. **Writer prompt** — atomic facts + quotes + unknowns only; no source paragraphs/headlines.
6. **Originality** (`originality.ts`) — expression tokens (entities/numbers stripped); fingerprints; bag-of-words is diagnostic only (not hard gate at 0.55); hard fails on expression n-grams / high expression overlap / title expression / exclusive quotes.
7. **Quality** — still floor **85**; no AUTO_PUBLISH; expression hard-cap removed when originality gate passes.
8. **Tests** — `scripts/v2-originality-tests.ts` (A–J + Everton/PMO regression); `scripts/v2-audit-gates.ts` still green.

## Funnel (latest official dry-run in this pass)

See `growth/v2/dry-run/reports/latest.json` after the final run completes.

## Keeper safety

- 67/67 HTTP 200  
- 67/67 canonical  
- 67/67 indexable  
- 67/67 in sitemap  
- 0 keeper content/slug changes  
- 0 publications  

## Verdict policy

PASS only if ≥5 READY and ≥90% human PASS on READY audit, with publish still blocked.
