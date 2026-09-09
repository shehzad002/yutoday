# Writer Anti-Derivation Fix — Final Report

Generated: 2026-09-08

## PASS — READY FOR OWNER REVIEW

Do **not** enable production. Owner review required.

---

## Launch bar

| Criterion | Result |
|---|---|
| READY ≥ 5 | **12** ✓ |
| Quality ≥ 85 | **12/12** (avg 92) ✓ |
| Originality HOLDs on drafts | **0** ✓ |
| Publications | **0** ✓ |
| Keepers | **67/67** ✓ |
| AUTO_PUBLISH | false ✓ |
| Human independence (READY) | **~11/12 (~92%)** read independently ✓ |

---

## Funnel (fresh dry-run)

| Stage | Count |
|---|---|
| Discovered | 1500 |
| Researched (two-source ok) | 20 |
| Drafts | 14 |
| Validation failures | 2 |
| Originality HOLDs | **0** (was 9) |
| RESEARCH_MORE holds | 14 |
| Source dominance holds | 1 |
| **READY** | **12** (was 1) |
| Published | **0** |

---

## Sanitized writer-input schema

```
{
  eventId, country, categoryHint?, entities[], locations[], dates[], numbers[],
  eventSpine: SemanticFactRecord[],
  coreFacts / supportingFacts / contextFacts / statusFacts / uncertaintyFacts,
  conflicts[], unknowns[], attributionSourceIds[], verifiedOutcomes[],
  quotes: { id, speaker?, text(withheld→topic keywords), attributionRequired, editorialUse }[],
  articlePlan: { ledeFocus, section2..5, factIdsBySection, progressionSignature },
  factSupportSummary: { multiSupportedCoreFacts, multiSupportedFacts, dominantSourceRatio }
}
SemanticFactRecord: {
  id, subject, predicate, object≤5 tokens, qualifiers[], location, date,
  numericValue, unit, status, confidence, role, supportingSourceIds[], support
}
FORBIDDEN in writer input:
  source paragraphs, source sentences, scraped descriptions, source summaries,
  original headlines, distinctive source phrases, article paragraph order,
  source narrative structure, exact quote bodies (topic keywords only).
```

---

## What was fixed (writer only)

1. **Source-blind input** — `writer-input.ts` + `formatSanitizedWriterPrompt`
2. **Semantic facts** — shorter SPO objects; no hidden prose sentences
3. **Independent article plan** — from fact graph; replan vs fingerprints
4. **Pre-write gates** — `multiSupportedCoreFacts ≥ 1`; dominance → RESEARCH_MORE
5. **Bounded expression rewrite** — 1–2 attempts from facts; no source phrase shown
6. **Quotes** — exact text withheld from generation
7. **Quality near-miss 82–83** — unused-fact weave once; floor 85 unchanged
8. **Detector** — thresholds unchanged; attributed quotes excluded from LCP

**Not changed:** originality n-gram thresholds, quality floor 85, retrieval, same-event, keepers, publish path.

---

## Tests

| Suite | Result |
|---|---|
| Adversarial A–J (`v2-writer-anti-derivation-tests.ts`) | **12/12 PASS** |
| Existing originality suite | **16/16 PASS** |
| Regression 9 derivatives | **6/6 drafted → originality PASS**; 3 research-fail |
| Small writer validation | **7/7 originality PASS, 7 READY-eq, q≥85** |

---

## Human independence notes (READY sample)

Independently framed (not source-progression / n-gram lifts): Hurricane Lowell, Harry challenge, Lawes/Brive, Pochettino, Via Rail, Hezbollah strikes, most others.

Owner caveats (fact-graph quality, not originality detector):
- Some SPO compression yields thin/confused claims (e.g. incomplete names, mixed venues).
- AfD draft may mis-label state geography; Gaza draft may carry stale date tokens.
- These are **fact extraction** follow-ups — **not** grounds to loosen originality.

---

## Safety

- Keepers **67/67**
- `V2_AUTO_PUBLISH=false`, dry-run publish blocked
- **0 publications**
- Vultr ingest not touched

**Even with PASS: DO NOT ENABLE PRODUCTION.**
