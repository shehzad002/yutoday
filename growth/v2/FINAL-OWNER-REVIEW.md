# FINAL OWNER REVIEW — 12 READY

**Date:** 2026-09-08  
**Verdict:** **FAIL — DO NOT ENABLE**

No activation. No per-article polishing to inflate the batch.

---

## Safety (verified)

| Check | Status |
|---|---|
| Keepers | **67/67** (http200, canonical, sitemap) |
| `V2_AUTO_PUBLISH` | **false** |
| Dry-run | **true** (default) |
| Publish path | **unwired** (`publish_wiring_disabled_until_authorization`) |
| Publications | **0** |
| Old Vultr ingest | **not restarted** / stays off (`KEEP_MODE` / prior ops) |

---

## Launch bar after audit

| Bar | Result |
|---|---|
| Genuinely publishable READY ≥ 5 | **≈1** (fail) |
| Human PASS ≥ 90% of READY | **≈1–2 / 12 (≈8–17%)** (fail) |

---

## Article-by-article

| # | ID | Title | Human | Disposition | Fatal issues |
|---|---|---|---|---|---|
| 1 | `c_2819080e` | Israeli Operations in Gaza… | **FAIL** | HOLD | Sources are Kushner peace-talk piece + 2023 remains recovery — **not same event**. Body invents Nov 2023 ops timeline. Malformed CORE (`Gaza \| election \| israeli`). |
| 2 | `c_370b1b3c` | Harry loses 2024 legal challenge… | **FAIL** | HOLD | Sources are King Charles “private citizens” coverage — **wrong event** vs “lost legal challenge.” “Prince Meghan”; thin CORE (`following the \| announced \| announcement`). Internal link to Lindsay Clancy trial is **irrelevant** (link target exists but off-topic). |
| 3 | `c_3e6ddc3e` | Serbian PM Calls Belgrade Meeting… | **FAIL** | HOLD | Desk **CA** for Serbia story. Lead reduces “dissolve parliament” to empty “announced a call.” Malformed CORE (`However \| died_or_killed \| …demonstratio`). |
| 4 | `c_52866d73` | AfD Wins German Election in Saxony | **FAIL** | HOLD | Sources say **Saxony-Anhalt**; article says **Saxony** + **13%**. Reality ≈ **43.8%**. Category **business**. Multi-core built on `reported_figure \| confirmed \| 13`. |
| 5 | `c_53c5dfd8` | Jes Charged… Pacific Coast | **FAIL** | HOLD | Truncated name **Jes** (Jesús…). Garbled cast (Martin/Debra/Jake). Category **health**. Sources look mismatched (2026 trial + 2024 missing-bodies). |
| 6 | `c_5f456bcf` | Hurricane Lowell… Hawaii | **WEAK FAIL** | HOLD | Same-event sources OK; readable. Still: predicate `Hurricane Lowell \| won \| winds`; unsupported/uncertain **Category 5** claim; quality 86 believable but not clean enough for controlled activation. |
| 7 | `c_76f5dafe` | USMNT / Pochettino renewal | **PASS** | keep | Contract renewal confirmed by Guardian-class coverage. Some thin side details (youth pipeline wording) but headline/event/country broadly OK. Closest to publishable. |
| 8 | `c_7c0d9f28` | Canada Via Rail + trade | **FAIL** | HOLD | Mash of Via Rail procurement + tariff/insurance piece — **weak same-event**. CORE `Referring \| signed \| deals treated loosely`. |
| 9 | `c_c55e5982` | Israeli Strikes on Hezbollah… | **FAIL** | HOLD | Live-update soup (Hormuz + Hezbollah + Iran/SK). “News agency in **Al**”; 7 vs 12 staff contradiction. |
| 10 | `c_d9167bb9` | Bruce Campbell cancer | **FAIL** | HOLD | Quote fragments promoted to facts (`I won’t touch \| won \| 10-foot pole`; “Ernie Fall”; “Emma…Medford”). Unnatural prose. |
| 11 | `c_e8ab43f7` | Reserve Bank… Brazil | **FAIL** | HOLD | **Two events mashed**: RBA/bond-markets risk piece + Adelaide **COP31** loss. Title asserts false RBA “window in Brazil.” |
| 12 | `c_f942985c` | Lawes… Sanderson… Brive | **FAIL** | HOLD | Guardian source is **Sale** deal; article asserts **Brive**. “England banned Cowan-Dickie” unsupported. Malformed CORE (`Plus \| won \| …`). |

**Genuinely publishable after removals: 1** (Pochettino only).

---

## Systematic vs isolated?

### **SYSTEMATIC — root cause**

The owner note is confirmed and **not** limited to a few packets.

**Root cause chain:**

1. **Atomic fact extraction** still builds SPO from source sentences, then **over-clips** subjects/objects (5-token objects, stopword stripping) → truncated entities (`Jes`, `Saxony` vs Saxony-Anhalt).
2. **Predicate misassignment** via verb regex (`won` for winds; `died_or_killed` for protests; `election` as predicate).
3. **False multi-supported CORE** via number/entity spine merges (`reported_figure | confirmed | 13`) that are not real shared claims.
4. **Quote / clause fragments** stored as facts and rewritten into narrative.
5. **Writer** fluently reconstructs from broken SPO → articles that **pass originality + quality ≥85** while being **factually wrong or event-confused**.
6. **Same-event pairing** still too permissive for live blogs / multi-topic pages → dual-source packets that are not one story.

This is a **fact-graph / extraction / same-event** failure class, not an originality-detector false positive and not “fix one draft.”

Fixing individual READY files would hide the systemic defect. **Do not enable.**

---

## What is *not* the failure mode

- Originality detector: still working (0 derivative HOLDs; independent wording present).
- Keepers / publish / ingest: safe.
- Quality score ≥85: **not believable as a publish bar** — it does not catch wrong-event / wrong-number / truncated-entity failures.

---

## Required before any controlled activation

1. Fix SPO extraction (no fragment subjects; ban quote-as-fact; fix predicate lexicon; no number-only multi-core).
2. Harden same-event for live blogs / multi-topic pages.
3. Add human-style factual gates: entity integrity, numeric claim check against sources, title↔source entity match.
4. Re-run dry-run; re-audit until ≥5 clean READY and ≥90% human PASS.

---

## Final verdict

# FAIL — DO NOT ENABLE
