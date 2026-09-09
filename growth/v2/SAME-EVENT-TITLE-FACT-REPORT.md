# YUToday V2 — Same-Event + Title/Fact Fix Report

**Verdict: FAIL — DO NOT ENABLE**

Date: 2026-09-07  
Nothing published. Keepers untouched. `AUTO_PUBLISH=false`. Publish path unwired.

---

## What shipped

### Same-event spine (`src/lib/v2/same-event.ts`)
- Normalized event spine: type, entities, action, object, location, competition, date, result
- Deterministic signature + distinctive tokens
- Pair confidence with evidence/conflicts; threshold **0.72**
- Hard rejects: outcome contradictions (`CONFLICTING_FACTS`), competition-only (F1 Hamilton ≠ Antonelli), topic-only pairs
- Wired into research **before** source merge; invalid packets never reach AI write

### Title ↔ fact (`src/lib/v2/title-fact.ts`)
- High-risk verbs (wins/loses/dies/approves/…) must match confirmed facts
- Hard fails: `HOLD_TITLE_FACT_CONTRADICTION`, `HOLD_TITLE_FACT_UNSUPPORTED`
- Writer receives `VERIFIED_OUTCOMES`; title checked post-generation and again in validate

### Fact multi-support tightening (`src/lib/v2/facts.ts`)
- No more title-derived won/lost spine facts
- Entity co-mention alone ≠ multi-support; requires shared local context or shared figures
- Opposite predicates never merge

### Geography
- UEFA / Champions League → INTL preserved

---

## Regression tests (failed-six + extensions)

| ID | Case | Expected | Result |
|----|------|----------|--------|
| A | Melbourne murder | same-event PASS | PASS |
| B | Hockey + honey tariffs | reject | PASS |
| C | Liverpool match + WSL preview | reject | PASS |
| C2 | Same Liverpool match | PASS | PASS |
| D | Champions League | INTL | PASS |
| E | Polanski loses vs facts won | title contradiction | PASS |
| F | NHS + datacentre | reject | PASS |
| G | F1 competition-only | reject | PASS |
| H | Radiohead tour | PASS | PASS |
| I | Moshiri blood cancer | PASS | PASS |

Also green: originality **16/16**, audit gates **43/43**, resolver **8/8**, keepers **67/67**.

---

## Pair precision (diagnostic + full run)

### Live merge pairs from full dry-run (12 available; &lt;20)

**PASS (4/4 true same-event → 100% precision on accepts):**
1. Maryam Moshiri blood cancer (BBC × BBC mirror) — true
2. Bogie triple killer sentence — true
3. Jaguar Land Rover 4,000 job cuts — true
4. Radiohead 2027 Australia tour — true

**REJECT (8):** Labor Day mattress/AirPods/sales, Gaza≠Lebanon strikes, Hormuz≠tanker CDATA, Iran security≠restricted zone — correct.  
Gary Oldman Bond cast pair at 0.24 looks like a **false reject** (recall issue, not precision).

Precision bar (≥95% on accepted pairs): **met on available accepts (4/4)**.  
Volume of merge attempts still low.

---

## Full fresh dry-run

```
discovered 1600
research attempts 52
same_event_pass 22
same_event_reject 8
conflicting_facts 0
two_source_ok 4
researched 4
drafts 2
originality holds 2
READY 0
published 0
```

Both drafts held for originality (Radiohead, Bogie) — not published.

**Success bar READY ≥5 & human PASS ≥90%: not met (READY=0).**

---

## Safety

| Check | Status |
|-------|--------|
| Keepers HTTP 200 / canonical / indexable / sitemap | 67/67 |
| Keeper edits | 0 |
| Publications | 0 |
| AUTO_PUBLISH | false |
| saveArticle wiring | still disabled |
| Vultr ingest | not restarted |

---

## Why FAIL

Same-event pairing and title/fact gates are doing their job: the previous false pairs (hockey/honey, WSL preview, NHS/datacentre, Polanski win/lose) are blocked in tests and live rejects look sound. Accepted merge precision on the run was **4/4**.

But the pipeline now produces **too few valid research packets** to reach READY ≥5. Next work (outside this patch if needed) is **recall of true second sources** without loosening precision — e.g. better event search queries, Gary Oldman–class near-duplicate title boost, and originality on the rare drafts that do clear research.

---

## Explicitly not done

- Do NOT enable publishing
- Do NOT connect READY to `saveArticle`
- Do NOT restart Vultr ingest
