# YUToday V2 — Final Blocker Fix Report

**Verdict: FAIL — DO NOT ENABLE**

Date: 2026-09-07  
Nothing published. Publish path unwired. Keepers untouched.

---

## Blocker fixes shipped

### 1. Sports / international geography
- F1 venue rules: Italian/Monaco → INTL; British → UK; Canadian → CA; Australian → AU; US GPs → US.
- Driver/team/publisher nationality must not override event venue.
- UEFA / Champions League / Europa / Conference / World Cup / Euros → INTL (not English-club desk).
- Premier League / WSL / FA Cup / named UK clubs → UK.
- Regression tests: `geo_f1_*`, `geo_epl_*`, `geo_champions_league_intl_not_uk`, `geo_wsl_uk`.

### 2. Google News URL unwrap
- Dedicated resolver prefers real publisher URLs (decode / meta / redirect / batchexecute).
- Unresolved Google wrappers discarded; research requires ≥1 scraped publisher page.
- RSS description alone is not a research substitute.

### 3. Borderline title similarity (Spider-Man UK)
- Classification **A** — unavoidable entity/event terms.
- Title expression similarity strips entities + title noise; exact-copy titles still FAIL.
- Global originality thresholds unchanged.

---

## Targeted tests

| Suite | Result |
|-------|--------|
| Originality regressions | 16/16 PASS |
| Audit gates (incl. new geo) | 43/43 PASS |
| Google News resolver | 8/8 PASS |
| Keepers | 67/67 HTTP 200, canonical, indexable, sitemap |

---

## Fresh dry-run (post-fixers)

```
discovered 1600
researched 29
drafts 16
originalityHolds 10
researchMoreHolds 13
READY 6
published 0
```

Publisher feeds contributed (`publisher_target_country_items=1587`).  
`AUTO_PUBLISH=false`, `DRY_RUN=true`, six `publish_blocked:DRY_RUN=true` notes.

---

## Manual READY audit (6)

| # | Title | Country | Cat | Sources | Multi | Dom | Orig | TitleSim | Q | Human | Reason |
|---|-------|---------|-----|---------|-------|-----|------|----------|---|-------|--------|
| 1 | Hockey Gear Costs Surge as Tariffs Reshape Canadian Market | CA | politics | Independent (MN hockey ecommerce) + CBC (Alberta honey tariffs) | 2 | 0.50 | 75 | 0.18 | 89 | **FAIL** | Sources are not same-event; topic pairing is spurious |
| 2 | Melbourne Man Pleads Guilty to Murder… | AU | world | ABC URL + BBC | 1 | 0.50 | 71 | 0.22 | 85 | **PASS** | Same-event multi-source; country correct |
| 3 | Liverpool Women Dominate Charlton in WSL… | UK | sports | BBC live + Guardian WSL *preview* (different club angle) | 1 | 0.53 | 79 | 0.29 | 92 | **FAIL** | Second source is preview of another story, not match report |
| 4 | Champions League kicks off 36-team era… | UK→should INTL | sports | Guardian CBS panel + AP preview | 1 | 0.63 | 85 | 0.18 | 94 | **FAIL** | International competition labeled UK; geo fix landed after this run |
| 5 | Zack Polanski Loses Holborn… Byelection | UK | politics | Guardian campaign piece + Independent | 2 | 0.45 | 77 | 0.25 | 93 | **FAIL** | Title/lead claim **loss**; atomic fact says **won**; sources look pre-result campaign coverage |
| 6 | Scottish Government Unveils NHS Board Reduction… | UK | business | Border Telegraph (boards) + Guardian (datacentre boom) | 1 | 0.46 | 77 | 0.27 | 92 | **FAIL** | Second source unrelated; multi-support not same event |

**Human PASS: 1/6 (17%)** — required ≥90% with READY ≥5.

Automated “all clear” metrics (quality ≥85, expression below hold, two URLs) overstate readiness. Manual review fails on source-event identity and one fact/title contradiction.

---

## Safety

| Check | Status |
|-------|--------|
| Keepers HTTP 200 | 67/67 |
| Canonical | 67/67 |
| Indexable | 67/67 |
| Sitemap | 67/67 |
| Keeper edits | 0 |
| Publications | 0 |
| `AUTO_PUBLISH` | false |
| Publish → `saveArticle` | unwired (`publish_wiring_disabled_until_authorization`) |
| Vultr ingest | not restarted |

---

## Why FAIL (not volume)

Volume cleared (`READY=6 ≥ 5`). Human quality did not.

Remaining failure mode is **not** the three named blockers in isolation. It is **cross-source event identity / claim consistency**: the pipeline can attach two reputable URLs and still invent a title that contradicts facts, or treat unrelated articles as multi-support.

That is outside “blocker-only” geography / Google unwrap / title-noise scope. Do not enable publishing until same-event source pairing and title↔fact consistency are fixed and a fresh dry-run hits ≥90% human PASS.

---

## Owner actions (explicitly NOT done)

- Do NOT enable publishing
- Do NOT connect READY to `saveArticle`
- Do NOT restart Vultr ingest
- Do NOT lower quality floor / originality / multi-source rules
