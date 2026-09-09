# Write-eligible human gold audit

**Mode:** pre-write only. No writer call, database write, or publication occurred.

## Sample reviewed

| Event | Independent reputable second source? | Important shared factual core? | Should be write eligible? | Classification |
|---|---|---|---|---|
| Amazon cargo plane crash | Yes — ABC News and Seattle Times report the Miami crash and NTSB response independently. | Yes — a cargo plane overran/crashed at Miami and the NTSB began an investigation. | Yes, once the shared crash/investigation core is extracted safely. | **False reject: missing shared core** |
| Hurricane Lowell / Hawaii | Yes — The Guardian and AP News. | Yes — Hurricane Lowell was threatening Hawaii and prompted official emergency/warning action. | Yes, once the shared weather-threat core is extracted safely. | **False reject: missing shared core** |
| EU / Greenland investment | No — the Seattle Times page is AP copy, as is the AP page. | Not independently supported by the two collected pages. | No. | **True reject: source independence** |
| ASX and oil-price market move | No verified independent same-time market report in the retrieved set. | No. | No. | **True reject: no same-event second source** |
| Perth sinkhole | No verified independent second report in the retrieved set. | No. | No. | **True reject: local one-source item** |
| Saints trade-request analysis | No verified independent second report in the retrieved set. | No. | No. | **True reject: no second source** |

## Result

The immediate bottleneck is not publication and not a relaxation of quality gates. It is **high-precision extraction of a shared, role-safe event core from independently sourced reports**. This sample recovers 2/6 potential false rejects (33%); it does **not** meet the required 50% recovery bar. Production remains disabled.

## Narrow correction applied

The verified Amazon failure was corrected: explicit aircraft reporting that uses either **"crashed"** or **"overran the runway"** now normalizes only when the sentence also names both the aircraft and airport. The resulting shared core remains provenance-backed and must pass all existing fact-graph checks. A permanent regression test covers the pair. The Hurricane Lowell case remains held pending a separately proven, role-safe shared weather-threat extraction.

## Guardrail findings

- The Hurricane Lowell pair is a real same event, but current extraction produced malformed one-source facts rather than a safe shared core.
- The Amazon pair is a real same event, but event-purity/core extraction did not retain the central crash-and-investigation fact.
- A publisher-domain-only independence check is insufficient when a publisher republishes AP copy. This is a diagnostic finding only; no gate was changed here.
