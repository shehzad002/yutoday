# YuToday V2 — third geography audit

## Unit suite (required cases)

All PASS in `scripts/v2-audit-gates.ts`:

- NASA → US  
- White House → US  
- Ontario government → CA  
- RCMP → CA  
- Downing Street → UK  
- UK Parliament → UK  
- AFP / Canberra federal → AU  
- Singapore election/company → SG + rejected  
- Hormuz conflict → **INTL**, not UK (even with GB hint)  
- British PM on Hormuz → INTL + UK secondary  
- US company / Ontario factory → CA primary, US secondary  
- Event≠publisher (Ottawa/Canada) → CA  
- Mumbai local → rejected  

## Live dry-run

- Iran/Gulf draft classified **INTL** (pass-2 failure mode fixed).  
- Held drafts spanned US / UK / CA / AU / INTL — no all-UK desk collapse.  
- Country reject count rose (669) — expected with stricter event-geo + SG/OTHER rejection.

## Remaining issues

- Some sports/world drafts still need sharper ops-location weighting (e.g. Italian GP briefly CA-associated in one hold).  
- Low-confidence paths still HOLD (correct).

## Verdict

**Geography architecture: PASS for adversarial tests + Hormuz regression.**  
Does not alone unlock publishing.
