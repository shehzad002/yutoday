# FACT-RECALL RECOVERY — FINAL DRY RUN

**Date:** 2026-09-08  
**Verdict:** **FAIL — DO NOT ENABLE**

---

## Pre-writer validation (passed)

| Gate | Result |
|---|---|
| Replay 19 human-gold recall | **4/6 (67%)** ≥50% |
| Replay multi-CORE precision | **100%**, 0 false |
| Fresh 10 human-gold recall | **3/5 (60%)** |
| Fresh precision | **100%**, 0 false |
| A–L integrity | **16/16** |
| Keepers | **67/67** |

Reports: `FACT-RECALL-DIAGNOSIS.md`, `FACT-RECALL-RECOVERY.md`

---

## Full dry-run funnel

| Stage | Count |
|---|---|
| Discovered | 1500 |
| Country rejected | 607 |
| Same-event pass / reject | 51 / 48 |
| Two-source research | **18** |
| FACT_GRAPH_VALID → drafted | **2** |
| Originality pass/hold | 2 / 0 |
| Source-dominance HOLD | 2 |
| Quality pass (≥85) | 2 (avg 94) |
| READY | **2** |
| Human PASS | **0** |
| Human FAIL | **2** |
| Published | **0** |

AI cost: **~$0.0015** (2 writer calls)

---

## Human audit — READY articles

### 1. Russia Rejects German Allegations… — **HUMAN FAIL**

- Multi-CORE object mangled: `Russia | announced | measures Russia responsible attempted drone` → prose says Russia **asserted responsibility** for the Leipzig drone incident (inverted agency; Germany accused Russia; Russia **rejected**).
- Consulate agency confused (who closed whose mission).
- Date conflation (Sept 18 deadline vs announcement day).
- **Not publishable without factual correction.**

### 2. Green Party Gains in Brighton Conference Vote — **HUMAN FAIL**

- Packet is Polanski/Chowdhury nomination fight; headline invents “gains in Brighton conference vote.”
- False/nonsensical claims from bad COREs (“Thursday seat,” Chowdhury “flat in Hackney,” Polanski already “secured” Parliament).
- **Not publishable without factual correction.**

---

## Launch bar

| Requirement | Result |
|---|---|
| READY ≥ 5 | **FAIL (2)** |
| Human publishable ≥ 90% | **FAIL (0/2)** |
| Zero false CORE in READY | **FAIL** |
| Zero false multi-CORE | **FAIL** (mangled multi-CORE → false prose) |
| Quality ≥ 85 | PASS (94, 94) |
| Originality pass | PASS |
| FACT_GRAPH_VALID on READY | PASS (gate true; content still wrong) |
| Keepers 67/67 | PASS |
| 0 publications | PASS |

---

## Dominant bottleneck (ONE)

**Garbled / inverted CORE objects still reach the writer** — recall recovery got packets to `FACT_GRAPH_VALID`, but multi-supported COREs can still encode wrong agency/object (e.g. “Russia responsible” mash). Writer faithfully turns bad facts into fluent false prose.

Secondary: write-eligible volume still low (2/18) — recall improved vs 0, but not enough for READY≥5 even before human fails.

---

## Safety

AUTO_PUBLISH=false · publish unwired · Vultr off · 67 keepers · 0 publications

# FAIL — DO NOT ENABLE
