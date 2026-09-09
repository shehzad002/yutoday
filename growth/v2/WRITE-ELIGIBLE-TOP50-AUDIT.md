# Top-50 human-audit artifact (measurement only)

**Generated:** 2026-09-08T20:11:16Z  
**Mode:** `STOP_BEFORE_WRITING` · `V2_AUTO_PUBLISH=false` · `V2_DRY_RUN=true`  
**Command:** `npx tsx scripts/v2-write-eligible-diagnostic.ts --limit=50 --discover=1000`  
**Writer:** not run · **Publish:** off

This is an inspection log of the fresh diagnostic rows. No extractor, ranking, or gate changes were made for this file.

## Slate judgment

| Bucket | Count |
|---|---:|
| Clearly good (real event, independent families, two-source same-event) | 12 |
| Borderline | 15 |
| Clearly bad / noisy | 23 |

**WRITE_ELIGIBLE:** 0  
**Verified multi-CORE rows:** 2 (both later holds, not write)

## Per-row audit

| Rank | Score | Fam | Adm. src | Multi-CORE | Terminal | Title | Publishers | Independence / same-event | CORE / graph | Suspicious or borderline |
|---:|---:|---:|---:|---:|---|---|---|---|---|---|
| 1 | 86 | 4 | 2 | 0 | NO_SHARED_CORE | Lori Loughlin files for divorce | Rebecca Cohen; Global News | Independent; sameEventPass=2 | no verified multi-CORE; numeric conflict 250 vs 2020 | Celebrity divorce; not a hard-news CORE packet |
| 2 | 84 | 3 | 2 | 0 | NO_SHARED_CORE | US hits Iranian airlines with sweeping sanctions | The Hill; Fox Business | Independent; sameEventPass=2 | no_verified_multi_core | Good event; extractor miss |
| 3 | 78 | 4 | 2 | 0 | NO_SHARED_CORE | Lindsay Clancy lawyer asks Trump to pardon mom | Newsweek; Seattle Times | sameEventPass=2, reject=1 | no_verified_multi_core | Crime/pardon feature |
| 4 | 78 | 7 | 2 | 0 | NO_SHARED_CORE | Canada, France, UK to ban settlement imports | The Hill; Al-Monitor | Strong families; sameEventPass=2 | no_verified_multi_core | Good event; known actor-steal class |
| 5 | 78 | 4 | 2 | 1 | FACT_GRAPH_INVALID | MAC urges CFP to recognize WMU over Michigan | AP; The Hill | sameEventPass=2, reject=2 | multi-CORE=1; FACT_CONFLICT quantity 1 vs 12 | Real sports dispute; numeric conflict hold |
| 6 | 78 | 5 | 2 | 0 | NO_SHARED_CORE | South Park changing name to South America | Hollywood Reporter; Variety | Independent; sameEventPass=2 | no_verified_multi_core | Good event; Pattern #1 class leftover |
| 7 | 76 | 2 | 1 | — | NO_SECOND_SOURCE | NRL is a one-man band / AFL rebellion | Roy Masters | Thin retrieval | — | Opinion/column; off_topic |
| 8 | 74 | 3 | 2 | 0 | NO_SHARED_CORE | Apple Watch shipments rise 14% | 9to5Mac; Joe Rossignol | sameEventPass=2 | no_verified_multi_core | Market recap, not hard outcome |
| 9 | 70 | 2 | 2 | 0 | NO_SHARED_CORE | Iceland summons U.S. ambassador over Trump map | Global News; Globe and Mail | Heavy html_empty/chrome; seReject=5 | no_verified_multi_core | Real event; messy retrieval |
| 10 | 68 | 6 | 2 | 0 | EVENT_PURITY_FAILED | Porto v Manchester City live | Guardian live; BBC | sameEventPass=2 | purity=0.455; HTML contaminants | Liveblog / chrome contamination |
| 11 | 68 | 4 | 2 | 0 | NO_SHARED_CORE | US Open QF Tiafoe v Michelsen after Sabalenka | Guardian live; AP | sameEventPass=2 | no_verified_multi_core | Live tennis wrap; pairing risk |
| 12 | 68 | 3 | 2 | — | SECOND_SOURCE_NOT_SAME_EVENT | Bunnings pic / Australia’s NFL team | Fox Sports; Fox Sports | Same publisher family | — | Same-family pairing |
| 13 | 66 | 2 | 2 | 0 | NO_SHARED_CORE | Hurricane Lowell rain and outages on Kauaʻi | Seattle Times; CBS | Independent; hard outcome | no_verified_multi_core | Good weather event; warning-status still split |
| 14 | 66 | 2 | 2 | 0 | EVENT_PURITY_FAILED | Colin from Accounts star leads thriller | Guardian; Yahoo | sameEventPass=2 | purity=0.063 | Entertainment / related-card mix |
| 15 | 66 | 2 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Tasmania surgery wait times | Clancy Balen | seReject=2 | — | Thin + not same event |
| 16 | 66 | 2 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Albanese undeclared golf-club membership | Jake Evans | seReject=10 | — | Single usable source |
| 17 | 66 | 2 | 2 | 0 | NO_SHARED_CORE | Where Canada’s counter-tariffs will hit wallets | Global News; Guardian | sameEventPass=2 | no_verified_multi_core | Good policy event |
| 18 | 60 | 3 | 2 | 0 | NO_SHARED_CORE | EU pledges €200M to Greenland / Trump map | Radio-Canada; France 24 | seReject=4 | no_verified_multi_core | Two adjacent Trump-map stories risk |
| 19 | 58 | 2 | 2 | 0 | NO_SHARED_CORE | Miliband overturned FO inertia on settlements | Guardian; Fleur Hargreaves | sameEventPass=2 | no_verified_multi_core | Good event; analysis lede |
| 20 | 58 | 2 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Crude nears $100 | CBS | CONFLICTING_FACTS | — | Markets live / conflict |
| 21 | 58 | 3 | 2 | 0 | EVENT_PURITY_FAILED | Apple Releases iOS 26.6.2 | Independent; 9to5Mac | sameEventPass=2 | purity=0.25 | Version-mix contamination |
| 22 | 58 | 2 | 0 | — | EXTRACTION_FAILED | China’s exports jump 25% | — | html_empty | — | No publisher page |
| 23 | 56 | 7 | 2 | 0 | NO_SHARED_CORE | Smithsonian chief to retire as Trump fights… | simplywall.st; Guardian | seReject=3; chrome/html_empty | no_verified_multi_core | Known packet/title vs retrieved-page risk |
| 24 | 56 | 6 | 2 | 0 | NO_SHARED_CORE | Iran war latest: Gulf states condemn Houthis | Saudi Gazette; NPR | seReject=2 | no_verified_multi_core | Live “war latest” wrap |
| 25 | 56 | 3 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Spencer Lackey / Lust for Neon | Hollywood Reporter | seReject=4 | — | Entertainment deal |
| 26 | 52 | 3 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Stocks stumbling after Labor Day | CNN | seReject=1 | — | Markets feature |
| 27 | 52 | 2 | 0 | — | EXTRACTION_FAILED | Stronger yen vs AI/tech stocks | — | html_empty | — | No publisher page |
| 28 | 46 | 2 | 2 | 0 | NO_SHARED_CORE | Carney: Canada relied too much on US | The Hill; News.com.au | sameEventPass=2 | no_verified_multi_core | Good quote/event |
| 29 | 42 | 2 | 2 | 0 | NO_SHARED_CORE | Apple likely to announce Beats 360 | MacRumors; Yahoo Tech | seReject=7 | no_verified_multi_core | Rumor / forecast |
| 30 | 42 | 2 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Dow drops 600 points live | CNBC | CONFLICTING_FACTS | — | Live markets |
| 31 | 42 | 1 | 2 | 0 | NO_SHARED_CORE | Saudi civil defence potential-danger warning | Fleur Hargreaves; NYT | 1 family; seReject=3 | no_verified_multi_core | Real warning; role-mismatch class |
| 32 | 42 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Canadian man killed volunteering in Ukraine | Yahoo | seReject=2 | — | Single source |
| 33 | 36 | 1 | 2 | 0 | NO_SHARED_CORE | England coaches tell Lawes/Marchant to prove themselves | Guardian; BBC | 1 family; sameEventPass=2 | no_verified_multi_core | Gold TRUE_REJECT pairing type |
| 34 | 36 | 1 | 2 | 0 | NO_SHARED_CORE | Bombardier caught in U.S.-Canada feud | CBS; Yahoo Malaysia | 1 family; sameEventPass=2 | no_verified_multi_core | Good threat event; 1 family |
| 35 | 36 | 1 | 2 | 0 | EVENT_PURITY_FAILED | Guardian view on English schools | Editorial; BBC | sameEventPass=2 | purity=0.063 | Opinion editorial |
| 36 | 36 | 1 | 0 | — | EXTRACTION_FAILED | Can Australia produce another outback film classic? | — | chrome/html_empty | — | Feature; no page |
| 37 | 36 | 1 | 0 | — | EXTRACTION_FAILED | Push to lower voting age to 16 | — | chrome_or_thin | — | No page |
| 38 | 36 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Border drone activity after laser weapon | AP | CONFLICTING_FACTS | — | Single usable source |
| 39 | 36 | 1 | 1 | — | NO_SECOND_SOURCE | Remilitarisation must not slacken | Guardian | html_empty | — | Thin |
| 40 | 36 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Carney vs Trump: Where the Trade War Goes Next | Global News | seReject=15 | — | Politico-style wrap |
| 41 | 36 | 1 | 0 | — | EXTRACTION_FAILED | TSA PreCheck unlocks airport visits | — | html_empty | — | Promo |
| 42 | 32 | 2 | 2 | 0 | NO_SHARED_CORE | U.S. downplays Iran unmanned-sub seizure | Doha News; Tehran Times | seReject=3 | no_verified_multi_core | Real event; opposing-state pairing |
| 43 | 22 | 1 | 2 | 0 | NO_SHARED_CORE | SEC seeking to expel LSU | David Cobb; NYT | 1 family | no_verified_multi_core | Sports legal; 1 family |
| 44 | 22 | 1 | 2 | 0 | EVENT_PURITY_FAILED | Singapore man guilty in $240M bitcoin theft | Seattle Times; Independent | purity=0.077 | RSS/related contaminants | Crime; purity fail |
| 45 | 22 | 1 | 2 | 0 | NO_SHARED_CORE | Ravens / Lamar Jackson statement game | Sporting News; NYT | chrome-heavy | no_verified_multi_core | Sports preview |
| 46 | 22 | 1 | 2 | 1 | FACT_GRAPH_INVALID | Bell Jar cast (Deadwyler / Eilish) | Express Tribune; Yahoo | sameEventPass=2 | multi-CORE=1; extreme_fact_dominance=1 | Pattern #2 CORE recovered; dominance hold |
| 47 | 22 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Dems ask probe into anniversary data | Mother Jones | seReject=11 | — | Single source |
| 48 | 22 | 1 | 2 | 0 | NO_SHARED_CORE | Ben Simmons returning to NBA / Kings | Salerno; NBA.com | numeric conflict 1 vs 3.5 | FACT_CONFLICT | Sports transaction |
| 49 | 22 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Esports was supposed to be bigger than the NBA | Yahoo Malaysia | chrome/html_empty heavy | — | Feature |
| 50 | 22 | 1 | 1 | — | SECOND_SOURCE_NOT_SAME_EVENT | Ballon d’Or nominee finalists | CBS Sports | tier_low/chrome | — | Sports list |

## Overlap note vs previous slate

This is a **fresh discovery mix**, not a re-research of the prior 50. Overlapping titles include South Park, Iceland map, Smithsonian retire, Hurricane Lowell (new Kauaʻi angle), Saudi warning, Lawes, Bombardier, Bell Jar, US Open live, Carney/Trump trade, TSA PreCheck.

Bell Jar moved from previous `NO_SHARED_CORE` to `FACT_GRAPH_INVALID` with **verified multi-CORE=1** (dominance hold). That is the clearest on-slate impact of Pattern #2.
