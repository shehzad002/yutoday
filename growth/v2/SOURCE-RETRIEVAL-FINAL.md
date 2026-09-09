# Source Retrieval Fix — Final Report

## Verdict

**PASS — SOURCE RETRIEVAL FIX VALIDATED**

Production remains disabled. `AUTO_PUBLISH=false`. Publish path unwired. Keepers untouched.

## What changed (retrieval layer only)

1. **Spine query builder** (`source-retrieval.ts`) — Q1–Q4 from event spine; rejects low-info queries (`QUERY_REJECTED_LOW_INFORMATION`); no broken stems / year spam.
2. **Google unwrap is not a dead end** — on unwrap failure, recover via Bing News RSS (direct publisher URLs) using publisher + title + spine.
3. **Bing-supplemented search** — research candidates include extractable direct URLs alongside Google News wrappers.
4. **Extractability-first ranking** — prefer direct reputable pages; demote weak C-tier cluster seeds behind strong direct hits.
5. **JSON-LD articleBody fallback** when HTML extraction is thin.
6. **Soft/low-value skip** — airline rankings, live tables, Meghan rumours: HOLD without burning recovery budget.
7. **Tier fixes** — Screen Daily, Yahoo.com, Podcasting Today as C where appropriate for confirmation.

**Not changed:** same-event thresholds, fact merge, atomic facts, originality, quality floor 85, title-fact, keepers, publishing.

## Diagnostic replay (exact 10)

| Metric | Result |
|---|---|
| Two-source packets | **7/10** |
| Human-obvious YES → two-source | **6/6 (100%)** |
| Soft skipped | 3/3 correctly |
| Target | ≥6/10 human-obvious |

## Small live test

| Metric | Result |
|---|---|
| Events | 16 |
| Two-source | **8/16 (50%)** |
| Target | ≥50% |
| Publisher recoveries | 14 |

## Full dry-run (post-fix)

| Metric | Result |
|---|---|
| Discover capped | 800 |
| Research attempts | 40 |
| Two-source OK | **19** (~48% of attempts) |
| READY | 1 (q=92) — below launch bar READY≥5 |
| Published | **0** |
| Originality holds | 9 |
| Research-more holds | 13 |

Retrieval is no longer the primary blocker (two-source yield recovered). Remaining READY shortfall is mostly originality / validation — outside this retrieval-only pass.

## Safety

- Keepers: **67/67** unchanged (`v2-keeper-check`)
- `V2_AUTO_PUBLISH=false` / `DRY_RUN=true`
- Publish blocked; nothing published
- Do not enable production on PASS
