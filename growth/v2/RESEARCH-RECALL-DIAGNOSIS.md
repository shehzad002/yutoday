# Research recall diagnosis — same-event PASS → two-source OK

**Run:** fresh dry-run 1600 discover / 55 research  
**Stats:** same_event_pass=22 (pair assessments), two_source_ok=4, READY=0

Note: `same_event_pass` counts individual PASS assessments (`vs_cluster` + `vs_anchor`), not unique events.  
Unique events with ≥1 PASS: **18**. Of those, **4** reached two-source OK → **14 event drop-offs**.  
Assessment-level drop-off 22−4=18 matches the user framing when counting PASSes that never land in a two-source packet.

---

## Funnel

| Stage | Count |
|-------|------:|
| Same-event PASS assessments | 22 |
| Events with ≥1 SE PASS | 18 |
| Events with vs_anchor (merge) PASS | 4 |
| two_source_ok (research.ok) | 4 |
| Drafts written | 2 |
| READY | 0 |

---

## Why SE PASS did not become two-source OK

### A. Events with only vs_cluster PASS (no second same-event source) — 14

| Reason code | Count | Notes |
|-------------|------:|-------|
| NO_SECOND_CANDIDATE_REACHED_MERGE | 11 | First source accepted; no later candidate reached vs_anchor (extraction fail / thin / off-topic prefilter / family dedupe). Logged as `HOLD_NEED_MORE_SOURCES` or `:off_topic`. |
| SAME_EVENT_SECOND_REJECTED | 3 | Second page reached merge gate and failed same-event. |

**SAME_EVENT_SECOND_REJECTED detail:**
| Event | Second title | Human | Class |
|-------|--------------|-------|-------|
| Gary Oldman / Bond cast | Gary Oldman Claims James Bond Has Been Cast… | **Same event** | FALSE NEGATIVE (entity parse: “Gary Oldman Says”) |
| Iran/Qatar Gulf security | Iran restricted zone in the Gulf | Different event | REAL REJECT |
| Israeli strikes Lebanon | Israeli strikes Gaza / Lebanon town mix | Cluster wrongly anchored on Gaza first | REAL REJECT of Gaza≠Lebanon; vs_cluster false positive earlier |

**NO_SECOND_CANDIDATE_REACHED_MERGE (11):** Germany ICJ, Hamilton/Ferrari, 9/11 feature, 49ers/MCG, IBAC reform, Nielsen/Beckham, Typhoon Saudel, Solomon Islands aid, Sydney dogs, Iran tanker retaliation, Pietersen coaching — first page OK; search/extract never delivered a second same-event publisher page.

### B. Events with merge PASS (two-source OK) but not READY — 4

| Event | After research | Reason code | Human |
|-------|----------------|-------------|-------|
| Jaguar Land Rover 4,000 cuts | RESEARCH_MORE:core_not_multi_supported multi=0 | ATOMIC_FACT_MERGE_FAILED / NO_SHARED_CORE_FACT | FALSE NEGATIVE — both confirm JLR cutting ~4000 jobs |
| Maryam Moshiri blood cancer | RESEARCH_MORE:core_not_multi_supported multiCore=0,multi=1 | ATOMIC_FACT_MERGE_FAILED | FALSE NEGATIVE — same diagnosis announcement |
| Radiohead AU tour | Draft → originality HOLD | (cleared two-source; later ORIGINALITY) | Usable packet; writing tracked sources too closely |
| Bogie triple murder sentence | Draft → originality HOLD | (cleared two-source; later ORIGINALITY) | Usable packet; second URL still Google wrapper |

### C. Counts by reason (event-level, drop-offs from SE→two-source)

| Reason | Count |
|--------|------:|
| NO_SECOND_CANDIDATE_REACHED_MERGE | 11 |
| SAME_EVENT_SECOND_REJECTED (true) | 2 |
| SAME_EVENT_SECOND_REJECTED (false neg) | 1 |
| ATOMIC_FACT_MERGE_FAILED (among the 4 that *did* two-source, blocking READY path before write) | 2* |

\*Jaguar/Moshiri *did* count as two_source_ok in pipeline stats, then failed at write-time fact dominance. Included for completeness of “why not READY”.

**Assessment-level view (22 PASSes):** most “extra” PASSes are vs_cluster tautologies (cluster title vs first scrape of same URL/title) that never pair with a second independent page.

---

## Manual notes — false negatives vs real failures

**FALSE NEGATIVE — fact merge:** Jaguar, Moshiri. Synonym outcomes (cut/layoff) and diagnosis wording not normalized to one core claim.

**FALSE NEGATIVE — same-event:** Gary Oldman Bond cast pair (0.24) — person entities mangled by Title-Case headline parsing.

**FALSE POSITIVE — vs_cluster:** Lebanon cluster accepted Gaza strike page (garbage multi-word “entities”).

**REAL RESEARCH FAILURE:** 11 events never found a second extractable same-event publisher page within the candidate budget.

**ORIGINALITY (2 drafts):** expressionOverlap 0.637 / 0.672 — above 0.62 gate. **GENUINELY borderline derivative** given thin/overlapping packets (Bogie second source still Google RSS URL). Do **not** lower originality thresholds; improve packet diversity and stop `ban\w*` matching **band**.

---

## Fix plan (precision-preserving)

1. Fix predicate bug `ban\w*` → band  
2. Stronger atomic fact equivalence (layoff/cut/eliminate, numbers, aliases)  
3. Core vs supporting for dominance / multi-support gate  
4. One bounded third-source search when 1 solid source + high spine confidence  
5. Better person-entity parsing for same-event (Oldman/Bond)  
6. Harder vs_cluster entity gate (block Gaza-on-Lebanon)  
7. Persist drop-off reason codes on clusters  
