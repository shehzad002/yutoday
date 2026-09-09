# WRITE_ELIGIBLE bottleneck investigation

**Mode:** investigation only. No extractor, gate, ranking, writer, or production changes.  
**Diagnostic:** `2026-09-08T20:11:16Z` (`growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json`)  
**Re-fetch / re-extract dump:** `growth/v2/WRITE-ELIGIBLE-BOTTLENECK-RAW.json` (read-only replay of the 12 researched pairs)  
**Production:** OFF · Writer/publish: OFF · Gold safety replay: still clean  

**Scope limit:** the 12 human-audited “clearly good” rows. Question: why they never reach `WRITE_ELIGIBLE`, and at which **first unrecoverable** step.

**Cluster-file note:** this diagnostic slate did not persist `growth/v2/dry-run/clusters/<id>.json` for these IDs. Discovery/clustering fields below use ranking (`sourceCandidateCount` / `independentSourceFamilyCount`), researched URLs, `sameEventPass`/`sameEventReject`, and retrieved article ledes. Unused candidate URLs are therefore **not enumerated** unless they appeared in research failure counters.

---

## Funnel reminder (fresh diagnostic)

| Metric | Value |
|---|---:|
| Discovered | 5294 |
| Clusters | 598 |
| Rankable | 57 |
| Selected | 50 |
| Research ok | 30 |
| Sources ≥ 2 | 31 |
| Verified multi-CORE | 2 |
| WRITE_ELIGIBLE | 0 |

Among the 12: **11** terminate `NO_SHARED_CORE`; **1** (Bell Jar) reaches verified multi-CORE then `HOLD_SOURCE_DOMINANT` (logged as `FACT_GRAPH_INVALID`).

---

## 1. Iran airline sanctions

**IDs:** `c_29993a04fe3a49a6` · rank 2 · score 84 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Canonical title:** US hits Iranian airlines with sweeping sanctions under Operation Economic Outcast (Fox Business).
- **Families in ranking:** 3 independent families, 3 source candidates. Researched pair uses 2 (`The Hill`, `Fox Business`). Third family was not admitted to merge.
- **Grouping:** shared hard event (Treasury aviation sanctions / Operation Economic Outcast). `sameEventConfidence` 0.267 (medium overlap).
- **One event?** Yes for the researched pair. `sameEventPass=2`, `sameEventReject=0`. Event purity 0.5 (pass). Retrieval failures: none.

### B. Retrieval

| Source | URL | HTML | Allowed-zone | Clean paras | Wrapper/chrome | Usable same-event sentences | Retrieval limiting? |
|---|---|---:|---:|---:|---|---|---|
| The Hill (B) | `thehill.com/.../trump-sanctions-iran-airlines/` | 386414 | 14 ARTICLE_BODY | 13 | No | Yes: “announced new sanctions against all of Iran’s airlines…”; 27 airlines / 9 entities; Operation Economic Outcast | No |
| Fox Business (C) | `foxbusiness.com/.../us-hits-iranian-airlines-sweeping-sanctions...` | 195181 | 14 ARTICLE_BODY | 14 | Lead video chrome sentence, then clean body | Yes: “Treasury Department slammed Iran Tuesday by sanctioning 36 targets linked to its aviation sector” | No |

### C. Extraction

**The Hill CORE (1):**

| Field | Value |
|---|---|
| Subject | Operation Economic Outcast |
| Predicate | launched |
| Object | month military front six-month war stalled |
| Role | core |
| Entailment | SUPPORTED |
| Provenance | ARTICLE_BODY, valid |
| Span | “The sanctions are part of Operation Economic Outcast, a financial pressure campaign that the administration launched last month…” |

**Discarded / never represented (Hill):** Tuesday sanctions on all Iranian airlines; 27 airlines + 9 entities; Mahan Air / IRGC aviation procurement. Those sentences are in `clean` and produced **no** atomic fact.

**Fox Business:** **0 facts.** Discarded / never represented: Treasury sanctioned 36 aviation targets Tuesday; Bessent / Operation Economic Outcast; Mahan Air support.

### D. Pairwise CORE

| | Hill | Fox |
|---|---|---|
| CORE candidates | `Operation Economic Outcast \| launched \| month military front…` | *(none)* |
| Normalized | campaign-launch background, not Tuesday airline sanctions | — |
| Outcome | no pair | — |
| First mismatch | **extraction / coverage** — Fox has no CORE; Hill’s only CORE is a different proposition | |

Independence and same-event are not the mismatch.

### E. Gate path

cluster (3 families, one event) → retrieval OK → **extraction fails to represent the shared Tuesday-sanctions fact** → independence unused → same-event already passed → CORE 0 → graph `RESEARCH_MORE` / `no_verified_multi_core` → no dominance → hold.

**First unrecoverable point:** extraction. Both bodies state the same hard event in the lede; one emits a background campaign-launch CORE, the other emits nothing.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely (multi-CORE only)?** Yes, if both emit an explicit `US/Treasury sanctioned Iranian airlines / aviation targets` CORE from those ledes. Downstream graph/dominance not demonstrated.  
**Leverage:** lede sanctions sentence, not synonym tables.

---

## 2. UK / France / Canada settlement import ban

**IDs:** `c_92392964d43ff39b` · rank 4 · score 78 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Canada, France, UK to ban imports from Israeli settlements.
- **Families:** 7 independent / 7 candidates. Pair used: The Hill + Al-Monitor. Five unused families.
- **One event?** Yes. `sameEventPass=2`, reject 0. Purity 0.813.

### B. Retrieval

| Source | HTML | Allowed / clean | Contamination | Usable sentences | Retrieval limiting? |
|---|---:|---:|---|---|---|
| The Hill | 400420 | 14 / 14 | No | “Canada, France and the United Kingdom on Tuesday announced a joint ban on imported goods from Israeli settlements…” | No |
| Al-Monitor | 82785 | 14 / 14 | No | “Britain, France and Canada said Tuesday they will ban imports from Israeli settlements in the occupied West Bank…” | No |

Unused families were never fetched in this pass.

### C. Extraction

**Hill CORE:**

| Field | Value |
|---|---|
| Subject | **Israeli** |
| Predicate | announced |
| Object | joint ban imported goods Israeli settlements |
| Role | core |
| Entailment | SUPPORTED |
| Span | Canada, France and the United Kingdom on Tuesday announced a joint ban… |

Subject is stolen from the object/location (“Israeli settlements”). Grammatical announcers (Canada, France, UK) are discarded.

**Al-Monitor:**

| SPO | Role | Entailment | Span / note |
|---|---|---|---|
| Israeli \| banned \| imports Israeli settlements occupied West k, | **uncertainty** | **AMBIGUOUS** | Same lede; `banned:accused` / type ALLEGATION because of the “accusing Israel…” clause |
| Israel's West Bank \| announced \| trade curbs… | detail | AMBIGUOUS | “three Western allies revealed the trade curbs…” — subject stolen |
| Britain's \| announced \| angry response, ordering closure Britain's consulate | **core** SUPPORTED | Israel's counter-measures, inverted subject (Britain vs Israel) |
| France \| block \| members | detail | SUPPORTED | EU/France background, not Tuesday ban |

### D. Pairwise CORE

| | Hill | Al-Monitor |
|---|---|---|
| CORE | `Israeli \| announced \| joint ban…` | `Britain's \| announced \| angry response…` (consulate) |
| Near-miss | same semantic ban | `Israeli \| banned \| imports…` but **uncertainty + AMBIGUOUS** |
| First mismatch | **subject** (Israeli vs Canada/UK/France); then **role/entailment** (core/SUPPORTED vs uncertainty/AMBIGUOUS); objects also diverge (joint ban vs consulate closure) | |

### E. Gate path

cluster (true 7-family event) → retrieval OK → **extraction mis-assigns actor and marks the matching Al-Monitor lede non-CORE** → same-event OK → CORE 0 → hold.

**First unrecoverable point:** extraction/representation of the joint-ban lede (actor steal + allegation tagging), not clustering or retrieval.

**Root-cause family:** `EXTRACTION_COVERAGE`  
(Secondary: `OVERSTRICT_ENTAILMENT_OR_ROLE` on the Al-Monitor lede. The Hill fact would still not match a correctly extracted `Britain/France/Canada announced ban` without also fixing Hill’s subject.)  
**Recoverable safely?** Yes for multi-CORE if both emit `Canada/France/UK announced import ban from Israeli settlements` as CORE/SUPPORTED. Do not merge Hill’s stolen-subject CORE with Al-Monitor’s consulate CORE.  
**Leverage:** keep preverbal joint announcers; do not let “Israeli settlements” or a trailing accusation clause steal the Tuesday ban.

`SOURCE_SELECTION` is not the first failure: the chosen pair already contains the fact.

---

## 3. South Park rename

**IDs:** `c_873e8dbe3fb30c5f` · rank 6 · score 78 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** South Park changing its name to South America for Season 29.
- **Families:** 5 / 5. Pair: Hollywood Reporter + Variety. `html_empty:1` on an unused fetch. `sameEventPass=2`. Purity 1.0. One event.

### B. Retrieval

| Source | HTML | Allowed / clean | Usable sentences | Retrieval limiting? |
|---|---:|---:|---|---|
| Hollywood Reporter | 624047 | 8 / 8 | “Creators Trey Parker and Matt Stone announced Tuesday that the show will supposedly change its title to South America.” Plus press-release quote. | No |
| Variety | 577817 | 5 / 5 | “creators Trey Parker and Matt Stone have announced they are changing the name of the series” + quote to South America. | No |

Unused empty fetch is not the limiter for this pair.

### C. Extraction

**THR:** **0 facts.** Discarded: Parker/Stone announced rename; South Park → South America.

**Variety:**

| SPO | Role | Entailment | Span |
|---|---|---|---|
| **Season** \| announced \| changing name series | core | SUPPORTED | “Ahead of the premiere of the show’s 29th Season, creators Trey Parker and Matt Stone have announced…” |
| America \| ordered \| change names major geographic bodies | detail | AMBIGUOUS | Trump toponym background |

Subject stolen to “Season” / “America”. South Park and Parker/Stone never become CORE.

### D. Pairwise CORE

THR has no CORE. Variety CORE `Season | announced | changing name series` has nothing to merge with. First mismatch: **extraction coverage** (THR empty), then **subject** if THR later emitted `South Park announced…`.

### E. Gate path

cluster (one gag/event) → retrieval OK → **THR empty + Variety actor steal** → CORE 0 → hold.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely?** Yes if both emit `South Park` / `Parker and Stone` `announced` `rename to South America` as CORE from the shared press-release sentence.  
**Leverage:** Pattern #1 leftover (announcer vs later noun). Not a clustering problem.

---

## 4. Hurricane Lowell

**IDs:** `c_6a61197638300eb6` · rank 13 · score 66 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Hurricane Lowell’s bands bring rain, fierce wind and outages on Kauaʻi.
- **Families:** 2 / 2 (Seattle Times, CBS). Weak headline agreement. `sameEventPass=2`. One weather event (Kauaʻi impacts). Gold named-storm helper does **not** apply: storm name and “hurricane warning” are not a same-sentence pair here; CBS even reports the warning **discontinued**.

### B. Retrieval

| Source | HTML | Allowed / clean | Usable shared sentences | Retrieval limiting? |
|---|---:|---:|---|---|
| Seattle Times | 270600 | 11 / 11 | Heavy rain/winds; nearly all Kauaʻi without power; Cat 2; 33,000 / ~90% outages | No |
| CBS | 626946 | 14 / 14 | Lowell weakened while skirting western Hawaii; winds/rain/flooding; tens of thousands without power; Cat 1 / 80 mph | No |

### C. Extraction

| Source | SPO | Role | Entailment | Problem |
|---|---|---|---|---|
| ST | Kaua \| announced \| Category 2 hurricane early Tuesday | detail | AMBIGUOUS | Place stolen as announcer; category as announced action |
| CBS | Kauai County \| warned \| Kauai County tropical storm island Oahu | core | SUPPORTED | Extracts a **discontinued** warning, not rain/outages |

**Never extracted from either body:** Lowell brought rain/wind to Kauaʻi; tens of thousands / ~90% without power.

### D. Pairwise CORE

ST has no CORE. CBS CORE is a warning-status claim ST does not make (and CBS says it ended). First mismatch: **extraction coverage** of the shared impact sentences. If category were extracted on both sides it would be a **numeric conflict** (Cat 2 vs Cat 1) — a later safety hold, not today’s failure.

### E. Gate path

cluster (same storm) → retrieval OK → **shared impact facts never extracted** → CORE 0 → hold.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely?** Plausible multi-CORE on `Lowell caused widespread outages / heavy rain on Kauaʻi` if both emit that explicit impact. Do **not** claim WRITE_ELIGIBLE: Cat 1 vs 2 and warning discontinued vs active would fail fact-graph if those became CORE.  
**Leverage:** impact sentences already in both bodies; do not depend on the named-storm warning helper.

---

## 5. Canada tariffs (wallet impact)

**IDs:** `c_45530d95a5c57fa0` · rank 17 · score 66 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Here’s where Canada’s counter-tariffs will hit Canadian wallets the hardest (Global News consumer angle).
- **Families:** 2 / 2. Pair: Global News + Guardian `canada-tariffs-us-trump`. `sameEventPass=2`, **`sameEventReject=2`**, `html_empty:2`, `chrome_or_thin:2`. One policy event (Canadian retaliatory tariffs in force), two framings (consumer impact vs hard news). Cluster is still one event.

### B. Retrieval

Chosen pair **has** bodies:

| Source | HTML | Allowed / clean | Usable sentences | Retrieval limiting? |
|---|---:|---:|---|---|
| Global News | 359964 | 13 / 13 | Counter-tariffs up to 50% on hundreds of U.S. goods worth ~$28bn; response to U.S. 50% tariffs | No for this pair |
| Guardian | 313715 | 14 / 14 | Retaliatory tariffs in effect Tuesday; 15–50% on $20bn U.S. imports | No |

Unused fetches failed (`html_empty`/`chrome`). That did not starve this pair.

### C. Extraction

| Source | SPO | Role | Note |
|---|---|---|---|
| Global | Canada \| launched \| trade war world year, especially Trump’s | core SUPPORTED | **Inverted:** “ever since the US launched its trade war…” — Canada stolen as subject |
| Guardian | Canadian \| announced \| 50% tariffs Canadian goods | core SUPPORTED | **Stolen:** “after Trump announced 50% tariffs on Canadian goods” |
| Guardian | Canadian \| rejected \| symbolic digs / Lake America | core SUPPORTED | Side story |

**Never extracted:** Canada’s retaliatory tariffs took effect / apply to $20–28bn of U.S. goods.

### D. Pairwise CORE

`Canada launched trade war` vs `Canadian announced 50% tariffs on Canadian goods` — different propositions, both actor-inverted. First mismatch: **subject / predicate / object** (extraction), not independence.

### E. Gate path

cluster (same tariff package) → retrieval OK on admitted pair (failures only on extras) → **extraction emits inverted COREs, misses the shared retaliatory-tariff fact** → CORE 0 → hold.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely?** Yes for multi-CORE if both emit `Canada imposed/activated retaliatory tariffs on U.S. goods` from the explicit measure sentences. Amounts $20bn vs $28bn could later conflict if treated as the same quantity.  
**Leverage:** do not let “US/Trump launched/announced” clauses assign Canada as subject.

---

## 6. Miliband / settlements

**IDs:** `c_b7ee2e59ded3d751` · rank 19 · score 58 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Ed Miliband has overturned decades of Foreign Office inertia on illegal Israeli settlements (analysis lede).
- **Families:** 2 / 2. Pair: Guardian (Israel orders British consulate closed) + MEE live-blog (UN welcomes 12-country trade restrictions).
- **One event?** Related package (UK/allied settlement measures and the row), **not** the same atomic beat as the opinion title. `sameEventPass=2` still admitted them. Adjacent to packet #2 (the joint ban).

### B. Retrieval

| Source | HTML | Allowed / clean | Contamination | Retrieval limiting? |
|---|---:|---:|---|---|
| Guardian | 437021 | 14 / 14 | Standard article | No |
| MEE live-blog | 39696 | **3 / 3** | Live-blog stub, not chrome-blocked | Thin but the UN-commend fact is present |

### C. Extraction

**Guardian COREs:**

| SPO | Span issue |
|---|---|
| Several MPs \| banned \| Israel UK steps up condemnation | OK-ish (Israeli ban on MPs) |
| East Jerusalem \| ordered \| closure British consulate | Place stolen; actor is Israel |
| **Ed Miliband \| announced \| retaliatory measures including closure consulate** | **Inverted:** Israel announced retaliatory measures *in reaction to* Miliband’s “ethnic cleansing” remarks |

**MEE:** **0 facts** from “The United Nations human rights office on Tuesday commended the plans by the 12 countries to introduce restrictions on trade in goods with illegal Israeli settlements.”

Shared explicit proposition in both bodies: UK / 12 countries restricting settlement trade. Neither emits it as CORE.

### D. Pairwise CORE

Guardian COREs (consulate / MPs / inverted Miliband) vs MEE empty. First mismatch: **extraction coverage** on MEE; Guardian’s only overlapping theme is mis-roled.

### E. Gate path

cluster (analysis + consulate + UN stub) → retrieval thin-but-usable on MEE → **extraction empty / inverted** → CORE 0 → hold.

**First unrecoverable point:** extraction of an explicit UN/UK-sanctions sentence on MEE, plus inverted Guardian CORE. Clustering made the pair messy but not empty of a shared sanctions mention.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely?** Plausible multi-CORE only on `UK/allied countries restricted trade with illegal settlements` if both emit that background/lede fact — not on “Miliband overturned inertia” (analysis) and not on mixing consulate-closure CORE with UN-commend CORE.  
**Leverage:** live-blog sentence coverage + stop “Reacting to [Person]” from assigning Person as announcer of the retaliation.

---

## 7. Carney US-ties remark

**IDs:** `c_d9a1a7b78559e652` · rank 28 · score 46 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Carney: Canada relied too much on easy economic ties with US.
- **Families:** 2 / 2. Pair: The Hill (quote story) + News.com.au (`canadas-countertariffs-take-effect-…`). Weak headline agreement. `sameEventPass=2`. Same news day: tariffs in force + Carney comments. Human-same event.

### B. Retrieval

| Source | HTML | Allowed / clean | Usable sentences | Retrieval limiting? |
|---|---:|---:|---|---|
| The Hill | 386742 | 10 / 9 | “Carney said Tuesday his country has overrelied on easy economic ties to the U.S.…” plus full quote | No |
| News.com.au | 210886 | 6 / 6 | Carney said reducing ties would cost but benefits were clear, as retaliatory tariffs took effect | No |

Research also logged **`html_empty:5`**, `chrome_or_thin:1` — extra candidates died. The admitted pair is not body-starved.

### C. Extraction

**Both sources: 0 facts.** Discarded: Carney said Canada relied too much on one U.S. partner; tariffs on $27.6bn U.S. goods took effect Tuesday.

`explicitLeaderToldThat` (Pattern #2) does not fire on “said Tuesday his country has overrelied…”.

### D. Pairwise CORE

No CORE on either side. First mismatch: **extraction coverage**.

### E. Gate path

cluster (quote + tariff day) → retrieval OK on pair → **zero facts** → CORE 0 → hold.

**Root-cause family:** `EXTRACTION_COVERAGE`  
Not `SOURCE_SELECTION`: News.com.au still carries the Carney quote; Hill is the right primary.  
**Recoverable safely?** Yes if both emit `Carney said Canada relied too much on U.S. economic ties` (or `Canada will reduce U.S. reliance`) as CORE from those quotes.  
**Leverage:** said + named leader + that-clause / paraphrase of overreliance.

---

## 8. Saudi warning

**IDs:** `c_147179d07b953028` · rank 31 · score 42 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Saudi civil defence sends potential-danger warning for three areas near Yemen.
- **Ranking families:** **1** / 1 candidate. Research still admitted MEE live-blog + NYT `saudi-arabia-yemen-houthis-energy-attack`. `sameEventPass=2`, **`sameEventReject=3`**. Adjacent Houthi-attack story, not a second warning write-up.

### B. Retrieval

| Source | HTML | Allowed / clean | Notes | Retrieval limiting? |
|---|---:|---:|---|---|
| MEE live-blog | 40196 | 3 / 3 | Warning in Najran / Abha / Jazan after Houthi strikes | No |
| NYT | **0** | 0 | `html_empty` | **Yes** |

Also `html_empty:4`, `tier_low:2`, `chrome_or_thin:2` on other attempts.

### C–D. Extraction / pairwise

MEE CORE: `Saudi | warned | potential danger three areas bordering Yemen` (SUPPORTED, ARTICLE_BODY).  
NYT: no body → no facts. No pair. First mismatch is **not** CORE compare.

### E. Gate path

cluster (1 ranked family; research grafted NYT) → **NYT retrieval empty** → extraction cannot run on source B → same-event label is misleading → CORE 0 → hold.

**First unrecoverable point:** retrieval of the only admitted second URL.

Even if NYT HTML were obtained, the path is a **Houthi energy-attack** piece, not a second civil-defence warning write-up. A retrieval-only repair is therefore **not** an obviously safe path to multi-CORE.

**Root-cause family:** `RETRIEVAL_LIMITATION`  
(Secondary: `SOURCE_SELECTION` / adjacent-event pairing. Ranking never had a second warning family.)  
**Recoverable safely?** Not from this pair without a real second warning body. Do not count as a safe hypothetical multi-CORE.  
**Leverage:** find/fetch a second warning article; do not treat NYT attack coverage as confirmation.

---

## 9. Bombardier

**IDs:** `c_0915780eb1e2b59c` · rank 34 · score 36 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** Bombardier caught in the U.S.–Canada feud.
- **Ranking families:** **1** / 1. Research pair: CBS + Yahoo Malaysia. `sameEventPass=2`. Same Trump Truth Social threat. Independence gate admitted both (Yahoo often syndicates; ranking still 1 family).

### B. Retrieval

| Source | HTML | Allowed / clean | Usable sentences | Retrieval limiting? |
|---|---:|---:|---|---|
| CBS | 624706 | 14 / 14 | “Trump threatened on Monday to block the Montreal-based company's sales in the U.S.…” + Truth Social quote | No |
| Yahoo MY | 383821 | 14 / 14 | “Trump called for Bombardier to be shut out of the American market…” | No |

### C. Extraction

**CBS:**

| SPO | Role | Entailment | Note |
|---|---|---|---|
| Bombardier \| banned \| selling planes US customers | uncertainty | AMBIGUOUS | Analyst “unclear if Trump could legally ban…” — forecast, not the threat |
| Bombardier \| fell \| roughly 3% Tuesday | detail | SUPPORTED | Market reaction |

Threat lede **not extracted**.

**Yahoo:**

| SPO | Role | Entailment |
|---|---|---|
| President Donald Trump \| market_exclusion_threat \| Bombardier US market | **core** | SUPPORTED |
| plus unrelated/background Global Express / Gulfstream / banks | detail | mixed |

### D. Pairwise CORE

Yahoo CORE `Trump | market_exclusion_threat | Bombardier` vs CBS: no CORE (only uncertainty + detail). First mismatch: **extraction coverage** on CBS (explicit threat sentence unused). Not predicate-synonym: CBS never built the threat triple.

### E. Gate path

cluster (same threat) → retrieval OK → **CBS misses the threat CORE** → independence already passed → CORE 0 → hold.

**Root-cause family:** `EXTRACTION_COVERAGE`  
**Recoverable safely?** Yes for multi-CORE if CBS emits the same threat CORE already present on Yahoo. Downstream: 1-family ranking + possible dominance if Yahoo remains fact-thin. Do not claim WRITE_ELIGIBLE.  
**Leverage:** extract `Trump threatened to block/ban Bombardier U.S. sales` from the CBS Truth Social paragraph. Pattern #3 DOE-loan helper is irrelevant.

---

## 10. Hormuz submarine

**IDs:** `c_b14bb2d645d8842c` · rank 42 · score 32 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** U.S. downplays Iran's seizure of unmanned sub in Hormuz Strait.
- **Families:** 2 / 2 — and those two are **not** sub-seizure stories:
  - Doha News: Qatar PM/FM meets Iranian FM on Hormuz de-escalation / corridor.
  - Tehran Times: Araghchi briefs parliament on Hormuz / Iran–Oman MOU.
- `sameEventPass=2`, `sameEventReject=3`, `html_empty:2`. Weak headline agreement 0.154.
- **One event?** **No.** Title event ≠ researched pages. Cluster is Hormuz-themed, not sub-seizure identity.

### B. Retrieval

Both admitted URLs have bodies (192k / 32k HTML; 14 and 10 clean paras). Retrieval of **these** pages is fine. `html_empty:2` may be the actual sub-seizure articles dying — unused, not in ranking beyond these two.

### C. Extraction (different events)

**Doha:** `Pakistani | signed | June … mediation`; `Iran | announced | focal point…`; `Iranian | announced | significant threat navigation` (mines).  
**Tehran Times:** `Araghchi | confronted | US pressure`; `Iran | rejected | Washington’s attempts to dictate maritime traffic`.

None is “U.S. downplays unmanned-sub seizure.”

### D. Pairwise CORE

No shared triple. First mismatch: **same-event / event identity** (subjects, predicates, and objects are different diplomatic events). Comparison never reaches a narrow representation miss.

### E. Gate path

**cluster impure** → research admits two Hormuz-adjacent pages → retrieval OK → extraction of *those* pages is internally coherent → same-event **incorrectly passed** → CORE 0 (correct) → hold.

**First unrecoverable point:** clustering / event identity, before extraction quality matters.

**Root-cause family:** `CLUSTERING_OR_EVENT_IDENTITY`  
Also `ACTUALLY_NOT_SAFE` to treat this pairing as confirmation of the title event.  
**Recoverable safely?** Not on this pair. Multi-CORE would require different sources that actually report the seizure/downplay. Ranking has no such third family.  
**Leverage:** cluster identity, not CORE matching.

---

## 11. EU–Greenland

**IDs:** `c_84d03baf1f038b0d` · rank 18 · score 60 · terminal `NO_SHARED_CORE`

### A. Discovery / clustering

- **Title:** EU pledges €200M to Greenland hours before Trump posts map of island under U.S. flag.
- **Families:** 3 / 3. Pair: Radio-Canada (true EU–Greenland piece) + **France 24 URL `canada-will-move-faster-from-us-reliance-as-tariffs-take-effect…`** (Carney / tariffs). `sameEventPass=2`, **`sameEventReject=4`**, `html_empty:1`. Adjacent Trump-map / Canada-day stacking.

### B. Retrieval

| Source | HTML | Allowed / clean | Body? | Retrieval limiting? |
|---|---:|---:|---|---|
| Radio-Canada | 107167 | 14 / 14 | Full EU €200M / joint declaration story | No |
| France 24 | 376870 | **2 / 2** | Video-player chrome + **one Carney/tariff paragraph** | Thin / wrong page, not a Greenland body |

### C. Extraction

**Radio-Canada:** `Greenland | announced | €200 million partnership package` (subject stolen from “EU announced … with Greenland”); `Greenland | signed | joint declaration`.  
**France 24:** `Mark Carney | cut | economic reliance United States retaliatory tariffs`.

### D. Pairwise CORE

Different events. First mismatch: **same-event / source identity** (Greenland package vs Carney tariffs). Not a narrow SPO miss.

### E. Gate path

cluster (3 families, Trump-map gravity) → **research selected a Canada-tariff France 24 URL** → retrieval returns a thin wrong article → same-event incorrectly passed → extraction of two different COREs → CORE 0 → hold.

**First unrecoverable point:** source selection (wrong second URL). Radio-Canada extraction errors are secondary; they never get a second Greenland body.

**Root-cause family:** `SOURCE_SELECTION`  
**Recoverable safely?** Only if the unused third family is a real EU–Greenland confirmer. That URL was not inspected. Do **not** count as an obviously safe multi-CORE from extraction-only work.  
**Leverage:** stop pairing Greenland with Carney/tariff/map chrome; use the unused family if it is on-event.

---

## 12. Bell Jar

**IDs:** `c_13cda1e6998aa073` · rank 46 · score 22 · terminal `FACT_GRAPH_INVALID` (action `HOLD_SOURCE_DOMINANT`)

### A. Discovery / clustering

- **Title:** Deadwyler, Barinholtz, Storrie join Eilish/Mulligan in The Bell Jar.
- **Ranking families:** 1 / 1. Pair: Express Tribune + Yahoo. `sameEventPass=2`. One cast-confirm event. Yahoo is typically a syndicate/republisher.

### B. Retrieval

| Source | HTML | Allowed / clean | Notes |
|---|---:|---:|---|
| Tribune | 181549 | 14 / 14 | Full cast lede |
| Yahoo | 562669 | 5 / 5 | Wrapped production + supporting-cast confirm; `chrome_or_thin:1` elsewhere |

Not the limiter.

### C–D. Extraction / pairwise

Shared verified multi-CORE (sources=2):

| Field | Value |
|---|---|
| Subject | Danielle Deadwyler |
| Predicate | joined |
| Object | The Bell Jar |
| Role | core |
| Entailment | SUPPORTED |
| Provenance | ARTICLE_BODY, valid |

Tribune-only extras (`Deadwyler joined the cast` as Dr Nolan; Plath publication “announced”; etc.) stay single-source.

### E. Gate path

cluster → retrieval OK → extraction OK → independence admitted → same-event OK → **verified multi-CORE = 1** → fact graph health `ok` / `WRITE` internally → **dominance `extreme_fact_dominance=1` → `HOLD_SOURCE_DOMINANT`**.

Diagnostic bucket `FACT_GRAPH_INVALID` is the hold wrapper; graph health is valid. This is the intended Pattern #2 recovery plus the existing dominance brake.

**First unrecoverable point for WRITE_ELIGIBLE:** downstream dominance, after CORE success.

**Root-cause family:** `VALID_DOWNSTREAM_HOLD`  
**Recoverable safely as WRITE_ELIGIBLE?** No, not without changing the dominance gate. Already **is** verified multi-CORE.  
**Leverage:** none for this investigation; do not loosen dominance.

---

## Summary table

| Event | Terminal bucket | FIRST failure | Root-cause family | Recoverable safely? | Likely leverage |
|---|---|---|---|---|---|
| Iran airline sanctions | NO_SHARED_CORE | Fox emits 0 facts; Hill emits campaign-launch not Tuesday sanctions | EXTRACTION_COVERAGE | Yes → multi-CORE if both emit Treasury/US aviation sanctions | Lede sanctions sentence |
| UK/FR/CA settlement ban | NO_SHARED_CORE | Joint-ban lede stolen to `Israeli`; Al-Monitor matching lede is uncertainty/AMBIGUOUS | EXTRACTION_COVERAGE | Yes → multi-CORE if both emit CA/FR/UK announced settlement import ban | Keep joint announcers; don’t allegation-tag the ban clause |
| South Park rename | NO_SHARED_CORE | THR 0 facts; Variety subject=`Season` | EXTRACTION_COVERAGE | Yes → multi-CORE if both emit South Park/creators announced rename | Pattern #1 leftover on show name |
| Hurricane Lowell | NO_SHARED_CORE | Shared rain/outage sentences never extracted | EXTRACTION_COVERAGE | Yes → multi-CORE on impacts; not on Cat 1 vs 2 / warning status | Impact sentences, not warning helper |
| Canada tariffs | NO_SHARED_CORE | Both emit inverted Trump/US tariff COREs | EXTRACTION_COVERAGE | Yes → multi-CORE on Canada retaliatory tariffs in force | Stop US-clause subject steal |
| Miliband settlements | NO_SHARED_CORE | MEE 0 facts on UN/12-country restrictions; Guardian inverts retaliation onto Miliband | EXTRACTION_COVERAGE | Maybe → multi-CORE only on the shared restrictions fact, not the analysis title | Live-blog sentence + “Reacting to X” guard |
| Carney US-ties | NO_SHARED_CORE | Both bodies quote Carney; 0 facts | EXTRACTION_COVERAGE | Yes → multi-CORE on Carney said overreliance / reduce US ties | Leader + said + overreliance paraphrase |
| Saudi warning | NO_SHARED_CORE | NYT `html_empty`; ranking has only 1 warning family | RETRIEVAL_LIMITATION | No (NYT is adjacent attack story even if fetched) | Second warning source, not NYT |
| Bombardier | NO_SHARED_CORE | CBS skips explicit Trump threat; Yahoo already has CORE | EXTRACTION_COVERAGE | Yes → multi-CORE if CBS emits the threat | CBS Truth Social paragraph |
| Hormuz submarine | NO_SHARED_CORE | Cluster/research pair are diplomacy pages, not the seizure | CLUSTERING_OR_EVENT_IDENTITY | No on this pair | Event identity, not CORE |
| EU–Greenland | NO_SHARED_CORE | Second URL is France 24 Carney/tariffs | SOURCE_SELECTION | Unknown (unused 3rd family not inspected) | Pick an on-event Greenland confirmer |
| Bell Jar | FACT_GRAPH_INVALID / HOLD_SOURCE_DOMINANT | Multi-CORE already; dominance hold | VALID_DOWNSTREAM_HOLD | Already multi-CORE; not WRITE_ELIGIBLE | Leave dominance in place |

---

## Aggregate (primary family, n=12)

| Family | Count | Events |
|---|---:|---|
| RETRIEVAL_LIMITATION | 1 | Saudi warning |
| CLUSTERING_OR_EVENT_IDENTITY | 1 | Hormuz submarine |
| EXTRACTION_COVERAGE | 8 | Iran, settlement ban, South Park, Lowell, Canada tariffs, Miliband, Carney, Bombardier |
| REPRESENTATION_MISMATCH | 0 | — (near-misses are coverage/actor-steal, not two good triples that differ narrowly) |
| OVERSTRICT_ENTAILMENT_OR_ROLE | 0 as **primary** | Settlement Al-Monitor lede is secondary only |
| SOURCE_SELECTION | 1 | EU–Greenland |
| VALID_DOWNSTREAM_HOLD | 1 | Bell Jar |
| ACTUALLY_NOT_SAFE | 0 as primary | Hormuz pairing is unsafe **as confirmation of the title**; filed under clustering |

---

## Hypothetical funnel impact (safe repairs only, gates unchanged)

**Question:** if only *obviously safe* root causes were repaired — no loosened same-event / independence / entailment / dominance / fact-graph — how many of these 12 could plausibly become **verified multi-CORE**?

Count a packet only when **both admitted bodies already contain the same explicit fact** and the failure is that the extractor did not represent it.

| Count | Meaning |
|---:|---|
| **7** | High-confidence new multi-CORE: Iran, settlement ban, South Park, Lowell (impacts), Canada tariffs, Carney, Bombardier |
| **+1 optional** | Miliband, only if restricted to the shared “countries restrict settlement trade” sentence (not the analysis claim, not consulate-only CORE) |
| **Already 1** | Bell Jar (do not double-count) |
| **0** | Saudi (retrieval of a likely different event), Hormuz (wrong event), EU–Greenland (wrong second URL; third family unknown) |

**Approximately 7 (plausibly 8 with Miliband) of these 12 could become verified multi-CORE.**

That is **not** WRITE_ELIGIBLE:

- Lowell may later `FACT_CONFLICT` on category or warning status if those are extracted.
- Canada tariff dollar figures ($20bn vs $28bn) may conflict if bound as one quantity.
- Bombardier / Bell Jar remain 1-family / dominance-prone.
- Settlement / Iran unused families were not needed for CORE but were not dominance-tested.

No packet other than Bell Jar has a demonstrated clean path through fact graph **and** dominance.

---

## Recommendation (exactly one)

**`NARROW_EXTRACTION_PASS`**

Eight of the twelve “clearly good” holds die after successful retrieval and same-event admission, on sentences a human already treats as the story. The misses are coverage (empty extract on an explicit lede) and actor steal / inversion — not missing HTML, not Pattern #2/#3 gold holes, and not a need to loosen CORE gates.

Do **not** choose:

- `FIX_RETRIEVAL` — only Saudi is primarily retrieval, and fetching NYT would not obviously confirm the warning.
- `FIX_SOURCE_SELECTION` — EU–Greenland only (plus Hormuz is clustering, not a better picker on the same cluster).
- `NARROW_CORE_REPRESENTATION_PASS` — there are almost no pairs of well-formed COREs that fail a narrow compare.
- `FIX_CLUSTERING` — only Hormuz is first-failure clustering.
- `INVESTIGATE_DOWNSTREAM_HOLDS` — only Bell Jar, already understood.
- `NO_SAFE_FIX_FOUND` — seven safe extraction recoveries are evidenced.

**Still out of scope for any follow-up unless explicitly requested:** Pattern #1/#2/#3 broadening, synonyms, thresholds, ranking, writer, publish, new top-50, production.

**STOP.**
