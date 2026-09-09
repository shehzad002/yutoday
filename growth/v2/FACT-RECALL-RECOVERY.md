# FACT-GRAPH RECALL RECOVERY

**Date:** 2026-09-08  
**Verdict (pre-writer):** Recall improved with precision preserved. Proceed to writer + dry-run.

---

## 1. Diagnosis (19 packets)

See `growth/v2/FACT-RECALL-DIAGNOSIS.md` and `growth/v2/fact-recall-diagnose/`.

| Class | n |
|---|---|
| NO_CORE_EXTRACTED | 6 |
| PREDICATE_EQUIVALENCE_MISS | 5 |
| OTHER (event_purity) | 4 |
| SOURCE_INDEPENDENCE | 3 |
| ENTITY_MISMATCH | 1 |

Human-gold YES with genuine shared CORE: **6**. Real no-shared / wrong pair: **≥8**.

---

## 2. Fixes (narrow, precision-preserving)

| Defect | Fix |
|---|---|
| `warned` demoted to status | Official weather warnings → CORE |
| Bad subjects / title entities | Prefer event entities; truncate title spans; surname passage match |
| No max-common claim | `projectMaximumCommonClaim` + dual-passage entailment |
| Warning / royal status merge | Passage-anchored warned + non-working status equivalence |
| Quote appositives blocking SPO | Soften `isQuoteSentence`; reject adjective quotes as subjects |
| Award verbs | receive / present / award |
| Contract “agreeing” | agree + contract → signed |
| Date day as quantity | Mask calendar dates in `extractNumbers` |
| `charged toward` ≠ criminal charge | → `confronted`; accident reject for motion charge |
| detain ≠ arrest | Separate `detained` vs `arrested` |

**Unchanged:** FACT_GRAPH_VALID thresholds, event purity floor, originality, quality 85, writer anti-derivation, publish path, keepers.

Adversarial A–L: **16/16** still PASS.

---

## 3. Replay same 19

| Metric | Result |
|---|---|
| Human-gold recovered | **4 / 6 (67%)** ≥ 50% |
| FACT_GRAPH_VALID | 4 |
| Audited multi-CORE | 4 |
| Materially false multi-CORE | **0** |
| CORE precision | **100%** ≥ 95% |

Recovered: Hurricane Lowell warning; Charles/Harry non-working; South Park Emmy; Ellen Burstyn Golden Lion.

Still missed gold: Pochettino deal; Lawes Sale signing.

---

## 4. Fresh ~10 packets (stop before write)

| Metric | Result |
|---|---|
| Researched | 10 |
| Human-gold YES | 5 |
| Recovered | **3 / 5 (60%)** |
| FACT_GRAPH_VALID | 3 |
| False multi-CORE | **0** |
| Precision | **100%** |

Recovered: Russia closes German consulate; Amy Acton confrontation; Ecclestone detained in Portugal.

Correctly blocked real mismatches (Witkoff/drones, Iran/Canada tariffs, Healey dual identity, Arsenal title mismatch).

---

## 5. Safety

AUTO_PUBLISH=false · publish unwired · Vultr off · 67 keepers · 0 publications (this pass).

---

## Next

Writer on FACT_GRAPH_VALID packets (unchanged writer) → full dry-run with launch bar READY≥5 + human ≥90%.
