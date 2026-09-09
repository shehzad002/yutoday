# YuToday V2 — country / discovery audit

**Date:** 2026-09-07

## Discovery mix (final dry-run pool)

| Desk | Count |
|------|------:|
| US | 558 |
| UK (GB feeds) | 1474 |
| CA | 901 |
| AU | 825 |

**Zero-discovery warnings:** none for the four targets.

Category distribution included politics, business, technology, sports, science, health, world, entertainment (politics present but not sole desk).

## Classification unit tests

| Case | Expected | Result |
|------|----------|--------|
| NASA + CA publisher hint | US | PASS |
| RCMP Ottawa | CA | PASS |
| Downing Street / NHS | UK | PASS |
| Australian Federal Police / Canberra | AU | PASS |
| BBC reporting Canada housing | CA | PASS |
| Mumbai local | OTHER reject | PASS |

## Live issues still open

1. Held draft labeled **UK** for Singapore BRI summit — publisher/desk bias residual; validation HOLDs on geo recheck / uncertainty.
2. Hormuz conflict labeled UK — needs stronger INTL/non-target handling when US+Iran dominate.
3. UK discovery volume > US due to Google GB job count — acceptable for discovery; publication still quality-gated.

## Country coverage bar

**PASS for discovery** (all four countries produce meaningful inbound volume).  
**FAIL for READY geography** (no READY articles; mislabels still appear pre-READY).
