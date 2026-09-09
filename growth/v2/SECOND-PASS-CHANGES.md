# YuToday V2 — second-pass changes

**Date:** 2026-09-07  
**Goal:** Fix false high quality scores, originality, chrome, opinion, country, discovery balance — without loosening thresholds to manufacture READY volume.

## What changed

### Quality scoring (`quality.ts`)
- Replaced structure-heavy scoring with **13 journalism component scores**.
- Critical failures override averages (`SOURCE_DERIVATIVE`, `SCRAPE_CHROME`, `OPINION_SOURCE`, `HOLD_COUNTRY_UNCERTAIN`, low fact density, etc.).
- Hard caps: single non-primary source ≤79; high dominant-source ratio ≤69; chrome/opinion crushed.
- Emits `readyExplanation` + `riskFlags` on every scored draft.

### Originality (`originality.ts`)
- Deterministic title/text/structure/n-gram/quote overlap vs each source.
- Stores `dominant_source_ratio`, similarities, `originality_score`.
- `HOLD_SOURCE_DERIVATIVE` / `HOLD_TITLE_DERIVATIVE` / `HOLD_SOURCE_DEPENDENT`.

### Scrape chrome (`chrome.ts`)
- Aggressive UI junk detection/removal before writing.
- Dirty extraction → `SOURCE_EXTRACTION_FAILED` / reject.

### Opinion filter (`opinion.ts`)
- Rejects columns/editorials/hot takes (`REJECT_OPINION_SOURCE`).
- Optional `RESEARCH_UNDERLYING_EVENT` path for opinion wrappers with concrete events.

### Event-first writing (`event.ts` + `write.ts`)
- Builds structured event object (facts, quotes, independence counts).
- Writer receives **fact set**, not raw publisher prose dumps.
- Desk-compile remains **off** unless `V2_ALLOW_DESK_COMPILE=true`.

### Multi-source (`syndication.ts` + research/pipeline)
- Google News wrappers counted by **publisher name family**, not shared host.
- Cluster source dedupe fixed (was collapsing all Google items to 1).
- Research requires ≥2 independent sources (or Tier A primary).

### Country (`country.ts`)
- Entity overrides: NASA→US, White House→US, Downing Street→UK, RCMP→CA, AFP/Canberra→AU.
- Removed bare `\bparliament\b` UK false positive.
- Returns `reason` + confidence; validation HOLDs on low confidence.

### Discovery balance (`discover.ts`)
- Dedicated V2 discovery across **US/GB/CA/AU** with diversified topics.
- Soft US/politics caps; tracks `discovered_*` counts.
- Publisher RSS retained for target desks.

### Other
- Mistral 429 retries + pacing.
- Draft files saved as `draft_{clusterId}.json` so clusters cannot overwrite them.
- Quality threshold restored to **85**.

## Explicitly NOT done
- `V2_AUTO_PUBLISH` not enabled
- `saveArticle` still unwired
- Vultr ingest not restarted
- Keepers untouched
