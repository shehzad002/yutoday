# Non-weather shared-core recall audit

**Mode:** pre-write only. Production is disabled; no writer, database write, or publication occurred.

## Human-gold traces

| Event | Source A evidence | Source B evidence | Root cause | Result |
|---|---|---|---|---|
| Tom Jones / The Voice UK | BBC: Jones said ITV decided to fire him from the panel. | Deadline: Jones called out ITV's decision to fire him. | `ATTRIBUTION_TOO_STRICT` — current extraction reverses the claimed actor/patient relationship. | Safe HOLD; no change made. |
| Bombardier / U.S. market | BBC: Trump warned Bombardier it could no longer sell in the U.S. unless it moved manufacturing. | Independent: Trump called for Bombardier to be shut out of the American market. | `MISSING_EVENT_PREDICATE` — warning and market-exclusion language were split into unrelated predicates. | Recovered as a two-source threat speech-act. |

## Narrow correction

An explicit `market_exclusion_threat` predicate is created only when a named official either warns a named company it cannot sell in a market or calls for that company to be shut out of the market. It is not a completed ban. Both source patterns must independently entail the claim, preserve provenance, and pass role/direction checks.

## Full unique human-gold replay

| Event | Result |
|---|---|
| Amazon cargo-plane crash | Recovered; two-source `crashed` CORE; FACT_GRAPH_VALID. |
| Hurricane Lowell / Hawaii | Recovered; two-source explicit public-response CORE; FACT_GRAPH_VALID. |
| Trump / Bombardier | Recovered; two-source market-exclusion threat CORE; FACT_GRAPH_VALID. |
| Tom Jones / ITV | Safe HOLD; attributed-removal role issue remains unresolved. |

- Human-gold eligible: 4
- Recovered: 3/4 (75%)
- Audited CORE precision: 100% (3/3)
- False CORE: 0
- Inverted CORE: 0
- False multi-CORE: 0

The >=50% recall target and >=95% precision target are met. The next permitted step is a fresh pre-write sample that stops before the writer.
