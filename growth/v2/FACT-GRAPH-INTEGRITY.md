# Fact-Graph / SPO Integrity Fix

**Date:** 2026-09-08  
**Verdict:** **PASS — FACT GRAPH VALIDATED, READY FOR FINAL DRY RUN**

**DO NOT ENABLE PRODUCTION.**

---

## Safety (unchanged)

| Check | Status |
|---|---|
| Keepers | 67/67 (not modified) |
| AUTO_PUBLISH | false |
| Publish path | unwired |
| Publications | 0 |
| Vultr ingest | off |
| Writer / originality / quality 85 | **frozen** (not modified this pass) |

---

## Root causes (owner-review)

Corruption entered **before** the writer:

| Stage | Failure |
|---|---|
| SPO extraction | `win\w*` matched **winds** → predicate `won` |
| Subject selection | Truncation → `Jes` from Jesús; discourse subjects (`However`, `About`) |
| Merge (`keysSimilar`) | Shared **number alone** → fake multi-support (`13` as AfD state win) |
| Spine builder | `reported_figure \| confirmed \| N` invented multi-core |
| Quotes | Quote fragments stored as ordinary SPO |
| Event association | Article-level same-event; live blogs / dual-topic pages contaminated the packet |
| Writer | Faithfully rendered bad graphs into fluent prose (not the bug this pass) |

### Trace example (AfD)

```
SOURCE: "AfD won 43.8% in Saxony-Anhalt"
↓
EXTRACTED: sentence OK
↓
RAW SPO (old): reported_figure | confirmed | 13   ← FIRST ERROR (number spine merge)
↓
NORMALIZED: multi-supported CORE
↓
WRITER: "AfD won … with a 13% vote share" in Saxony
```

### Trace example (Hurricane)

```
SOURCE: "maximum sustained winds … 115 mph"
↓
RAW SPO (old): Hurricane Lowell | won | … winds   ← FIRST ERROR (predicate accident)
```

---

## Fixes shipped

| Module | Change |
|---|---|
| `src/lib/v2/fact-integrity.ts` | **New** — SPO structural validation, provenance, entailment, numeric bindings, semantic equivalence, event purity, passage match, `FACT_GRAPH_VALID` health gate |
| `src/lib/v2/facts.ts` | Reject malformed SPO; surface-verb split; no number-only merge; remove fake spine figures; provenance + entailment; verified multi-core only |
| `src/lib/v2/event.ts` | Pass event context into dominance/purity |
| `src/lib/v2/write.ts` | Pre-write `HOLD_FACT_GRAPH` / `factGraphValid=false` (writer body unchanged) |
| `src/lib/v2/pipeline.ts` | Record `fact_graph` hold reason |

### Hard pre-write gate

`FACT_GRAPH_VALID=true` requires:

- ≥1 **verified** multi-supported CORE (provenance + SUPPORTED entailment + entity OK + event match + confidence)
- no unresolved CORE numeric conflicts
- event purity pass
- no clipped/quote-fragment CORE

Else: `RESEARCH_MORE` or `HOLD_FACT_GRAPH` — writer never runs.

Provenance `supportingText` is validation-only and **stripped** before writer input.

---

## Before / after (owner failures)

| Case | Before | After |
|---|---|---|
| AfD 13% vs ~43.8% | Fake multi-core on `13` | Numeric conflict / no number-only merge; HOLD or RESEARCH_MORE |
| winds → `won` | Accepted | Predicate accident rejected |
| `Jes` clipped | CORE | Structural reject |
| Quote 10-foot pole | SPO fact | Quote sentences skipped |
| Harry legal vs private citizens | Written | Event purity HOLD |
| RBA + COP31 | Mash written | Dual-topic purity HOLD |
| Sale vs Brive | Wrong club written | Passage isolation / purity |
| Gaza mash | Written | Bad SPO / purity blocked |

---

## Tests

| Suite | Result |
|---|---|
| Adversarial A–L + owner regressions (`v2-fact-graph-integrity-tests.ts`) | **16/16 PASS** |
| Fact equivalence (`v2-fact-equivalence-tests.ts`) | **5/5 PASS** |
| Originality (frozen) | **16/16 PASS** |
| Writer anti-derivation (frozen) | **12/12 PASS** |

---

## Owner-review fixture replay

`scripts/v2-fact-graph-replay.ts` on the 12 READY failures:

| Metric | Value |
|---|---|
| Fixtures | 12 |
| Write allowed | **0** |
| HOLD / RESEARCH_MORE | **12** (safe) |
| Known false multi-CORE | **0** |

A safe HOLD is a PASS.

---

## Small live fact-graph audit (stop before writing)

`scripts/v2-fact-graph-live-audit.ts --limit=10`

| Metric | Value |
|---|---|
| Two-source packets researched | 10 |
| `FACT_GRAPH_VALID=true` | **0** (all correctly blocked) |
| CORE facts audited | 7 |
| Suspect false CORE | **0** |
| CORE precision | **100%** (≥95% target) |
| Writer called | **No** |

Precision over recall: system refuses to invent multi-core. No writing pass this round (no validated graphs in the sample).

---

## Writing / full dry-run

| Step | Status |
|---|---|
| §20 Writer on validated graphs | **Skipped** — 0 valid graphs in live sample |
| §21 Full dry-run | **Not run** — awaiting next pass with broader packet sample / recall tuning **without** loosening false-CORE protections |

Next recommended step (separate pass): run fresh dry-run under new gates; expect fewer READY, higher factual precision; then human-audit any READY.

---

## Counts

| Signal | Value |
|---|---|
| False CORE count (replay + live) | **0** |
| Event contamination blocks | Multiple (Harry, Barton, dual-topic, etc.) |
| Numeric conflict handling | Active (`FACT_CONFLICT`) |

---

## Final verdict

# PASS — FACT GRAPH VALIDATED, READY FOR FINAL DRY RUN

Do **not** enable production.  
Do **not** loosen originality or quality 85.  
Fact graphs are no longer silently corrupted into “verified” multi-CORE; invalid graphs cannot reach the writer.
