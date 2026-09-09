# Broken internal links report (keeper excellence phase)

**Date:** 2026-09-07  
**Scope:** All 67 live keeper articles (Vultr catalog) + rendered HTML on yutoday.com

## Finding

**No keeper article body contained `https://yutoday.com/news/...` links to deleted URLs.**

Earlier regex noise matched external publisher paths (e.g. `abc.net.au/news/2026-09-02/...`, Investing.com `/stock-market-news`) and incorrectly looked like YuToday slugs. Those are **not** internal links.

## Related (“More stories”) sidebar

Related cards are generated from the public keeper catalog (and, as a fallback, the remote feed). Before this phase, the remote fallback did **not** filter by keep-mode.

**Fix shipped:** `getRelated()` now filters remote feed results with `isKeptNewsSlug` when keep mode is on (`src/lib/store.ts`). Keep list synced to the live 67-slug catalog (removed ghost `xis-egypt-visit-signals-chinas-growing-mideast-ambitions`).

## Intentional internal links added

Only where topics clearly overlap:

| From | To |
|------|-----|
| RockAqua P1 | IFA 2026 gadgets |
| IFA 2026 gadgets | RockAqua P1 |
| Supercars brake pads | Super2 Gen3 2028 |
| Super2 Gen3 2028 | Supercars brake pads |
| Australian Nepal missing | Canada Nepal flood aid |
| Canada Nepal flood aid | Australian Nepal missing |
| Clancy mistrial | Clancy jury day-4 |
| Dyson CameraJet launch | Dyson CameraJet privacy/price |

No mass homepage redirects. No invented “related” clusters across unrelated keepers.

## Machine output

See `growth/gsc/BROKEN-INTERNAL-LINKS.json` (initial scan) and `growth/gsc/TECH-SEO-SWEEP.json`.
