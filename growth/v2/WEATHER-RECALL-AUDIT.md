# Weather-response recall audit

**Mode:** pre-write only. Auto-publish remains disabled. No writer, database, or publication call was made.

## Exact Hurricane Lowell trace

1. The Guardian and AP sources were independently retrieved and passed same-event validation.
2. The Guardian sentence declaring Hawaii's emergency while Hurricane Lowell approached was previously rejected by sentence selection because no recognized event predicate was present.
3. The AP sentence describing Lowell prompting a National Hurricane Center warning was extracted, but could not form a shared fact alone.
4. A narrow weather-response template now accepts only explicit declared/issued public-response frames; it does not treat expected impact, landfall, damage, wind speed, warning level, or evacuation as a shared fact.
5. The replay produces one provenance-backed, two-source CORE: `Hurricane Lowell | prompted_response | official weather response Hawaii`.
6. `FACT_GRAPH_VALID=true`, with no role-direction rejection, no unsupported CORE, and no conflict.

## Generalization audit of prior NO_SHARED_CORE rows

| Row | Human classification | Weather-template result |
|---|---|---|
| UK settlement sanctions / French settlement ban | TRUE_REJECT — different national actions, not one event | No weather CORE; remains hold |
| Tom Jones / The Voice UK | FALSE_REJECT — independent reports of the same stated removal claim | No weather CORE; remains hold |
| Bombardier threat (National Post / ABC) | FALSE_REJECT — same Trump threat event | No weather CORE; remains hold |
| Bombardier threat (BBC / Independent) | Duplicate FALSE_REJECT presentation of the same event | No weather CORE; remains hold |

## Metrics

- Human-gold eligible unique events: 3 (Hurricane Lowell, Tom Jones, Bombardier)
- Recovered by the narrowly scoped weather fix: 1/3 (33.3%)
- False CORE: 0
- False multi-CORE: 0
- Audited CORE precision: 100% (1/1)

## Decision

The safety requirement is satisfied, but the >=50% human-gold recovery target is not. The dominant remaining bottleneck is non-weather semantic shared-core extraction. Per scope, no additional automatic repair was started and no fresh sample, writer, or full dry-run was run.
