# YuToday V2 — second dry-run report

**Date:** 2026-09-07  
**Mode:** `V2_DRY_RUN=true`, `V2_AUTO_PUBLISH=false`, `V2_ALLOW_DESK_COMPILE` unset  
**Previous READY queue:** archived under `growth/v2/dry-run-archive/`

## Final fresh run (post draft-overwrite fix)

| Metric | Value |
|--------|------:|
| Discovered (capped) | 1800 |
| discovered_US / UK / CA / AU | 558 / 1474 / 901 / 825 |
| Country rejected | 98 |
| Opinion rejected | 10 |
| Poor source | 507 |
| Low importance | 176 |
| Research queue | 16 / 133 active |
| Researched | 3 |
| Drafts | 2 |
| Validation failures | 2 |
| Originality holds | 2 |
| **READY** | **0** |
| **Published** | **0** |
| AI calls | 2 |
| Est. AI cost | ~$0.0015 |
| Avg quality (scored drafts) | 69 |

Discovery categories (pre-cap pool): sports/tech/politics/science/business/health/world/entertainment present — not politics-only.

## Funnel notes

1. Cheap filters still dominate before AI.
2. Multi-source requirement correctly holds most single-outlet Google items.
3. When AI drafts were produced, **originality gate held both** (scores 69, originality 9–15) — no fake 98s.
4. Zero READY is intentional fail-closed behavior, not a quota miss.

## Warnings

- UK discovery count inflated by Google `GB` desk volume (expected); event classification still filters.
- Mistral briefly rate-limited mid-session earlier; retries added.

## Activation

Nothing published. Do not enable production from this run.
