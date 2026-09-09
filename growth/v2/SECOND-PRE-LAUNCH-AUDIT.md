# YuToday V2 — second pre-launch audit

**Date:** 2026-09-07  
**Activation performed:** NONE

## Final verdict

# FAIL — DO NOT ENABLE

Second-pass gates fixed the worst pass-1 failure mode (fake 94–100 scores on derivative/opinion content).  
The system now **fail-closes into 0 READY**, which is safer — but it is **not** ready for owner-authorized controlled publishing until it can produce a clean READY set with ≥90% human pass rate.

---

## Checklist

| Area | Result |
|------|--------|
| Quality component scores + critical overrides | PASS (unit + live caps at 69) |
| Originality / source-derivative gate | PASS (2/2 drafts held) |
| Scrape chrome | PASS (unit; no chrome in held drafts) |
| Opinion filter | PASS (unit + ~10 rejects/run) |
| Event-first writer input | PASS (implemented) |
| Multi-source confirmation | PASS (enforced; main READY blocker) |
| Desk-compile default off | PASS |
| Four-country discovery | PASS (US/UK/CA/AU all >0) |
| Country entity overrides (NASA etc.) | PASS (unit) |
| Live country labeling of drafts | **FAIL** (Singapore→UK, Hormuz→UK) |
| READY ≥1 with human ≥90% pass | **FAIL** (READY=0) |
| Keepers 67/67 HTTP + sitemap | PASS (verified this session) |
| Publish blocked / unwired | PASS |
| Cost cheap-first | PASS (~$0.0015 this run) |
| Mass ingest / AUTO_PUBLISH | untouched / off |

---

## Blocking issues

1. **No READY articles** after strict originality + multi-source rules — cannot prove ≥90% human publishability.
2. **Research scrape success for 2 clean independent sources** still too rare (paywalls / Google unwrap).
3. **Residual country mislabels** on generated drafts (even when held).
4. **Primary-source active discovery** not implemented beyond ranking.
5. **Mistral rate limits** can zero the write stage unless paced (mitigated, not eliminated).

---

## Non-blocking progress vs pass-1

- No more fake 98 quality on chrome/opinion/near-copies.
- Discovery no longer US-politics-only.
- Google News multi-publisher independence fixed.
- Draft artifact overwrite bug fixed.
- Keepers safe; nothing published.

---

## Required before any enablement discussion

1. Produce a fresh dry-run with a small READY set (even 5–10) that survive originality **and** human review ≥90%.
2. Fix remaining geography bugs on INTL/Middle East/Asia events.
3. Improve clean multi-source extraction (prefer direct publisher RSS URLs; primary docs).
4. Owner review of READY explanations + risk flags.

Until then: **do not** set `V2_AUTO_PUBLISH=true`, wire `saveArticle`, or restart Vultr ingest.

---

## Final line

**FAIL — DO NOT ENABLE**
