# YuToday V2 — third-pass changes (research + geography only)

**Date:** 2026-09-07  
**Constraint honored:** quality 85, originality, chrome, opinion, desk-compile, AUTO_PUBLISH untouched / not weakened.

## Research

Replaced “scrape the discovered URL + hope for a second” with **event-first evidence search**:

- `buildEventSearchQueries()` builds entity/location/official queries (not verbatim headlines).
- Google News RSS searches for those queries across target desks.
- Prefers **primary hosts** (`.gov`, NASA, leagues, regulators) then Tier B news.
- Discards unresolved Google wrappers; records paywalls and moves on.
- Rejects near-duplicate scraped text as syndication (not independent).
- Accepts strong pairs: 2 independent families **or** primary + reputable news.

Files: `src/lib/v2/research.ts`

## Geography

Rebuilt `classifyStoryCountry` as **weighted event evidence**:

| Weight | Examples |
|--------|----------|
| very_strong | NASA, White House, RCMP, Downing Street, AFP, Strait of Hormuz location |
| strong | event city/province, org jurisdiction, ops location |
| weak | publisher/feed hint only if no strong evidence |

- Singapore → `SG` (rejected from auto markets)
- Hormuz / major geopolitics → `INTL` (not UK because of BBC desk)
- UK PM commenting on Hormuz → `INTL` + UK secondary
- Publisher hint cannot override strong event signals

Files: `src/lib/v2/country.ts`, cluster hint logic

## Tests

`scripts/v2-audit-gates.ts` — **32/32 PASS**, including full geography adversarial suite from the brief.

## Not changed

- Quality threshold 85
- Originality / source-derivative thresholds
- Desk compile (still off)
- Publish wiring / AUTO_PUBLISH
- Keepers / old ingest
