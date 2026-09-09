# YuToday V2 — originality audit

**Date:** 2026-09-07

## Unit proof

`scripts/v2-audit-gates.ts` — near-copy of Reuters prose → `holdSourceDerivative=true`, originalityScore=0.

## Live dry-run proof

Both AI drafts held with:

| Draft | originality | dominant_ratio | title_sim | disposition |
|-------|------------:|---------------:|----------:|-------------|
| BRI Singapore summit | 9 | 0.215 | 0.636 | HOLD_SOURCE_DERIVATIVE |
| Hormuz tanker clashes | 15 | 0.269 | 0.500 | HOLD_SOURCE_DERIVATIVE |

Quality hard-capped at **69** (no 94–100 inflation).

## Remaining gaps

1. Multi-source scrape success rate still low → few candidates reach originality check.
2. When two sources are available, writer can still lean on one narrative arc — structure similarity remains a risk; gate is catching it.
3. Need more primary-source pulls so synthesis is fact-led, not story-led.

## Conclusion

Originality gate is **working**. It is a primary reason READY=0. That is preferred over shipping derivatives.
