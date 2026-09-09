# YuToday V2 — content quality audit (manual / adversarial)

**Date:** 2026-09-07  
**Pool:** All 13 READY drafts from dry-run B (target was ≥20; only 13 available).  
**Method:** Automated heuristics + spot human inspection of leads/sections.  
**Published:** none.

### Scorecard

| Metric | Result |
|--------|--------|
| Candidates reviewed | 13 |
| Human PASS | **3** |
| Human FAIL | **10** |
| Pass rate | **23%** |

**Verdict:** Content is **not** production-ready. Automated `quality_score` inflated several near-copies and opinion essays.

---

## Per-article review

| TITLE | COUNTRY | CATEGORY | SOURCES | WORDS | Q | DUP RISK | FACT CONF | FILLER | REC | REASON |
|-------|---------|----------|---------|------:|--:|----------|-----------|--------|-----|--------|
| Abdul El-Sayed’s Argument for America—and Against His Own Party | US | politics | B:New Yorker author byline | 653 | 100 | low | medium | NO | **FAIL** | Opinion essay, not news briefing; likely source prose reuse |
| Commentary: Bob Chesney's gutty Bruins… | US | sports | B:author byline | 795 | 100 | low | medium | NO | **FAIL** | Commentary / possible sentence reuse; title still outlet-flavored |
| Angela Davis remembers Gloria Steinem… | US | politics | C:The Nation | 456 | 100 | low | medium | NO | **FAIL** | Profile/feature; possible reuse |
| NASA’s Cargo-Moving Robotic Arm… | CA | science | A:? | 230 | 100 | low | high | NO | **FAIL** | Too short; **wrong country** (NASA/US mislabeled CA); thin |
| The Shadowy Powers that Trump Could Use… | US | politics | C:The Nation | 424 | 100 | low | medium | NO | **FAIL** | Opinion / speculative framing |
| Trump’s Neocolonialism Will Backfire | US | world | B:New Yorker | 1148 | 99 | low | medium | NO | **FAIL** | Column/opinion; lead contained “Save this story” / byline chrome |
| Rep. Jason Crow… Hegseth leak… | US | politics | B:CBS News | 300 | 97 | low | medium | NO | **PASS*** | Harder news shape; still needs human fact-check of quotes |
| U.S. ambassador… West Bank unrest | US | politics | B:CBS News | 315 | 97 | low | medium | NO | **PASS*** | Usable briefing shape; verify quotes against CBS |
| Donald Trump’s Capital Makeover | US | politics | B:New Yorker | 897 | 96 | low | medium | NO | **FAIL** | Magazine feature; scrap chrome in lead (“Illustration by…”, “Save this story”) |
| Nile crocodile case… DC building | US | world | B:CNN | 324 | 95 | low | medium | NO | **FAIL** | Possible reuse; odd framing |
| Maria Bartiromo fired by Fox | US | world | C:The Nation | 586 | 94 | low | medium | NO | **FAIL** | Category `world` suspicious for US media story; reuse risk |
| White House… Arcade Game… Deporting | US | politics | C:Mother Jones | 382 | 94 | low | medium | NO | **PASS*** | Newsier; confirm claims vs MJ reporting |
| Trump… Midterms Are a Referendum… | US | politics | C:Mother Jones | 465 | 94 | low | medium | NO | **FAIL** | Possible reuse; campaign analysis tone |

\*PASS = provisional only under continued `AUTO_PUBLISH=false` review — not authorization to ship.

---

## Cross-cutting defects

1. **Near-copy / chrome** — Desk-compile path can paste publisher paragraphs including UI strings. Example lead junk: “Save this story”, “Illustration by Max Guther”, “You’re reading Global Notes…”.
2. **Opinion as news** — Essay/column headlines clear importance + source gates.
3. **Geography skew** — Almost entirely US politics; UK/AU nearly absent; one CA mislabel.
4. **Category errors** — Sports commentary, `world` for US media staffing, science with wrong country.
5. **Quality score lie** — Scores 94–100 while content fails human publish bar.
6. **Insufficient independent confirmation** — Single-outlet clusters dominate READY.

---

## Recommendation

Do **not** publish this READY queue. Fix scrap sanitization, block opinion/commentary discovery paths, raise originality checks, restore quality floor to 85 with chrome detection, then regenerate ≥20 drafts for a second content audit.
