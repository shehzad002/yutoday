# POST-RESEARCH FAILURE DIAGNOSIS

**Scope:** Exact dry-run that produced 19 two-source research packets → 1 READY.  
**Mode:** Diagnostic only — no thresholds, gates, retrieval, keepers, or publish changes.

---

## Safety confirm

| Check | Status |
|---|---|
| Keepers | **67/67** unchanged |
| Publications | **0** |
| `AUTO_PUBLISH` / `V2_AUTO_PUBLISH` | **false** |
| Publish path | blocked by dry-run (`publish_blocked:DRY_RUN=true`) |
| Vultr ingest | not restarted / stays off |

---

## Funnel

| Stage | Count |
|---|---:|
| Two-source research packets | 19 |
| Drafts generated | 15 |
| Write-stage fails (researched, no draft) | 4 |
| Validation failures among drafts | 14 |
| Originality HOLDs | 9 |
| READY | 1 |
| Failed to READY | **18** |

---

## 1. Trace — all 19 packets

### A. Drafted (15)

| # | Event | Country | Cat | Indie | multi/core | Dom | Draft | Q | Orig | Final | Exact failure |
|---|---|---|---|---:|---|---:|---|---:|---:|---|---|
| 1 | Courtney Lawes returns to England squad… | INTL | sports | 2 | 2/1 | 0.58 | YES | 92 | 81 | **READY** | — |
| 2 | Hurricane Lowell Approaches Western Hawaii… | INTL | — | 2 | 3/1 | 0.56 | YES | 70 | 54 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 3 | Harry loses 2024 legal challenge… | — | — | 2 | 3/1 | 0.71 | YES | 70 | 63 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 4 | Israeli Airstrikes Kill 12 in Southern Lebanon… | — | — | 2 | 3/2 | 0.53 | YES | 70 | 51 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 5 | Warriors' Eden Park Move… | — | — | 2 | 1/1 | 0.62 | YES | 70 | 59 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 6 | AfD secures automatic control of Saxony-Anhalt… | — | — | 2 | 3/2 | 0.52 | YES | 70 | 56 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); expr 0.71 |
| 7 | Trump’s 2026 Greenland oil project… | — | — | 2 | 2/1 | 0.78 | YES | 69 | 61 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); SOURCE_DOMINANT flag |
| 8 | Joey Barton appears via video link… | — | — | 2 | 1/1 | 0.69 | YES | 70 | 51 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 9 | UK to Ban Trade with Illegal Israeli Settlements | — | — | 2 | 3/2 | 0.60 | YES | 70 | 58 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 10 | Iran Strikes Strait of Hormuz… | — | — | 2 | 2/2 | 0.52 | YES | 70 | 54 | HOLD | `HOLD_SOURCE_DERIVATIVE` (+ dep); Q capped 70 |
| 11 | Aston Villa Midfield Focus… | — | — | 2 | 3/**0** | 0.55 | YES | 70 | 86 | HOLD | `HOLD_CORE_NOT_MULTI_SUPPORTED` |
| 12 | Global Summer Box Office Hits Record $4.76B | — | — | 2 | 2/**0** | 0.50 | YES | 70 | 79 | HOLD | `HOLD_CORE_NOT_MULTI_SUPPORTED` |
| 13 | Bernie Ecclestone detained… | — | — | 2 | 3/2 | 0.75 | YES | 75 | 83 | REJECTED | `quality_below_threshold:75` (dom≥0.75 pressure) |
| 14 | Russia orders closure of German consulate… | — | — | 2 | 3/2 | 0.60 | YES | 83 | 72 | REJECTED | `quality_below_threshold:83` only |
| 15 | Syrian nuclear reactor construction completed… | — | — | 2 | 3/1 | 0.55 | YES | 82 | 63 | REJECTED | `quality_below_threshold:82` only |

### B. Researched OK → write failed (4)

| # | Event | Country | Cat | SE pass | Failure class | Exact detail |
|---|---|---|---|---:|---|---|
| 16 | Is Polymarket Legal in California?… | US | sports | 2 | INSUFFICIENT_FACTS | `RESEARCH_MORE:core_not_multi_supported:multiCore=0,multi=0` |
| 17 | Witkoff touts 'substantive progress'… | UK | politics | 2 | INSUFFICIENT_FACTS | `RESEARCH_MORE:core_not_multi_supported:multiCore=0,multi=2` |
| 18 | Bond market increases risks… ABC News Australia | AU | politics | 2 | TITLE_FACT | `HOLD_TITLE_FACT_CONTRADICTION:lost_vs_won` |
| 19 | Coming up in the Commons 7-11 September | UK | politics | 3 | INSUFFICIENT_FACTS | `RESEARCH_MORE:core_not_multi_supported:multiCore=0,multi=0` |

---

## 2. Originality HOLDs — human review (9)

Detector hard gate (unchanged):  
`holdSourceDerivative` if **expression n-gram ≥ 8** OR **expr ≥ 0.62** OR structure-copy OR fingerprint OR (text≥0.85 & expr≥0.4).

| Event | Detectors triggered | Human class | Notes |
|---|---|---|---|
| Hurricane Lowell | **n-gram ≥8** (primary); SOURCE_DEPENDENT | **TRUE_DERIVATIVE** | Lifted color: “rip current conditions across many of the hawaiian islands”; “prepare for heavy rains flooding…” |
| Harry security | **n-gram ≥8**; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** | Lifted: “government body's decision to downgrade his security detail”; bio run Archie/Lilibet |
| Israel/Lebanon 12 killed | **n-gram ≥8**; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** (wire rewrite) | Expr only 0.41 but gate fired; reads as AP-style reconstruction. Re-fetch showed fewer literal 8-grams — still not unavoidable-name FP |
| Warriors Eden Park | **n-gram ≥8**; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** + **EXCLUSIVE_SOURCE_DETAIL** | Crowd record “47 363 … 1988 world cup”; player-name chains from SMH |
| AfD Saxony-Anhalt | **expr ≥0.62** (0.71); textSim 0.91; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** | Near-total paraphrase of wire narrative |
| Greenland oil / Canada tariffs | **n-gram ≥8**; SOURCE_DEPENDENT; SOURCE_DOMINANT (0.78) | **TRUE_DERIVATIVE** + **SOURCE_DOMINANCE** | Trump color “ripping off the united states…”; JD Vance Maine aside |
| Joey Barton | **n-gram ≥8**; SOURCE_DEPENDENT; finger 0.23 | **TRUE_DERIVATIVE** / partial **FACT_ORDER** | Court calendar prose + “grievous bodily harm with intent” (legal stock phrase mixed with real lifts) |
| UK settlements ban | **n-gram ≥8**; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** | Distinctive rhetoric: “will not acquiesce in the destruction of the two-state solution” |
| Iran / Hormuz | **n-gram ≥8**; SOURCE_DEPENDENT | **TRUE_DERIVATIVE** | Ceasefire commitment phrasing; Khamenei accusation runs |

### Originality class counts

| Class | Count |
|---|---:|
| TRUE_DERIVATIVE | **9** |
| FALSE_POSITIVE (clear) | **0** |
| SOURCE_DOMINANCE (co-factor) | 1 (Greenland; Bernie near-miss also dom-flagged) |
| EXCLUSIVE_SOURCE_DETAIL (co-factor) | 1 (Warriors) |
| TITLE_ONLY | 0 |
| SPARSE_FACT_EXPRESSION (as sole cause) | 0 |

**Verdict on detector:** Not systematically false-positive on names/dates alone. Overlap includes distinctive source phrasing, wire color, and exclusive details. **Do not loosen originality thresholds.**

---

## 3. Root cause of TRUE_DERIVATIVE

| Cause | Applies? |
|---|---|
| **Writer behavior** (reconstructing source narrative / lifting phrasing) | **Primary — all 9** |
| One source dominating research packet | Co-factor on Greenland (0.78), Harry (0.71), Joey (0.69) |
| Too few independent facts | Not primary (most have multi≥2, core≥1) |
| Atomic facts retaining expressive wording | Possible secondary — facts may seed expressive fragments into the writer |
| Exclusive details | Warriors numbers/names; Greenland asides |
| Prompt behavior | Likely — writer mirrors first-source paragraph progression |

Genuine derivation must be solved by **writing / prompting / fact packaging**, not by weakening the detector.

---

## 4. False positives

No clear case where overlap was *only* unavoidable names/orgs/dates/scores.  
Partial caveat: Joey Barton includes stock legal wording (“grievous bodily harm with intent”) which is necessary terminology — but the HOLD is still justified by other expressive lifts and schedule phrasing.

**Do not globally loosen thresholds.**

---

## 5. Validation failures (non-originality)

Among 14 draft validation failures + 4 write fails:

| Class | Count | Where |
|---|---:|---|
| ORIGINALITY / SOURCE_DERIVATIVE | **9** | draft HOLDs |
| INSUFFICIENT_FACTS / CORE_NOT_MULTI | **5** | 2 drafts + 3 write-stage |
| QUALITY_BELOW_85 (no originality critical) | **3** | Bernie 75, Russia 83, Syria 82 |
| TITLE_FACT | **1** | Bond market write-fail |
| SOURCE_DOMINANCE (as sole fail) | **0** | (flagged but not sole stopper) |
| UNSUPPORTED_CLAIM | 0 | |
| COUNTRY | 0 | |
| CATEGORY | 0 | |
| SEO | 0 | |
| FACT_CONFLICT (post-research) | 0 | (title_fact is the contradiction form) |

Note: originality HOLDs also force `quality_below_threshold:70` via hard cap — Q≤70 is a **consequence**, not an independent root cause for those 9.

---

## 6. Dominant bottleneck

| Failure class | Count | True system failure? | False positive? | Narrow fix | Expected READY recovery |
|---|---:|---|---|---|---|
| **Writer SOURCE_DERIVATIVE** | 9 | Yes — drafting lifts source expression | No | Writer/prompt: ban distinctive 6–8+ word source runs; rewrite wire color; diversify source order | **+3 to +5** if ⅓–½ clear |
| CORE_NOT_MULTI_SUPPORTED | 5 | Yes — research/write fact graph | No | Ensure ≥1 multi-supported *core* fact before/during write; better core labeling | **+1 to +2** |
| QUALITY_BELOW_85 only | 3 | Soft — near miss | N/A | Writer independent framing (Russia/Syria 82–83); reduce dom on Bernie | **+1 to +2** |
| TITLE_FACT contradiction | 1 | Yes — title/fact mismatch | Possible noisy antonym | Title generation aligned to confirmed facts | **+0 to +1** |

### Smallest fix set to reach READY ≥ 5 from these 19

1. **Primary (required):** Writer anti-derivation pass — stop reconstructing first-source prose (addresses 9).  
2. **Secondary:** Core multi-support before draft accept (addresses 5).  
3. **Optional polish:** Near-miss quality drafts already at 82–83 need only better framing, not threshold cuts.

**Do not** loosen originality, quality 85, or same-event.

---

## 7. Recommended next narrow fix (do not implement in this pass)

**Fix writer expression leakage** (prompt + optional post-draft phrase-overlap rewrite loop against source clean text), keeping originality gates exactly as they are.

Success metric for next pass: convert enough of the 9 derivative HOLDs + 1–2 near-miss quality drafts that **READY ≥ 5** on a fresh dry-run of similar research yield, with human READY PASS ≥ 90% and quality ≥ 85, still 0 publications.

---

## Artifacts

- `growth/v2/POST-RESEARCH-DIAG-RAW.json`
- `growth/v2/POST-RESEARCH-NGRAMS.json`
- `growth/v2/POST-RESEARCH-DIAGNOSIS.md` (this file)

**POST-RESEARCH DIAGNOSIS COMPLETE**
