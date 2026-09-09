# YuToday V2 — source quality audit

**Date:** 2026-09-07

## Improvements

- Google News publisher-name tiers expanded.
- Source **families** for independence (BBC≠Guardian even on news.google.com).
- Cluster dedupe no longer collapses all Google URLs into one source.
- Research requires 2 independent families (or Tier A).
- Opinion URLs/titles rejected early.
- Chrome-stripped extraction required before writer input.

## Dry-run observations

| Signal | Observation |
|--------|-------------|
| Poor-source rejects | Still large (~500) — unknown outlets correctly fail closed |
| Opinion rejects | ~10 per run |
| HOLD_NEED_MORE_SOURCES | Dominant hold — correct under multi-source rule |
| Primary (Tier A) usage | Rare in this sample |
| Syndicated mirrors | Google wrappers no longer fake “multi-source” by host alone |

## Gaps

1. Paywalls / unwrap failures still block many Tier B pages → research can’t confirm independence with clean prose.
2. Primary-source discovery (gov/court/company) not yet an active searcher — only preferential ranking when URLs appear.
3. Wire-copy detection across different domains remains heuristic.

## Conclusion

Source gates are stricter and more correct than pass-1. They contribute to READY=0; do not loosen for volume.
