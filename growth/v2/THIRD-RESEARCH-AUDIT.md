# YuToday V2 — third research audit

## What improved

Event-first search produced **12 / 13** research attempts with successful two-source (or primary+news) extraction (`two_source_ok=12`), vs near-zero in pass 2.

Mechanisms observed:

- Entity/official queries instead of verbatim headlines  
- Primary-host preference  
- Paywall skip + alternate source  
- Wrapper discard  
- Syndication near-dupe text rejection  

## What still blocks READY

Every draft that reached validation failed **originality / source-derivative** (quality capped ≤69).  

That gate was **not** loosened (per instructions). Research can now often assemble independent evidence; synthesis still reads too close to source prose under the current originality detector.

## Metrics

| Metric | Value |
|--------|------:|
| Research attempts | 13 |
| Source searches | 1015 |
| Two-source OK | 12 |
| AI drafts | 12 |
| READY | 0 |

## Verdict

**Research bottleneck: substantially improved, not fully solved for publishable originality.**  
Still **FAIL** against ≥5 READY bar.
