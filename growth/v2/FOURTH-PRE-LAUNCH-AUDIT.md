# YuToday V2 — Fourth pre-launch audit

**FAIL — DO NOT ENABLE**

## Why

1. Only **4 READY** (target ≥5).
2. Human audit **75% PASS** (target ≥90%) — Antonelli Italian GP stored as **CA**.
3. Research still degraded by broken Google News URL unwrap (mitigated by description fallback, not full scrapes).

## What improved vs third pass

- 12/12 originality HOLDs → **1 originality HOLD / 6 drafts** in final run; **4 READY** with quality 89–95.
- Bag-of-words `textSimilarity ≥ 0.55` no longer the hard tripwire.
- Writer receives atomic facts; confirmedFacts are structured tuples.
- Primary-only research path removed.
- Tests: originality 15/15, gates 33/33.
- Keepers: **67/67** safe; **0 published**.

## Still blocked for owner activation

- Need another dry-run cycle aiming ≥5 READY with correct geography.
- Prefer fixing Google unwrap / publisher-URL discovery before volume.

## Explicit non-actions

- AUTO_PUBLISH remains false  
- READY not connected to `saveArticle`  
- Vultr ingest not restarted  
- Keepers not modified  
- Quality floor remains 85  
