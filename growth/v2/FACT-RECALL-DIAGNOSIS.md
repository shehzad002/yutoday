# FACT-GRAPH RECALL DIAGNOSIS (19 packets)

**Date:** 2026-09-08  
**Mode:** Diagnose only first — no integrity gates weakened.  
**Artifacts:** `growth/v2/fact-recall-diagnose/` · `scripts/v2-fact-recall-diagnose.ts`

---

## Class counts (system)

| Class | n |
|---|---|
| NO_CORE_EXTRACTED | 6 |
| PREDICATE_EQUIVALENCE_MISS | 5 |
| OTHER (mostly event_purity) | 4 |
| SOURCE_INDEPENDENCE (re-research fail) | 3 |
| ENTITY_MISMATCH | 1 |
| **Total** | **19** |

All 16 re-researched packets: `FACT_GRAPH_VALID=false`. 0 verified multi-CORE.

---

## Human gold standard

| # | Packet | Human shared CORE? | Canonical claim (if YES) | Why system missed |
|---|---|---|---|---|
| 1 | Hurricane Lowell / Hawaii | **YES** | Hurricane warning issued for Kauai & Niihau as Lowell approaches | `warned` forced to **status**; subjects Lowell vs Oahu → ENTITY_MISMATCH; no max-common projection |
| 2 | Canada retaliatory tariffs | **NO** | — | Source A = US auto tariffs; B = Sapporo beer move. Real mismatch |
| 3 | Nunes / Man City transfer | **NO*** | — | Sources are City–Porto lineup; title event ≠ sources. Purity correctly low |
| 4 | Kushner / Gaza elections | **NO** | — | B = Gaza remains recovery. Purity correctly blocks |
| 5 | Charles / Harry non-working | **YES** | Harry & Meghan remain non-working royals after UK return (King Charles letter) | Extraction grabs `signed` (letter) / `settled`; misses remain/confirm claim |
| 6 | South Park Emmy | **YES** | South Park won Emmy Outstanding Animated Program | Subject = “President Donald Trump Sunday” vs category name — ENTITY_MISMATCH |
| 7 | The Drop review | **NO** | — | Review vs premiere date; soft feature, no hard shared CORE |
| 8 | Ellen Burstyn Venice | **YES** | Burstyn received Golden Lion lifetime award at Venice (Gyllenhaal presented) | Missing receive/present verbs; purity hit by related-link scrape noise |
| 9 | Pochettino rising talents | **YES** | Pochettino signed/extended deal through 2030 World Cup | A has `signed`; B extracts `cut` from elimination loss — extraction miss |
| 10 | Fox / bird flu | n/a | — | Re-research SOURCE_INDEPENDENCE |
| 11 | Australia politics live | **NO** | — | Live-blog dual topic; purity blocks |
| 12 | Oil / Hormuz | **NO** | — | Live updates; A/B different threads |
| 13 | UK ban settlements | **NO** | — | A = Miliband UK policy; B = Netanyahu E1 signing |
| 14 | Polanski Green seat | **NO** | — | B = French Makerfield/Burnham piece |
| 15 | Lucy Darling / Hendrix | **YES†** | Hendrix built touring business around Lucy Darling | Near-duplicate syndication; only sidebar multi-merged; soft feature verbs |
| 16 | Whalefall | n/a | — | Re-research fail |
| 17 | Commons schedule | n/a | — | Re-research fail |
| 18 | Stolen Generations | **NO** | — | B = NAIDOC knowledge survey |
| 19 | Courtney Lawes | **YES** | Lawes signed one-year Sale deal after Brive; England eligibility angle | A extracts `England\|won`; B `England\|signed` — subject should be Lawes |

\*Sources agree with each other on Porto, not with packet title.  
†Syndication-heavy; independence questionable even if claim true.

**Human-gold YES:** 6 clear (Hurricane, Charles/Harry, South Park, Ellen, Pochettino deal, Lawes). Lucy optional.

**Real lack of support / wrong pairing:** ≥8 of 19 — not fixable by equivalence alone.

---

## Separation

| Bucket | n | Action |
|---|---|---|
| SYSTEM recall failure on true shared CORE | ~6 | Narrow fixes |
| REAL_NO_SHARED / wrong pair / live-blog | ~8–10 | Leave blocked |
| Re-research flaky | 3 | Out of scope |

---

## Proven systematic defects (only these are in scope)

1. **`warned` demoted to status** → weather warnings never become CORE.
2. **Subject selection** prefers wrong capitalized spans over event entities (`Trump Sunday`, category names, `England` vs `Lawes`).
3. **No maximum-common-claim projection** when subjects differ but both passages entail the same outcome (Kauai/Niihau warning; Emmy win).
4. **Missing / misfired predicates** for remain/non-working, receive/present award, confirm; `signed` from “letter signed” hijacks royal status.
5. **No subject↔object inversion** for award wins (`X won Y` ≡ `Y won by X` only when event entity anchors).
6. **Predicate accidents** (`won` / `cut` from unrelated clauses) still produce competing single-source COREs that never merge.

**Not in scope (would broaden beyond narrow recall):** loosening event purity, same-event matching, or accepting live-blog dual topics.

---

## Next step

Implement **only** defects 1–5 (+ safer common-claim entailment on both passages).  
Replay the same 19. Target: ≥50% of human-gold recovered with ≥95% CORE precision and 0 false multi-CORE.
