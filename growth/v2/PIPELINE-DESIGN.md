# YuToday V2 — pipeline design

**Status:** Built for dry-run / review only. `V2_AUTO_PUBLISH` must stay `false` until human authorization.

## Philosophy

Fewer stories · better selection · primary sources · original synthesis · strict dedupe · fail closed · protect 67 keepers · ≤20/day.

## Pipeline

```
NEWS DISCOVERY (RSS / existing discoverStories)
        ↓
COUNTRY FILTER (event geography: US/UK/CA/AU + rare INTL)
        ↓
EVENT CLUSTERING (cheap title/URL/time Jaccard — one event → one cluster)
        ↓
SOURCE QUALITY (tiers A/B/C/LOW)
        ↓
IMPORTANCE SCORE (0–100, threshold default 55)
        ↓
KEEPER CONFLICT CHECK (HOLD if matches GSC keeper)
        ↓
SUFFICIENT FACTS GATE (pre- and post-scrape)
        ↓
RESEARCH (scrape top-tier pages only)
        ↓
ARTICLE WRITING (Mistral JSON, anti-filler prompt)
        ↓
VALIDATION (geo recheck, category sanity, quality ≥85, no filler)
        ↓
READY queue (filesystem: growth/v2/dry-run/ready/)
        ↓
PUBLISH  →  BLOCKED until V2_DRY_RUN=false AND V2_AUTO_PUBLISH=true
            AND rate-limit <20/day AND wiring authorized
```

Any critical failure → **REJECTED** or **HOLD**. Never publish garbage.

## Key modules

| Module | Path |
|--------|------|
| Config / flags | `src/lib/v2/config.ts` |
| Country filter | `src/lib/v2/country.ts` |
| Sources | `src/lib/v2/sources.ts` |
| Importance | `src/lib/v2/importance.ts` |
| Clustering | `src/lib/v2/cluster.ts` |
| Facts gate | `src/lib/v2/facts-gate.ts` |
| Keeper guard | `src/lib/v2/keeper-guard.ts` |
| Research | `src/lib/v2/research.ts` |
| Write | `src/lib/v2/write.ts` |
| Quality | `src/lib/v2/quality.ts` |
| Validate | `src/lib/v2/validate.ts` |
| Rate limit | `src/lib/v2/rate-limit.ts` |
| Publish gate | `src/lib/v2/publish.ts` |
| Orchestrator | `src/lib/v2/pipeline.ts` |
| Dry-run CLI | `scripts/v2-dry-run.ts` |
| Gate audit CLI | `scripts/v2-audit-gates.ts` |
| Optional PG | `deploy/vultr/schema-v2.sql` |

## Defaults (fail-closed)

| Env | Default |
|-----|---------|
| `V2_DRY_RUN` | `true` (anything except explicit `false`) |
| `V2_AUTO_PUBLISH` | must be `true` **and** dry-run false |
| `V2_DAILY_LIMIT` | 20 (hard cap) |
| `V2_IMPORTANCE_MIN` | 55 |
| `V2_QUALITY_MIN` | **85** (restored to design target) |
| `V2_MONTHLY_BUDGET_USD` | 150 |
| `V2_MAX_RESEARCH` | 25 |

## Compatibility guards

- Old `ingestNews()` remains short-circuited by `KEEP_MODE`.
- Search desk `fulfillSearchQuery` now refuses to publish while keep mode is on or V2 auto-publish is off.
- `publishV2Article` does not call `saveArticle` until explicit activation wiring.

## Activation rule

Do **not** set `V2_AUTO_PUBLISH=true` or restart Vultr ingest timers without a separate human go-ahead after `PRE-LAUNCH-AUDIT.md` PASS.
