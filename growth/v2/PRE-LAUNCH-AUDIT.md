# YuToday V2 — pre-launch adversarial audit

**Date:** 2026-09-07  
**Auditor stance:** Try to break it. Do not rubber-stamp.  
**Activation performed:** **NONE** (`AUTO_PUBLISH` left false; Vultr mass ingest not restarted).

Related reports:

- `EXISTING-SYSTEM-AUDIT.md`
- `PIPELINE-DESIGN.md`
- `DRY-RUN-REPORT.md`
- `CONTENT-QUALITY-AUDIT.md`
- `SECURITY-AUDIT.md`
- `COST-AUDIT.md`

---

## Executive result

# FAIL — DO NOT ENABLE

Controlled publishing is **not** safe to turn on.

Gate unit tests and fail-closed publish plumbing look solid, but **end-to-end content quality, geography coverage, research reliability, and originality** fail the production bar. Enabling now would risk shipping near-copies / opinion essays under high automated scores.

---

## Adversarial checklist

### COUNTRY FILTER

| Test | Result |
|------|--------|
| India local rejected (unit) | PASS |
| US Fed accepted (unit) | PASS |
| BBC publisher ≠ Canada event → CA (unit) | PASS |
| Dry-run geography balance US/UK/CA/AU | **FAIL** — 12 US / 1 CA / 0 UK / 0 AU |
| NASA story labeled CA | **FAIL** — misclassification in READY |
| Non-target leak via thin titles | Residual risk — monitor |

### DUPLICATES / CLUSTERING

| Test | Result |
|------|--------|
| Three layoff headlines → 1 cluster (unit) | PASS |
| Syndication defeat clustering | Partial — Google News name variance still fragments some events |
| Update creating second URL | Not fully proven in dry-run (no update path wired) |
| Keeper slug collision | PASS this run (0 conflicts); guard exists |

### SOURCES

| Test | Result |
|------|--------|
| Reuters/WH tiers (unit) | PASS |
| Unknown LOW (unit) | PASS |
| Spam/aggregators as sole evidence | Mostly blocked |
| Copied sites as “independent confirmation” | **WEAK** — single-source READY common |
| Primary sources preferred | Partial — A-tier rare in READY |

### FACTS

| Test | Result |
|------|--------|
| Thin/vague reject (unit) | PASS |
| Articles from insufficient info | Improved post-scrape gate; still short READY (230w NASA) |
| Unsupported quotes | **RISK** — quotes present; not independently verified in audit |
| Conflicting reports as settled | Not stress-tested with conflicting cluster |

### AI / GENERATION

| Test | Result |
|------|--------|
| Dry-run never publishes | PASS |
| AI fail → was desk-compile | **FAIL historically** — pasted scrapes with chrome; **now default HOLD** unless `V2_ALLOW_DESK_COMPILE=true` |
| JSON/parser broken publish | PASS (fail closed) |
| Hallucinations past validation | **OPEN** — validator does not claim-check |

### QUALITY

| Test | Result |
|------|--------|
| Filler phrase detect (unit) | PASS |
| Chrome (“Save this story”) in READY | **FAIL** on dry-run output; detector expanded after |
| Opinion essays as news | **FAIL** |
| Template sameness | Mixed |
| Inflated quality scores | **FAIL** — 94–100 on human-FAIL pieces |

### SEO (V2 drafts — not live)

| Check | Result |
|--------|--------|
| Proposed unique slug | Present on drafts |
| Live NewsArticle/canonical for V2 | N/A (not published) |
| Date manipulation | Not observed |

### KEEPERS (live site)

| Check | Result |
|--------|--------|
| 67 keepers HTTP 200 | **PASS (67/67)** |
| Canonicals self `/news/{slug}` | PASS on sampled checks during sweep |
| Indexable (no mass noindex) | PASS on sweep heuristic |
| All 67 in root `sitemap.xml` | **PASS (67/67, 0 missing)** |
| V2 did not mutate keepers | PASS |

### RATE LIMIT

| Test | Result |
|------|--------|
| Burst >20 blocked (unit) | PASS |
| DB-level quota table | Schema drafted (`v2_publish_quota`); **not applied to prod yet** — filesystem limiter only |

### CRON / RACE

| Test | Result |
|------|--------|
| Duplicate cron double-publish | Mitigated by dry-run + unwired publish; **prod idempotency incomplete** until PG unique + quota live |
| Overlapping workers | Not load-tested on Vultr |

### COST

| Test | Result |
|------|--------|
| Cheap before AI | PASS |
| Dry-run AI ~$0.01 | PASS |
| Monthly ceiling exists | PASS |
| Expensive unnecessary ops | Research retries on blocked hosts |

### SECURITY

| Test | Result |
|------|--------|
| Publish/admin auth on ingest/cron/repair/cleanup | PASS (CRON_SECRET) |
| Query-string secret | **WARN** |
| Client-bundled API keys | Not found for Mistral/DB |
| Search desk publish while keep/V2 off | Blocked |

### FAIL-CLOSED

| Test | Result |
|------|--------|
| Research fail → HOLD | PASS |
| Validation fail → not READY | PASS |
| Dry-run / auto-off → not public | PASS |
| AI fail desk-compile junk → READY | **FAIL** on audited run (mitigation landed after) |

---

## Blocking issues (must fix before any enablement)

1. **Content originality / scrape chrome** — READY drafts included publisher UI and near-copied magazine prose; automated score did not stop them.
2. **Opinion/commentary selection** — essays cleared importance/source gates.
3. **Four-country coverage failure** — pipeline not producing UK/AU (and barely CA) excellence mix.
4. **Country mislabels** — at least one READY with wrong `primary_country`.
5. **Human publish pass rate 23%** (3/13) — far below “excellent articles” bar.
6. **&lt;20 READY drafts** for required content sample — research success rate still too low / funnel too US-politics skewed.
7. **Quality threshold / scoring trust** — scores ≠ human judgment; need originality + chrome + news-vs-opinion gates.
8. **Prod rate-limit / idempotency** — filesystem-only until `schema-v2.sql` applied and publish wired carefully.
9. **Desk-compile default** — must remain off (`V2_ALLOW_DESK_COMPILE` unset).

---

## Non-blocking strengths

- Mass ingest remains OFF via `KEEP_MODE`.
- V2 publish unwired + double flag gate.
- Unit adversarial gates 17/17.
- Keepers live + sitemap intact.
- Cost architecture is correctly ordered.
- Search-desk backdoor closed when V2 auto-publish is off.

---

## Activation rule (unchanged)

Do **NOT**:

- set `V2_AUTO_PUBLISH=true`
- set `V2_DRY_RUN=false`
- restart Vultr publishing/ingest timers
- disable `KEEP_MODE` / re-enable mass ingestion

Wait for an explicit human authorization **after** a future audit that ends in PASS.

---

## Final line

**FAIL — DO NOT ENABLE**
