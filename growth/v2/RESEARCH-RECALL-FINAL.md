# Research recall / two-source yield — final report

**Verdict: FAIL — DO NOT ENABLE**

Date: 2026-09-07  
Nothing published. Keepers untouched.

---

## 1. Diagnosis (baseline dry-run)

`same_event_pass=22` counts **pair assessments**, not unique events.  
Unique events with ≥1 PASS: **18** → two-source OK: **4** (≈22% event conversion).

### Drop-off reasons (14 events that never became two-source)

| Reason | Count |
|--------|------:|
| NO_SECOND_CANDIDATE_REACHED_MERGE | 11 |
| SAME_EVENT_SECOND_REJECTED (true) | 2 |
| SAME_EVENT_SECOND_REJECTED (false neg: Gary Oldman) | 1 |

### Among the 4 two-source OK

| Event | Outcome | Class |
|-------|---------|-------|
| Jaguar 4,000 cuts | write HOLD: core_not_multi_supported | FALSE NEGATIVE fact merge |
| Moshiri blood cancer | write HOLD: core_not_multi_supported | FALSE NEGATIVE fact merge |
| Radiohead tour | draft originality HOLD (expr 0.637) | GENUINELY borderline derivative |
| Bogie triple murder | draft originality HOLD (expr 0.672) | GENUINELY borderline derivative; 2nd URL still Google wrapper |

Full breakdown: `growth/v2/RESEARCH-RECALL-DIAGNOSIS.md`

---

## 2. Fixes shipped (precision preserved)

### Atomic fact equivalence
- Outcome synonyms: cut/layoff/eliminate, announce/reveal/diagnose, sentence/jail
- Fixed `ban\w*` matching **band** → false `banned` predicates
- Number normalization (`4,000` ≡ `4000`)
- Sparse multi-supported CORE allowed (no filler-fact padding)
- Status/detail multi-outcome facts promoted to CORE for headline claims

### Core vs supporting / dominance
- Dominance weighted on exclusive CORE+detail, not background
- Primary + news OK when central claim is multi-supported

### Third-source fallback
- One bounded confirmation search when only one publisher page landed
- Prefer scrape-friendly hosts; RSS description only after same-event title+desc check and only as supplemental second evidence

### Same-event recall helpers (not threshold loosen)
- Better person-entity parse (strip Says/Claims/…) → Gary Oldman PASS in tests
- Place gate (Lebanon ≠ Gaza) on vs_cluster search hits
- Search candidates now carry RSS `description`

### Tests
- `v2-fact-equivalence-tests.ts` 5/5
- `v2-same-event-tests.ts` 14/14 (incl. Oldman, Moshiri)
- Originality / gates / resolver unchanged green

---

## 3. Originality (2 drafts)

**Do not lower originality thresholds.**  
Both drafts exceeded expression gates (0.637 / 0.672). Cause: thin / overlapping packets + writer tracking one narrative closely — improve packet diversity, not the detector.

---

## 4. Targeted validation runs

| Run | SE events | Merge PASS | Conversion | third recoveries | READY |
|-----|----------:|-----------:|-----------:|-----------------:|------:|
| 500/30 | 7 | 0 | **0%** | 0 | 0 |
| 800/40 | 10 | 0 | **0%** | 0 | 0 |
| 600/35 (post extract fallback) | 10 | 0 | **0%** | 0 | 0 |

Target was **≥50%** SE→two-source. **Not met.**

Live bottleneck now: candidates reach merge more often but still fail extraction or same-event pairing in this news cycle; third-source searches fire (39–45) with **0 recoveries**.

Per instructions: **no full 1600 dry-run** after failed targeted yield.

---

## 5. Safety

| Check | Status |
|-------|--------|
| Keepers | 67/67 HTTP/canonical/indexable/sitemap |
| Keeper edits | 0 |
| Publications | 0 |
| AUTO_PUBLISH | false |
| saveArticle | unwired |
| Vultr ingest | not restarted |

---

## Why FAIL

Fact-merge false negatives (Jaguar/Moshiri) and entity parse (Oldman) are fixed in tests.  
**Live two-source yield did not improve** to the ≥50% bar. READY remains 0 on targeted runs.

Do not enable publishing.
