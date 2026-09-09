# YuToday V2 — cost audit

**Date:** 2026-09-07  
**Basis:** Dry-run B metrics + configured budgets.

---

## Architecture cost order (correct)

```
~900 discovered
  → country / cluster / source / importance (CPU only)
  → ~60 research candidates
  → ~27 successful scrapes (HTTP)
  → ~27 Mistral calls
  → ≤20 publishable/day (hard cap; 0 this phase)
```

Cheap filters run **before** AI. This matches the required funnel shape.

---

## Observed dry-run cost

| Item | Value |
|------|------:|
| AI calls | 27 |
| Est. AI cost (Mistral small heuristic) | **~$0.011** |
| Research HTTP fetches | tens (uncounted exactly; jina.ai fallback may apply) |
| Published articles | 0 |
| Cost per published article | n/a (none published) |

At this discovery volume, **AI cost is negligible**. Dominant future cost is:

1. Research fetch volume / jina proxy usage  
2. Mistral tokens if `maxResearch` and draft retries rise  
3. Engineering time for failed scrapes (not API $)

---

## Configured ceilings

| Setting | Default | Role |
|---------|---------|------|
| `V2_MONTHLY_BUDGET_USD` | 150 | Stops new research/AI when estimated spend exceeds |
| `V2_MAX_RESEARCH` | 25 (overrideable per run) | Caps expensive stage |
| `V2_DAILY_LIMIT` | 20 | Hard publish cap |
| `V2_MISTRAL_COST_PER_1K` | 0.0002 | Estimate only — verify vs live Mistral pricing |

---

## Projected production (if fixed & activated)

Assumptions: 10–20 published/day, ~2–3 AI calls per publishable story (write + rare recluster), research on ~40–80 candidates/day.

| Horizon | Est. Mistral | Notes |
|---------|-------------:|-------|
| Day | $0.05–$0.50 | Dominated by write tokens |
| Month (30d) | **$2–$15** | Well under $150 ceiling |

**Risk of cost blow-up:** Sending thousands of stories to LLM (prevented), or unbounded jina/reader fetches without host allowlists.

---

## Waste identified

1. Research attempts against hard-block hosts (Axios, some paywalls) — burn time, not much $.  
2. Drafting opinion essays that fail human QA — wasted AI calls.  
3. Desk-compile after AI “success” parsing still can burn a call then fail validation.

---

## Recommendations

- Prefer publisher RSS direct URLs over Google News unwrap.  
- Host allowlist for research scrapes.  
- Skip AI write for clusters that fail chrome/originality prechecks.  
- Keep monthly budget ceiling; on breach → HOLD, never degrade to garbage generation.
