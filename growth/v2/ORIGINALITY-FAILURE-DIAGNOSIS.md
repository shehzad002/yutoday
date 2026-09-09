# YuToday V2 — originality failure diagnosis (12/12 HOLD)

**Date:** 2026-09-07  
**Scope:** Diagnostic only. No thresholds changed. No regenerations. No publishing.  
**Artifacts:** `growth/v2/dry-run/hold/draft_*.json`

---

## Executive answer

**A and B both apply.**

| Class | Count |
|-------|------:|
| Genuinely derivative (expression and/or single-source rewrite) | **8** |
| Originality false positives (bag-of-words / shared facts) | **2** |
| Mixed (real issues + metric FP) | **2** |
| Source-dominance failures (usable facts almost entirely one publisher) | **12** |
| Exclusive-reporting dependence | **4** |
| Writer received full source articles in prompt | **NO** |
| Writer received source **sentences** labeled as “facts” | **YES (FLAG)** |
| Fact ordering inherited from source scrape order | **YES (often)** |

**Primary root cause:**  
`confirmedFacts` are mostly **verbatim scraped sentences**, not atomic facts. The writer is told to synthesize those sentences, then originality compares the draft to the **same full source paragraphs** using **token Jaccard/cosine** (`textSimilarity ≥ 0.55` fired on **all 12**). That metric cannot tell “shared news facts” from “copied expression.” Separately, research still allows **primary-only** packets through (`primaryPlusNews`), so 6/12 drafts are single-source by construction.

**Final verdict:**

# MIXED FAILURE — BOTH WRITING AND DETECTOR REQUIRE CHANGES

---

## Gate mechanics that fired (all 12)

From `assessOriginality` (`src/lib/v2/originality.ts`):

```
HOLD_SOURCE_DERIVATIVE if:
  dominant_source_ratio ≥ 0.42
  OR textSimilarity ≥ 0.55
  OR longestCommonNgram ≥ 8
  OR (textSimilarity ≥ 0.4 AND structureSimilarity ≥ 0.5)

HOLD_SOURCE_DEPENDENT if:
  HOLD_SOURCE_DERIVATIVE
  OR (textSimilarity ≥ 0.48 AND ≤1 source text)
```

| Trigger | Drafts hit |
|---------|----------:|
| `textSimilarity ≥ 0.55` | **12 / 12** |
| `lcp ≥ 8` | 7 / 12 |
| `title` derivative | 1 / 12 |
| `dominant_source_ratio ≥ 0.42` | **0 / 12** |
| structure≥0.5 combo | 0 / 12 |
| single-source dependence path | 6 / 12 |

**Critical:** `dominant_source_ratio` never crossed 0.42. Every hold was driven by **bag-of-words textSimilarity** and/or **8-gram overlap** and/or single-source rule—not by the “one publisher owns the trigrams” ratio.

---

## Writer input path (section 3)

```
research.cleanBySource (full cleaned paragraphs)
        ↓
buildEventObject → sentenceFacts()  // splits paragraphs into 55–280 char SOURCE SENTENCES
        ↓
formatEventForWriter(event)         // prompt lists those sentences as CONFIRMED_FACTS
        ↓
Mistral write
        ↓
validate: assessOriginality(draft vs research.cleanBySource full paragraphs again)
```

| Expected writer input | Actual |
|-----------------------|--------|
| Atomic confirmed facts | Mostly **full source sentences** (~87% of claims length >80 chars) |
| Attribution map | Partial (sourceIds on claims) |
| Safe quotes | Present when regex finds them |
| Full source article prose in prompt | **Not** pasted as articles |
| Source sentence prose in prompt | **YES — FLAG** |

So: the pipeline *claims* “structured facts, not full articles,” but **facts ≈ unprocessed expression from sources.**

---

## Fact order (section 4)

`sentenceFacts` takes sentences **in scrape order** (first 8 per source). Multi-source sort prefers multi-supported claims, but **0 / 12 drafts had any multi-supported fact** (`multi_facts = 0` everywhere). So ordering collapses to **dominant scrape order**.

Observed fact-order preservation heuristic: ~0.5–0.8 across drafts → **YES, often inherited.**

Writer prompt does **not** instruct YuToday news structure (lede → essentials → evidence → context); it only says “synthesize.”

---

## Per-draft audit

### 1) Gasly secures maiden pole… (F1)
- **Sources:** Formula 1 only (Tier A)  
- **Dominant:** formula1.com  
- **Metrics:** title 0.08 PASS · text 0.62 FAIL · struct 0 PASS · dom 0.02 PASS · lcp 4 PASS · orig 64  
- **Gate:** textSim≥0.55 + single-source dependent  
- **Source dominance:** 100% facts from one URL; exclusive_facts=8  
- **Manual class:** **GENUINELY_DERIVATIVE** (single-source dependency) + textSim partly FP on names/teams  
- **Why:** Not a two-source article; primary-only packet should not be READY even if prose were fine.

### 2) Harrison Smith re-signs with Vikings…
- **Sources:** NFL.com only  
- **Metrics:** text 0.68 FAIL · dom 0.24 · lcp 6 · orig 36  
- **Class:** **GENUINELY_DERIVATIVE** — classic league-release rewrite; source-dominant.

### 3) National respiratory virus data… (CDC)
- **Sources:** cdc.gov only  
- **Metrics:** text 0.71 FAIL · lcp 8 FAIL · orig 21  
- **Class:** **GENUINELY_DERIVATIVE** (single primary page) · lcp may include unavoidable metric phrases (`wastewater` / `COVID-19`) → partial FP on expression metric.

### 4) Barbara Eden cancels Cinecon…
- **Sources:** USA Today + Independent  
- **Dominant:** Independent  
- **Metrics:** text 0.77 FAIL · lcp 8 FAIL · dom 0.29 · struct 0.14  
- **Fact0 vs lead:** same narrative skeleton (95-year-old / Jeannie / Cinecon legacy award)  
- **Class:** **GENUINELY_DERIVATIVE** of Independent framing · **EXCLUSIVE_SOURCE_DEPENDENCE** · 0 cross-supported facts  
- textSim inflated by shared proper nouns/ages (FP component).

### 5) SEC proposes rescinding political contribution rule…
- **Sources:** SEC.gov only  
- **Metrics:** title **0.78 FAIL** · text 0.89 FAIL · lcp 8 · orig 4  
- **Class:** **GENUINELY_DERIVATIVE** — title nearly mirrors press-release headline; correct hold.

### 6) Greens condemn IDF officer’s remarks…
- **Sources:** NBC News (URL looks off-topic primary hub) + Guardian  
- **Dominant:** Guardian  
- **Metrics:** text 0.77 FAIL · lcp 8 FAIL  
- **Fact0 ≈ lead** (Greens / Frankcom / Albanese)  
- **Class:** **GENUINELY_DERIVATIVE** of Guardian · **EXCLUSIVE_SOURCE_DEPENDENCE** · second URL not meaningfully independent evidence.

### 7) Australia cancels Graduate Diploma…
- **Sources:** ministers.education.gov.au only  
- **Class:** **GENUINELY_DERIVATIVE** press-release paraphrase · correct hold.

### 8) Trump’s Iran conflict fuels speculation over midterm motives
- **Sources:** USA Today + Guardian commentisfree  
- **Metrics:** text 0.66 FAIL · dom **0.02** · lcp 4 · struct 0 · **only textSim triggers**  
- **Class:** **FALSE_POSITIVE_ORIGINALITY_GATE** on bag-of-words (Trump/Iran/US/war tokens) · also weak research (opinion column as “source”) — separate from originality.

### 9) Iran fires missiles and drones at Gulf states…
- **Sources:** AP + CBS live updates  
- **Metrics:** text 0.77 FAIL · lcp 8 FAIL · dom 0.26  
- **Class:** **MIXED** — shared war facts inflate textSim (FP risk); detail set still **exclusive per source** (0 multi-supported facts) → **SOURCE_DOMINANCE** of whichever live blog supplied most sentences.

### 10) Trump administration appeals… USPS mail-voting…
- **Sources:** AP + ABC  
- **Metrics:** text 0.80 FAIL · title 0.47 · lcp 6 · dom 0.12  
- **Class:** **GENUINELY_DERIVATIVE** of AP wire framing (standard hard-news rewrite) · AP exclusive fact share ~53% · **EXCLUSIVE_SOURCE_DEPENDENCE** moderate.

### 11) Everton salvaged by Maitland-Niles…
- **Sources:** BBC + NYT Athletic  
- **Metrics:** text 0.74 FAIL · dom **0.05** · lcp 6 · struct 0 · **only textSim triggers**  
- **Lead:** normal match-report English (names, score, venue)  
- **Body:** some Athletic color (“defiant spirit”, “threadbare squad”) → mild exclusive dependence  
- **Class:** **FALSE_POSITIVE_ORIGINALITY_GATE** for the HOLD trigger (textSim on shared match facts) · mild **EXCLUSIVE_SOURCE_DEPENDENCE** on Athletic color · not a near-copy of one article’s wording.

### 12) Canada Launches Digital Transformation Canada…
- **Sources:** pm.gc.ca only  
- **Fact0:** “Today, the Prime Minister, Mark Carney, announced the launch of Digital Transformation Canada…”  
- **Lead:** “Prime Minister Mark Carney announced today the launch of Digital Transformation Canada…”  
- **Class:** **GENUINELY_DERIVATIVE** — near sentence-spin of PMO release · correct hold.

---

## Fact similarity vs expression similarity (section 2)

| Detector piece | Measures | Problem |
|----------------|----------|---------|
| `textSimilarity` (Jaccard/cosine on all tokens) | Shared vocabulary | Treats names, scores, agencies, dates as “copy” |
| `longestCommonNgram` 6–8 | Exact phrase runs | Fires on official titles / metric phrases too |
| `dominant_source_ratio` (trigrams) | Expression overlap | **Did not fail anyone** — ironically the better expression proxy |
| `structureSimilarity` | Sentence-order Jaccard | Mostly 0 here; not the culprit |
| `titleSimilarity` | Headline tokens | Correctly caught SEC |

**Conclusion:** The gate that killed 12/12 (`textSimilarity ≥ 0.55`) is **badly aligned** with “expression/framing copy.” It is **correct sometimes** (SEC, PMO, education minister) and **wrong as a universal tripwire** (Everton match facts, Iran token soup).

---

## Source dominance & exclusivity (sections 5–6)

| Issue | Count |
|-------|------:|
| Single URL in `sources[]` | **6** |
| Zero multi-supported facts | **12** |
| Top source supplies ≥50% of fact attributions | **12** |
| Clear exclusive-reporting dependence | **4** (Eden/Independent, Greens/Guardian, Athletic color, AP-heavy USPS) |

Research “two_source_ok=12” counted primary-only and dual-URL packets; **it did not mean two independent fact supports.**

`primaryPlusNews` in `research.ts` currently allows:

`hasPrimary && independentSourceCount >= 1 && length≥280` → **one Tier A page alone passes.**

---

## Recommended engineering fix (DO NOT IMPLEMENT YET)

1. **Fact extraction:** convert source sentences → atomic claims (who/what/when/where/number) before the writer; strip distinctive wording.  
2. **Writer prompt:** forbid echoing claim wording; force YuToday section order (lede → essentials → evidence → context).  
3. **Originality detector:** score **expression** (distinctive n-grams after removing entities/numbers/dates; title formula; structure; exclusive quotes)—do **not** HOLD solely on raw bag-of-words ≥0.55. Keep hard HOLD for true near-copy / title clone / single-source.  
4. **Research:** require true second independent source **or** primary+independent news; stop accepting primary-only as two-source success; require some multi-supported facts for non-primary exclusives.  
5. **Do not** lower the 85 quality threshold to compensate.

---

## Final diagnostic box

```
Total drafts: 12

Genuinely derivative: 8
Originality false positives: 2
Mixed (genuine + FP): 2
Source-dominance failures: 12
Exclusive-reporting dependence: 4

Writer received raw source prose (full articles): NO
Writer received source sentences as “confirmed facts”: YES
Fact ordering inherited from source: YES

Primary root cause:
ConfirmedFacts are scraped sentences; originality uses bag-of-words
textSimilarity against the same source paragraphs, so shared news facts
fail every draft—while several drafts are also truly single-source or
press-release spins.

Recommended engineering fix:
Atomic facts + expression-aware originality + true multi-source
fact support (no primary-only shortcut). Do not lower quality 85.

Verdict:
MIXED FAILURE — BOTH WRITING AND DETECTOR REQUIRE CHANGES
```

**Nothing published. No code changed in this pass.**
