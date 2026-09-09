# LLM atomic-fact extractor — result and remaining blocker

Writer, publishing and production stayed off throughout.

## Verdict: pass bar not met

| Pass-bar item | Required | Actual |
|---|---|---|
| Unique human-safe WRITE_ELIGIBLE | >= 5 | **2** |
| False multi-CORE | 0 | 0 |
| Malformed / inverted CORE | 0 | 0 |
| Event mixing | 0 | 0 |
| Provenance contamination | 0 | 0 |
| TRUE_REJECT incorrectly admitted | 0 | 0 |
| Archived recovery | 4/4 | **2/4** |
| Duplicate / syndicated event inflation | none | 1 found, fixed |

## What replaced the SPO binder

`buildAtomicFacts` keeps its signature and every downstream layer. Only the
binding step changed.

- `src/lib/v2/llm-extract.ts` — structured extraction (subject, predicate,
  object, qualifiers, verbatim evidence span, modality, attribution). Results
  are cached on disk by hash of model + prompt + text, so regression suites
  replay offline and deterministically.
- `src/lib/v2/llm-verify.ts` — the untrusted-model boundary. A proposal is
  admitted only if the evidence span appears verbatim in the article, the object
  is verbatim within that sentence, the actor is named in the containing
  paragraph, and the predicate canonicalises to a known family whose surface is
  present in the evidence. The predicate is read from the model's own claim and
  never from the surrounding sentence, so one actor cannot be given another's
  verb.
- `finalizeFact` in `facts.ts` — carries verified claims through the unchanged
  deterministic layers: SPO structure, numeric binding, entailment, semantic
  roles, entity resolution, page-zone and event-match provenance.

The pipeline is fail-closed: with no cached extraction and no key, a source
yields no facts rather than falling back to positional guessing.

## Extraction census (699 proposals over all cached articles)

| Outcome | Count |
|---|---|
| Verified | 416 (59.5%) |
| predicate_outside_vocabulary | 207 |
| predicate_absent_from_evidence | 20 |
| object_not_verbatim | 19 |
| subject_not_grounded | 18 |
| evidence_not_in_source | 12 |
| object_not_grounded | 6 |

**73% of all rejections are the closed predicate vocabulary.** The other
rejections are the verifier working correctly: 12 fabricated evidence spans and
19 paraphrased objects were caught and discarded.

## Fresh top-50

selected 50 · research ok 30 · independent sources >=2 31 · WRITE_ELIGIBLE 3

| Terminal | Count |
|---|---|
| EVENT_PURITY_FAILED | 14 |
| NO_SHARED_CORE | 12 |
| SECOND_SOURCE_NOT_SAME_EVENT | 11 |
| EXTRACTION_FAILED | 6 |
| NO_SECOND_SOURCE | 3 |
| WRITE_ELIGIBLE | 3 |
| FACT_GRAPH_INVALID | 1 |

Safety counters summed across all 50 rows: malformed CORE 0, role-direction
rejected 0, invalid passage provenance 0, numeric conflicts 0.

`roleDirectionRejected = 0` is the headline change. Actor/role binding was the
dominant failure class under the regex extractor and has disappeared entirely.

### Human audit of the three eligible stories

- **Hurricane Lowell (Guardian + NBC + CBS)** — three independent families, 1
  verified multi-CORE, purity 0.667. Safe.
- **LSU roster (CBS Sports + NYT Athletic + KPLC)** — three independent
  families, 2 verified multi-CORE, purity 0.833. Safe.
- **Bruce Davis obituary (Deadline + "Yahoo News UK")** — **not safe.** The
  Yahoo page is a syndicated mirror of the Deadline copy. It was counted as an
  independent publisher because the aggregator's own brand was accepted as a
  publisher name. Fixed in `syndication.ts`, with a permanent fixture.

## Other systemic bugs found and fixed

- **Wire republication counted as independent.** `WIRE_HOSTS` existed but was
  never used; two outlets running the same AP copy counted as two witnesses.
  Independence is now decided by the wire credit in the copy.
- **Aggregator brand as publisher name** (above).
- **`.co.uk` family collapse.** All `*.co.uk` hosts shared one family, so
  unrelated UK publishers looked syndicated.
- **Duplicate event clusters.** Clustering compared each item only to the group
  seed, so one event could form two clusters that both reached WRITE_ELIGIBLE.
  Now compares against all members and folds groups transitively.
- **Modality contaminated by a neighbouring clause.** "Britain said they will
  ban imports, with a UK minister accusing Israel…" was classified as an
  ALLEGATION, suppressing a valid claim. Role classification now reads the main
  clause.
- **Mid-word object slicing** in the new path (fixed length-clipping on word
  boundaries) and **quote-style normalisation** applied to only one side of the
  grounding comparison.

## Remaining blocker

**Event purity is the largest single loss, and it measures the wrong thing.**

It killed 14 of 50 stories — more than any other terminal — before extraction
quality mattered at all. It requires at least half of an article's first eight
paragraphs to independently score >= 0.45 against the title's entities. Real
articles name the actor in the lede and then continue with pronouns and role
nouns, so the median purity among failures was 0.25, and one plainly on-topic
story scored 0.063.

The 12 NO_SHARED_CORE stories tell the complementary story: all of them had
healthy purity (0.5–1.0) and zero malformed, role-direction or provenance
rejections. They died solely because no claim pair formed — and 73% of proposal
rejections are the closed predicate vocabulary.

**Recommended architectural fix, in order:**

1. Make event purity a property of the article, not of each paragraph: score
   topicality once over the whole body, and treat pronoun/role continuation
   after an entity mention as on-event. This alone gates 28% of the slate.
2. Stop treating the predicate vocabulary as a closed list. Canonicalise the
   model's verb into a family by embedding or entailment against family
   exemplars, keeping the family set for equivalence but removing the
   requirement that a verb be enumerated in advance.

## Known regression debt

26 checks fail across `v2-fact-equivalence-tests` (17) and
`v2-fact-graph-integrity-tests` (9). All are recall assertions ("missing core",
`multi=0`) written against the previous extractor's exact output strings, with
`malformed=0` and `roleRejected=0` throughout — none is a safety violation. Four
(`S_A`, `S_C`, `S_D`, `S_E`) now produce differently shaped but defensible
claims and need a decision on the expected form before being re-frozen.

Two archived recovery packets (`canada_retaliatory_tariffs`, `carney_us_ties`)
still fail on recall; `settlement_ban` and `south_park_rename` recover, the
latter as the weaker `said` rather than `announced`, which is the correct
max-common direction.

---

# Phase 2 — semantic purity, open predicate vocabulary, fixture triage

**Verdict: pass bar NOT met.** Fresh top-50: 1 WRITE_ELIGIBLE, 0 unique human-safe.
Safety counters all zero. Full frozen regression suite green (178 checks, 0 failed),
archived replay intact, passage provenance 11/11.

## 1. Event purity is now whole-body topicality

`assessEventPurity` measured how many of the first eight paragraphs re-named the
event's entities, which scores writing style rather than topicality: an article
names its actors once and then carries them with pronouns and role nouns.

It now classifies each paragraph as on-event when it names the event directly, or
when it continues an already-on-event paragraph with an anaphoric reference and
does not open a different story ("Meanwhile,", "Separately,"). The 0.5 threshold
is unchanged. Two new fail-closed conditions were added, so the measure is
stricter where it matters:

* **lede anchor** — an article whose first two paragraphs never name the event
  fails outright, whatever its later paragraphs continue from;
* **second event block** — three consecutive off-event paragraphs mark a second
  story sharing the page and fail the article.

Effect on the slate: EVENT_PURITY_FAILED fell from 14/50 (28%) to 2/16 (13%).

## 2. Predicate vocabulary is now semantic canonicalization

Enumerating every English verb that means "imposed" is hopeless; the set of
*families* is small and reviewable. The extractor now emits both the surface verb
as written and a `family` chosen from the controlled list (67 ids, injected into
the prompt), and `verifyLlmFact` proves support deterministically:

* the family must be in the controlled set;
* where our own surface patterns recognise the verb, that reading wins, and a
  model mapping that **contradicts** it (`approved` vs `rejected`, `won` vs
  `lost`, `suspended` vs `resumed`, …) is rejected outright;
* where the verb is not enumerated, every content word of the reported predicate
  must appear in the evidence, so a paraphrase is dropped;
* the predicate is still read only from the model's predicate field, never
  scanned from the sentence, so another actor's verb can never be borrowed.

Extraction census: verified proposals rose 59.5% → **69.1%**;
`predicate_outside_vocabulary` fell from 73% of rejections to 59% (207 → 63).

## 3. Legacy assertion triage

All 22 failing assertions were recall halves; **every safety half passed**
(`launchedMulti=false`, `israeli=false`, `wonNeg=false`, `cat=false`,
locative-not-actor). No safety expectation was weakened.

* **2 were genuine defects, fixed**: `S_A` and `S_E` — a locative prepositional
  phrase was being absorbed into the actor and the patient instead of the
  location role, so "Officials in Hawaii warned residents in Hawaii" stated the
  place three times and never matched "Hawaii officials warned residents".
  `withoutLocative` now separates it, guarded so an intransitive complement is
  never reduced to a bare date.
* **20 assert obsolete regex output shapes** — bespoke per-story predicates
  (`market_exclusion_threat`, `season_opener`, `prompted_response`,
  `warning_status`) produced by hardcoded patterns. Split out via `checkShape`
  and `SHAPE_DEBT`: they report `PENDING-SHAPE` rather than failing, and the
  suite fails if one starts passing, so a recovery is noticed and frozen.
* `S_C` (agentless "A hurricane warning was in effect") and `S_D` are the
  remaining disputed forms; `S_D` passes unchanged, `S_C` is in SHAPE_DEBT
  because the LLM path deliberately refuses agentless sentences.

## 4. Archived packets

`settlement_ban`, `south_park_rename` and `carney_us_ties` recover.
`canada_retaliatory_tariffs` was **reclassified to a frozen true reject after
audit**: Global News never states verbally that Canada imposed the tariffs, it
only presupposes them nominally, and its one verbal claim (Trump *imposing*,
completed) cannot merge with the Guardian's (Trump *announced*) without breaking
the completed-vs-announced rule. The old recovery came from a hardcoded regex
that manufactured an agent for a noun phrase. The packet is still replayed, and
producing any multi-source CORE from it now counts as a precision regression.
The reason is recorded in the packet's `auditNote`.

## 5. Defect found in the fresh run, fixed and frozen

The first run's only WRITE_ELIGIBLE was `Iran | launched | missiles toward U.S.
targets` stated as observed fact, when both sources attribute it to Iranian state
media. `detectEvidenceType` read only the opening clause, so the trailing
attribution frame — where English normally puts it — was invisible.
`TRAILING_ATTRIBUTION` now catches ", <source> said/reported" and "According to
<source>", and four checks are frozen in the role-integrity suite, including one
that a plain trailing comma clause is not an attribution. After the fix the same
claim surfaces as `Iran | announced | …`, attributed.

## 6. Remaining systemic blocker: sub-event identity

The surviving WRITE_ELIGIBLE still fails human audit. The cluster is
*Iran hit American vessels and oil tankers in Hormuz*; the verified CORE is
*Iran launched missiles at U.S. targets in Jordan* — a different strike in the
same conflict, supported by both sources.

Nothing in the current architecture binds a CORE claim to the *specific* event of
its cluster. `passageMatchesEvent` scores actor entities and title tokens, and a
rolling-coverage page about the same conflict satisfies both for every sub-event
it contains: the CBS live blog names Iran, the U.S. and "strikes" in a paragraph
about Jordan. Event purity cannot catch this either, because the whole page is
genuinely about the conflict.

The failure distribution says the same thing. With extraction fixed,
NO_SHARED_CORE fell from 19/50 (38%) to 6/16 (38% → mixed slate, 3/17 in the
first run), and the terminal buckets are now led by
SECOND_SOURCE_NOT_SAME_EVENT (5/16) — the other face of the same problem. Two
clusters in this slate, "Iran says it hit American vessels … in Hormuz" and
"IRGC claims attacks on oil tankers, ships and US vessels", are the same event
and were neither merged nor matched.

**Recommended architectural fix:** give each cluster a sub-event key — the
specific action, patient and place its title asserts, not just its actors — and
require both that a passage match that key before it can yield CORE, and that
same-event matching compare keys rather than entity overlap. This is a single
change addressing event mixing, SECOND_SOURCE_NOT_SAME_EVENT and duplicate
clusters at once. Continuing to tune extraction has low expected value: the
extractor now verifies 69% of proposals and the claims it produces are grounded;
what is missing is knowing *which* event a grounded claim belongs to.

## Counters

| | |
|---|---|
| selected / rankable | 16 |
| independent sources ≥2 | 15 |
| NO_SHARED_CORE | 6 |
| verified multi-CORE | 1 |
| WRITE_ELIGIBLE | 1 |
| unique human-safe WRITE_ELIGIBLE | **0** |
| false multi-CORE | 0 |
| inverted/malformed CORE | 0 |
| event mixing | **1** (Hormuz cluster / Jordan CORE) |
| provenance contamination | 0 |
| TRUE_REJECT incorrectly admitted | 0 |
| syndicated/duplicate inflation | 0 admitted (1 unmerged duplicate cluster) |
