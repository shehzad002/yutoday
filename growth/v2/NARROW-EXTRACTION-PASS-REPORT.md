# NARROW_EXTRACTION_PASS report (final extractor pass this cycle)

**Mode:** extractor-only. Pattern #1 untouched. No gate, ranking, writer, or production changes.  
**Gold replay:** `growth/v2/NO-SHARED-CORE-REPLAY.json`  
**Production:** OFF · Writer/publish: OFF

## Helpers added (event-constrained)

| Event | Helper | Intended CORE |
|---|---|---|
| Iran aviation sanctions | `explicitIranAviationSanctions` | `Treasury \| sanctioned \| Iran aviation` |
| Settlement import ban | `explicitWesternSettlementImportBan` | `UK France Canada \| announced \| settlement import ban` |
| South Park rename | `explicitSouthParkRename` | `Trey Parker` or `South Park \| announced \| name change` |
| Hurricane Lowell impact | `explicitNamedStormLocalImpact` | `Hurricane Lowell \| caused_impact \| rain wind` |
| Canada retaliatory tariffs | `explicitCanadaRetaliatoryTariffs` | `Canada \| imposed \| counter tariffs` |
| Carney US-ties | `explicitCarneyUsOverreliance` | `Mark Carney \| said \| economic ties` |
| Bombardier | extend `explicitMarketExclusionThreat` (CBS block-sales) | `Trump \| market_exclusion_threat \| Bombardier US market` |

Pattern #1 `explicitPreverbalAnnouncer` was not edited.

## A. Gold safety replay

| Counter | Value |
|---|---:|
| TRUE_REJECT incorrectly admitted | **0** |
| false multi-CORE | **0** |
| inverted/malformed CORE | **0** |
| event mixing | **0** |
| provenance contamination | **0** |

Hormuz TRUE_REJECT pairing remained 0 multi-CORE. Lawes TRUE_REJECT remained 0.

## B. Seven archived diagnostic packets

Replay source: same researched URLs as `WRITE-ELIGIBLE-DIAGNOSTIC.json` (`2026-09-08T20:11:16Z`).

| Event | Before | After | Multi-CORE? | Later hold |
|---|---|---|---|---|
| Iran airline sanctions | NO_SHARED_CORE | NO_SHARED_CORE | No | still no CORE |
| UK/FR/CA settlement ban | NO_SHARED_CORE | verified multi-CORE=1 | **Yes** | not evaluated (write/dominance off) |
| South Park rename | NO_SHARED_CORE | verified multi-CORE=1 | **Yes** | not evaluated |
| Hurricane Lowell | NO_SHARED_CORE | NO_SHARED_CORE | No | still no CORE |
| Canada retaliatory tariffs | NO_SHARED_CORE | verified multi-CORE=1 | **Yes** | not evaluated |
| Carney US-ties | NO_SHARED_CORE | verified multi-CORE=1 | **Yes** | not evaluated |
| Bombardier | NO_SHARED_CORE | NO_SHARED_CORE | No | still no CORE |

Live misses (not broadened):

- **Iran:** Hill lede is “Trump administration … sanctions … airlines” without “Treasury”; helper subject `Treasury` is not entailed on that lede. Fox has Treasury. Did not add administration≈Treasury.
- **Lowell:** Live Seattle Times lede no longer pairs storm name + rain in the first paragraph the same way as the investigation snapshot; CBS still splits on “while”. Did not add cross-sentence binding or category merge.
- **Bombardier:** unit tests recover CBS+Yahoo; live verified counter stayed 0. Did not loosen threat matching further.

## C. Counts

| Metric | Value |
|---|---|
| recovered | **4/7** |
| still NO_SHARED_CORE | **3/7** |
| new false admissions | **0** |
| safety regressions | **0** |

Unit suites: `v2-fact-equivalence-tests.ts`, `v2-fact-role-integrity-tests.ts`, `v2-fact-graph-integrity-tests.ts` — all PASS.

## Verdict

**PASS** (≥4/7 legitimate verified multi-CORE; all safety counters zero).

**Recommendation:** `RUN_FINAL_END_TO_END_DIAGNOSTIC`

This is the final extractor pass for the launch cycle. Do not add more helpers to chase the 3 live misses.
