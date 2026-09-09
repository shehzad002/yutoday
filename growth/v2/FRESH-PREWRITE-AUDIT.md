# Fresh pre-write audit

**Mode:** stop before writing. `V2_AUTO_PUBLISH=false`; `V2_DRY_RUN=true`.

## Sample result

- Candidates: 10
- Diagnostic `WRITE_ELIGIBLE`: 1
- Human-audited safe READY: 0
- Held at source/fact gates: 9

## Rejected apparent READY

**John Turturro to Receive Zurich Film Festival's Golden Eye Award** was not safe to write.

- Deadline correctly reported that Turturro was set to receive the award.
- Yahoo correctly reported that Turturro would receive the award, but its extracted block also contained a related-story link about Julianne Moore.
- The fact graph incorrectly merged a `Zurich Film Festival received Golden Eye Award` CORE using the unrelated Julianne Moore related-story text as second provenance.
- The result is a materially false multi-source CORE with the wrong subject.

## Verdict

**FAIL — DO NOT ENABLE.**

Dominant remaining bottleneck: **passage-selection failure from related-story/sidebar contamination**, which can create a false multi-CORE despite source and event checks. No writer run, draft, database write, publication, or final dry-run was performed.
